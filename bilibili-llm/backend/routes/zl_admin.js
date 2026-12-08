/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * routes/zl_admin.js - 后台管理路由（全部需登录鉴权：视频/分类/用户/评论 增删改查）
 */
const router = require('express').Router();
const { zlAuthRequired } = require('../controllers/zl_authController');
const ctrl = require('../controllers/zl_adminController');

router.use(zlAuthRequired); // 后台统一鉴权拦截：未登录返回 401

// 视频
router.get('/videos', ctrl.zlAdminVideoList);
router.post('/videos', ctrl.zlAdminVideoAdd);
router.put('/videos/:id', ctrl.zlAdminVideoUpdate);
router.delete('/videos/:id', ctrl.zlAdminVideoRemove);

// 分类
router.get('/categories', ctrl.zlAdminCategoryList);
router.post('/categories', ctrl.zlAdminCategoryAdd);
router.put('/categories/:id', ctrl.zlAdminCategoryUpdate);
router.delete('/categories/:id', ctrl.zlAdminCategoryRemove);

// 用户
router.get('/users', ctrl.zlAdminUserList);
router.post('/users', ctrl.zlAdminUserAdd);
router.put('/users/:id', ctrl.zlAdminUserUpdate);
router.delete('/users/:id', ctrl.zlAdminUserRemove);

// 评论
router.get('/comments', ctrl.zlAdminCommentList);
router.delete('/comments/:id', ctrl.zlAdminCommentRemove);

module.exports = router;
