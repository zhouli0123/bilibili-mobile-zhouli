# 哔哩哔哩（手机端）模仿与制作 — 三级项目

- 学号：24001010532
- 姓名：周丽
- 课程：高级网页设计 I（三级项目）
- 选题来源：给定题目（题目参考：哔哩哔哩）
- 所选端：移动端（不要求响应式）
- 后端路径：路径 A — 真实后端 Node.js + Express + 真实数据库 MySQL 8.0
- 选题说明：模仿哔哩哔哩手机端界面与核心流程，实现首页推荐、热门列表、视频详情、搜索、登录注册、个人中心与 AI 助手，并配套后台管理与数据接口。

## 一、项目概况

本项目为手机端 B 站整站，前台共 13 个页面：首页、热门列表、关注、视频详情、登录、注册、个人中心、设置、搜索结果、AI 助手、漫画、会员购商城、会员购详情；后台管理单独计算。主数据由后端接口 JSON 驱动，覆盖列表、详情、搜索、登录、注册、后台增删改查与仪表盘统计；接入大模型提供 AI 问答能力。

## 二、技术架构

- 前端：原生 HTML5、CSS3（Flex/Grid 布局）、原生 JavaScript ES6+，无第三方框架与 CDN
- 后端：Node.js + Express，RESTful + MVC 分层（routes 路由 / controllers 控制器 / config 配置）
- 数据库：MySQL 8.0，连接池 `mysql2/promise`，后端启动时自动建库建表并写入种子测试数据
- 大模型：硅基流动 SiliconFlow（后端转发，密钥不暴露到前端）
- 图表：原生 Canvas 手绘柱状图（仪表盘图表，无第三方图表库）、本地下载的 iconfont 字体文件

## 三、目录结构

```
24001010532-周丽/
├─ frontend/                  前端静态站点（index/hot/follow/detail/login/register/personal/search/ai/comic/mall/mall-detail/settings）
│  ├─ admin/                  后台管理页（login.html 登录 + index.html 仪表盘与管理）
│  ├─ css/                    外部样式（zhouli.css 全站共享、ai.css）
│  ├─ js/                     公共脚本与各页面脚本（zl_common.js、zl_ai.js、zl_markdown.js、zl_admin.js）
│  ├─ fonts/                  iconfont 字体文件（iconfont.css / .ttf / .woff）
│  └─ images/
│     ├─ icon/                本地图标（png）
│     └─ picture/             页面图片素材（视频封面 + mall_ 前缀的会员购商品图）
├─ bilibili-llm/backend/     后端 Express 服务
│  ├─ config/zl_db.js        MySQL 连接池 + 建库建表 + 种子数据
│  ├─ routes/  controllers/
│  ├─ 24001010532-周丽.sql    数据库重建脚本（按附录B命名）
│  ├─ 24001010532-周丽-interface.md    接口文档（追加式）
│  └─ 24001010532-周丽-database.md    数据库文档（追加式）
├─ report-assets/reference/  哔哩哔哩原站参考截图（报告「页面相似度」佐证，不随站点发布）
├─ AGENTS.md                 项目规则文件
├─ README.md                 本说明
└─ bilibili-llm/24001010532-周丽-prompt.md    AI 提示词记录（按附录B命名）
```

## 四、本地运行步骤

1. 安装 Node.js 20+ 与 MySQL 8.0，启动本地 MySQL 服务。
2. 切换 npm 国内镜像（可选）：
   ```bash
   npm config set registry https://registry.npmmirror.com
   ```
3. 安装后端依赖：
   ```bash
   cd bilibili-llm/backend
   npm i
   ```
4. 复制并填写 `backend/.env`（数据库凭据、大模型密钥），参考文件内注释。
5. 启动后端（自动建库建表并写入测试数据）：
   ```bash
   npm start
   ```
6. 浏览器访问：
   - 手机端首页：http://localhost:8532/index.html
   - AI 助手页：http://localhost:8532/ai.html
   - 后台管理：http://localhost:8532/admin/index.html
   - 健康检查：GET http://localhost:8532/api/zl_hello

### 后端关闭时的静态演示模式（无 MySQL / 无接口数据）

后端服务停止后，若只想查看前端静态页面与本地写死的兜底数据，可在**项目根目录**单独启动零依赖静态服务器（与后端同端口 8532，二选一启动，不能同时运行）：

```bash
node zl_static_server.js
# 或在 bilibili-llm/backend 目录执行：npm run static
```

- 启动后访问地址不变，例如个人中心：http://localhost:8532/personal.html
- 静态模式下 `/api/*` 接口统一返回 `code=5000`，前端 `zlFetch` 自动切换到 `zl_common.js` 内置的本地兜底数据；列表、详情、漫画、搜索等页面仍可看到写死内容，仅动态接口数据不可用。
- 后端 `server.js` 已做解耦：即使数据库连接失败，进程也不会退出，静态页面仍可通过 8532 端口打开。

## 五、环境配置项（backend/.env）

| 变量 | 说明 |
|------|------|
| DB_HOST / DB_USER / DB_PASSWORD / DB_NAME | MySQL 连接配置 |
| LLM_API_KEY | 硅基流动 API Key（仅保存在服务端） |
| LLM_BASE_URL | 默认 https://api.siliconflow.cn/v1 |
| LLM_MODEL | 默认对话模型 |
| PORT | 后端端口，固定 8532 |

## 六、安全说明

- API Key 仅存在于 `backend/.env`，已加入 `.gitignore`，前端与提交记录不含密钥。
- 浏览器只请求后端 `/api/` 接口，由后端转发大模型服务，前端始终不接触密钥。
