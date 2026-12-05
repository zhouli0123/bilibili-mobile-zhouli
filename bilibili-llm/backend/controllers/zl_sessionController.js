/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * controllers/zl_sessionController.js - 会话管理控制器（MVC）
 */
const { zlPool } = require('../config/zl_db');

// GET /api/zl_sessions 会话列表（按更新时间倒序）
async function zlList(req, res) {
  try {
    const [rows] = await zlPool.query(
      'SELECT zl_id, zl_title, zl_summary, zl_created_at, zl_updated_at FROM zl_session ORDER BY zl_updated_at DESC'
    );
    console.log('会话列表：', rows.length, '条');
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    console.error('查询会话列表失败：', e.message);
    res.json({ code: 5002, msg: '查询会话列表失败：' + e.message, data: null });
  }
}

// POST /api/zl_sessions 新建会话 { title? }
async function zlCreate(req, res) {
  try {
    const title = (req.body && req.body.title) ? String(req.body.title).slice(0, 100) : '新会话';
    const [r] = await zlPool.query('INSERT INTO zl_session (zl_title) VALUES (?)', [title]);
    console.log('新建会话：', r.insertId, title);
    res.json({ code: 0, msg: 'ok', data: { zl_id: r.insertId, zl_title: title } });
  } catch (e) {
    console.error('新建会话失败：', e.message);
    res.json({ code: 5003, msg: '新建会话失败：' + e.message, data: null });
  }
}

// PUT /api/zl_sessions/:id 重命名 { title }
async function zlRename(req, res) {
  try {
    const id = Number(req.params.id);
    const title = req.body && req.body.title ? String(req.body.title).trim().slice(0, 100) : '';
    if (!id || !title) {
      return res.json({ code: 4001, msg: '参数缺失：id 与 title 不能为空', data: null });
    }
    await zlPool.query('UPDATE zl_session SET zl_title=? WHERE zl_id=?', [title, id]);
    console.log('重命名会话：', id, '→', title);
    res.json({ code: 0, msg: 'ok', data: null });
  } catch (e) {
    console.error('重命名失败：', e.message);
    res.json({ code: 5004, msg: '重命名失败：' + e.message, data: null });
  }
}

// DELETE /api/zl_sessions/:id 删除会话及其消息
async function zlRemove(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    await zlPool.query('DELETE FROM zl_message WHERE zl_session_id=?', [id]);
    const [r] = await zlPool.query('DELETE FROM zl_session WHERE zl_id=?', [id]);
    console.log('删除会话：', id, '影响行数', r.affectedRows);
    res.json({ code: 0, msg: 'ok', data: null });
  } catch (e) {
    console.error('删除会话失败：', e.message);
    res.json({ code: 5005, msg: '删除会话失败：' + e.message, data: null });
  }
}

// GET /api/zl_sessions/:id/messages 历史消息回放
async function zlMessages(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    const [rows] = await zlPool.query(
      'SELECT zl_id, zl_role, zl_content, zl_created_at FROM zl_message WHERE zl_session_id=? ORDER BY zl_id ASC',
      [id]
    );
    console.log(`会话 ${id} 历史消息：`, rows.length, '条');
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    console.error('查询历史消息失败：', e.message);
    res.json({ code: 5006, msg: '查询历史消息失败：' + e.message, data: null });
  }
}

module.exports = { zlList, zlCreate, zlRename, zlRemove, zlMessages };
