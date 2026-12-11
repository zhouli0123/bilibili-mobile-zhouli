# zl_database.md - 数据库变更记录（追加写入，禁止覆盖）

2026-12-05 | 建库建表 + 种子数据（首次创建）

建库：`CREATE DATABASE IF NOT EXISTS zl_bilibili_llm DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;`

建表 1 —— AI 聊天会话表 zl_session：

```sql
CREATE TABLE IF NOT EXISTS zl_session (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '会话编号',
  zl_title VARCHAR(100) NOT NULL DEFAULT '新会话' COMMENT '会话标题',
  zl_summary TEXT COMMENT '早期对话压缩摘要（Token预算控制）',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  zl_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天会话表';
```

建表 2 —— AI 聊天消息表 zl_message：

```sql
CREATE TABLE IF NOT EXISTS zl_message (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '消息编号',
  zl_session_id INT NOT NULL COMMENT '所属会话编号',
  zl_role ENUM('user','assistant') NOT NULL COMMENT '消息角色',
  zl_content TEXT NOT NULL COMMENT '消息内容',
  zl_tokens INT NOT NULL DEFAULT 0 COMMENT '粗估Token数',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  INDEX idx_zl_session (zl_session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天消息表';
```

种子测试数据（8 个会话 + 12 条消息，完整 SQL 见 backend/zl_db_init.sql）：

```sql
INSERT INTO zl_session (zl_title) VALUES
('弹幕礼仪怎么学'),('大会员值不值得开'),('投稿视频如何涨播放'),('B站历史小问答'),
('充电计划是什么'),('硬核会员答题攻略'),('社区规则咨询'),('番剧推荐求安利');

INSERT INTO zl_message (zl_session_id, zl_role, zl_content, zl_tokens) VALUES
(1, 'user', 'B站发弹幕有什么礼仪需要注意？', 12),
(1, 'assistant', '发弹幕主要注意：1. 不剧透关键剧情，使用【剧透】预警；2. 不引战、不刷屏、不发无意义字符；3. 空耳和玩梗适度，尊重UP主和其他观众。', 45),
(2, 'user', '大会员有什么权益？', 10),
(2, 'assistant', '大会员权益包括：专属番剧影视、1080P高码率、大额免流、专属表情与挂件、评论表情等。若常看独家内容比较划算。', 50),
(2, 'user', '连续包月多少钱？', 9),
(3, 'user', '新UP主怎么提高播放量？', 12),
(3, 'assistant', '建议：1. 打磨封面与标题；2. 选准分区和标签；3. 保持稳定更新频率；4. 积极回复评论提升互动率。', 48),
(4, 'user', 'B站是哪一年创立的？', 11),
(5, 'user', '充电计划是什么意思？', 11),
(6, 'user', '硬核会员答题有什么技巧？', 13),
(7, 'user', '什么样的内容会被删评论？', 13),
(8, 'user', '最近有什么好看的番剧推荐？', 14);
```

2026-12-05 | 接口实测记录

- 实测触发上下文压缩：向会话 3 连续发送两条约 2168 字的长消息后，第三轮请求时早期 3 条消息超过 3000 Token 预算，自动调用大模型生成摘要并写入 zl_session.zl_summary，后续请求以「system + 摘要 + 最近原文」组装 messages。
- 实测后已清理测试消息（DELETE FROM zl_message WHERE zl_id>12），恢复种子状态。

2026-12-07 | 三级项目业务实体扩展（分类 / 视频 / 用户 / 评论）

建表 3 —— 视频分类表 zl_category：

```sql
CREATE TABLE IF NOT EXISTS zl_category (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '分类编号',
  zl_name VARCHAR(50) NOT NULL COMMENT '分类名称',
  zl_sort INT NOT NULL DEFAULT 0 COMMENT '排序权重',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频分类表';
```

建表 4 —— 视频内容表 zl_video：

```sql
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频内容表';
```

建表 5 —— 前台用户表 zl_user（密码 SHA256 哈希存储）：

```sql
CREATE TABLE IF NOT EXISTS zl_user (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '用户编号',
  zl_username VARCHAR(50) NOT NULL COMMENT '登录账号',
  zl_password VARCHAR(255) NOT NULL COMMENT '密码（加密存储）',
  zl_nickname VARCHAR(50) NOT NULL COMMENT '昵称',
  zl_avatar VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像路径',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  UNIQUE KEY uk_zl_username (zl_username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='前台用户表';
```

建表 6 —— 视频评论表 zl_comment：

```sql
CREATE TABLE IF NOT EXISTS zl_comment (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '评论编号',
  zl_video_id INT NOT NULL COMMENT '所属视频编号',
  zl_user_name VARCHAR(50) NOT NULL COMMENT '评论者昵称',
  zl_content VARCHAR(500) NOT NULL COMMENT '评论内容',
  zl_like_count INT NOT NULL DEFAULT 0 COMMENT '评论点赞数',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '评论时间',
  INDEX idx_zl_video (zl_video_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='视频评论表';
```

种子数据：6 个分类、10 条视频、1 个演示用户（demo / 123456，密码 SHA256）、5 条评论，完整 SQL 见 `zl_db_init.sql`。仅凭本文件与 zl_db_init.sql 即可在新机器上完整重建数据库并恢复测试数据。


## 2026-12-07 追加：漫画榜单表 zl_comic 与 zl_user 手机号列（周丽 | GLM-5.3-Flash）

漫画页 comic.html 需要 JSON 驱动的榜单数据，新增漫画榜单实体；手机号验证码登录/自动注册需要绑定手机号字段。

### 执行顺序 1：zl_user 表增加手机号列（老库升级）

```sql
ALTER TABLE zl_user ADD COLUMN zl_phone VARCHAR(20) NOT NULL DEFAULT '' COMMENT '绑定手机号' AFTER zl_avatar;
ALTER TABLE zl_user ADD INDEX idx_zl_phone (zl_phone);
```

### 执行顺序 2：新建漫画榜单表

```sql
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='漫画榜单表';
```

### 执行顺序 3：漫画测试数据（15 条，三个榜单各 5 条）

```sql
INSERT INTO zl_comic (zl_title, zl_author, zl_publisher, zl_type, zl_episode, zl_cover, zl_rank_type, zl_sort) VALUES
('名侦探柯南','青山刚昌','小学馆','悬疑灵异','更新至1170话','images/picture/sou4.jpg','japan',1),
('航海王','尾田荣一郎','集英社','热血','更新至1201话','images/picture/hot5.jpg','japan',2),
('人间同学入魔了！','西修','秋田书店','奇幻','更新至469话','images/picture/hot3.jpg','japan',3),
('香格里拉边境','硬梨菜','二三言合 讲谈社','科幻冒险','更新至201话','images/picture/hot1.jpg','japan',4),
('炎炎消防队','大久保笃','讲谈社','热血','更新至412话','images/picture/hot2.jpg','japan',5),
('灵笼','艺画开天','哔哩哔哩漫画','末世科幻','更新至88话','images/picture/sou5.jpg','china',1),
('凡人修仙传','忘语','哔哩哔哩漫画','玄幻修仙','更新至326话','images/picture/hot1.jpg','china',2),
('时光代理人','李豪凌','哔哩哔哩漫画','都市奇幻','更新至154话','images/picture/sou2.jpg','china',3),
('大王饶命','会说话的肘子','哔哩哔哩漫画','都市脑洞','更新至297话','images/picture/hot4.jpg','china',4),
('伍六七：黑白双龙','何小疯','啊哈娱乐','热血搞笑','更新至132话','images/picture/sou3.jpg','china',5),
('蜡笔小新','臼井仪人','双叶社','搞笑日常','更新至1024话','images/picture/sou3.jpg','free',1),
('编舟记','三浦紫苑','新潮社','职场治愈','更新至56话','images/picture/sou1.jpg','free',2),
('玄学提示远离面相焦虑','咕啾组','哔哩哔哩漫画','爆笑玄学','更新至89话','images/picture/hot2.jpg','free',3),
('考公小白一开始怎么办','麦哆漫画','哔哩哔哩漫画','励志成长','更新至45话','images/picture/sou2.jpg','free',4),
('跟着书本去旅行 纪漫画版','人教读库','哔哩哔哩漫画','科普纪实','更新至38话','images/picture/sou4.jpg','free',5);
```

### 执行顺序 4：修正演示用户密码哈希（zl_db_init.sql 同步更新）

```sql
-- 123456 的 SHA256 哈希（此前 init.sql 注释中误写为 MD5 值，予以修正）
UPDATE zl_user SET zl_password='8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92' WHERE zl_username='demo';
```

以上 SQL 已同步写入 `zl_db_init.sql` 与 `config/zl_db.js` 自动初始化逻辑，仅凭本文件与 zl_db_init.sql 即可在新机器上完整重建数据库。
