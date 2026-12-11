# 高级网页设计 I 三级项目报告（填写内容）

> 复制以下内容到 Word 模板《高级网页设计I 三级项目报告2026.doc》对应位置

---

## 一、基本信息

| 项目 | 填写内容 |
|---|---|
| 姓名 | 周丽 |
| 学号 | 24001010532 |
| 班级 | （填你的班级） |
| 课程 | 高级网页设计 I |
| 选题 | 哔哩哔哩（手机端整站模仿与制作） |
| 所选端 | 移动端 |
| 后端路径 | 路径 A（Node.js + Express + MySQL 8.0） |
| 完成日期 | 2026-12-11 |

---

## 二、项目概述

### 2.1 选题背景
哔哩哔哩（bilibili）是国内领先的年轻人文化社区，其移动端以"视频信息流 + 弹幕互动 + 会员购 + AI 助手"为核心特色。本项目选择哔哩哔哩手机端作为模仿对象，旨在通过完整还原一个真实商业产品的核心页面与交互，锻炼原生 HTML5/CSS3/JavaScript 的综合运用能力，同时引入 Node.js 后端、MySQL 数据库、大模型 LLM 调用等企业级技术栈。

### 2.2 项目目标
1. 完整还原 B 站移动端 8 个核心页面（首页/热门/关注/详情/登录/注册/个人中心/设置/搜索）
2. 实现登录注册、视频浏览、评论互动、AI 助手对话、会员购商城、漫画榜单等高级功能
3. 搭建 Node.js + Express + MySQL 后端，提供 RESTful API
4. 接入硅基流动 SiliconFlow 大模型，实现 AI 聊天、语音识别、图像识别
5. 提供零依赖静态服务器，确保后端关闭时页面仍能正常展示

### 2.3 技术架构
- **前端**：原生 HTML5 / CSS3 / 原生 JavaScript ES6+，零第三方框架、零 CDN
- **后端**：Node.js 18+ / Express 4 / MVC 分层
- **数据库**：MySQL 8.0，7 张表（zl_category / zl_video / zl_user / zl_comment / zl_comic / zl_session / zl_message）
- **大模型**：硅基流动 SiliconFlow（DeepSeek-V3）
- **端口**：固定 8532（8 + 学号后三位 532）
- **部署**：GitHub Pages（静态前端）+ 本地 Node.js 后端

---

## 三、功能实现

### 3.1 前端页面（共 13 个）

| 页面 | 文件 | 核心功能 |
|---|---|---|
| 首页（推荐） | frontend/index.html | 信息流卡片、顶部分类、底部导航 |
| 热门 | frontend/hot.html | 热门视频列表、分类筛选 |
| 关注 | frontend/follow.html | 最常访问 + 关注动态流 |
| 视频详情 | frontend/detail.html | 播放器、Tab 栏、UP 主信息、5 个互动按钮、相关推荐、评论区 |
| 登录 | frontend/login.html | 账号密码 + 手机验证码双模式 |
| 注册 | frontend/register.html | 注册表单、密码 SHA256 加密 |
| 个人中心 | frontend/personal.html | 用户信息卡、服务网格、更多服务入口 |
| 设置 | frontend/settings.html | 分组列表、退出登录 |
| 搜索 | frontend/search.html | 关键词搜索结果列表 |
| AI 助手 | frontend/ai.html | 流式聊天、语音识别、图像识别 |
| 漫画 | frontend/comic.html | 日漫榜/国漫榜/免费榜 |
| 会员购 | frontend/mall.html | 商品列表、新人券包、分类 |
| 商品详情 | frontend/mall-detail.html | 商品详情、领券、购买（登录态校验） |

### 3.2 后台管理（admin/）
- 仪表盘：3 个统计卡片（视频总数/用户总数/评论总数）+ 2 个 Canvas 手绘柱状图（各分类视频数量、播放量 Top5）
- 视频管理：分页、搜索、新增、编辑、删除
- 分类管理：增删改
- 用户管理：分页、搜索、新增（密码 SHA256 加密）、编辑、删除
- 评论管理：分页、删除

### 3.3 后端接口（共 26 个）
- 公共：/api/categories、/api/videos、/api/videos/:id、/api/search、/api/comics
- 鉴权：/api/user/register、/api/user/login、/api/user/sms-code、/api/user/phone-login、/api/user/me
- 管理（需登录）：/api/admin/stat/overview、/api/admin/videos（CRUD）、/api/admin/categories（CRUD）、/api/admin/users（CRUD）、/api/admin/comments（CRUD）
- AI：/api/ai/chat、/api/ai/chat/stream（SSE 流式）、/api/ai/asr（语音识别）、/api/ai/vision（图像识别）
- 会话：/api/zl_sessions、/api/zl_sessions/:id/messages

### 3.4 高级功能（得分项）
1. **密码 SHA256 加密**：注册/登录密码用 crypto.createHash('sha256') 加密存储，数据库不保存明文
2. **内存 token 鉴权**：登录成功后端签发内存 token，前端存 localStorage，请求头携带 Authorization: Bearer <token>
3. **手机验证码登录**：演示环境随响应回显，未注册手机号自动注册
4. **大模型接入**：硅基流动 SiliconFlow，支持流式输出（SSE）、语音识别、图像识别
5. **本地兜底数据**：zl_common.js 内置 ZL_LOCAL_MOCK，后端未启动时页面仍能展示写死数据
6. **零依赖静态服务器**：zl_static_server.js 不依赖 express/mysql，单文件可跑
7. **Canvas 手绘图表**：admin 后台柱状图完全用原生 Canvas 2D API 手绘，不依赖 ECharts

---

## 四、数据库设计（7 张表）

### 4.1 表结构
| 表名 | 用途 | 关键字段 |
|---|---|---|
| zl_category | 视频分类 | zl_id, zl_name, zl_sort |
| zl_video | 视频 | zl_id, zl_title, zl_up_name, zl_category_id, zl_cover, zl_desc, zl_duration, zl_play_count, zl_like_count |
| zl_user | 用户 | zl_id, zl_username, zl_password(SHA256), zl_nickname, zl_phone, zl_created_at |
| zl_comment | 评论 | zl_id, zl_video_id, zl_user_id, zl_content, zl_like_count, zl_created_at |
| zl_comic | 漫画 | zl_id, zl_name, zl_cover, zl_rank |
| zl_session | AI 会话 | zl_id, zl_user_id, zl_title, zl_created_at |
| zl_message | AI 消息 | zl_id, zl_session_id, zl_role, zl_content, zl_created_at |

### 4.2 设计要点
- 所有表名、字段名一律 zl_ 前缀（按项目规则）
- 外键关联：zl_video.zl_category_id → zl_category.zl_id；zl_comment.zl_video_id → zl_video.zl_id；zl_comment.zl_user_id → zl_user.zl_id
- 初始数据：6 个分类、10 个视频、4 个用户、24 条评论、4 个漫画
- 数据库重建脚本：backend/zl_db_init.sql（幂等，IF NOT EXISTS）

---

## 五、项目亮点

1. **纯原生零依赖**：前端无任何 Vue/React/jQuery/Bootstrap/UI 库，无任何 CDN 链接，所有图片/图标/字体本地存放
2. **命名规范统一**：CSS 类一律 zhouli- 前缀，JS 变量/函数一律 zl_ 前缀，数据库表/字段一律 zl_ 前缀
3. **文件头注释全覆盖**：31 个源文件全部含「姓名/学号/时间/大模型名/用途」注释块
4. **接口统一响应格式**：{ code: 0, msg: 'ok', data: {...} }，code=0 成功，非 0 失败
5. **本地降级策略**：后端关闭时 zl_static_server.js 仍可跑；接口异常时 zl_common.js 用 ZL_LOCAL_MOCK 兜底
6. **Canvas 手绘图表**：admin 后台柱状图纯原生 Canvas 2D API，无任何第三方图表库
7. **GitHub Pages 部署**：https://zhouli0123.github.io/bilibili-mobile-zhouli/，0 秒自动跳转到 frontend/index.html

---

## 六、项目不足与改进方向

1. **演示视频**：尚未录制 1-3 分钟本人出镜演示视频（评分项 16）
2. **响应式适配**：当前主要面向手机端 375px 宽度，未对平板/桌面端做精细适配
3. **弹幕功能**：详情页 Tab 栏含弹幕输入框，但未实现真实的弹幕播放效果（仅 UI 还原）
4. **视频播放**：详情页播放器用 16:9 黑色占位，未接入真实视频源（教学演示场景）
5. **后台权限**：当前 admin 接口只校验登录态，未区分管理员/普通用户角色

---

## 七、运行说明

### 7.1 环境要求
- Node.js 18+
- MySQL 8.0
- 现代浏览器（Chrome / Edge）

### 7.2 启动步骤
```bash
# 1. 进入后端目录
cd bilibili-llm/backend

# 2. 安装依赖（首次）
npm install

# 3. 配置数据库凭据（已存在 .env，勿提交）
# DB_HOST=localhost
# DB_USER=root
# DB_PASSWORD=123456
# DB_NAME=zl_bilibili_llm

# 4. 初始化数据库（首次）
# 用 MySQL 客户端执行 zl_db_init.sql

# 5. 启动后端（含 Express + 静态托管前端）
node server.js
# 或：零依赖静态服务器（无后端/无数据库，仅前端）
node zl_static_server.js

# 6. 浏览器打开
# http://localhost:8532/index.html         → 首页
# http://localhost:8532/admin/login.html    → 后台登录（demo / 123456）
```

### 7.3 默认账号
- 后台管理员：demo / 123456（密码 SHA256 加密存储）
- 手机验证码演示：13800138000（验证码随响应回显）

---

## 八、Git 仓库

| 远端 | URL |
|---|---|
| Gitee（国内镜像） | https://gitee.com/zh-ou-li-li/zhouli0532 |
| GitHub（B 站项目专用） | https://github.com/zhouli0123/bilibili-mobile-zhouli |
| GitHub Pages | https://zhouli0123.github.io/bilibili-mobile-zhouli/ |

---

## 九、附录

### 9.1 三份文档（按附录 B 命名）
- `24001010532-周丽-prompt.md`（开发指令记录）
- `24001010532-周丽-interface.md`（接口文档）
- `24001010532-周丽-database.md`（数据库文档）

### 9.2 项目截图
存放于 `report-assets/implementation/`（已加入 .gitignore，不入库）

---

**报告完成日期**：2026-12-11
**作者签名**：周丽
