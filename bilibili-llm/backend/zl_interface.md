# zl_interface.md - 接口变更记录（追加写入，禁止覆盖）

统一响应格式：`{ "code": 0, "msg": "提示信息", "data": {...} }`，code=0 成功，非 0 失败。
服务地址：http://localhost:8532

---

2026-12-05 | 首批接口（6 个） | 修改时间：2026-12-05

## 1. 健康检查

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_hello |
| HTTP 方法 | GET |
| 请求参数 | 无 |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": "哔哩哔哩 AI 助手后端运行中" }` |

## 2. AI 对话（核心）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/ai/chat |
| HTTP 方法 | POST |
| 请求头 | Content-Type: application/json |
| 请求参数 | `{ "sessionId": 1, "content": "你好小哔" }`（content 非空字符串） |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "reply": "你好呀！我是**小哔**…", "contextCount": 4, "summaryUpdated": false, "budgetTokens": 92 } }` |
| 说明 | 后端从 .env 读取密钥转发硅基流动 /chat/completions；每轮自动携带「system 提示词 + 会话摘要 + 最近原文」；历史超 3000 Token 时将早期消息压缩为摘要写入 zl_session.zl_summary 并置 summaryUpdated=true；用户与助手消息均落库 zl_message；终端打印请求体与模型返回留证。错误码：4001 参数缺失 / 4002 会话不存在 / 5001 大模型调用失败 |

## 3. 会话列表

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions |
| HTTP 方法 | GET |
| 请求参数 | 无 |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": [ { "zl_id": 1, "zl_title": "弹幕礼仪怎么学", "zl_summary": null, "zl_created_at": "2026-12-05T06:35:54.000Z", "zl_updated_at": "..." } ] }` |

## 4. 新建会话

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions |
| HTTP 方法 | POST |
| 请求参数 | `{}` 或 `{ "title": "自定义标题" }`（可选） |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "zl_id": 9, "zl_title": "新会话" } }` |

## 5. 重命名会话

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions/:id |
| HTTP 方法 | PUT |
| 请求参数 | `{ "title": "新标题" }` |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": null }` |

## 6. 删除会话（级联删除消息）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions/:id |
| HTTP 方法 | DELETE |
| 请求参数 | 路径参数 id |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": null }` |

## 7. 会话历史消息回放

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions/:id/messages |
| HTTP 方法 | GET |
| 请求参数 | 路径参数 id |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": [ { "zl_id": 1, "zl_role": "user", "zl_content": "B站发弹幕有什么礼仪需要注意？", "zl_created_at": "..." } ] }` |

---

2026-12-05 | 第二批接口（新增 2 个 + 修改 1 个） | 修改时间：2026-12-05

## 8. AI 对话·流式输出（SSE，新增）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/ai/chat/stream |
| HTTP 方法 | POST |
| 请求头 | Content-Type: application/json |
| 请求参数 | `{ "sessionId": 1, "content": "你好小哔" }`（与非流式一致） |
| 响应格式 | `Content-Type: text/event-stream; charset=utf-8`，事件均为 `data: {...}\n\n`：<br>① 增量帧 `{ "delta": "你" }`（模型逐字输出，前端逐字渲染）<br>② 结束帧 `{ "done": true, "usage": { "prompt_tokens": 251, "completion_tokens": 192, "total_tokens": 443 }, "totalTokens": 258, "summaryUpdated": false, "budgetTokens": 86, "stopped": false }`<br>③ 错误帧 `{ "error": true, "msg": "..." }` |
| 说明 | 升级 SSE 前先完成会话校验/落库/上下文组装（失败返回普通 JSON 错误）；后端以 `stream:true, stream_options:{include_usage:true}` 调用硅基流动并逐 delta 转发；结束后助手消息落库，totalTokens 为该会话 zl_message.zl_tokens 求和；客户端中途断开（close 事件）时保存已生成部分并置 stopped=true。实测响应示例：`data: {"delta":"你好"}\n\n` … `data: {"done":true,"usage":{"prompt_tokens":251,"completion_tokens":192,"total_tokens":443},"totalTokens":"258",...}` |

## 9. 会话导出（新增）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions/:id/export |
| HTTP 方法 | GET |
| 请求参数 | 路径参数 id |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "title": "弹幕礼仪怎么学", "content": "会话标题：弹幕礼仪怎么学\n导出时间：2026/12/5 15:25:43\n消息数量：4 条\n累计 Token：258\n========================================\n\n【用户】 2026/12/5 14:35:54\nB站发弹幕有什么礼仪需要注意？\n\n【小哔】 ...\n" } }` |
| 说明 | 前端将 data.content 以 Blob 触发浏览器下载为「标题.txt」；错误码：4001 参数缺失 / 4002 会话不存在 / 5007 导出失败 |

## 10. AI 对话·非流式（修改：/api/ai/chat 响应增加用量字段）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/ai/chat |
| HTTP 方法 | POST |
| 请求参数 | 不变：`{ "sessionId": 1, "content": "你好小哔" }` |
| 响应示例（修改后） | `{ "code": 0, "msg": "ok", "data": { "reply": "...", "usage": { "prompt_tokens": 251, "completion_tokens": 192, "total_tokens": 443 }, "totalTokens": 258, "contextCount": 4, "summaryUpdated": false, "budgetTokens": 92 } }` |
| 说明 | 新增 usage（硅基流动返回的真实 Token 用量，缺失时回退估算值）与 totalTokens（会话累计）；助手消息落库的 zl_tokens 优先取 usage.completion_tokens；新增 60 秒请求超时控制（AbortSignal.timeout），超时返回 `{ "code": 5002, "msg": "大模型请求超时（60 秒）..." }`；错误码：4001 / 4002 / 5001 / 5002 |

2026-12-05 | 移除接口 1 个 | 修改时间：2026-12-05

## 11. 会话导出（已移除，接口下线）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/zl_sessions/:id/export |
| HTTP 方法 | GET |
| 状态 | 已下线：应用户要求取消会话导出功能，路由与控制器（zlExport）已从 routes/zl_session.js 与 controllers/zl_sessionController.js 中移除，前端导出按钮（⤓）同步删除 |

2026-12-05 | 第三批接口（新增 1 个：语音识别） | 修改时间：2026-12-05

## 12. 语音识别·录音转文字（新增，自选扩展：录音和语音识别）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/ai/asr |
| HTTP 方法 | POST |
| 请求格式 | multipart/form-data，字段 `file` = 录音文件（audio/wav、audio/webm、audio/ogg、audio/mp4 等，上限 10MB） |
| 请求示例 | 前端 MediaRecorder 录音生成 Blob 后 `fd.append('file', blob, 'voice.webm')` 上传 |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "text": "问B站大会员有什么权益？" } }` |
| 说明 | 后端用 multer 内存存储接收音频，再以 Node 内置 FormData/Blob 转发硅基流动 `POST /audio/transcriptions`（模型 FunAudioLLM/SenseVoiceSmall，.env 可用 LLM_ASR_MODEL 覆盖），返回识别文本；前端将文本填入输入框并自动发送给 AI。错误码：4003 未收到文件 / 5002 超时 / 5003 识别失败。实测：SAPI 合成中文 wav → 识别"问B站大会员有什么权益？"；浏览器真实录音端到端通过 |

2026-12-05 | 接口 12 补充说明 | 修改时间：2026-12-05

> 前端录音格式调整：原 MediaRecorder 产生的 webm/opus 被语音识别服务解码不完整（识别成"Yeah."），已改为 Web Audio API 直接采集 PCM 并在前端合成 16kHz 单声道 16-bit WAV 上传（字段仍为 file，文件名 voice.wav，Content-Type audio/wav）。实测 SAPI 合成中文 WAV 识别准确；静音返回 { text: "" }，前端给出可见提示。

2026-12-05 | 第四批接口（新增 1 个：图像识别） | 修改时间：2026-12-05

## 13. 图像识别·图片找同款（新增，自选扩展：图像识别）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/ai/vision |
| HTTP 方法 | POST |
| 请求格式 | multipart/form-data，字段 `file` = 图片文件（jpg/png/gif/webp，上限 10MB），可选字段 `sessionId` |
| 请求示例 | 前端 `fd.append('file', file); fd.append('sessionId', id)` |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "reply": "**识别结果**：动画《凡人修仙传》...\\n**可能出处**：...\\n**去B站搜同款**：\\n- 凡人修仙传 慕兰之战\\n- ...", "usage": { "prompt_tokens": 312, "completion_tokens": 107, "total_tokens": 419 } } }` |
| 说明 | 图片转 base64 dataURL 后转发硅基流动 chat/completions（视觉模型 Qwen/Qwen3-VL-8B-Instruct，.env 可用 LLM_VLM_MODEL 覆盖）；模型按约定输出「识别结果/可能出处/去B站搜同款」结构，关键词为纯文本，由前端 encodeURIComponent 生成 search.bilibili.com 搜索链接（避免模型自行编码出错）；传 sessionId 时用户消息以「[图片识别请求]」占位落库、识别结果落库，支持会话回放。错误码：4003 未收到文件 / 5002 超时 / 5004 识别失败。实测：hot1.jpg → 正确识别《凡人修仙传》并生成可点击搜索链接；浏览器端到端上传通过 |
