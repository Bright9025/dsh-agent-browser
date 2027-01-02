<div align="center">

# 🤖 DSH Agent Browser

[English](https://github.com/Bright9025/dsh-agent-browser/blob/main/README.en.md) | [简体中文](https://github.com/Bright9025/dsh-agent-browser/blob/main/README.md)

为 **DeepSeek Harness（DSH）** 的每个会话提供一个隔离的 Playwright 浏览器；需要你登录时，智能体可以把**同一个浏览器窗口**交给你，完成后再隐藏继续。

[![DeepSeek Harness 0.4.1-alpha.2](https://img.shields.io/badge/DeepSeek%20Harness-0.4.1--alpha.2-4f7cf7)](https://github.com/deepseek-ai/deepseek-harness)
[![npm](https://img.shields.io/npm/v/@bright9025/dsh-agent-browser?logo=npm&color=cb3837)](https://www.npmjs.com/package/@bright9025/dsh-agent-browser)
[![License: MIT](https://img.shields.io/badge/License-MIT-22b394.svg)](https://github.com/Bright9025/dsh-agent-browser/blob/main/LICENSE)

[![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-%23FE5196?logo=conventionalcommits&logoColor=white)](https://conventionalcommits.org)
[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/bright9025/dsh-agent-browser)

> 当前版本：**v1.1.6** · [GitHub Releases](https://github.com/Bright9025/dsh-agent-browser/releases) · npm：`@bright9025/dsh-agent-browser`

</div>

## ✨ 功能特点

- 🤖 **智能体自主浏览** – 每个新会话启动自己独立的 Chromium，通过 Playwright MCP 导航、点击、输入、填表、截图、读取动态页面。
- 🪟 **三种窗口模式** – 插件详情页选择 **自动 / 无头 / 可见**；默认自动，不遮挡桌面，真正需要你时才出现。
- 🔐 **自动登录交接** – 遇到必须由人完成的登录、验证码、扫码或支付确认，模型调用 `browser_window(show)` 把正在使用的窗口调到前台。
- 🍪 **状态原样保留** – 显示和隐藏的是同一个浏览器进程、同一个标签页；Cookie、localStorage、输入内容和已登录会话都不会丢。
- 🎛️ **原生偏好设置** – 在 DSH 的插件详情页内直接切换，样式跟随宿主主题，中英双语、键盘可操作、保存失败有提示。
- 🧩 **完整浏览器工具** – 沿用上游 24 个 `mcp__playwright-mcp__browser_*` 工具，另加一个轻量的 `browser_window` 窗口控制工具。
- 🛡️ **会话隔离** – 不读取官方右侧栏浏览器，也不接管你的日常 Chrome；窗口控制只匹配当前会话自己的浏览器进程。
- ⚡ **无需构建** – Host、Client 与窗口辅助脚本都是可直接运行的源码；只依赖 DSH `0.4.1-alpha.2` 对应的官方浏览器包。

## 🧭 架构

| 部分 | 文件 | 职责 |
| --- | --- | --- |
| Host | `src/index.js` | 占用浏览器提供方位，为每个活动会话挂载独立的 Playwright MCP；按窗口偏好启动 Chromium；注册 `browser_window` |
| Client | `src/client.js` | 注册 `plugins.bundle.config`，在插件详情页渲染“偏好设置 → 浏览器窗口”三档选择条 |
| 窗口辅助 | `src/window-helper.ps1` | 只在调用 `browser_window` 时运行；按会话唯一标记定位本次 Chromium 主窗口，移动到屏幕内/外或查询状态 |
| 组合补丁 | `cordis.patch.yml` | 插入官方浏览器注册表与本插件行，默认 `headless: auto` |

- Host 基于官方实验包 `@deepseek-ai/dsh-experimental-browser-use-runtime@0.4.1-alpha.2` 的会话级实现扩展而来（MIT，见文件头注释）。
- **自动模式不是真正的 headless**：它启动有界面的 Chromium，但默认放在屏幕外；仍是 headed 进程，任务栏可能保留图标。完全不需要人工接管时请选择“无头”。
- 自动模式使用每会话独立的临时 `--config`；无头和可见模式沿用官方提供方的启动参数。

## 📁 项目结构

```text
dsh-agent-browser/
├── src/
│   ├── index.js              # Host：会话级 Playwright MCP 生命周期、自动窗口、browser_window 工具
│   ├── client.js             # Client：插件详情页的三档窗口偏好设置
│   └── window-helper.ps1     # Windows：定位并显隐当前会话自己的 Chromium 窗口
├── test/
│   └── plugin.test.js        # 元数据、三处名字、界面契约、源码语法与隐私静态检查
├── locale/
│   ├── zh.json               # 插件标题、简介、详情文档入口（中文）
│   └── en.json               # 英文元数据
├── docs/
│   ├── DETAIL.zh.md          # 插件页顶部简短说明（中文）
│   └── DETAIL.md             # 英文简短说明
├── cordis.patch.yml          # 插入 browser-use 与本插件行（id: agent-browser）
├── icon.svg                  # 插件图标
├── package.json              # npm 发布与 DSH bundle / Client 清单
├── LICENSE                   # MIT
├── CONTRIBUTING.md           # 贡献指南
├── README.md                 # 本文件
├── README.en.md              # English README
└── release/                  # 本地发布包（按 v<版本>/ 存放，整个目录被 .gitignore 排除，不进 Git）
```

## 🚀 快速开始

### 环境要求

- **DSH Desktop `0.4.1-alpha.2`**（当前精确适配并验证的版本）
- **Windows 10 / 11**：仅“自动”模式的窗口显隐依赖 Windows PowerShell 与 `user32.dll`
- 系统已安装 Google Chrome；默认路径 `C:\Program Files\Google\Chrome\Application\chrome.exe`，不同则修改配置
- 使用和安装插件不需要单独安装 Node.js；仅开发与测试需要 Node.js ≥ 20

### 方式一：从 npm 安装（推荐）

```bash
dsh plugin --profile <profile> add @bright9025/dsh-agent-browser
```

也可以在 DSH 对话里直接说：

> 安装 npm 包 `@bright9025/dsh-agent-browser`

安装后在 DSH 的 **插件 → 已安装** 中确认“智能体浏览器”已启用，并**新开一个会话**使用。旧会话不会被新提供方接管。

### 方式二：从源码构建安装包

本插件依赖官方浏览器包，推荐把源码打成 tgz 再安装到 profile：

```bash
git clone https://github.com/Bright9025/dsh-agent-browser.git
cd dsh-agent-browser
mkdir -p release/v1.1.6
npm pack --pack-destination release/v1.1.6
```

然后把生成的 `release/v1.1.6/bright9025-dsh-agent-browser-1.1.6.tgz` 安装为 DSH bundle。发布包统一放在仓库根目录的 `release/v<版本>/`，**整个 `release/` 被 `.gitignore` 排除、不进 Git**，只作为 GitHub Release 附件上传。不要同时在 profile 中保留旧的本地 `@local/browser-pack`，两者注册同一个浏览器提供方会冲突。

### 安装后检查

1. 打开 **插件 → 已安装 → 智能体浏览器**，说明下方出现 **偏好设置 → 浏览器窗口**，默认选中 **自动**。
2. 新建会话，询问智能体可用工具：应能看到 24 个 `mcp__playwright-mcp__browser_*` 与一个 `browser_window`。
3. 让智能体打开一个测试页面；自动模式下不应有窗口挡在桌面上。
4. 说“把浏览器窗口显示出来，我来登录”：窗口出现在屏幕中央且保持原页面；说“隐藏窗口”后应回到后台。

## 🧭 使用

### 自动模式下的一次登录交接

1. 智能体用自己的隔离浏览器导航并操作；窗口平时在屏幕外。
2. 发现需要你本人完成登录、短信/邮箱验证码、人机验证或支付确认时，智能体告诉你需要做什么，并调用 `browser_window({action:"show"})`。
3. 同一个 Chrome 窗口出现在桌面中央并尝试激活。你直接在里面输入账号、验证码或扫码，**不需要把密码发给模型**。
4. 完成后告诉智能体；它继续使用原来的浏览器工具。页面、输入内容、Cookie、localStorage 都保留。
5. 不再需要显示时调用 `browser_window({action:"hide"})`，后台继续工作；也可用 `status` 查询当前在屏幕内还是屏幕外。

你也可以主动说“把浏览器窗口调出来”或“把窗口收回去”。`browser_window` 只控制当前会话自己打开的窗口，不导航、不点击，也不操作右侧栏或日常 Chrome。

### 三种窗口模式

| 模式 | 配置值 | 平时可见 | 模型可显隐 | 适合 |
| --- | --- | --- | --- | --- |
| **自动（默认）** | `auto` | 否，在屏幕外运行 | 是：`show` / `hide` / `status` | 日常使用；遇到登录等人工步骤再交给你 |
| 无头 | `true` | 否，真正的 headless Chromium | 否，调用会说明当前模式固定 | 完全无人值守的自动化 |
| 可见 | `false` | 是，启动即显示独立 Chrome 窗口 | 否，始终可见 | 调试、旁观每一步 |

### 插件页偏好设置

- 位置：DSH **插件 → 已安装 → 智能体浏览器 → 偏好设置**。
- 控件：“浏览器窗口”一行，三档胶囊选择条；点击或方向键 / Home / End 切换。
- 保存：写入本插件 Host 行的 `headless` 字段，经 DSH `configForms` 持久化到 profile 的用户配置层。
- 生效范围：**新会话**按新设置启动；已开始的会话保持启动时的模式，不会被关闭或重启。
- 说明文字会随选择变化；保存中、未保存、只读 profile 都有对应提示。

## ⚙️ 配置说明

`cordis.patch.yml` 默认配置：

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

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `headless` | `auto` | `auto` 自动交给你登录；`true` 无头；`false` 始终可见。标记为 volatile，可在插件页修改；手动改 YAML 后新会话生效 |
| `executablePath` | 系统 Chrome 路径 | 启动的 Chromium 可执行文件；路径不存在会导致会话初始化失败。换机器后按实际安装位置修改，或删除该行让 Playwright 自行发现 |
| `toolCallTimeoutMs` | 未设置 | 可选，单次 MCP 工具调用超时毫秒数 |

- 行 id 固定为 `agent-browser`；用户层覆盖时请保留完整 config。
- 不支持原官方提供方的 `mode: attach` 已有调试端点；本插件只实现每会话独立启动。

## 🔐 实现与安全

### 会话与浏览器所有权

- `@deepseek-ai/dsh-browser-use` 是独占注册表；同一时间只能启用一个浏览器提供方。不要同时启用 Chrome DevTools、Stagehand 等其他提供方。
- Host 使用官方 runtime 的 `SessionResources`，为每个活动 Agent 在独立作用域中启动 `@playwright/mcp@0.0.80` stdio 服务，工具名仍为 `mcp__playwright-mcp__<tool>`。
- 会话销毁、插件卸载或 DSH 重启会关闭该会话的 MCP 与浏览器；对话历史不会保存 Cookie 或页面。跨轮次保留的是同一活动会话内的状态。

### 自动窗口边界

- 每个自动会话启动时生成随机标记，只出现在本会话 MCP 服务器的 `--config` 命令行里；辅助脚本只枚举命令行含该标记的 MCP 后代 Chromium 进程，再按窗口所属 PID 选择主窗口。
- 不会移动或读取你的日常 Chrome、其他 DSH 会话或其他应用的窗口。
- 没有常驻后台服务，不监听端口，不向网页注入脚本或授予 Node/Electron 能力。
- 自动模式临时配置放在 `%TEMP%\DSH\browser-pack\`，只含隔离浏览器启动参数，不含账号或 Cookie；会话释放时删除。
- 页面内容是不可信输入；登录时请核对窗口中的域名、地址栏与证书。密码和验证码由你本人输入。

### 与官方能力的关系

| 能力 | 区别 |
| --- | --- |
| 官方右侧栏浏览器 | 给人边聊边看页面，不注册模型工具；本插件不启用、不驱动、不读取它。模型自己的隔离浏览器显示出来时是独立 Chrome 窗口，不是右侧栏标签 |
| 官方 CUA | 通用桌面 GUI 控制，操作可见窗口；本插件是 DOM 级 Playwright 自动化，适合可重复网页流程。两者可并存 |
| 连接器里的自定义 MCP | profile 级共享一台服务器；本插件按会话隔离、各自持有浏览器 |
| `web_search` / `web_fetch` | 只读检索；不能代替点击、填表、登录、截图与动态页面交互 |

## 🧪 开发与测试

```bash
npm test
npm pack --dry-run
```

`npm test` 使用 Node 内置测试运行器，无需安装依赖或构建。覆盖：npm 元数据一致性、Host/Client/locale/图标导出文件存在、三处包名一致、补丁不覆盖右侧栏、三档偏好设置契约、只读主题变量、自动窗口工具与进程隔离标记、Node 与 PowerShell 语法、许可证和双语文档版本、源码无私钥或个人绝对路径。

发布前手动验证建议：

1. 把当前版本打成 tgz，安装到测试 profile；确认旧 `@local/browser-pack` 已移除。
2. 在真实 DSH 插件页查看偏好卡片；依次切换三档，确认选中状态、说明文字与 profile 保存值。
3. 自动模式新会话打开测试页 → 等 12 秒仍隐藏 → `show` → 写入表单/localStorage/Cookie → `hide` → 再读取，三项保持。
4. 无头与可见模式分别确认 `browser_window` 返回模式固定说明，浏览器工具仍可用。
5. 同时开启两个自动会话，确认只移动被请求会话的窗口；关闭后无残留 MCP/Chrome 进程。

## ⚠️ 已知限制

- **实验基础**：依赖 DSH 官方实验性浏览器包并精确锁定 `0.4.1-alpha.2`；DSH 升级后必须对照新版 runtime 与 Client API 适配，不能只改版本号。
- **Windows 自动窗口**：自动模式的窗口显隐只支持 Windows；其他系统请使用无头或可见模式。
- **自动不是无头**：屏幕外仍是 headed Chromium，资源占用高于真正 headless，任务栏可能保留图标。
- **需要模型主动调用**：插件不检测登录页，也没有强制弹窗规则；是否 `show` 由模型依据工具说明和用户请求决定。如果模型没有主动显示，直接要求“显示浏览器窗口”。
- **模式在会话启动时固定**：偏好更改只影响新会话；已有会话保持原浏览器与窗口模式。
- **前台激活受系统控制**：`show` 会恢复并把窗口移到屏幕中央；若 Windows 拒绝置前，窗口仍在桌面上，可从任务栏点开。
- **上游工具限制**：仅支持 Chromium；只读工具 schema 跟随固定上游版本，不承诺跨版本稳定。启动失败或取消会拒绝该会话初始化，断开的 MCP 不自动重试。
- **未做真实第三方账号登录自动化测试**：状态保持用本地探针页的输入、localStorage、Cookie 实测；不同网站的验证码、扫码、单点登录或风控策略由其自身决定。

## 🤝 贡献

欢迎提交 Issue 或 Pull Request。发现重复报告前先搜索 [Issues](https://github.com/Bright9025/dsh-agent-browser/issues)；较大改动请先开 Issue。请先阅读 [CONTRIBUTING.md](https://github.com/Bright9025/dsh-agent-browser/blob/main/CONTRIBUTING.md)。

## 📄 许可证

本项目采用 [MIT License](https://github.com/Bright9025/dsh-agent-browser/blob/main/LICENSE) 开源。Host 生命周期部分改编自 DeepSeek Harness 官方 MIT 许可的实验 runtime，详见源码文件头说明。

## 📧 联系方式

- Bug / 功能建议：[GitHub Issues](https://github.com/Bright9025/dsh-agent-browser/issues)
- 安全问题：请通过 GitHub 私下联系维护者，不要在公开 Issue 中贴出利用细节或真实账号凭据
