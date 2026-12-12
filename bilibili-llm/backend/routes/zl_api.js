/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-10 | 大模型：GLM-5.3-Flash
 * routes/zl_api.js - 全部接口统一路由文件（35 个接口按六大区块组织）
 * MVC 分层：本文件只做路由映射与鉴权拦截，业务逻辑全部在 controllers/ 各控制器中
 * 区块：一 健康检查 / 二 前台公开 / 三 用户认证 / 四 后台管理（统一鉴权）/ 五 AI 大模型 / 六 AI 会话
 */
const router = require('express').Router();
const biz = require('../controllers/zl_bizController');
const auth = require('../controllers/zl_authController');
const admin = require('../controllers/zl_adminController');
const ai = require('../controllers/zl_aiController');
const sess = require('../controllers/zl_sessionController');

// ===== 一、健康检查（公开） =====
router.get('/zl_hello', (req, res) => {
    res.json({ code: 0, msg: 'ok', data: '哔哩哔哩 AI 助手后端运行中' });
});

// ===== 二、前台公开接口（无需登录） =====
router.get('/videos', biz.zlVideoList);         // 视频列表 GET /api/videos?page=&size=&category=&kw=
router.get('/videos/:id', biz.zlVideoDetail);   // 视频详情 GET /api/videos/:id（详情页 URL 传参取 id）
router.get('/search', biz.zlSearch);            // 关键词搜索 GET /api/search?kw=&page=&size=
router.get('/categories', biz.zlCategoryList);  // 分类列表 GET /api/categories
router.get('/comics', biz.zlComicList);         // 漫画榜单 GET /api/comics?rank=japan|china|free

// ===== 三、用户认证接口（注册/登录公开，me 需登录） =====
router.post('/user/register', auth.zlRegister);       // 注册 POST /api/user/register
router.post('/user/login', auth.zlLogin);              // 登录 POST /api/user/login（返回 token）
router.post('/user/sms-code', auth.zlSendSmsCode);     // 发送验证码 POST /api/user/sms-code（演示回显）
router.post('/user/phone-login', auth.zlPhoneLogin);   // 手机号验证码登录/自动注册 POST /api/user/phone-login
router.get('/user/me', auth.zlAuthRequired, auth.zlMe); // 当前用户 GET /api/user/me（需登录）

// ===== 四、后台管理接口（统一鉴权：未登录返回 401） =====
router.use('/admin', auth.zlAuthRequired); // 管理接口统一拦截，含仪表盘统计接口

router.get('/admin/stat/overview', biz.zlStatOverview); // 仪表盘统计 GET /api/admin/stat/overview（图表真实数据，需登录）

// 视频管理（列表/搜索/分页/增删改）
router.get('/admin/videos', admin.zlAdminVideoList);
router.post('/admin/videos', admin.zlAdminVideoAdd);
router.put('/admin/videos/:id', admin.zlAdminVideoUpdate);
router.delete('/admin/videos/:id', admin.zlAdminVideoRemove);

// 分类管理（列表/增删改）
router.get('/admin/categories', admin.zlAdminCategoryList);
router.post('/admin/categories', admin.zlAdminCategoryAdd);
router.put('/admin/categories/:id', admin.zlAdminCategoryUpdate);
router.delete('/admin/categories/:id', admin.zlAdminCategoryRemove);

// 用户管理（列表/搜索/分页/增删改）
router.get('/admin/users', admin.zlAdminUserList);
router.post('/admin/users', admin.zlAdminUserAdd);
router.put('/admin/users/:id', admin.zlAdminUserUpdate);
router.delete('/admin/users/:id', admin.zlAdminUserRemove);

// 评论管理（列表/删除）
router.get('/admin/comments', admin.zlAdminCommentList);
router.put('/admin/comments/:id', admin.zlAdminCommentUpdate);
router.delete('/admin/comments/:id', admin.zlAdminCommentRemove);

// ===== 五、AI 大模型接口（对话/流式/语音识别/图像识别） =====
router.post('/ai/chat', ai.zlChat);                // 非流式对话 POST /api/ai/chat
router.post('/ai/chat/stream', ai.zlChatStream);   // SSE 流式对话 POST /api/ai/chat/stream
router.post('/ai/asr', ai.zlUpload.single('file'), ai.zlAsr);     // 语音识别 POST /api/ai/asr（录音转文字）
router.post('/ai/vision', ai.zlUpload.single('file'), ai.zlVision); // 图像识别 POST /api/ai/vision（图片找同款）

// ===== 六、AI 会话管理接口 =====
router.get('/zl_sessions', sess.zlList);                  // 会话列表 GET /api/zl_sessions
router.post('/zl_sessions', sess.zlCreate);              // 新建会话 POST /api/zl_sessions
router.put('/zl_sessions/:id', sess.zlRename);            // 重命名会话 PUT /api/zl_sessions/:id
router.delete('/zl_sessions/:id', sess.zlRemove);         // 删除会话 DELETE /api/zl_sessions/:id（级联删除消息）
router.get('/zl_sessions/:id/messages', sess.zlMessages); // 历史消息回放 GET /api/zl_sessions/:id/messages

module.exports = router;
