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

  // ===== 三级项目业务实体：分类 / 视频 / 用户 / 评论 =====
  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_category (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '分类编号',
      zl_name VARCHAR(50) NOT NULL COMMENT '分类名称',
      zl_sort INT NOT NULL DEFAULT 0 COMMENT '排序权重',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频分类表'
  `);

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_video (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '视频编号',
      zl_title VARCHAR(200) NOT NULL COMMENT '视频标题',
      zl_cover VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面图路径',
      zl_up_name VARCHAR(50) NOT NULL COMMENT 'UP主名称',
      zl_category_id INT NOT NULL COMMENT '所属分类编号',
      zl_desc TEXT COMMENT '视频简介',
      zl_play_count INT NOT NULL DEFAULT 0 COMMENT '播放量',
      zl_danmaku_count INT NOT NULL DEFAULT 0 COMMENT '弹幕数',
      zl_like_count INT NOT NULL DEFAULT 0 COMMENT '点赞数',
      zl_duration VARCHAR(10) NOT NULL DEFAULT '00:00' COMMENT '时长',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间',
      INDEX idx_zl_category (zl_category_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频内容表'
  `);

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_user (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '用户编号',
      zl_username VARCHAR(50) NOT NULL COMMENT '登录账号',
      zl_password VARCHAR(255) NOT NULL COMMENT '密码（加密存储）',
      zl_nickname VARCHAR(50) NOT NULL COMMENT '昵称',
      zl_avatar VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像路径',
      zl_phone VARCHAR(20) NOT NULL DEFAULT '' COMMENT '绑定手机号',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
      UNIQUE KEY uk_zl_username (zl_username),
      INDEX idx_zl_phone (zl_phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='前台用户表'
  `);

  // 旧库升级：为 zl_user 补充 zl_phone 列（已存在则忽略报错）
  try {
    await zlPool.query("ALTER TABLE zl_user ADD COLUMN zl_phone VARCHAR(20) NOT NULL DEFAULT '' COMMENT '绑定手机号' AFTER zl_avatar");
  } catch (e) { /* 列已存在 */ }

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_comment (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '评论编号',
      zl_video_id INT NOT NULL COMMENT '所属视频编号',
      zl_user_name VARCHAR(50) NOT NULL COMMENT '评论者昵称',
      zl_content VARCHAR(500) NOT NULL COMMENT '评论内容',
      zl_like_count INT NOT NULL DEFAULT 0 COMMENT '评论点赞数',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '评论时间',
      INDEX idx_zl_video (zl_video_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频评论表'
  `);

  await zlPool.query(`
    CREATE TABLE IF NOT EXISTS zl_comic (
      zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '漫画编号',
      zl_title VARCHAR(100) NOT NULL COMMENT '漫画名称',
      zl_author VARCHAR(50) NOT NULL COMMENT '作者',
      zl_publisher VARCHAR(50) NOT NULL DEFAULT '' COMMENT '出品方',
      zl_type VARCHAR(20) NOT NULL DEFAULT '' COMMENT '题材类型',
      zl_episode VARCHAR(30) NOT NULL DEFAULT '' COMMENT '更新话数（如 1170话）',
      zl_cover VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面图路径',
      zl_rank_type ENUM('japan','china','free') NOT NULL DEFAULT 'japan' COMMENT '所属榜单',
      zl_sort INT NOT NULL DEFAULT 0 COMMENT '榜单排名',
      zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
      INDEX idx_zl_rank (zl_rank_type, zl_sort)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='漫画榜单表'
  `);

  // 漫画种子数据（三个榜单，封面复用 frontend/images/picture 本地图片）
  const [comicRows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_comic');
  if (comicRows[0].zl_count === 0) {
    const comics = [
      ['名侦探柯南', '青山刚昌', '小学馆', '悬疑灵异', '更新至1170话', 'images/picture/comic_conan.jpg', 'japan', 1],
      ['航海王', '尾田荣一郎', '集英社', '热血', '更新至1201话', 'images/picture/comic_onepiece.jpg', 'japan', 2],
      ['人间同学入魔了！', '西修', '秋田书店', '奇幻', '更新至469话', 'images/picture/comic_iruma.jpg', 'japan', 3],
      ['香格里拉边境~粪作猎人向神作游戏前进~', '硬梨菜 不二凉介', '讲谈社', '科幻冒险', '更新至201话', 'images/picture/comic_shangrila.jpg', 'japan', 4],
      ['炎炎消防队', '大久保笃', '讲谈社', '热血', '更新至412话', 'images/picture/hot2.jpg', 'japan', 5],
      ['灵笼', '艺画开天', '哔哩哔哩漫画', '末世科幻', '更新至88话', 'images/picture/sou5.jpg', 'china', 1],
      ['凡人修仙传', '忘语', '哔哩哔哩漫画', '玄幻修仙', '更新至326话', 'images/picture/hot1.jpg', 'china', 2],
      ['时光代理人', '李豪凌', '哔哩哔哩漫画', '都市奇幻', '更新至154话', 'images/picture/sou2.jpg', 'china', 3],
      ['大王饶命', '会说话的肘子', '哔哩哔哩漫画', '都市脑洞', '更新至297话', 'images/picture/hot4.jpg', 'china', 4],
      ['伍六七：黑白双龙', '何小疯', '啊哈娱乐', '热血搞笑', '更新至132话', 'images/picture/sou3.jpg', 'china', 5],
      ['蜡笔小新', '臼井仪人', '双叶社', '搞笑日常', '更新至1024话', 'images/picture/sou3.jpg', 'free', 1],
      ['编舟记', '三浦紫苑', '新潮社', '职场治愈', '更新至56话', 'images/picture/sou1.jpg', 'free', 2],
      ['玄学提示远离面相焦虑', '咕啾组', '哔哩哔哩漫画', '爆笑玄学', '更新至89话', 'images/picture/hot2.jpg', 'free', 3],
      ['考公小白一开始怎么办', '麦哆漫画', '哔哩哔哩漫画', '励志成长', '更新至45话', 'images/picture/sou2.jpg', 'free', 4],
      ['跟着书本去旅行 纪漫画版', '人教读库', '哔哩哔哩漫画', '科普纪实', '更新至38话', 'images/picture/sou4.jpg', 'free', 5]
    ];
    for (const c of comics) {
      await zlPool.query(
        'INSERT INTO zl_comic (zl_title, zl_author, zl_publisher, zl_type, zl_episode, zl_cover, zl_rank_type, zl_sort) VALUES (?,?,?,?,?,?,?,?)',
        c
      );
    }
    console.log('已插入漫画种子数据：' + comics.length + ' 条');
  }

  // 分类种子数据
  const [catRows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_category');
  if (catRows[0].zl_count === 0) {
    const categories = [
      ['动画', 1], ['番剧', 2], ['影视', 3], ['美食', 4], ['知识', 5], ['游戏', 6]
    ];
    for (const [name, sort] of categories) {
      await zlPool.query('INSERT INTO zl_category (zl_name, zl_sort) VALUES (?,?)', [name, sort]);
    }
  }

  // 视频种子数据（封面复用本地已有图片）
  const [videoRows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_video');
  if (videoRows[0].zl_count === 0) {
    const videos = [
      ['凡人修仙传：第196话 慕兰之战20', 'images/picture/hot1.jpg', '哔哩哔哩国创', 2, '年番动画，慕兰之战高潮剧情，韩立率众再战慕兰部族。', 1205000, 8600, 52000, '21:31'],
      ['火爆全网 光速塌房 老赖之女也能洗白？', 'images/picture/hot2.jpg', '三代鹿人', 5, '社会热点评论解读，梳理事件时间线与争议焦点。', 745000, 3200, 50000, '10:02'],
      ['シャルル / flower 翻唱', 'images/picture/hot3.jpg', '須田景凪_balloon', 1, '经典日文歌曲翻唱，细腻声线与编曲改编。', 84000, 620, 6800, '3:49'],
      ['我在5:20睡觉，13:14准时起床', 'images/picture/hot4.jpg', '我不叫流星yu', 5, '日常vlog，记录规律作息的一天。', 375000, 1500, 120000, '0:41'],
      ['朋友的酒丨变成游戏了？！', 'images/picture/hot5.jpg', '官方频道', 6, '趣味二创，把经典歌曲做成游戏闯关画面。', 562000, 980, 21000, '15:26'],
      ['沪漂4年私藏的上海老字号美食攻略', 'images/picture/sou1.jpg', '魔都觅食记', 4, '超详细上海老字号美食清单，附地址与避坑建议。', 68000, 242, 3512, '12:08'],
      ['当语文远离了考试，才发现它的浪漫', 'images/picture/sou2.jpg', '山河书页', 5, '从文学文本出发，分享汉语言文字的美感与力量。', 233000, 503, 10000, '14:27'],
      ['超长食物的风也吹到了乡下', 'images/picture/sou3.jpg', '闲不住的阿俊', 4, '乡村美食制作，超长肉串现场烤制全过程。', 10000, 86, 3200, '8:40'],
      ['这才是成年人该看的电影，每一帧都是享受', 'images/picture/sou4.jpg', '影视解说君', 3, '高分电影片段混剪与镜头语言解析。', 126000, 856, 8000, '11:08'],
      ['天下英雄如过江之鲫 人中龙凤尚且举步维艰', 'images/picture/sou5.jpg', '历史风云', 3, '历史人物与典故解读，梳理乱世英雄起落。', 87000, 231, 4500, '3:52']
    ];
    for (const v of videos) {
      await zlPool.query(
        'INSERT INTO zl_video (zl_title, zl_cover, zl_up_name, zl_category_id, zl_desc, zl_play_count, zl_danmaku_count, zl_like_count, zl_duration) VALUES (?,?,?,?,?,?,?,?,?)',
        v
      );
    }
  }

  // 用户种子数据（密码经 crypto 哈希，演示账号：demo / 123456）
  const crypto = require('crypto');
  const [userRows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_user');
  if (userRows[0].zl_count === 0) {
    const hashPwd = crypto.createHash('sha256').update('123456').digest('hex');
    await zlPool.query(
      'INSERT INTO zl_user (zl_username, zl_password, zl_nickname, zl_avatar) VALUES (?,?,?,?)',
      ['demo', hashPwd, '小哔同学', 'images/picture/sou11.jpg']
    );
  }

  // 评论种子数据
  const [cmtRows] = await zlPool.query('SELECT COUNT(*) AS zl_count FROM zl_comment');
  if (cmtRows[0].zl_count === 0) {
    const comments = [
      [1, '弹幕小能手', '这集打斗场面太燃了，特效在线！', 326],
      [1, '追更人', '每周准时来打卡，期待下一话。', 108],
      [2, '理性观众', '希望up主保持中立，把事实讲清楚。', 76],
      [5, '游戏玩家', '这个二创脑洞可以，关卡设计很有意思。', 154],
      [6, '干饭人', '收藏了，周末就按这份攻略去打卡。', 92]
    ];
    for (const c of comments) {
      await zlPool.query(
        'INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (?,?,?,?)',
        c
      );
    }
  }

  // 会话与消息种子数据：表为空时插入 8 个会话 + 12 条消息，保证测试数据充足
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

