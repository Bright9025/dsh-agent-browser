import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('发布身份与 npm 元数据一致', () => {
  assert.equal(pkg.name, '@bright9025/dsh-agent-browser')
  assert.equal(pkg.version, '1.1.6')
  assert.equal(pkg.author, 'Bright9025')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.private, undefined)
  assert.equal(pkg.publishConfig?.access, 'public')
  assert.equal(pkg.repository?.url, 'git+https://github.com/Bright9025/dsh-agent-browser.git')
  assert.equal(pkg.homepage, 'https://github.com/Bright9025/dsh-agent-browser#readme')
  assert.equal(pkg.bugs?.url, 'https://github.com/Bright9025/dsh-agent-browser/issues')
  assert.equal(pkg.scripts?.test, 'node --test')
  assert.equal(pkg.engines?.dsh, '0.4.1-alpha.2')
  assert.deepEqual(pkg.dependencies, {
    '@deepseek-ai/dsh-browser-use': '0.4.1-alpha.2',
    '@deepseek-ai/dsh-experimental-browser-use-playwright-mcp': '0.4.1-alpha.2',
    '@deepseek-ai/dsh-experimental-browser-use-runtime': '0.4.1-alpha.2',
  })
})

test('Host、Client、locale 与图标导出文件存在', () => {
  for (const relative of Object.values(pkg.exports)) {
    if (relative.includes('*')) continue
    assert.equal(fs.existsSync(path.join(root, relative)), true, relative)
  }
  for (const relative of ['src/index.js', 'src/client.js', 'src/window-helper.ps1', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'docs/DETAIL.zh.md', 'docs/DETAIL.md', 'docs/RELEASE.md', 'icon.svg', 'README.md', 'README.en.md', 'LICENSE']) {
    assert.equal(fs.existsSync(path.join(root, relative)), true, relative)
  }
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(read(`locale/${locale}.json`)).meta
    assert.ok(meta.title.length > 0)
    assert.ok(meta.description.length > 0)
    assert.ok(fs.existsSync(path.join(root, meta.detail)), meta.detail)
  }
})

test('三处包名一致：package.json、cordis.patch.yml、Client loader id', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, new RegExp(`name: '${pkg.name.replace('/', '\\/')}'`))
  const client = read('src/client.js')
  assert.match(client, new RegExp(`id: '${pkg.name.replace('/', '\\/')}'`))
  assert.equal((client.match(/__ModuleLoader__\.load/g) ?? []).length, 1)
})

test('补丁只挂智能体浏览器，不覆盖官方右侧栏', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /headless: auto/)
  assert.doesNotMatch(patch, /^\s*-\s*id:\s*ui-sidebar-browser\s*$/m)
  assert.match(patch, /name: '@deepseek-ai\/dsh-browser-use'/)
  assert.match(patch, /name: '@bright9025\/dsh-agent-browser'/)
  assert.doesNotMatch(read('src/index.js'), /id: '@bright9025\/dsh-agent-browser'/)
})

test('偏好设置支持自动、无头、可见三档并只读宿主主题变量', () => {
  const client = read('src/client.js')
  for (const mode of ['auto', 'headless', 'visible']) assert.match(client, new RegExp(`'${mode}'`))
  assert.match(client, /role: 'radiogroup'/)
  assert.match(client, /role: 'radio'/)
  assert.match(client, /aria-checked/)
  assert.match(client, /controller\.set\('headless'/)
  assert.match(client, /ctx\.configForms\.get\('agent-browser'\)/)
  assert.match(client, /name: 'plugins\.bundle\.config'/)
  assert.match(client, /key: '@bright9025\/dsh-agent-browser'/)
  assert.doesNotMatch(client, /#[0-9a-f]{3}(?:[0-9a-f]{3})?\b/i)
  assert.doesNotMatch(client, /require\('@deepseek-ai\//)
  assert.match(client, /require\('react'\)/)
})

test('自动窗口工具与受控进程边界存在', () => {
  const host = read('src/index.js')
  assert.match(host, /name: 'browser_window'/)
  for (const action of ['show', 'hide', 'status']) assert.match(host, new RegExp(`'${action}'`))
  assert.match(host, /--window-position=-32000,-32000/)
  assert.match(host, /--config/)
  assert.match(host, /SessionResources/)
  assert.match(host, /McpClientHost/)
  const helper = read('src/window-helper.ps1')
  assert.match(helper, /DSH_BROWSER_WINDOW_TOKEN/)
  assert.match(helper, /Chrome_WidgetWin_1/)
  assert.match(helper, /browserPids/)
  assert.match(helper, /SetWindowPos/)
})

test('源码通过 Node 语法检查且不包含个人绝对路径', () => {
  for (const relative of ['src/index.js', 'src/client.js', 'test/plugin.test.js']) {
    const result = spawnSync(process.execPath, ['--check', path.join(root, relative)], { encoding: 'utf8' })
    assert.equal(result.status, 0, `${relative}: ${result.stderr}`)
  }
  for (const relative of ['src/index.js', 'src/client.js', 'src/window-helper.ps1', 'cordis.patch.yml', 'package.json', 'README.md', 'README.en.md']) {
    assert.doesNotMatch(read(relative), /C:[\\/]+Users[\\/]+bright/i, relative)
    assert.doesNotMatch(read(relative), /D:[\\/]+我的/i, relative)
  }
})

test('许可证与双语文档包含当前版本', () => {
  assert.match(read('LICENSE'), /^MIT License/)
  assert.match(read('LICENSE'), /Copyright \(c\) 2026 Bright9025/)
  const badgePaths = [
    'DeepSeek%20Harness-0.4.1--alpha.2-4f7cf7',
    'npm/v/@bright9025/dsh-agent-browser?logo=npm&color=cb3837',
    'License-MIT-22b394.svg',
    'Node-%E2%89%A520-339933',
    'Conventional%20Commits-1.0.0-%23FE5196',
    'dsh-plugin.org/badges/listed.svg',
  ]
  for (const relative of ['README.md', 'README.en.md']) {
    const text = read(relative)
    assert.match(text, /v1\.1\.6/)
    assert.match(text, /@bright9025\/dsh-agent-browser/)
    for (const badge of badgePaths) assert.ok(text.includes(badge), `${relative}: ${badge}`)
    assert.ok(!text.includes('img.shields.io/badge/Windows-'), `${relative}: Windows badge must stay removed`)
  }
})

test('Windows 窗口辅助脚本通过 PowerShell 语法解析', { skip: process.platform !== 'win32' }, () => {
  const target = path.join(root, 'src', 'window-helper.ps1').replaceAll("'", "''")
  const command = `$t=$null;$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${target}',[ref]$t,[ref]$e); if($e.Count){ $e | ForEach-Object { Write-Error $_.Message }; exit 1 }`
  const result = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
})

test('发布包统一放 release 目录且整个目录被 git 忽略', () => {
  const lines = read('.gitignore').split(/\r?\n/)
  assert.ok(lines.includes('release/'), '.gitignore must exclude the whole release/ directory')
  const rootEntries = fs.readdirSync(root)
  assert.deepEqual(rootEntries.filter(name => name.endsWith('.tgz')), [], 'no tarballs may live in the repository root')
  assert.match(read('README.md'), /npm pack --pack-destination release\/v1\.1\.6/)
  assert.match(read('README.en.md'), /npm pack --pack-destination release\/v1\.1\.6/)
})

test('发布说明模板要求标注当前适配的 DSH 版本与升级顺序', () => {
  const release = read('docs/RELEASE.md')
  assert.match(release, /适用 DSH 版本/)
  assert.match(release, /先升级 DSH.*再更新插件|先将 DeepSeek Harness 升级.*再把本插件更新/)
  assert.match(release, /0\.3\.0-rc\.3/)
  assert.match(release, /0\.3\.0-rc\.2/)
  assert.match(read('CONTRIBUTING.md'), /docs\/RELEASE\.md/)
})
