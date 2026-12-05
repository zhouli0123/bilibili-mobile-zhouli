# AGENTS.md

## 项目结构与技术栈
- 前端：frontend/ 目录（与 backend 同级，位于 24001010532-周丽/ 下；由原三级项目
  bilibili-redesign 改名而来，即手机端B站整站）
  - 原生 HTML、CSS、JavaScript，禁止使用任何第三方库、框架、CDN 链接
  - AI 聊天页：ai.html + css/ai.css + js/zl_ai.js + js/zl_markdown.js
  - 样式类名沿用 zhouli- 前缀；JS 标识符使用 zl_ 前缀
- 后端：backend/ 目录，Node.js + Express，RESTful+MVC 风格，
  所有接口以 /api/ 为前缀，端口固定为 8532（8+学号后三位）。使用 express.static 托管
  frontend 静态资源目录（server.js 中 path.join(__dirname, '..', '..', 'frontend')）。
- 后端通过 cors 中间件开放全部跨域访问，本配置仅用于课程作业。
- 后端依赖安装：预先将 npm 源切换为国内镜像：
  npm config set registry https://registry.npmmirror.com
- 数据库：MySQL 8.0（凭据见 backend/.env，不得出现在代码与 AGENTS.md 中；.env 已加入 .gitignore）

## 大模型服务
- 平台：硅基流动 SiliconFlow
- 配置写入 backend/.env：LLM_API_KEY、LLM_BASE_URL、LLM_MODEL
- 默认模型：deepseek-ai/DeepSeek-V4-Flash
- API Key 仅保存在服务端，前端与提交记录中不得出现密钥

## 命名与注释
- CSS 类名、JS 变量名、JS 函数名、数据库表名（及字段相关命名）一律以 zl_ 开头
- 每个文件头部包含注释块：
  姓名：周丽 | 学号：24001010532
  时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}

## 记录文件（一律追加写入，禁止覆盖已有内容）
- zhuoli_prompt.md（项目根目录）：每次向 AI 发出开发指令后，
  追加记录：时间 | 提示词全文 | 大模型名称
- backend/zl_interface.md：每次创建或修改接口后，追加：
  接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间
- backend/zl_database.md：每次建表、改表或插入数据后，按执行顺序追加对应 SQL，
  要求仅凭此文件即可在新机器上完整重建数据库
- 统一 JSON 响应格式：{ "code": 0, "msg": "提示信息", "data": {...} }，
  code=0 表示成功，非 0 表示失败

## 前端约定
- 服务器返回的数据和错误信息输出到浏览器控制台（console.log / console.error）
- file:// 直接打开页面时，前端自动将接口适配为后端绝对地址 http://localhost:8532
- 新建 HTML 页面后，在 frontend/index.html 中追加超链接入口（如悬浮按钮/服务网格），任意页面之间跳转不超过两次点击
