/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * config/zl_db.js - MySQL 连接池与建库建表初始化（含种子测试数据）
 */
const mysql = require('mysql2/promise');

const zlPool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_NAME || 'zl_bilibili_llm',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: true // 本地 MySQL8 caching_sha2_password 认证需要
});

// 初始化：建库、建表，表为空时插入种子测试数据
async function zlInit() {
  const dbName = process.env.DB_NAME || 'zl_bilibili_llm';
  const boot = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    allowPublicKeyRetrieval: true
  });
  await boot.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await boot.end();

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_session (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '会话编号',
      zl_title VARCHAR(100) NOT NULL DEFAULT '新会话' COMMENT '会话标题',
      zl_summary TEXT COMMENT '早期对话压缩摘要（Token预算控制）',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
      zl_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天会话表'
  `);

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_message (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '消息编号',
      zl_session_id INT NOT NULL COMMENT '所属会话编号',
      zl_role ENUM('user','assistant') NOT NULL COMMENT '消息角色',
      zl_content TEXT NOT NULL COMMENT '消息内容',
      zl_tokens INT NOT NULL DEFAULT 0 COMMENT '粗估Token数',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
      INDEX idx_zl_session (zl_session_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天消息表'
  `);

  // 种子数据：表为空时插入 8 个会话 + 12 条消息，保证测试数据充足
  const [rows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_session');
  if (rows[0].zl_count === 0) {
    const sessions = [
      ['弹幕礼仪怎么学', null],
      ['大会员值不值得开', null],
      ['投稿视频如何涨播放', null],
      ['B站历史小问答', null],
      ['充电计划是什么', null],
      ['硬核会员答题攻略', null],
      ['社区规则咨询', null],
      ['番剧推荐求安利', null]
    ];
    for (const [title] of sessions) {
      await zlPool.query(
        "INSERT INTO zl_session (zl_title) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM zl_session WHERE zl_title=?)",
        [title, title]
      );
    }
    const [sessRows] = await zlPool.query('SELECT zl_id, zl_title FROM zl_session');
    const idOf = {};
    sessRows.forEach(s => { idOf[s.zl_title] = s.zl_id; });

    const messages = [
      [idOf['弹幕礼仪怎么学'], 'user', 'B站发弹幕有什么礼仪需要注意？', 12],
      [idOf['弹幕礼仪怎么学'], 'assistant', '发弹幕主要注意：1. 不剧透关键剧情，使用【剧透】预警；2. 不引战、不刷屏、不发无意义字符；3. 空耳和玩梗适度，尊重UP主和其他观众。', 45],
      [idOf['大会员值不值得开'], 'user', '大会员有什么权益？', 10],
      [idOf['大会员值不值得开'], 'assistant', '大会员权益包括：专属番剧影视、1080P高码率、大额免流、专属表情与挂件、评论表情等。若常看独家内容比较划算。', 50],
      [idOf['大会员值不值得开'], 'user', '连续包月多少钱？', 9],
      [idOf['投稿视频如何涨播放'], 'user', '新UP主怎么提高播放量？', 12],
      [idOf['投稿视频如何涨播放'], 'assistant', '建议：1. 打磨封面与标题；2. 选准分区和标签；3. 保持稳定更新频率；4. 积极回复评论提升互动率。', 48],
      [idOf['B站历史小问答'], 'user', 'B站是哪一年创立的？', 11],
      [idOf['充电计划是什么'], 'user', '充电计划是什么意思？', 11],
      [idOf['硬核会员答题攻略'], 'user', '硬核会员答题有什么技巧？', 13],
      [idOf['社区规则咨询'], 'user', '什么样的内容会被删评论？', 13],
      [idOf['番剧推荐求安利'], 'user', '最近有什么好看的番剧推荐？', 14]
    ];
    for (const [sid, role, content, tokens] of messages) {
      if (!sid) continue;
      await zlPool.query(
        'INSERT INTO zl_message (zl_session_id, zl_role, zl_content, zl_tokens) VALUES (?,?,?,?)',
        [sid, role, content, tokens]
      );
    }
    console.log('已插入种子测试数据：8 个会话、12 条消息');
  }
}

module.exports = { zlPool, zlInit };
