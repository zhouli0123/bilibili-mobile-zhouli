/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * routes/zl_auth.js - 登录注册路由（公开）+ 登录态查询（鉴权）
 */
const router = require('express').Router();
const ctrl = require('../controllers/zl_authController');

router.post('/register', ctrl.zlRegister);   // 注册 POST /api/user/register
router.post('/login', ctrl.zlLogin);         // 登录 POST /api/user/login
router.post('/sms-code', ctrl.zlSendSmsCode); // 发送验证码 POST /api/user/sms-code（演示回显）
router.post('/phone-login', ctrl.zlPhoneLogin); // 手机号验证码登录/自动注册 POST /api/user/phone-login
router.get('/me', ctrl.zlAuthRequired, ctrl.zlMe); // 当前用户 GET /api/user/me（需登录）

module.exports = router;
