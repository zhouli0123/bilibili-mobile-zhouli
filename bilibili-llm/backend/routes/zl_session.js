/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * routes/zl_session.js - 会话管理路由
 */
const router = require('express').Router();
const ctrl = require('../controllers/zl_sessionController');

router.get('/', ctrl.zlList);                 // 会话列表
router.post('/', ctrl.zlCreate);              // 新建会话
router.put('/:id', ctrl.zlRename);            // 重命名会话
router.delete('/:id', ctrl.zlRemove);         // 删除会话（级联删除消息）
router.get('/:id/messages', ctrl.zlMessages); // 会话历史消息回放
router.get('/:id/export', ctrl.zlExport);     // 导出会话为格式化文本

module.exports = router;
