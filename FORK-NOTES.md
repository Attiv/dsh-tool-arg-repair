# 本地兼容性声明修复（2026-10-27）

恢复配置备份后，dsh 0.2.0-rc.2 的兼容性检查拒绝加载此插件，原因是
`@deepseek-ai/dsh-tools` 的 peer 范围仍为 `^0.1.2-rc.1`。

已在临时副本中，使用本机运行中的 dsh 0.2.0-rc.2 的真实依赖树执行
`node --test test.mjs`：41 项通过、0 项失败，包含真实 Cordis scope、
参数验证、注册/注销和跨 agent 清理测试。

仅将 peer 范围补为 `^0.1.2-rc.1 || 0.2.0-rc.2`，不修改插件实现或版本号，
不开放其它未验证的 0.2 版本，也不设置 `allow-version` 兼容性豁免。

本 profile 通过 `link:` 引用此目录；升级到其它 dsh 版本时应重新测试，
不能仅继续放宽版本范围。

# 官方桌面版 0.2.1-rc.5 重新测试（2026-11-01）

官方 App 升到 0.2.1-rc.5 后，兼容性检查以同一理由拒绝加载（peer 范围不含
`0.2.1-rc.5`）。按上面的规矩先在临时副本里重测：

- 依赖来源：npm 公开包，`@deepseek-ai/dsh-tools` / `dsh-scope` /
  `dsh-system-prompt` 均为 `0.2.1-rc.5`，`@deepseek-ai/cordis` `4.0.5`
  （与 `@deepseek-ai/dsh@0.2.1-rc.5` 的 `~4.0.5` 一致）。
- 结果：`node --test test.mjs` 41 项通过、0 项失败。
- 之后把 peer 范围补为 `^0.1.2-rc.1 || 0.2.0-rc.2 || 0.2.1-rc.5`，
  仍未修改插件实现、未升版本号、未使用 `allow-version` 豁免。

下次升到 0.2.1-rc.5 之外的版本（含 0.2.2-alpha）仍需重新跑测试再放宽。

# 官方桌面版 0.2.2-rc.1 重新测试并修实现（2026-11-11）

App 升到 0.2.2-rc.1 后，`plugin_manager list_bundles` 直接给出拒绝原因：
`incompatible-version`，requirements 为
`@deepseek-ai/dsh-tools: ^0.1.2-rc.1 || 0.2.0-rc.2 || 0.2.1-rc.5`。
插件注册表里也没有 `include:tool-arg-repair`，即 bundle 根本没加载。

按上述规矩先在临时副本里用真实依赖树重测：

- `@deepseek-ai/dsh-tools` / `dsh-scope` / `dsh-system-prompt` 均为
  `0.2.2-rc.1`，`@deepseek-ai/cordis` 为 `4.1.0`（与
  `@deepseek-ai/dsh@0.2.2-rc.1` 的 `~4.1.0` 一致），依赖取自 npm 公开包。
- `node --test test.mjs`：41 项通过、0 项失败。

但这次仅放宽 peer 不够。用真实 `ToolRuntime` 复现发现：0.2.x 把部分工具
（subagent 家族等）注册在 Agent 自己的 scope 里，`agent.ctx.tools.register`
对这些名字会抛 `tool "x" is already registered in this scope`。原实现未捕获，
异常从 `agent/created` 监听里冒出，Session 永远无法激活——插件一加载就炸会话。
修复：仅对 `already registered` 这类错误吞掉并保留上游定义，其余错误照常抛；
同名只警告一次。补了对应的真实注册表回归测试。

另确认一个 semver 细节：由于预发布版本规则，
`>=0.2.0-rc.2 <0.3.0` 和 `^0.2.0` 都**不**匹配 `0.2.2-rc.1`，
所以不能用一个宽范围一劳永逸，只能继续逐个补显式版本。本次补 `0.2.2-rc.1`。

同时清掉 `index.js` 里重复的 `output` 键（死代码，无语义变化），
版本升到 0.1.5（因为这次改了实现），并把兼容性说明一并提交。
下次升到 0.2.2-rc.1 之外的版本仍需重新跑测试再放宽。

