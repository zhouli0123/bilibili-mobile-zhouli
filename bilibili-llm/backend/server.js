/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-10 | 大模型：GLM-5.3-Flash
 * server.js - 哔哩哔哩 AI 助手后端入口（Express 中间层）
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { zlInit } = require('./config/zl_db');

const app = express();
const PORT = process.env.PORT || 8532;

// 跨域：课程作业开放全部来源
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 请求日志（终端留证）
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleString('zh-CN')}] ${req.method} ${req.originalUrl}`);
  next();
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

// 先启动静态托管服务：即使数据库未启动/连接失败，前端静态页面仍可通过本端口打开，
// 页面展示前端本地写死的兜底数据；仅 /api/* 动态接口不可用。
app.listen(PORT, () => {
  console.log(`==========================================`);
  console.log(`哔哩哔哩 AI 助手后端已启动：http://localhost:${PORT}`);
  console.log(`手机端B站整站（三级项目）：http://localhost:${PORT}/index.html`);
  console.log(`AI 聊天页：http://localhost:${PORT}/ai.html`);
  console.log(`==========================================`);
});

// 数据库初始化放在监听之后执行；失败只告警不退出进程，保证静态页面可访问
zlInit()
  .then(() => {
    console.log('数据库初始化完成，动态接口已可用。');
  })
  .catch(e => {
    console.warn('数据库初始化失败（不影响静态页面打开），请检查 backend/.env 配置：', e.message);
  });
