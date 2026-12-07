/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * routes/zl_biz.js - 前台公开业务路由（视频列表/详情/搜索/分类/统计）
 */
const router = require('express').Router();
const ctrl = require('../controllers/zl_bizController');

router.get('/videos', ctrl.zlVideoList);            // 列表 GET /api/videos?page=&size=&category=&kw=
router.get('/videos/:id', ctrl.zlVideoDetail);      // 详情 GET /api/videos/:id
router.get('/search', ctrl.zlSearch);               // 搜索 GET /api/search?kw=
router.get('/categories', ctrl.zlCategoryList);     // 分类 GET /api/categories
router.get('/comics', ctrl.zlComicList);            // 漫画榜单 GET /api/comics?rank=japan|china|free
router.get('/admin/stat/overview', ctrl.zlStatOverview); // 仪表盘统计 GET /api/admin/stat/overview

module.exports = router;
