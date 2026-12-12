/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * controllers/zl_adminController.js - 后台管理控制器（视频/分类/用户/评论 增删改查 + 搜索 + 分页）
 */
const { zlPool } = require('../config/zl_db');
const crypto = require('crypto');

// 通用分页查询拼装
function zlPager(req) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.max(1, Number(req.query.size) || 10);
  return { page, size, offset: (page - 1) * size };
}

// ===== 视频管理 =====
async function zlAdminVideoList(req, res) {
  try {
    const { page, size, offset } = zlPager(req);
    const kw = (req.query.kw || '').trim();
    let where = 'WHERE 1=1';
    const params = [];
    if (kw) { where += ' AND v.zl_title LIKE ?'; params.push('%' + kw + '%'); }

    const [countRows] = await zlPool.query(`SELECT COUNT(*) AS total FROM zl_video v ${where}`, params);
    const [list] = await zlPool.query(
      `SELECT v.zl_id, v.zl_title, v.zl_up_name, c.zl_name AS zl_category_name,
              v.zl_play_count, v.zl_like_count, v.zl_duration, v.zl_created_at
       FROM zl_video v LEFT JOIN zl_category c ON v.zl_category_id=c.zl_id ${where}
       ORDER BY v.zl_id DESC LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );
    res.json({ code: 0, msg: 'ok', data: { total: countRows[0].total, page, size, list } });
  } catch (e) {
    res.json({ code: 5001, msg: '视频列表查询失败：' + e.message, data: null });
  }
}

async function zlAdminVideoAdd(req, res) {
  try {
    const { title, cover, upName, categoryId, desc, duration } = req.body || {};
    if (!title || !upName || !categoryId) {
      return res.json({ code: 4001, msg: '标题、UP主、分类不能为空', data: null });
    }
    const [r] = await zlPool.query(
      'INSERT INTO zl_video (zl_title, zl_cover, zl_up_name, zl_category_id, zl_desc, zl_duration) VALUES (?,?,?,?,?,?)',
      [title, cover || '', upName, categoryId, desc || '', duration || '00:00']
    );
    res.json({ code: 0, msg: '新增成功', data: { zl_id: r.insertId } });
  } catch (e) {
    res.json({ code: 5003, msg: '新增视频失败：' + e.message, data: null });
  }
}

async function zlAdminVideoUpdate(req, res) {
  try {
    const id = Number(req.params.id);
    const { title, cover, upName, categoryId, desc, duration } = req.body || {};
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    // 动态 UPDATE：只修改请求中传入的字段，未传字段保持原值（避免 NOT NULL 列被置空）
    const sets = [];
    const params = [];
    if (title !== undefined) { sets.push('zl_title=?'); params.push(title); }
    if (cover !== undefined) { sets.push('zl_cover=?'); params.push(cover); }
    if (upName !== undefined) { sets.push('zl_up_name=?'); params.push(upName); }
    if (categoryId !== undefined) { sets.push('zl_category_id=?'); params.push(Number(categoryId) || 1); }
    if (desc !== undefined) { sets.push('zl_desc=?'); params.push(desc); }
    if (duration !== undefined) { sets.push('zl_duration=?'); params.push(duration); }
    if (!sets.length) return res.json({ code: 4001, msg: '没有需要修改的字段', data: null });
    params.push(id);
    await zlPool.query(`UPDATE zl_video SET ${sets.join(', ')} WHERE zl_id=?`, params);
    res.json({ code: 0, msg: '修改成功', data: null });
  } catch (e) {
    res.json({ code: 5004, msg: '修改视频失败：' + e.message, data: null });
  }
}

async function zlAdminVideoRemove(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    await zlPool.query('DELETE FROM zl_comment WHERE zl_video_id=?', [id]);
    await zlPool.query('DELETE FROM zl_video WHERE zl_id=?', [id]);
    res.json({ code: 0, msg: '删除成功', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '删除视频失败：' + e.message, data: null });
  }
}

// ===== 分类管理 =====
async function zlAdminCategoryList(req, res) {
  try {
    const [list] = await zlPool.query('SELECT zl_id, zl_name, zl_sort, zl_created_at FROM zl_category ORDER BY zl_sort ASC');
    res.json({ code: 0, msg: 'ok', data: list });
  } catch (e) {
    res.json({ code: 5001, msg: '分类查询失败：' + e.message, data: null });
  }
}

async function zlAdminCategoryAdd(req, res) {
  try {
    const { name, sort } = req.body || {};
    if (!name) return res.json({ code: 4001, msg: '分类名称不能为空', data: null });
    const [r] = await zlPool.query('INSERT INTO zl_category (zl_name, zl_sort) VALUES (?,?)', [name, Number(sort) || 0]);
    res.json({ code: 0, msg: '新增成功', data: { zl_id: r.insertId } });
  } catch (e) {
    res.json({ code: 5003, msg: '新增分类失败：' + e.message, data: null });
  }
}

async function zlAdminCategoryUpdate(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    const { name, sort } = req.body || {};
    // 动态 UPDATE：只修改传入字段
    const sets = [];
    const params = [];
    if (name !== undefined) { sets.push('zl_name=?'); params.push(name); }
    if (sort !== undefined) { sets.push('zl_sort=?'); params.push(Number(sort) || 0); }
    if (!sets.length) return res.json({ code: 4001, msg: '没有需要修改的字段', data: null });
    params.push(id);
    await zlPool.query(`UPDATE zl_category SET ${sets.join(', ')} WHERE zl_id=?`, params);
    res.json({ code: 0, msg: '修改成功', data: null });
  } catch (e) {
    res.json({ code: 5004, msg: '修改分类失败：' + e.message, data: null });
  }
}

async function zlAdminCategoryRemove(req, res) {
  try {
    const id = Number(req.params.id);
    await zlPool.query('DELETE FROM zl_category WHERE zl_id=?', [id]);
    res.json({ code: 0, msg: '删除成功', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '删除分类失败：' + e.message, data: null });
  }
}

// ===== 用户管理 =====
async function zlAdminUserList(req, res) {
  try {
    const { page, size, offset } = zlPager(req);
    const kw = (req.query.kw || '').trim();
    let where = 'WHERE 1=1';
    const params = [];
    if (kw) { where += ' AND (zl_username LIKE ? OR zl_nickname LIKE ?)'; params.push('%' + kw + '%', '%' + kw + '%'); }
    const [countRows] = await zlPool.query(`SELECT COUNT(*) AS total FROM zl_user ${where}`, params);
    const [list] = await zlPool.query(
      `SELECT zl_id, zl_username, zl_nickname, zl_avatar, zl_created_at FROM zl_user ${where}
       ORDER BY zl_id DESC LIMIT ? OFFSET ?`, [...params, size, offset]
    );
    res.json({ code: 0, msg: 'ok', data: { total: countRows[0].total, page, size, list } });
  } catch (e) {
    res.json({ code: 5001, msg: '用户查询失败：' + e.message, data: null });
  }
}

// 后台新增用户（密码 SHA256 加密存储，用户名唯一）
async function zlAdminUserAdd(req, res) {
  try {
    const { username, password, nickname, avatar, phone } = req.body || {};
    if (!username || !password) {
      return res.json({ code: 4001, msg: '用户名与密码不能为空', data: null });
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return res.json({ code: 4001, msg: '用户名需为 3-20 位字母、数字或下划线', data: null });
    }
    if (String(password).length < 6) {
      return res.json({ code: 4001, msg: '密码长度不能少于 6 位', data: null });
    }
    const [dup] = await zlPool.query('SELECT zl_id FROM zl_user WHERE zl_username=?', [username]);
    if (dup.length > 0) {
      return res.json({ code: 4002, msg: '用户名已存在', data: null });
    }
    const hash = crypto.createHash('sha256').update(String(password)).digest('hex');
    const [r] = await zlPool.query(
      'INSERT INTO zl_user (zl_username, zl_password, zl_nickname, zl_avatar, zl_phone) VALUES (?,?,?,?,?)',
      [username, hash, nickname || 'bili_' + username, avatar || 'images/picture/sou11.jpg', phone || '']
    );
    res.json({ code: 0, msg: '新增成功', data: { zl_id: r.insertId } });
  } catch (e) {
    res.json({ code: 5003, msg: '新增用户失败：' + e.message, data: null });
  }
}

async function zlAdminUserUpdate(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：id 不能为空', data: null });
    const { nickname, avatar, password } = req.body || {};
    // 动态 UPDATE：只修改传入字段；密码传入时重新 SHA256 加密
    const sets = [];
    const params = [];
    if (nickname !== undefined) { sets.push('zl_nickname=?'); params.push(nickname); }
    if (avatar !== undefined) { sets.push('zl_avatar=?'); params.push(avatar); }
    if (password !== undefined && password !== '') {
      if (String(password).length < 6) {
        return res.json({ code: 4001, msg: '密码长度不能少于 6 位', data: null });
      }
      sets.push('zl_password=?');
      params.push(crypto.createHash('sha256').update(String(password)).digest('hex'));
    }
    if (!sets.length) return res.json({ code: 4001, msg: '没有需要修改的字段', data: null });
    params.push(id);
    await zlPool.query(`UPDATE zl_user SET ${sets.join(', ')} WHERE zl_id=?`, params);
    res.json({ code: 0, msg: '修改成功', data: null });
  } catch (e) {
    res.json({ code: 5004, msg: '修改用户失败：' + e.message, data: null });
  }
}

async function zlAdminUserRemove(req, res) {
  try {
    const id = Number(req.params.id);
    await zlPool.query('DELETE FROM zl_user WHERE zl_id=?', [id]);
    res.json({ code: 0, msg: '删除成功', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '删除用户失败：' + e.message, data: null });
  }
}

// ===== 评论管理 =====
async function zlAdminCommentList(req, res) {
  try {
    const { page, size, offset } = zlPager(req);
    const [countRows] = await zlPool.query('SELECT COUNT(*) AS total FROM zl_comment');
    const [list] = await zlPool.query(
      `SELECT cm.zl_id, cm.zl_video_id, v.zl_title, cm.zl_user_name, cm.zl_content, cm.zl_like_count, cm.zl_created_at
       FROM zl_comment cm LEFT JOIN zl_video v ON cm.zl_video_id=v.zl_id
       ORDER BY cm.zl_id DESC LIMIT ? OFFSET ?`, [size, offset]
    );
    res.json({ code: 0, msg: 'ok', data: { total: countRows[0].total, page, size, list } });
  } catch (e) {
    res.json({ code: 5001, msg: '评论查询失败：' + e.message, data: null });
  }
}

async function zlAdminCommentRemove(req, res) {
  try {
    const id = Number(req.params.id);
    await zlPool.query('DELETE FROM zl_comment WHERE zl_id=?', [id]);
    res.json({ code: 0, msg: '删除成功', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '删除评论失败：' + e.message, data: null });
  }
}

// 编辑评论：只允许修改评论内容 zl_content 与点赞数 zl_like_count（动态更新）
async function zlAdminCommentUpdate(req, res) {
  try {
    const id = Number(req.params.id);
    const { content, likeCount } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.json({ code: 4001, msg: '评论内容不能为空', data: null });
    }
    const like = Number(likeCount);
    await zlPool.query(
      'UPDATE zl_comment SET zl_content=?, zl_like_count=? WHERE zl_id=?',
      [String(content).trim(), isNaN(like) ? 0 : like, id]
    );
    res.json({ code: 0, msg: '评论已更新', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '更新评论失败：' + e.message, data: null });
  }
}

module.exports = {
  zlAdminVideoList, zlAdminVideoAdd, zlAdminVideoUpdate, zlAdminVideoRemove,
  zlAdminCategoryList, zlAdminCategoryAdd, zlAdminCategoryUpdate, zlAdminCategoryRemove,
  zlAdminUserList, zlAdminUserAdd, zlAdminUserUpdate, zlAdminUserRemove,
  zlAdminCommentList, zlAdminCommentRemove, zlAdminCommentUpdate
};
