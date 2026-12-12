# AGENTS.md 项目规则文件

> 姓名：周丽 | 学号：24001010532 | 课程：高级网页设计 I 三级项目
> 选题：哔哩哔哩（手机端整站模仿与制作） | 所选端：移动端 | 后端路径：路径 A（Node.js + Express + MySQL 8.0）

## 一、项目结构与技术栈

- 前端：`frontend/` 目录（手机端 B 站整站，原生 HTML5 / CSS3 / 原生 JavaScript ES6+）
- 后端：`bilibili-llm/backend/` 目录，Node.js + Express，RESTful + MVC 风格，接口统一以 `/api/` 为前缀，端口固定 `8532`（8 + 学号后三位）
- 数据库：MySQL 8.0（凭据仅写入 `backend/.env`，不得出现在代码、文档与提交记录中；`.env` 已加入 `.gitignore`）
- 大模型：硅基流动 SiliconFlow，配置写入 `backend/.env`；API Key 仅保存在服务端，前端与提交记录中不得出现密钥
- 登录鉴权：登录成功后端签发内存 token，前端存入 `localStorage` 并在请求头携带 `Authorization: Bearer <token>`；管理接口与登录态接口统一校验，未登录返回 401
- 密码安全：注册/登录密码使用 SHA256 加密存储（高阶功能），数据库不保存明文
- 手机号登录/注册：验证码由服务端签发（演示环境随响应回显），未注册手机号验证成功后自动注册
- 禁止使用：Vue、React、jQuery、Bootstrap、任何 UI 组件库与 CSS 框架，以及任何 CDN 在线资源；图片、图标、字体全部本地存放

## 二、目录约定

```
24001010532-周丽/
├─ frontend/                  前端静态站点
│  ├─ index.html             首页（一级）
│  ├─ hot.html               栏目/列表页（二级）
│  ├─ follow.html            关注页（最常访问 + 关注动态流，底部导航「关注」入口）
│  ├─ detail.html            内容/详情页（三级，URL 传参取 id）
│  ├─ login.html             登录页
│  ├─ register.html          注册页
│  ├─ personal.html           个人中心（我的）
│  ├─ settings.html          设置页（分组列表 + 账号切换/退出登录，入口在「我的」更多服务）
│  ├─ search.html            搜索结果页
│  ├─ ai.html                AI 助手页（LLM 调用）
│  ├─ comic.html             漫画页（推荐/排行/分类 + 日漫榜/国漫榜/免费榜，入口在「我的」服务网格）
│  ├─ mall.html              会员购商城首页（商品列表/新人券包/分类）
│  ├─ mall-detail.html       会员购商品详情页（由 mall.html 商品卡进入）
│  ├─ admin/                 后台管理页（单独计算，不计入前台 8 页）
│  ├─ css/                   外部样式（共享样式 + 各页样式）
│  ├─ js/                    公共脚本与各页面脚本
│  ├─ images/                本地图片、图标、参考截图
│  └─ fonts/                 本地 iconfont 字体文件
├─ bilibili-llm/backend/     后端（Express）
│  ├─ config/                数据库连接与初始化
│  ├─ routes/                路由层
│  ├─ controllers/           控制器层（MVC）
│  ├─ 24001010532-周丽.sql    数据库重建脚本（按附录B命名）
│  ├─ 24001010532-周丽-interface.md    接口文档（追加式，按附录B命名）
│  └─ 24001010532-周丽-database.md    数据库文档（追加式，按附录B命名）
├─ zl_static_server.js       零依赖静态演示服务器（无后端/无数据库，端口 8532，与 server.js 二选一启动）
├─ AGENTS.md                 本规则文件
└─ README.md                 项目说明（概况/技术架构/运行步骤）
```

## 三、命名约定

- CSS 类名：一律以 `zhouli-` 开头（如 `zhouli-nav-link`、`zhouli-grid-card`）
- JS 变量名、函数名：一律以 `zl_` 开头（如 `zlFetchList`、`zlValidateForm`）
- 数据库表名、字段名：一律以 `zl_` 开头（如 `zl_video`、`zl_title`）
- 文件与目录名：全部使用英文/拼音，禁止中文文件名；首页固定为 `index.html`

## 四、代码风格约定

- 每个文件头部必须包含注释块：
  ```
  姓名：周丽 | 学号：24001010532
  时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}
  文件名 - 用途说明
  ```
- 缩进 4 个空格；字符串优先单引号；函数使用 `function` 或箭头函数；事件统一用 `addEventListener` 绑定
- 服务器返回的数据与错误信息输出到浏览器控制台（`console.log` / `console.error`）
- `file://` 直接打开页面时，前端自动将接口适配为后端绝对地址 `http://localhost:8532`
- 统一 JSON 响应格式：`{ "code": 0, "msg": "提示信息", "data": {...} }`，`code=0` 表示成功，非 0 表示失败

## 五、记录文件约定（一律追加写入，禁止覆盖）

- `bilibili-llm/24001010532-周丽-prompt.md`：每次向 AI 发出开发指令后，追加记录：时间 | 提示词全文 | 大模型名称 | 产出与修改
- `backend/24001010532-周丽-interface.md`：每次创建或修改接口后，追加：接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间
- `backend/24001010532-周丽-database.md`：每次建表、改表或插入数据后，按执行顺序追加对应 SQL，要求仅凭此文件即可在新机器上完整重建数据库

## 六、前端交互约定

- 新建 HTML 页面后，在首页/底部导航或服务网格中追加超链接入口，任意页面之间跳转不超过两次点击
- 列表页由接口 JSON 驱动渲染；详情页通过 URL 携带 id（`detail.html?id=3`），用 `URLSearchParams` 解析后调用详情接口
- 登录成功后将 token 存入 `localStorage`，后续请求在请求头携带 token；未登录访问后台跳转登录页
- 会员购详情页领券、购买等交互需登录态：未登录点击时跳转 `login.html` 完成登录后继续
- 后端关闭时，页面仍须能在 8532 端口打开并展示 `zl_common.js`（ZL_LOCAL_MOCK）内置的本地写死兜底数据；接口不可用时 `zlFetch` 统一按 code=5000 降级，不得出现浏览器「连接失败」整页打不开的情况
