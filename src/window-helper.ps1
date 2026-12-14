# Window helper for @bright9025/dsh-agent-browser's "auto" headless preference.
# Finds only Chromium processes descended from the MCP server whose command
# line contains this Session's unique token, then moves or reports that
# browser's main window. It never enumerates or controls other Chrome windows.
# Environment: DSH_BROWSER_WINDOW_TOKEN, DSH_BROWSER_WINDOW_ACTION(show|hide|status)
# Prints one JSON object as its final stdout line.

$ErrorActionPreference = 'Stop'
function Write-Answer([hashtable]$Value) {
  Write-Output ($Value | ConvertTo-Json -Compress -Depth 5)
}

try {
  $token = [string]$env:DSH_BROWSER_WINDOW_TOKEN
  $action = [string]$env:DSH_BROWSER_WINDOW_ACTION
  if ([string]::IsNullOrWhiteSpace($token)) { throw 'Missing browser window token' }
  if ($action -notin @('show', 'hide', 'status')) { throw "Unsupported browser window action: $action" }

  Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;
namespace DshBrowserPack {
  public static class NativeWindow {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int command);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  }
}
'@

  $all = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine)
  $roots = @($all | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine.Contains($token) } | ForEach-Object { [int]$_.ProcessId })
  if ($roots.Count -eq 0) {
    Write-Answer @{ ok = $false; error = 'No Playwright MCP server is running for this Session browser window.' }
    exit 0
  }

  $browserPids = New-Object 'System.Collections.Generic.HashSet[int]'
  $seen = New-Object 'System.Collections.Generic.HashSet[int]'
  $queue = New-Object 'System.Collections.Generic.Queue[int]'
  foreach ($rootPid in $roots) { $queue.Enqueue($rootPid) }
  while ($queue.Count -gt 0) {
    $current = $queue.Dequeue()
    if (-not $seen.Add($current)) { continue }
    foreach ($child in $all) {
      if ([int]$child.ParentProcessId -ne $current) { continue }
      $name = [string]$child.Name
      if ($name -match '^(chrome|chromium|msedge|brave)\.exe$') { [void]$browserPids.Add([int]$child.ProcessId) }
      $queue.Enqueue([int]$child.ProcessId)
    }
  }
  if ($browserPids.Count -eq 0) {
    Write-Answer @{ ok = $false; error = 'This Session browser has not launched yet. Use a Playwright browser tool to open a page first.' }
    exit 0
  }

  $found = New-Object System.Collections.ArrayList
  $callback = [DshBrowserPack.NativeWindow+EnumWindowsProc]{
    param([IntPtr]$hWnd, [IntPtr]$lParam)
    $windowPid = [uint32]0
    [void][DshBrowserPack.NativeWindow]::GetWindowThreadProcessId($hWnd, [ref]$windowPid)
    if ($browserPids.Contains([int]$windowPid)) {
      $title = New-Object System.Text.StringBuilder 1024
      [void][DshBrowserPack.NativeWindow]::GetWindowText($hWnd, $title, 1024)
      $class = New-Object System.Text.StringBuilder 256
      [void][DshBrowserPack.NativeWindow]::GetClassName($hWnd, $class, 256)
      # Chromium may hide or clear the title of an off-screen window after idle.
      # Enumerate hidden top-level windows of this Session's browser too; its
      # main Chrome_WidgetWin_1 window can then be restored by `show`.
      if ($class.ToString() -eq 'Chrome_WidgetWin_1') {
        $rect = New-Object 'DshBrowserPack.NativeWindow+RECT'
        if ([DshBrowserPack.NativeWindow]::GetWindowRect($hWnd, [ref]$rect)) {
          $width = $rect.Right - $rect.Left
          $height = $rect.Bottom - $rect.Top
          if ($width -gt 200 -and $height -gt 100) {
            [void]$found.Add([pscustomobject]@{
              Hwnd = $hWnd.ToInt64(); ProcessId = [int]$windowPid; Title = $title.ToString()
              Visible = [DshBrowserPack.NativeWindow]::IsWindowVisible($hWnd)
              Left = $rect.Left; Top = $rect.Top; Right = $rect.Right; Bottom = $rect.Bottom
              Width = $width; Height = $height
            })
          }
        }
      }
    }
    return $true
  }
  [void][DshBrowserPack.NativeWindow]::EnumWindows($callback, [IntPtr]::Zero)
  if ($found.Count -eq 0) {
    Write-Answer @{ ok = $false; error = 'No open browser window exists for this Session. If the page was closed, open it again with a Playwright browser tool. This also applies when the preference is Headless or Visible: window show/hide is available only in Auto mode.' }
    exit 0
  }
  $target = $found | Sort-Object @{ Expression = { if ($_.Title.Length -gt 0) { 1 } else { 0 } }; Descending = $true }, @{ Expression = { $_.Width * $_.Height }; Descending = $true } | Select-Object -First 1
  $hWnd = [IntPtr]$target.Hwnd
  $width = $target.Width
  $height = $target.Height

  if ($action -eq 'show') {
    Add-Type -AssemblyName System.Windows.Forms
    $area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    $width = [Math]::Min($width, [Math]::Max(640, $area.Width - 80))
    $height = [Math]::Min($height, [Math]::Max(480, $area.Height - 80))
    $x = $area.Left + [int](($area.Width - $width) / 2)
    $y = $area.Top + [int](($area.Height - $height) / 2)
    if ([DshBrowserPack.NativeWindow]::IsIconic($hWnd)) { [void][DshBrowserPack.NativeWindow]::ShowWindow($hWnd, 9) }
    # HWND_TOP=0, SWP_SHOWWINDOW=0x0040
    [void][DshBrowserPack.NativeWindow]::SetWindowPos($hWnd, [IntPtr]::Zero, $x, $y, $width, $height, 0x0040)
    [void][DshBrowserPack.NativeWindow]::ShowWindow($hWnd, 5)
    [void][DshBrowserPack.NativeWindow]::BringWindowToTop($hWnd)
    [void][DshBrowserPack.NativeWindow]::SetForegroundWindow($hWnd)
  } elseif ($action -eq 'hide') {
    if ([DshBrowserPack.NativeWindow]::IsIconic($hWnd)) { [void][DshBrowserPack.NativeWindow]::ShowWindow($hWnd, 9) }
    # Keep the same renderer and page state; only move the window off-screen.
    # HWND_TOP=0, SWP_NOACTIVATE=0x0010, SWP_NOSIZE=0x0001 -> keep width/height explicitly.
    [void][DshBrowserPack.NativeWindow]::SetWindowPos($hWnd, [IntPtr]::Zero, -32000, -32000, $width, $height, 0x0010)
  }

  $final = New-Object 'DshBrowserPack.NativeWindow+RECT'
  [void][DshBrowserPack.NativeWindow]::GetWindowRect($hWnd, [ref]$final)
  Write-Answer @{
    ok = $true; action = $action; title = $target.Title; hwnd = $target.Hwnd
    visible = ($final.Left -gt -10000)
    rect = @($final.Left, $final.Top, $final.Right, $final.Bottom)
  }
} catch {
  Write-Answer @{ ok = $false; error = $_.Exception.Message }
}
