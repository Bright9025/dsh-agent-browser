# 发布说明规范

本插件精确适配特定版本的 DeepSeek Harness（DSH）。**每次升级插件版本时，GitHub Release 正文最顶部必须写出本版本适配的 DSH 版本与升级顺序**，避免尚未升级 DSH 的用户误更新插件后被 `engines.dsh` 兼容检查拒绝。

## 必须包含的顶部提示

```markdown
> **适用 DSH 版本：`0.4.1-alpha.2`**
>
> 请先将 DeepSeek Harness 升级到 `0.4.1-alpha.2`，再把本插件更新到 `1.1.6`。仍在使用 DSH `0.4.0-rc.2` 的用户请不要升级本插件，继续使用 `@bright9025/dsh-agent-browser@1.1.5`；否则插件会因 `engines.dsh` 不兼容而显示异常。
```

要求：

1. **第一行就写适用 DSH 版本**，使用与 `package.json` → `engines.dsh` 完全一致的版本字符串。
2. 明确升级顺序：**先升级 DSH，再更新插件**。
3. 写明尚未升级 DSH 的用户应停留的上一版插件号。
4. 若官方浏览器依赖或 DSH 升级指南有变化，在“修复 / 更新”中说明是否只更新版本锁定，还是也适配了运行逻辑。
5. 发布前运行 `npm test`，用正式 `release/v<版本>/` tgz 在目标 DSH 版本 profile 安装到 `applied` 并实际调用一次；不要仅凭版本号修改就发布。
6. 同时把 GitHub Release 顶部兼容提示与 `release/v<版本>/` 内的附件一起核对。

## 版本对应关系

| 插件版本 | 适用 DSH | 说明 |
| --- | --- | --- |
| `1.1.6` | `0.4.1-alpha.2` | 当前版本；官方浏览器包与 DSH 版本精确锁定 |
| `1.1.5` | `0.4.0-rc.2` | 仍在该 DSH 版本的用户继续使用；不要安装到 `0.4.1-alpha.2` |
| `1.1.4` | `0.4.0-rc.1` | 更旧的 DSH 用户继续使用；不要安装到更新版本 |
| `1.1.3` | `0.3.0-rc.3` | 更旧的 DSH 用户继续使用；不要安装到更新版本 |
| `1.1.2` 及更早 | `0.3.0-rc.2` | 更旧的 DSH 用户继续使用；不要安装到更新版本 |

DSH 发布新版本后：先查 npm 上对应版本的 `dsh-browser-use`、`dsh-experimental-browser-use-playwright-mcp`、`dsh-experimental-browser-use-runtime`，比较升级指南与官方源码；只更新硬版本门与依赖后仍须完成本机实测。
