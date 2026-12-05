# 哔哩哔哩 AI 助手（基础 AI 聊天）

- 学号：24001010532
- 姓名：周丽
- 实验名称：LLM应用设计（高级网页设计 I）
- 选题方向：基础 AI 聊天——支持多轮对话上下文的智能助手，保留历史聊天记录并对过长历史进行压缩

## 功能清单

- 多轮对话：每轮请求自动携带最近 N 轮消息上下文
- 会话管理：新建、重命名（双击会话名）、删除（级联删除消息）、历史消息回放
- 上下文压缩：历史消息超出 Token 预算（3000）时，早期消息自动压缩为摘要写入会话表，后续请求以「摘要 + 最近原文」组装上下文
- 语音提问（自选扩展）：点输入框旁麦克风开始录音（最长 30 秒），录音经后端转发硅基流动 SenseVoiceSmall 语音识别，识别文字自动填入输入框并发送
- 图片识别找同款（自选扩展）：点输入框旁图片按钮上传图片（≤5MB），后端转发硅基流动视觉模型 Qwen3-VL 识别内容与出处，给出可点击的B站搜索同款关键词链接
- 流式输出（SSE）：`POST /api/ai/chat/stream` 逐字转发模型增量，前端 ReadableStream 逐字渲染，回复更即时
- Token 用量统计：每轮回复展示「本次消耗 X tokens · 会话累计 Y tokens」（真实用量来自模型 usage，会话累计为 zl_message.zl_tokens 求和）
- 超时控制：大模型请求 60 秒超时（AbortSignal.timeout），超时返回明确错误码 5002
- 中断支持：发送中点击「停止」可中断请求，已生成的部分内容前后端均保留落库
- Markdown 渲染：AI 回复支持加粗、列表、代码块、行内代码、链接
- 控制台留证：后端终端打印每次发送给大模型的请求体与模型返回；前端 console.log 全部请求与响应
- 统一响应格式：`{ "code": 0, "msg": "提示信息", "data": {...} }`

## 技术栈

- 前端：原生 HTML / CSS / JavaScript（无第三方库、无 CDN）
- 后端：Node.js + Express（RESTful + MVC），接口前缀 `/api/`，端口 `8532`
- 数据库：MySQL 8.0（表：`zl_session` 会话表、`zl_message` 消息表）
- 大模型：硅基流动 SiliconFlow，默认模型 `deepseek-ai/DeepSeek-V4-Flash`

## 目录结构

前端为 frontend/ 目录（即三级项目手机端B站整站，按指导书约定命名），由后端 express.static 托管：

```
24001010532-周丽/
├─ frontend/                 前端（手机端B站整站，指导书约定的 frontend/ 目录）
│  ├─ index.html             首页（含 AI 悬浮入口）
│  ├─ hot.html               热门页
│  ├─ personal.html          我的页（我的服务含 AI 助手入口）
│  ├─ ai.html                AI 聊天页（手机端B站风格）
│  ├─ css/
│  │  ├─ global.css          全站共享样式
│  │  └─ ai.css              AI 聊天页专属样式
│  ├─ js/
│  │  ├─ zl_markdown.js      轻量 Markdown 渲染器
│  │  └─ zl_ai.js            AI 聊天交互逻辑
│  └─ images/                页面图片资源
└─ bilibili-llm/backend/     后端（Node.js + Express）
   ├─ server.js              入口（托管 frontend 静态资源）
   ├─ config/zl_db.js        MySQL 连接池 + 建库建表 + 种子数据
   ├─ routes/                路由层
   ├─ controllers/           控制器层（MVC）
   ├─ zl_db_init.sql         数据库重建 SQL 脚本
   ├─ zl_interface.md        接口文档（追加式）
   └─ zl_database.md         数据库文档（追加式）
```

## 环境要求

- Node.js 24 及以上
- MySQL 8.0（本地运行，默认 root）
- 硅基流动 API Key（注册 https://siliconflow.cn 申请）

## 启动步骤

```bash
# 1. 切换 npm 国内镜像
npm config set registry https://registry.npmmirror.com

# 2. 安装后端依赖
cd backend
npm i

# 3. 配置 backend/.env（数据库凭据与大模型密钥，参考 .env 内注释）

# 4. 启动后端（自动建库建表并写入测试数据）
npm start
```

启动后访问 http://localhost:8532 （手机端B站首页）或 http://localhost:8532/ai.html （AI 聊天页）。
页面入口：首页右下角粉色「AI」悬浮按钮、我的页「我的服务 → AI 助手」。
健康检查：GET /api/zl_hello

## 配置项（backend/.env）

| 变量 | 说明 |
|------|------|
| DB_HOST / DB_USER / DB_PASSWORD / DB_NAME | MySQL 连接配置，库名默认 zl_bilibili_llm |
| LLM_API_KEY | 硅基流动 API Key（仅保存在服务端） |
| LLM_BASE_URL | 默认 https://api.siliconflow.cn/v1 |
| LLM_MODEL | 默认 deepseek-ai/DeepSeek-V4-Flash |
| LLM_ASR_MODEL | 语音识别模型，默认 FunAudioLLM/SenseVoiceSmall |
| LLM_VLM_MODEL | 视觉识别模型，默认 Qwen/Qwen3-VL-8B-Instruct |
| PORT | 后端端口，固定 8532 |

## 安全说明

- API Key 仅存在于 backend/.env，已加入 .gitignore，前端与提交记录不含密钥
- 浏览器只请求后端 `/api/ai/chat`，由后端转发大模型服务，前端始终不接触密钥
