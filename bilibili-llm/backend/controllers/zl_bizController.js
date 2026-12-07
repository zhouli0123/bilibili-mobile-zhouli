/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * controllers/zl_bizController.js - 前台业务控制器（视频列表/详情/搜索/评论/统计）
 */
const { zlPool } = require('../config/zl_db');

// GET /api/videos?page=1&size=10&category=2&kw=关键词
async function zlVideoList(req, res) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.max(1, Number(req.query.size) || 10);
    const category = req.query.category ? Number(req.query.category) : null;
    const kw = (req.query.kw || '').trim();
    const offset = (page - 1) * size;

    let where = 'WHERE 1=1';
    const params = [];
    if (category) { where += ' AND v.zl_category_id=?'; params.push(category); }
    if (kw) { where += ' AND v.zl_title LIKE ?'; params.push('%' + kw + '%'); }

    const [countRows] = await zlPool.query(`SELECT COUNT(*) AS total FROM zl_video v ${where}`, params);
    const total = countRows[0].total;

    const [rows] = await zlPool.query(
      `SELECT v.zl_id, v.zl_title, v.zl_cover, v.zl_up_name, v.zl_category_id,
              c.zl_name AS zl_category_name, v.zl_play_count, v.zl_danmaku_count,
              v.zl_like_count, v.zl_duration, v.zl_created_at
       FROM zl_video v LEFT JOIN zl_category c ON v.zl_category_id = c.zl_id
       ${where} ORDER BY v.zl_created_at DESC LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );

    res.json({ code: 0, msg: 'ok', data: { total, page, size, list: rows } });
  } catch (e) {
    console.error('视频列表查询失败：', e.message);
    res.json({ code: 5001, msg: '视频列表查询失败：' + e.message, data: null });
  }
}

// GET /api/videos/:id 详情（含简介、互动数据、相关推荐、评论）
async function zlVideoDetail(req, res) {
  try {
    const id = Number(req.params.id);
    if (!id) return res.json({ code: 4001, msg: '参数缺失：视频 id 不能为空', data: null });

    const [vRows] = await zlPool.query(
      `SELECT v.*, c.zl_name AS zl_category_name
       FROM zl_video v LEFT JOIN zl_category c ON v.zl_category_id = c.zl_id
       WHERE v.zl_id=?`, [id]
    );
    if (!vRows.length) return res.json({ code: 4002, msg: '视频不存在：' + id, data: null });
    const video = vRows[0];

    const [comments] = await zlPool.query(
      'SELECT zl_id, zl_user_name, zl_content, zl_like_count, zl_created_at FROM zl_comment WHERE zl_video_id=? ORDER BY zl_id DESC',
      [id]
    );

    const [related] = await zlPool.query(
      `SELECT zl_id, zl_title, zl_cover, zl_up_name, zl_play_count, zl_duration
       FROM zl_video WHERE zl_id<>? AND zl_category_id=? ORDER BY zl_play_count DESC LIMIT 4`,
      [id, video.zl_category_id]
    );

    res.json({ code: 0, msg: 'ok', data: { video, comments, related } });
  } catch (e) {
    console.error('视频详情查询失败：', e.message);
    res.json({ code: 5001, msg: '视频详情查询失败：' + e.message, data: null });
  }
}

// GET /api/search?kw=关键词&page=1&size=10 关键词搜索（标题 + UP主）
async function zlSearch(req, res) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.max(1, Number(req.query.size) || 10);
    const kw = (req.query.kw || '').trim();
    if (!kw) return res.json({ code: 4001, msg: '参数缺失：搜索关键词不能为空', data: null });
    const offset = (page - 1) * size;
    const like = '%' + kw + '%';

    const [countRows] = await zlPool.query(
      'SELECT COUNT(*) AS total FROM zl_video WHERE zl_title LIKE ? OR zl_up_name LIKE ?', [like, like]
    );
    const [rows] = await zlPool.query(
      `SELECT zl_id, zl_title, zl_cover, zl_up_name, zl_play_count, zl_danmaku_count, zl_duration
       FROM zl_video WHERE zl_title LIKE ? OR zl_up_name LIKE ?
       ORDER BY zl_play_count DESC LIMIT ? OFFSET ?`,
      [like, like, size, offset]
    );
    res.json({ code: 0, msg: 'ok', data: { total: countRows[0].total, page, size, kw, list: rows } });
  } catch (e) {
    console.error('搜索失败：', e.message);
    res.json({ code: 5001, msg: '搜索失败：' + e.message, data: null });
  }
}

// GET /api/categories 分类列表
async function zlCategoryList(req, res) {
  try {
    const [rows] = await zlPool.query('SELECT zl_id, zl_name, zl_sort FROM zl_category ORDER BY zl_sort ASC');
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    res.json({ code: 5001, msg: '分类查询失败：' + e.message, data: null });
  }
}

// GET /api/comics?rank=japan|china|free 漫画榜单列表
async function zlComicList(req, res) {
  try {
    const rank = ['japan', 'china', 'free'].includes(req.query.rank) ? req.query.rank : 'japan';
    const [rows] = await zlPool.query(
      `SELECT zl_id, zl_title, zl_author, zl_publisher, zl_type, zl_episode, zl_cover, zl_rank_type, zl_sort
       FROM zl_comic WHERE zl_rank_type=? ORDER BY zl_sort ASC`, [rank]
    );
    res.json({ code: 0, msg: 'ok', data: { rank, list: rows } });
  } catch (e) {
    console.error('漫画榜单查询失败：', e.message);
    res.json({ code: 5001, msg: '漫画榜单查询失败：' + e.message, data: null });
  }
}

// GET /api/admin/stat/overview 仪表盘统计（真实数据驱动）
async function zlStatOverview(req, res) {
  try {
    const [videoCount] = await zlPool.query('SELECT COUNT(*) AS n FROM zl_video');
    const [userCount] = await zlPool.query('SELECT COUNT(*) AS n FROM zl_user');
    const [commentCount] = await zlPool.query('SELECT COUNT(*) AS n FROM zl_comment');
    const [categoryStat] = await zlPool.query(
      `SELECT c.zl_name AS name, COUNT(v.zl_id) AS value
       FROM zl_category c LEFT JOIN zl_video v ON c.zl_id = v.zl_category_id
       GROUP BY c.zl_id, c.zl_name ORDER BY value DESC`
    );
    const [hotVideos] = await zlPool.query(
      'SELECT zl_title AS name, zl_play_count AS value FROM zl_video ORDER BY zl_play_count DESC LIMIT 5'
    );
    res.json({
      code: 0, msg: 'ok',
      data: {
        totals: { video: videoCount[0].n, user: userCount[0].n, comment: commentCount[0].n },
        categoryStat,
        hotVideos
      }
    });
  } catch (e) {
    console.error('统计接口失败：', e.message);
    res.json({ code: 5001, msg: '统计接口失败：' + e.message, data: null });
  }
}

module.exports = { zlVideoList, zlVideoDetail, zlSearch, zlCategoryList, zlComicList, zlStatOverview };
