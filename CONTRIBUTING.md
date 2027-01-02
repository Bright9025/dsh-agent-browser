# 贡献指南 / Contributing to DSH Agent Browser

感谢你愿意改进 DSH Agent Browser。Bug 报告、文档修订、测试补充和代码提交都欢迎。

> English speakers: the commands and PR checklist below apply to everyone. Feel free to open an issue or PR in English.

## 开始之前

1. 先阅读 [README.md](./README.md) 和 [English README](./README.en.md)，确认当前功能、目标 DSH 版本与已知边界。
2. 搜索现有 [Issues](https://github.com/Bright9025/dsh-agent-browser/issues)，避免重复报告。
3. 较大的功能或架构改动请先开 Issue 讨论，不要直接提交难以评审的大 PR。
4. **不要提交个人数据或凭据**：账号、密码、验证码、Cookie、浏览器用户目录、真实工作区路径、`.npmrc`、访问令牌、探针截图/日志都不要进 Issue 或仓库。

## 开发环境

- DeepSeek Harness（DSH）Desktop **`0.4.1-alpha.2`**
- Windows 10 / 11（验证“自动窗口”的显示与隐藏需要）
- 系统安装 Google Chrome（默认使用标准安装路径）
- Node.js ≥ 20（仅运行测试，无需安装依赖或构建）

```bash
git clone https://github.com/Bright9025/dsh-agent-browser.git
cd dsh-agent-browser
npm test
```

测试是纯静态/语法检查，直接使用 Node 内置模块，不需要 `npm install`。在 DSH 中进行集成测试时，先建 `release/v<版本>/`，再用 `npm pack --pack-destination release/v<版本>` 生成 tgz，并从该目录的 tarball 安装到测试 profile；不要与旧的 `@local/browser-pack` 同时启用，它们会争用同一个浏览器提供方位。

## 修改后如何验证

1. 运行 `npm test`，确认元数据、三处名字、测试与语法全部通过。
2. 运行 `npm pack --dry-run`，核对包内只有运行时文件、说明与许可证；不含测试、贡献指南、缓存或本地 tgz。
3. 重装本地 tarball 到测试 profile；确认新的 Host 行 `agent-browser` 已激活、旧包已卸载。
4. 打开真实 DSH 插件页，检查“偏好设置 → 浏览器窗口”三档：自动 / 无头 / 可见。切换后确认选中状态、说明文字和 profile 保存值都更新，最后恢复为“自动”。
5. 新建会话验证浏览器工具；在自动模式下按 README 的“显示窗口 → 写入表单/localStorage/Cookie → 隐藏 → 再读取”流程确认状态保持。
6. 另建无头与可见模式会话，确认窗口固定行为符合预期；两个自动会话并存时只移动被请求的那个窗口。
7. 结束后确认没有残留 Chrome / MCP 进程、没有工作区 `.playwright-mcp` 探针文件、临时服务器端口已释放。

## 代码约定

- Host 在 `src/index.js`，Client 在 `src/client.js`，Windows 辅助脚本在 `src/window-helper.ps1`；无构建步骤。
- Client 是单个浏览器模块，loader id 必须是 `@bright9025/dsh-agent-browser`，与 `package.json` 的 `name`、`cordis.patch.yml` 的 `name` 一致；不要 `require` 其他 DSH Client 包，React 由宿主模块表提供。
- 可见界面文案放在 `src/client.js` 的 `MESSAGES` 中，中英同步；样式只引用宿主 `--dsw-alias-*` 主题变量，不写死颜色。偏好控件必须保留 `role="radiogroup"`、`role="radio"`、`aria-checked`、键盘与保存反馈。
- Host 的浏览器偏好字段 `headless` 是 volatile；新增偏好时同步更新 Config schema、`configForms.get('agent-browser')` 的字段、README 和测试。
- 浏览器提供方是独占的，不要并行挂载第二个；保持官方 runtime 的按会话作用域与工具所有权校验。
- `window-helper.ps1` 不得扩大窗口匹配范围：只能操作命令行含本会话唯一标记的 MCP 后代浏览器，不得枚举或移动日常 Chrome 或其他会话窗口。
- 官方浏览器依赖精确锁定到同一 DSH 版本；升级前先读 `@deepseek-ai/dsh-experimental-browser-use-runtime` 的新源码与 DSH 升级指南，不要只改版本号。
- 不新增运行时依赖；确需新增时先开 Issue 说明理由、体积与许可证。

## 分支与提交

- 从 `main` 拉出功能分支：`feat/your-feature` 或 `fix/your-bug`。
- 一个提交只做一件事，使用 [约定式提交](https://www.conventionalcommits.org/zh-hans/v1.0.0/)，描述用中文动词开头，不超过 40 字：

```text
feat: 增加按会话窗口模式
fix(client): 修复只读配置下缺少提示
docs: 更新 npm 安装说明
test: 覆盖三处包名一致性
```

- 不要提交 `node_modules/`、`release/` 整个目录、`*.tgz`、日志、快照、临时脚本或真实浏览器数据。用来发 GitHub Release 的打包文件统一放 `release/v<版本>/`，该目录在 `.gitignore` 中整体排除，只作为 Release 附件上传。
- 提交前同步 `main`，解决冲突后再发起 PR；已推送的历史不擅自改写。

## Pull Request 检查清单

- [ ] 已关联对应 Issue（如有）
- [ ] `npm test` 全部通过
- [ ] `npm pack --dry-run` 内容正确，没有额外文件
- [ ] 在 DSH `0.4.1-alpha.2` 上验证了受影响的三档偏好与自动窗口流程（若涉及运行行为）
- [ ] 中英文 README、DETAIL 与实际行为同步
- [ ] 升级版本的 GitHub Release 正文最顶部写明当前适配的 DSH 版本、先升级 DSH 再更新插件的顺序，以及旧 DSH 用户应停留的上一版插件号（模板见 [`docs/RELEASE.md`](./docs/RELEASE.md)）
- [ ] 没有个人数据、凭据、日志、构建产物或探针快照
- [ ] 改动聚焦，提交信息符合约定式提交

## 发布说明

插件精确依赖 DSH 版本。每次发布（尤其是适配新 DSH 的升级版本）都必须按 [`docs/RELEASE.md`](./docs/RELEASE.md) 在 GitHub Release 正文第一段列出“适用 DSH 版本”和升级顺序。示例：`1.1.6` 只适用于 DSH `0.4.1-alpha.2`，仍在使用 `0.4.0-rc.2` 的用户必须留在 `1.1.5`；先升级 DSH，再更新插件。不要让未升级 DSH 的用户误更插件。

## 许可证

提交代码即表示你同意以本项目的 [MIT License](./LICENSE) 授权你的贡献。修改自 DeepSeek Harness 官方 MIT 许可 runtime 的部分保留来源说明。

## 联系方式

- Bug / 功能建议：GitHub Issues
- 安全问题：请通过 GitHub 私下联系维护者，不要在公开 Issue 中贴出利用细节
