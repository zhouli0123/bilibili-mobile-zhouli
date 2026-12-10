/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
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

// 健康检查
app.get('/api/zl_hello', (req, res) => {
  res.json({ code: 0, msg: 'ok', data: '哔哩哔哩 AI 助手后端运行中' });
});

// 业务路由
app.use('/api/ai', require('./routes/zl_ai'));
app.use('/api/zl_sessions', require('./routes/zl_session'));
app.use('/api', require('./routes/zl_biz'));
app.use('/api/user', require('./routes/zl_auth'));
app.use('/api/admin', require('./routes/zl_admin'));

// 404
app.use((req, res) => {
  res.status(404).json({ code: 404, msg: '接口不存在：' + req.originalUrl, data: null });
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误：', err.message);
  res.status(500).json({ code: 5000, msg: '服务器内部错误：' + err.message, data: null });
});

zlInit()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`==========================================`);
      console.log(`哔哩哔哩 AI 助手后端已启动：http://localhost:${PORT}`);
      console.log(`手机端B站整站（三级项目）：http://localhost:${PORT}/index.html`);
      console.log(`AI 聊天页：http://localhost:${PORT}/ai.html`);
      console.log(`==========================================`);
    });
  })
  .catch(e => {
    console.error('数据库初始化失败，请检查 backend/.env 配置：', e.message);
    process.exit(1);
  });
