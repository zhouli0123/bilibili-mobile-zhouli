# 开发指令记录（追加写入，禁止覆盖）

2026-12-05 | 严格根据实验指导书要求对应完成我的哔哩哔哩项目（LLM应用设计：前后端分离调用大模型 API，四选一方向）；文件二是报告不用完成读取就行 | GLM-5.3-Flash

2026-12-05 | 1（确认选题为方向一：基础 AI 聊天——多轮对话上下文、保留并压缩历史聊天记录） | GLM-5.3-Flash

2026-12-05 | 这个需要和我的三级项目bilibili-redesign/在一起，是手机端的，需要把这个加到我的项目里面（将AI聊天整合进手机端B站项目：ai.html+ai.css+zl_ai.js，后端改托管bilibili-redesign整站，index加悬浮入口，personal服务网格加AI助手） | GLM-5.3-Flash

2026-12-05 | 我的AI符不符合我的项目要求需不需要加几个功能（经审计确认指导书硬性项已全部达标后，按用户选定新增：SSE流式输出接口/api/ai/chat/stream+前端逐字渲染、Token用量统计（usage+会话累计totalTokens+气泡下统计行）、会话导出GET /api/zl_sessions/:id/export+抽屉⤓按钮下载txt、大模型60秒超时控制AbortSignal.timeout，另按要求git init首次提交） | GLM-5.3-Flash
2026-12-05 | 取消这个会话导出功能（移除 GET /api/zl_sessions/:id/export 接口及前端⤓导出按钮与相关样式，流式输出与Token统计保留） | GLM-5.3-Flash
2026-12-05 | 可以实现发送语音询问AI助手（对照指导书自选题目方向'录音和语音识别'：前端新增麦克风按钮，MediaRecorder录音最长30秒→新增POST /api/ai/asr接口（multer内存接收+转发硅基流动audio/transcriptions，SenseVoiceSmall模型）→识别文字自动填入输入框并发送，.env新增LLM_ASR_MODEL，依赖新增multer） | GLM-5.3-Flash
2026-12-05 | 为什么我说的话不能识别进去（排查：后端日志显示录音已送达但MediaRecorder的webm/opus格式被SenseVoiceSmall解码不完整识别成'Yeah.'；修复：前端改为Web Audio直接采集PCM降采样合成16kHz单声道WAV上传，录音仍限30秒，太短/空文本给出可见提示） | GLM-5.3-Flash
2026-12-05 | 我现在这个项目符不符合这个指导书，需不需要把这些文件放到一个前端目录下面（对照指导书逐条核查：功能全达标；按用户决定严格按指导书将前端目录 bilibili-redesign 改名为 frontend/，同步修改 server.js 托管路径、AGENTS.md 与 README 目录说明，git mv 保留历史） | GLM-5.3-Flash
2026-12-05 | 增加一个图像识别，要求是我在对话栏上传图像，AI可以找到同款的哔哩视频或者图片（新增POST /api/ai/vision接口：multer收图转base64转发硅基流动视觉模型Qwen/Qwen3-VL-8B-Instruct识别内容/出处，模型只输出纯关键词由前端encodeURIComponent生成B站搜索同款链接，用户消息以[图片识别请求]占位落库；前端输入栏新增图片按钮+缩略图气泡，.env新增LLM_VLM_MODEL） | GLM-5.3-Flash
