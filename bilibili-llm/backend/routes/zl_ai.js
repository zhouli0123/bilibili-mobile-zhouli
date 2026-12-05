/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * routes/zl_ai.js - AI 对话路由
 */
const router = require('express').Router();
const ctrl = require('../controllers/zl_aiController');

router.post('/chat', ctrl.zlChat);              // 非流式对话
router.post('/chat/stream', ctrl.zlChatStream); // SSE 流式对话
router.post('/asr', ctrl.zlUpload.single('file'), ctrl.zlAsr);     // 语音识别（录音转文字）
router.post('/vision', ctrl.zlUpload.single('file'), ctrl.zlVision); // 图像识别（图片找同款）

module.exports = router;
