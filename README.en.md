<div align="center">

# 🤖 DSH Agent Browser

[English](https://github.com/Bright9025/dsh-agent-browser/blob/main/README.en.md) | [简体中文](https://github.com/Bright9025/dsh-agent-browser/blob/main/README.md)

Gives every **DeepSeek Harness (DSH)** session its own isolated Playwright browser. When you need to sign in, the agent can hand **that same browser window** to you, then hide it and continue.

[![DeepSeek Harness 0.4.1-alpha.2](https://img.shields.io/badge/DeepSeek%20Harness-0.4.1--alpha.2-4f7cf7)](https://github.com/deepseek-ai/deepseek-harness)
[![npm](https://img.shields.io/npm/v/@bright9025/dsh-agent-browser?logo=npm&color=cb3837)](https://www.npmjs.com/package/@bright9025/dsh-agent-browser)
[![License: MIT](https://img.shields.io/badge/License-MIT-22b394.svg)](https://github.com/Bright9025/dsh-agent-browser/blob/main/LICENSE)

[![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-%23FE5196?logo=conventionalcommits&logoColor=white)](https://conventionalcommits.org)
[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/bright9025/dsh-agent-browser)

> Current version: **v1.1.6** · [GitHub Releases](https://github.com/Bright9025/dsh-agent-browser/releases) · npm: `@bright9025/dsh-agent-browser`

</div>

## ✨ Features

- 🤖 **Autonomous browsing** – Every new Session gets its own isolated Chromium and uses Playwright MCP to navigate, click, type, fill forms, take screenshots, and read dynamic pages.
- 🪟 **Three window modes** – Choose **Auto / Headless / Visible** on the plugin page. Auto is the default: off your desktop until you are actually needed.
- 🔐 **Automatic sign-in handoff** – When only a person can finish a login, verification code, QR scan, or payment confirmation, the model calls `browser_window(show)` to bring the in-use window forward.
- 🍪 **State stays intact** – Showing and hiding control the same browser process and the same tab. Cookies, localStorage, typed values, and signed-in sessions are preserved.
- 🎛️ **Native preferences UI** – Switch modes directly on the DSH plugin detail page, with host theme styling, Chinese/English copy, keyboard support, and save-failure feedback.
- 🧩 **Full browser toolset** – Keeps the 24 upstream `mcp__playwright-mcp__browser_*` tools and adds one lightweight `browser_window` control.
- 🛡️ **Session isolation** – Does not read the official right-Sidebar browser or take over your everyday Chrome. Window control only targets the calling Session's own browser process.
- ⚡ **No build step** – Host, Client, and the window helper are directly loadable source. The only runtime dependencies are the official DSH browser packages for `0.4.1-alpha.2`.

## 🧭 Architecture

| Part | File | Responsibility |
| --- | --- | --- |
| Host | `src/index.js` | Reserves the browser provider slot, mounts an isolated Playwright MCP client per live Session, launches Chromium according to the window preference, and registers `browser_window` |
| Client | `src/client.js` | Registers `plugins.bundle.config` and renders the three-mode “Preferences → Browser window” control on the plugin detail page |
| Window helper | `src/window-helper.ps1` | Runs only for `browser_window`; finds this Session's Chromium main window by its unique marker and moves it on/off screen or reports status |
| Bundle patch | `cordis.patch.yml` | Inserts the official browser-use registry and this plugin row with `headless: auto` |

- The Host lifecycle is adapted from the MIT-licensed official experimental package `@deepseek-ai/dsh-experimental-browser-use-runtime@0.4.1-alpha.2`; see the file header.
- **Auto is not true headless.** It starts a headed Chromium placed off-screen. It is still a headed process and may leave a taskbar icon. Choose **Headless** for fully unattended work.
- Auto mode uses a per-Session temporary `--config`; Headless and Visible use the official provider's launch flags.

## 📁 Project structure

```text
dsh-agent-browser/
├── src/
│   ├── index.js              # Host: per-Session Playwright MCP lifecycle, auto window, browser_window tool
│   ├── client.js             # Client: three-mode window preference on the plugin page
│   └── window-helper.ps1     # Windows: locate and show/hide only this Session's Chromium window
├── test/
│   └── plugin.test.js        # Static checks: metadata, three matching names, UI contract, syntax, privacy
├── locale/
│   ├── zh.json               # Plugin title, description, detail document path (Chinese)
│   └── en.json               # English metadata
├── docs/
│   ├── DETAIL.zh.md          # Short note at the top of the plugin page (Chinese)
│   └── DETAIL.md             # English short note
├── cordis.patch.yml          # Inserts browser-use and this plugin row (id: agent-browser)
├── icon.svg                  # Plugin icon
├── package.json              # npm publishing and DSH bundle / Client manifest
├── LICENSE                   # MIT
├── CONTRIBUTING.md           # Contribution guide
├── README.md                 # Chinese README
├── README.en.md              # This file
└── release/                  # Local release packages (v<version>/; the whole directory is .gitignore'd and untracked)
```

## 🚀 Quick start

### Requirements

- **DSH Desktop `0.4.1-alpha.2`** — the exact version this release is adapted to and tested on
- **Windows 10 / 11** — the Auto window show/hide feature uses Windows PowerShell and `user32.dll`
- Google Chrome installed; the default executable path is `C:\Program Files\Google\Chrome\Application\chrome.exe`
- End users do not need a separate Node.js install. Node.js ≥ 20 is only needed for development and tests

### Option 1: Install from npm (recommended)

```bash
dsh plugin --profile <profile> add @bright9025/dsh-agent-browser
```

Or tell the DSH assistant:

> Install the npm package `@bright9025/dsh-agent-browser`

Then check **Plugins → Installed** for “智能体浏览器” and **start a new Session**. Existing Sessions are not taken over by the new provider.

### Option 2: Build the installer from source

The plugin depends on official browser packages. Pack the source as a tgz before installing it into a profile:

```bash
git clone https://github.com/Bright9025/dsh-agent-browser.git
cd dsh-agent-browser
mkdir -p release/v1.1.6
npm pack --pack-destination release/v1.1.6
```

Install the generated `release/v1.1.6/bright9025-dsh-agent-browser-1.1.6.tgz` as a DSH bundle. Release packages always live under `release/v<version>/` in the repository root; **the whole `release/` directory is excluded by `.gitignore` and never committed** — it is only for upload as GitHub Release assets. Do not keep the old local `@local/browser-pack` in the same profile: both reserve the same browser provider slot.

### After installation

1. Open **Plugins → Installed → 智能体浏览器**. Below the short description, **Preferences → Browser window** should appear with **Auto** selected.
2. Start a new Session and ask which tools it has. It should see 24 `mcp__playwright-mcp__browser_*` tools and one `browser_window`.
3. Ask it to open a test page. In Auto mode no window should cover your desktop.
4. Say “show the browser window so I can sign in”: the window should appear centered with its page intact. Say “hide the window” and it returns off-screen.

## 🧭 Usage

### One sign-in handoff in Auto mode

1. The agent navigates and interacts in its own isolated browser while the window stays off-screen.
2. When a step needs you personally — signing in, an SMS/email code, a CAPTCHA, or payment confirmation — it tells you what to do and calls `browser_window({action:"show"})`.
3. The same Chrome window appears in the middle of the desktop and is brought forward when Windows allows it. Type your account details, code, or scan the QR code yourself; **you do not need to send passwords to the model**.
4. Tell the agent when you are done. It continues with the original browser tools. The page, typed values, cookies, and localStorage are still there.
5. When the window is no longer needed, the agent calls `browser_window({action:"hide"})` and continues in the background. `status` reports whether the window is currently on screen.

You can also say “show the browser window” or “hide it again”. `browser_window` controls only the calling Session's own window; it does not navigate, click, touch the right Sidebar, or control your everyday Chrome.

### Window modes

| Mode | Config value | Normally visible | Model-controlled visibility | Best for |
| --- | --- | --- | --- | --- |
| **Auto (default)** | `auto` | No, runs off-screen | Yes: `show` / `hide` / `status` | Everyday use; hand off logins and other manual steps |
| Headless | `true` | No, a real headless Chromium | No; calls report that the mode is fixed | Fully unattended automation |
| Visible | `false` | Yes, an independent Chrome window appears on launch | No; always visible | Debugging or watching every step |

### Plugin page preferences

- Location: DSH **Plugins → Installed → 智能体浏览器 → Preferences**.
- Control: a **Browser window** row with three pill-shaped choices. Click, or use arrow keys / Home / End.
- Persistence: writes the plugin Host row's `headless` field through DSH `configForms` into the profile's user configuration layer.
- Scope: **new Sessions** use the new setting. Sessions already running keep the window mode they launched with and are not closed or restarted.
- The description follows the selected mode. Loading, failed saves, and a read-only profile each have their own feedback.

## ⚙️ Configuration

Default `cordis.patch.yml`:

```yaml
- insert:
    - id: browser-use
      name: '@deepseek-ai/dsh-browser-use'
    - id: agent-browser
      name: '@bright9025/dsh-agent-browser'
      config:
        headless: auto
        executablePath: 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

| Field | Default | Meaning |
| --- | --- | --- |
| `headless` | `auto` | `auto` hands the window to you when needed; `true` is headless; `false` is always visible. Marked volatile and editable on the plugin page; YAML edits apply to new Sessions |
| `executablePath` | System Chrome path | Chromium executable to launch. A missing path makes Session initialization fail. Change it for your machine or omit it to let Playwright discover the browser |
| `toolCallTimeoutMs` | unset | Optional per-call timeout in milliseconds for MCP tools |

- The Host row id is `agent-browser`; a user-layer override must repeat the complete config.
- The official provider's `mode: attach` for an existing debugging endpoint is not implemented. This plugin always launches one browser per Session.

## 🔐 Implementation and security

### Session and browser ownership

- `@deepseek-ai/dsh-browser-use` is an exclusive registry. Only one browser provider may be active; do not enable Chrome DevTools, Stagehand, or another provider at the same time.
- The Host uses the official runtime's `SessionResources` to start an `@playwright/mcp@0.0.80` stdio server in a separate scope for each live Agent. Tool names remain `mcp__playwright-mcp__<tool>`.
- Destroying the Session, unloading the plugin, or restarting DSH closes that Session's MCP server and browser. Conversation history does not restore cookies or pages. State survives across turns only within the same live Session.

### Auto window boundary

- Each auto Session generates a random marker that appears only in that Session's MCP server `--config` command line. The helper enumerates Chromium processes descended from the MCP server whose command line contains that marker, then selects the main window owned by one of those PIDs.
- It never moves or reads your everyday Chrome, another DSH Session, or any other application window.
- There is no resident background service, no listening port, and no script injected into pages. Web content gets no Node or Electron capability from this plugin.
- Temporary auto config files live in `%TEMP%\DSH\browser-pack\`. They contain only isolated browser launch settings, never accounts or cookies, and are removed when the Session resource is released.
- Page content is untrusted input. Check the domain, address bar, and certificate in the window before signing in. Enter passwords and verification codes yourself.

### How it differs from built-in features

| Feature | Difference |
| --- | --- |
| Official right-Sidebar browser | For a person to browse beside the chat; registers no model tools. This plugin does not enable, drive, or read it. The agent's own isolated browser appears as a separate Chrome window, not a Sidebar tab |
| Official CUA | General-purpose desktop GUI control of visible windows. This plugin is DOM-level Playwright automation for repeatable web workflows; they can coexist |
| Connector custom MCP | One profile-wide shared server. This plugin isolates and owns one browser per Session |
| `web_search` / `web_fetch` | Read-only retrieval; no substitute for clicking, filling forms, signing in, screenshots, or dynamic pages |

## 🧪 Development and tests

```bash
npm test
npm pack --dry-run
```

`npm test` uses Node's built-in test runner; no install or build is needed for these checks. It covers npm metadata, exported Host/Client/locale/icon files, the three matching package-name locations, no override of the right Sidebar, the three-mode preferences contract, host-theme variables only, the auto-window tool and process marker, Node and PowerShell syntax, license and bilingual README version, and absence of private keys or personal absolute paths.

Suggested manual checks before a release:

1. Pack this version as a tgz and install it into a test profile; make sure the old `@local/browser-pack` is gone.
2. Open the real DSH plugin page, switch through all three preferences, and verify selection, description, and the persisted profile value.
3. In an Auto Session open a test page → wait 12 seconds and confirm it is still off-screen → `show` → write a field, localStorage, and a cookie → `hide` → read them again; all three are preserved.
4. In Headless and Visible modes confirm `browser_window` reports that the mode is fixed while browser tools still work.
5. Open two Auto Sessions and confirm only the requested Session's window moves; after closing, no MCP or Chrome process remains.

## ⚠️ Known limitations

- **Experimental foundation** — depends on official experimental browser packages pinned to `0.4.1-alpha.2`. After a DSH upgrade, adapt against the new runtime and Client APIs; changing version numbers alone is not enough.
- **Windows-only Auto window control** — showing and hiding the Auto window uses Windows APIs. Use Headless or Visible on other systems.
- **Auto is not headless** — off-screen Chromium is still a headed process, uses more resources than true headless, and may keep a taskbar icon.
- **The model must initiate the handoff** — the plugin does not detect login pages or force a popup. Whether to call `show` is the model's decision from the tool instructions and your request. If it does not offer, explicitly ask it to show the browser window.
- **Mode is fixed at Session launch** — preference changes apply to new Sessions; existing Sessions keep their browser and window mode.
- **Foreground activation is controlled by Windows** — `show` restores and centers the window. If Windows refuses foreground activation, the window is still on the desktop; click it from the taskbar.
- **Upstream tool limits** — Chromium only; the exposed tool schema follows the pinned upstream version and is not guaranteed across versions. A startup failure or cancellation rejects Session initialization; a disconnected MCP client is not retried automatically.
- **No real third-party account login test** — state retention was measured with a local probe page's input, localStorage, and cookie. CAPTCHAs, QR login, SSO, and anti-bot behavior remain site-specific.

## 🤝 Contributing

Issues and Pull Requests are welcome. Search [Issues](https://github.com/Bright9025/dsh-agent-browser/issues) first; open an issue before a large change. Read [CONTRIBUTING.md](https://github.com/Bright9025/dsh-agent-browser/blob/main/CONTRIBUTING.md).

## 📄 License

Open source under the [MIT License](https://github.com/Bright9025/dsh-agent-browser/blob/main/LICENSE). The Host lifecycle adapts the official DeepSeek Harness MIT-licensed experimental runtime; see the source header.

## 📧 Contact

- Bugs / feature requests: [GitHub Issues](https://github.com/Bright9025/dsh-agent-browser/issues)
- Security: contact the maintainer privately on GitHub; do not post exploit details or real account credentials in a public issue.
