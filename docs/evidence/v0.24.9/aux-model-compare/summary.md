# 辅助模型对照（0.4.0-rc.1，virtual / 零真实额度消耗）

独立于插件功能改动与发布门禁：不改桌面或官方实现，不并入插件功能改动，不发布 npm。

## 条件
- 干净官方宿主 @deepseek-ai/dsh@0.4.0-rc.1；DSH_HOME=D:\dsh-lab；固定端口 3082；每轮唯一临时 profile `ms0249aux-*`（用后清理）；仅本地虚拟端点 127.0.0.1 与假凭据 sk-probe。
- 本对照在固定 3082 上重跑并重生成 aux-A.json / aux-B.json 与 probe-aux-*.jsonl：报告记录 `webPort=3082`、`listeningStatus=401`（启动前端口空闲、启动后 3082 实际响应）。
- Auto 权限预设 + ptc agent preset；主模型 `probe/probe-main`；共用辅助模型 `auxiliary-model.config.model = probe/probe-aux`（与主模型名不同）。
- 同一个未豁免的安全无副作用工具：run_code 内嵌套 `tools.read` 读取 example.txt（内容 `MATCH-AUX-0249 verified`）；model-switch `autoReviewSkipReadOnly=false`，read 不在豁免名单，进入官方 auto review。
- 审查请求按 system 提示（`REVIEW_POLICY`）与 purpose 识别，不按模型名识别。
- 虚拟端点对审查请求返回 `{"risk":"low","decision":"allow"}`；停止对照轮返回 HTTP 502。
- 两轮：round1 = `agents.create` + preset mount 后 `permissionPresets.set(session,'auto')`（模拟新建 agent 自动预设，脚本模拟而非真实 MCP）；round2 = 先切到 workspace-write 再显式 set auto。

## 结果（探针日志：probe-aux-A.jsonl / probe-aux-B.jsonl；完整报告：aux-A.json / aux-B.json）

| 变体 | 任务级配置 | 轮次 | 审查请求模型 | 结果 |
|---|---|---|---|---|
| A | 无（官方默认） | round1 | probe-main | allow → read 执行，返回 MATCH-AUX-0249 |
| A | 无（官方默认） | round2 | probe-main | allow → read 执行 |
| A | 无（官方默认） | round3 控制 502 | probe-main | 被拒，未执行（matches=0） |
| B | auxiliary-model-auto-review.config.model=auxiliary | round1 | probe-aux | allow → read 执行 |
| B | 同上 | round2 | probe-aux | allow → read 执行 |
| B | 同上 | round3 控制 502 | probe-aux | 被拒，未执行（matches=0） |

## 结论
- 官方默认（A，无任务级偏好）下，auto review 使用主模型（primary），不是共用辅助模型：审查请求 model=probe-main。
- 将 `auxiliary-model-auto-review.config.model` 设为 `auxiliary`（B）后，审查请求改用共用辅助模型：model=probe-aux。
- 结论仅在 0.4.0-rc.1 + Auto + PTC + 上述虚拟条件成立；脚本模拟（agents.create / permissionPresets.set），非真实 MCP。
