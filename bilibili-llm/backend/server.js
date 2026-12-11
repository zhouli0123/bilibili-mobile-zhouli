/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 * server.js - 哔哩哔哩 AI 助手后端入口（Express 中间层 · 单文件永远托管 8532）
 * 设计要点：
 *   1. HTTP 服务器始终监听 8532，MySQL 是否可用不影响静态页面打开
 *   2. 数据库初始化失败时，自动进入「静态降级模式」：所有 /api/* 请求统一返回 { code: 5000 }，
 *      前端 zlFetch 按接口失败降级渲染空态，页面 HTML 仍然可正常访问
 *   3. 因此关闭终端、未启动 MySQL、断网等异常场景下，浏览器打开 http://localhost:8532
 *      永远能看到前端页面（数据部分为空态/重试提示），不再出现「连接被拒绝」白屏
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { zlInit } = require('./config/zl_db');

const app = express();
const PORT = process.env.PORT || 8532;

// 运行时标记：数据库是否成功初始化。false = 静态降级模式
let zl_dbReady = false;

// 跨域：课程作业开放全部来源
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 请求日志（终端留证）
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleString('zh-CN')}] ${req.method} ${req.originalUrl}`);
  next();
});

// 静态降级模式拦截：数据库未就绪时，所有 /api/* 请求统一返回 code=5000 友好 JSON
// 必须放在 routes/zl_api 挂载之前，确保未启动 MySQL 时业务接口不会因连接池报错崩溃
app.use('/api', (req, res, next) => {
  if (zl_dbReady) return next();
  // 健康检查接口保持 200，便于排错；其它接口一律降级
  if (req.path === '/zl_hello') {
    return res.json({ code: 0, msg: 'ok（静态降级模式：数据库未连接）', data: 'static-mode' });
  }
  console.warn(`[静态降级] ${req.method} ${req.originalUrl} → code=5000`);
  return res.status(200).json({
    code: 5000,
    msg: '后端未连接数据库（静态降级模式），接口无数据属正常现象',
    data: null
  });
});

// 托管 frontend/ 静态页面（指导书约定的前端目录，即三级项目手机端B站整站，含 AI 聊天页 ai.html）
// HTML 页面禁用缓存，避免改版后浏览器仍显示旧页面；图片等静态资源允许缓存
app.use(express.static(path.join(__dirname, '..', '..', 'frontend'), {
  setHeaders: function (res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// 全部接口统一挂载：35 个接口集中定义在 routes/zl_api.js 一个文件中
// 注意：上面的 /api 降级拦截已经先于本路由执行，未就绪时不会进到这里
app.use('/api', require('./routes/zl_api'));

// 统一处理 /favicon.ico 请求：浏览器自动请求时返回B站风格粉色SVG图标，避免所有页面控制台404报错
app.get('/favicon.ico', (req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#fb7299"/><text y="0.9em" x="50" text-anchor="middle" font-size="70">📺</text></svg>');
});

// 404
app.use((req, res) => {
  res.status(404).json({ code: 404, msg: '接口不存在：' + req.originalUrl, data: null });
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误：', err.message);
  res.status(500).json({ code: 5000, msg: '服务器内部错误：' + err.message, data: null });
});

// HTTP 服务器永远监听 8532，MySQL 初始化失败也不退出
app.listen(PORT, () => {
  console.log(`==========================================`);
  console.log(`哔哩哔哩 AI 助手后端已启动：http://localhost:${PORT}`);
  console.log(`手机端B站整站（三级项目）：http://localhost:${PORT}/index.html`);
  console.log(`AI 聊天页：http://localhost:${PORT}/ai.html`);
  console.log(`==========================================`);
});

// 数据库初始化放在监听之后执行；
// 成功 → zl_dbReady=true，业务接口可用；
// 失败 → zl_dbReady=false，所有 /api/* 自动降级为 code=5000，前端仍可访问静态页面
zlInit()
  .then(() => {
    zl_dbReady = true;
    console.log('✅ 数据库初始化完成，动态接口已可用。');
  })
  .catch(e => {
    zl_dbReady = false;
    console.warn('⚠️  数据库初始化失败，已自动进入「静态降级模式」：');
    console.warn('   - 静态页面（index.html 等）仍可通过 http://localhost:' + PORT + ' 正常打开');
    console.warn('   - /api/* 接口将统一返回 code=5000，前端按空态/重试渲染');
    console.warn('   - 失败原因：', e.message);
    console.warn('   - 排查：请检查 backend/.env 配置并启动本地 MySQL 8.0');
  });
