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

---

2026-12-07 | 三级项目业务接口（前台公开 + 登录注册 + 后台鉴权增删改查 + 统计）

统一响应格式不变：`{ "code": 0, "msg": "提示信息", "data": {...} }`；后台接口需在请求头携带 `Authorization: Bearer <token>`，未登录返回 401。

## 14. 视频列表（前台公开）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/videos |
| HTTP 方法 | GET |
| 请求参数 | `page`（页码，默认1）、`size`（每页条数，默认10）、`category`（分类编号，可选）、`kw`（标题关键词，可选） |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "total": 10, "page": 1, "size": 10, "list": [ { "zl_id": 1, "zl_title": "...", "zl_cover": "...", "zl_up_name": "...", "zl_category_id": 2, "zl_category_name": "番剧", "zl_play_count": 1205000, "zl_danmaku_count": 8600, "zl_like_count": 52000, "zl_duration": "21:31" } ] } }` |

## 15. 视频详情（前台公开，URL 传参取 id）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/videos/:id |
| HTTP 方法 | GET |
| 请求参数 | 路径参数 `id`（视频编号） |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "video": { ...含 zl_desc 简介... }, "comments": [ { "zl_id":1, "zl_user_name":"弹幕小能手", "zl_content":"...", "zl_like_count":326 } ], "related": [ { "zl_id":7, "zl_title":"...", "zl_cover":"...", "zl_up_name":"..." } ] } }` |

## 16. 关键词搜索（前台公开）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/search |
| HTTP 方法 | GET |
| 请求参数 | `kw`（关键词，必填）、`page`、`size`；匹配标题或 UP 主名称 |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "total": 2, "page": 1, "size": 10, "kw": "修仙", "list": [ ... ] } }` |

## 17. 分类列表（前台公开）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/categories |
| HTTP 方法 | GET |
| 请求参数 | 无 |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": [ { "zl_id": 1, "zl_name": "动画", "zl_sort": 1 } ] }` |

## 18. 用户注册（公开）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/user/register |
| HTTP 方法 | POST |
| 请求参数 | `{ "username": "demo2", "password": "123456", "nickname": "昵称" }`；账号 3-20 位字母/数字/下划线，密码不少于 6 位 |
| 响应示例 | `{ "code": 0, "msg": "注册成功", "data": { "userId": 2, "username": "demo2", "nickname": "昵称" } }`；账号重复返回 4004 |

## 19. 用户登录（公开，返回 token）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/user/login |
| HTTP 方法 | POST |
| 请求参数 | `{ "username": "demo", "password": "123456" }` |
| 响应示例 | `{ "code": 0, "msg": "登录成功", "data": { "token": "xxxx", "user": { "userId": 1, "username": "demo", "nickname": "小哔同学", "avatar": "..." } } }`；密码错误 4003，账号不存在 4002 |

## 20. 当前登录用户（需登录）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/user/me |
| HTTP 方法 | GET |
| 请求头 | `Authorization: Bearer <token>` |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "userId": 1, "username": "demo", "nickname": "小哔同学" } }` |

## 21. 后台统计仪表盘（需登录，真实数据驱动）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/admin/stat/overview |
| HTTP 方法 | GET |
| 请求头 | `Authorization: Bearer <token>` |
| 响应示例 | `{ "code": 0, "msg": "ok", "data": { "totals": { "video": 10, "user": 1, "comment": 5 }, "categoryStat": [ { "name": "番剧", "value": 1 } ], "hotVideos": [ { "name": "...", "value": 1205000 } ] } }` |

## 22-24. 后台视频管理（需登录）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/admin/videos?page=&size=&kw= | 视频列表 + 搜索 + 分页 |
| POST | /api/admin/videos | 新增视频 `{ title, cover, upName, categoryId, desc, duration }` |
| PUT | /api/admin/videos/:id | 编辑视频（字段同上） |
| DELETE | /api/admin/videos/:id | 删除视频（级联删除其评论） |

## 25-27. 后台分类管理（需登录）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/admin/categories | 分类列表 |
| POST | /api/admin/categories | 新增 `{ name, sort }` |
| PUT | /api/admin/categories/:id | 编辑分类 |
| DELETE | /api/admin/categories/:id | 删除分类 |

## 28-30. 后台用户管理（需登录）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/admin/users?page=&size=&kw= | 用户列表 + 搜索 + 分页 |
| PUT | /api/admin/users/:id | 编辑昵称 `{ nickname }` |
| DELETE | /api/admin/users/:id | 删除用户 |

## 31-32. 后台评论管理（需登录）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/admin/comments?page=&size= | 评论列表（关联视频标题） |
| DELETE | /api/admin/comments/:id | 删除评论 |


## 33. 漫画榜单接口（2026-12-07 追加 | 周丽 | GLM-5.3-Flash）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/comics |
| HTTP 方法 | GET |
| 请求参数 | `rank` 可选，`japan`（日漫榜）/`china`（国漫榜）/`free`（免费榜），默认 `japan`。示例：`/api/comics?rank=china` |
| 响应格式 | `{ "code": 0, "msg": "ok", "data": { "rank": "china", "list": [ { "zl_id": 6, "zl_title": "灵笼", "zl_author": "艺画开天", "zl_publisher": "哔哩哔哩漫画", "zl_type": "末世科幻", "zl_episode": "更新至88话", "zl_cover": "images/picture/sou5.jpg", "zl_rank_type": "china", "zl_sort": 1 } ] } }` |
| 修改时间 | 2026-12-07 |

## 34. 发送短信验证码（2026-12-07 追加 | 周丽 | GLM-5.3-Flash）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/user/sms-code |
| HTTP 方法 | POST |
| 请求参数 | `{ "phone": "17883497297" }`，11 位大陆手机号 |
| 响应格式 | `{ "code": 0, "msg": "验证码已发送（演示环境直接回显）", "data": { "phone": "17883497297", "demoCode": "483920" } }` |
| 说明 | 无短信网关，验证码内存保存 5 分钟有效；演示环境随响应回显，不暴露真实短信通道 |
| 修改时间 | 2026-12-07 |

## 35. 手机号验证码登录/自动注册（2026-12-07 追加 | 周丽 | GLM-5.3-Flash）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/user/phone-login |
| HTTP 方法 | POST |
| 请求参数 | `{ "phone": "17883497297", "code": "483920" }` |
| 响应格式 | `{ "code": 0, "msg": "验证成功，已自动注册并登录", "data": { "token": "a3f8...", "user": { "userId": 2, "username": "bili_17883497297", "nickname": "bili_7297XX", "avatar": "" } } }` |
| 说明 | 未注册手机号校验成功后自动注册（自动注册用户密码为随机串 SHA256，仅支持验证码登录）；返回 token 与用户信息，前端存入 localStorage |
| 修改时间 | 2026-12-07 |

## 36. 后台新增用户（2026-12-08 追加 | 周丽 | GLM-5.3-Flash）

| 项 | 内容 |
|---|---|
| 接口路径 | /api/admin/users |
| HTTP 方法 | POST |
| 请求参数 | `{ "username": "zhouli01", "password": "123456", "nickname": "测试用户", "phone": "13900001111" }`，username 3-20 位字母/数字/下划线，password 不少于 6 位，nickname/phone 选填 |
| 响应格式 | 成功 `{ "code": 0, "msg": "新增成功", "data": { "zl_id": 4 } }`；重名 `{ "code": 4002, "msg": "用户名已存在", "data": null }`；参数缺失 `{ "code": 4001, "msg": "用户名与密码不能为空", "data": null }` |
| 说明 | 需携带登录 token（Authorization: Bearer，未登录返回 401）；密码 SHA256 加密入库，头像默认 sou11.jpg；后台「用户管理-新增用户」弹窗调用 |
| 修改时间 | 2026-12-08 |

## 37. 路由文件合并 + 仪表盘统计接口鉴权修正（2026-12-10 追加 | 周丽 | GLM-5.3-Flash）

| 项 | 内容 |
|---|---|
| 变更说明 | 全部 35 个接口从「server.js 内联健康检查 + routes/ 下 5 个路由文件（zl_biz.js / zl_auth.js / zl_admin.js / zl_ai.js / zl_session.js）」合并为 **routes/zl_api.js 单一文件**，按六大区块组织：①健康检查 ②前台公开（视频列表/详情/搜索/分类/漫画）③用户认证（注册/登录/验证码/me）④后台管理（统一鉴权：视频/分类/用户/评论 CRUD + 统计）⑤AI 大模型（对话/流式/语音/图像）⑥AI 会话管理；server.js 改为 `app.use('/api', require('./routes/zl_api'))` 单一挂载。**所有接口的路径、HTTP 方法、请求参数与响应格式均保持不变**，仅代码组织结构变化，MVC 分层不变（业务逻辑仍在 controllers/） |
| 鉴权修正 | GET /api/admin/stat/overview（仪表盘统计，第 21 条）原挂在公开路由 zl_biz.js 中，未登录可直接访问；现移入 `router.use('/admin', zlAuthRequired)` 鉴权区，**未登录返回 401**，与本文件第 21 条「需登录」的记载一致，满足指导书「未登录访问管理接口须被拦截」。前端后台页加载时已有 zlIsLogin() 守卫且 zlFetch 自动携带 Authorization: Bearer token、401 统一拦截跳转登录页，已登录用户不受影响 |
| 涉及文件 | 新增 routes/zl_api.js；删除 routes/zl_biz.js、zl_auth.js、zl_admin.js、zl_ai.js、zl_session.js；修改 server.js |
| 验证记录 | node --check 语法通过；8533 端口临时实例实测：健康检查/公开列表/详情传参 200，统计与后台管理接口未登录 401，demo 登录后携带 token 访问统计 200，AI 会话列表 200 |
| 修改时间 | 2026-12-10 |

## 37. 后台管理接口修改（动态更新修复）- 2026-12-10

| 接口路径 | 方法 | 说明 |
|---|---|---|
| /api/admin/videos/:id | PUT | 改为动态 UPDATE：只更新传入字段（title/cover/upName/categoryId/desc/duration 任选），未传字段保持原值，修复部分字段更新导致 NOT NULL 列报错 |
| /api/admin/categories/:id | PUT | 同上（name/sort 任选） |
| /api/admin/users/:id | PUT | 支持 nickname/avatar/password 任选；password 传入时重新 SHA256 加密 |
| /api/admin/users | POST | 手机号改为可选（缺省空串），不再因 zl_phone NOT NULL 报错 |
| 修改时间 | 2026-12-10 | 大模型：GLM-5.3-Flash |
