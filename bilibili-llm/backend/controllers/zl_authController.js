/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * controllers/zl_authController.js - 登录注册与鉴权控制器（密码 SHA256 哈希，token 内存签发）
 */
const crypto = require('crypto');
const { zlPool } = require('../config/zl_db');

// 简易内存 token 表：token -> { userId, username, nickname }（课程作业演示用）
const zlTokenStore = new Map();

function zlHashPwd(pwd) {
  return crypto.createHash('sha256').update(String(pwd)).digest('hex');
}

function zlIssueToken(user) {
  const token = crypto.randomBytes(24).toString('hex');
  zlTokenStore.set(token, { userId: user.zl_id, username: user.zl_username, nickname: user.zl_nickname });
  return token;
}

// POST /api/user/register  { username, password, nickname }
async function zlRegister(req, res) {
  try {
    const { username, password, nickname } = req.body || {};
    if (!username || !password || !nickname) {
      return res.json({ code: 4001, msg: '参数缺失：账号、密码、昵称不能为空', data: null });
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return res.json({ code: 4002, msg: '账号需为 3-20 位字母、数字或下划线', data: null });
    }
    if (String(password).length < 6) {
      return res.json({ code: 4003, msg: '密码长度不能少于 6 位', data: null });
    }
    const [exist] = await zlPool.query('SELECT zl_id FROM zl_user WHERE zl_username=?', [username]);
    if (exist.length) return res.json({ code: 4004, msg: '该账号已被注册', data: null });

    const hash = zlHashPwd(password);
    const [r] = await zlPool.query(
      'INSERT INTO zl_user (zl_username, zl_password, zl_nickname) VALUES (?,?,?)',
      [username, hash, nickname]
    );
    res.json({ code: 0, msg: '注册成功', data: { userId: r.insertId, username, nickname } });
  } catch (e) {
    console.error('注册失败：', e.message);
    res.json({ code: 5003, msg: '注册失败：' + e.message, data: null });
  }
}

// POST /api/user/login  { username, password } -> { token, user }
async function zlLogin(req, res) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.json({ code: 4001, msg: '参数缺失：账号、密码不能为空', data: null });
    }
    const [rows] = await zlPool.query('SELECT * FROM zl_user WHERE zl_username=?', [username]);
    if (!rows.length) return res.json({ code: 4002, msg: '账号不存在', data: null });
    const user = rows[0];
    if (zlHashPwd(password) !== user.zl_password) {
      return res.json({ code: 4003, msg: '密码错误', data: null });
    }
    const token = zlIssueToken(user);
    res.json({
      code: 0, msg: '登录成功',
      data: { token, user: { userId: user.zl_id, username: user.zl_username, nickname: user.zl_nickname, avatar: user.zl_avatar } }
    });
  } catch (e) {
    console.error('登录失败：', e.message);
    res.json({ code: 5003, msg: '登录失败：' + e.message, data: null });
  }
}

// 鉴权中间件：校验请求头 Authorization: Bearer <token>，未登录返回 401
function zlAuthRequired(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const session = token && zlTokenStore.get(token);
  if (!session) {
    return res.status(401).json({ code: 401, msg: '未登录或登录已过期，请重新登录', data: null });
  }
  req.zlSession = session;
  next();
}

// 演示验证码表：phone -> { code, expiresAt }（无短信网关，验证码随响应回显）
const zlSmsStore = new Map();

// POST /api/user/sms-code  { phone } -> 发送验证码（演示环境直接回显）
async function zlSendSmsCode(req, res) {
  try {
    const phone = String((req.body || {}).phone || '').trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return res.json({ code: 4005, msg: '请输入正确的 11 位手机号', data: null });
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    zlSmsStore.set(phone, { code, expiresAt: Date.now() + 5 * 60 * 1000 });
    res.json({ code: 0, msg: '验证码已发送（演示环境直接回显）', data: { phone, demoCode: code } });
  } catch (e) {
    console.error('发送验证码失败：', e.message);
    res.json({ code: 5003, msg: '发送验证码失败：' + e.message, data: null });
  }
}

// POST /api/user/phone-login  { phone, code } -> 验证登录，未注册手机号自动注册
async function zlPhoneLogin(req, res) {
  try {
    const { phone, code } = req.body || {};
    const p = String(phone || '').trim();
    if (!/^1[3-9]\d{9}$/.test(p)) {
      return res.json({ code: 4005, msg: '请输入正确的 11 位手机号', data: null });
    }
    const record = zlSmsStore.get(p);
    if (!record || record.expiresAt < Date.now()) {
      return res.json({ code: 4006, msg: '验证码已过期，请重新获取', data: null });
    }
    if (String(code || '').trim() !== record.code) {
      return res.json({ code: 4007, msg: '验证码错误', data: null });
    }
    zlSmsStore.delete(p);

    // 查找手机号绑定用户；不存在则自动注册（密码保存为随机串的哈希，仅支持手机验证码登录）
    const [rows] = await zlPool.query('SELECT * FROM zl_user WHERE zl_phone=? LIMIT 1', [p]);
    let user;
    if (rows.length) {
      user = rows[0];
    } else {
      const username = 'bili_' + p;
      const randPwd = crypto.randomBytes(16).toString('hex');
      try {
        const [r] = await zlPool.query(
          'INSERT INTO zl_user (zl_username, zl_password, zl_nickname, zl_phone) VALUES (?,?,?,?)',
          [username, zlHashPwd(randPwd), 'bili_' + p.slice(-4) + Math.floor(Math.random() * 90 + 10), p]
        );
        const [created] = await zlPool.query('SELECT * FROM zl_user WHERE zl_id=?', [r.insertId]);
        user = created[0];
      } catch (e) {
        // 用户名撞车等异常：改为按账号查询
        const [again] = await zlPool.query('SELECT * FROM zl_user WHERE zl_username=?', [username]);
        if (!again.length) throw e;
        user = again[0];
      }
    }
    const token = zlIssueToken(user);
    res.json({
      code: 0, msg: rows.length ? '登录成功' : '验证成功，已自动注册并登录',
      data: { token, user: { userId: user.zl_id, username: user.zl_username, nickname: user.zl_nickname, avatar: user.zl_avatar } }
    });
  } catch (e) {
    console.error('手机号登录失败：', e.message);
    res.json({ code: 5003, msg: '手机号登录失败：' + e.message, data: null });
  }
}

// GET /api/user/me  当前登录用户信息
async function zlMe(req, res) {
  res.json({ code: 0, msg: 'ok', data: req.zlSession });
}

module.exports = { zlRegister, zlLogin, zlMe, zlAuthRequired, zlSendSmsCode, zlPhoneLogin, zlTokenStore };
