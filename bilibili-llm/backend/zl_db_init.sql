-- ============================================================
-- 姓名：周丽 | 学号：24001010532
-- 时间：2026-12-05 | 大模型：GLM-5.3-Flash
-- zl_db_init.sql - 哔哩哔哩 AI 助手数据库重建脚本（手动重建用）
-- 说明：后端启动时会自动执行建库建表与种子数据插入（config/zl_db.js），
--       本脚本用于在任意新机器上完整重建数据库，两者效果一致。
-- ============================================================

CREATE DATABASE IF NOT EXISTS zl_bilibili_llm DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE zl_bilibili_llm;

-- 会话表
CREATE TABLE IF NOT EXISTS zl_session (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '会话编号',
  zl_title VARCHAR(100) NOT NULL DEFAULT '新会话' COMMENT '会话标题',
  zl_summary TEXT COMMENT '早期对话压缩摘要（Token预算控制）',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  zl_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天会话表';

-- 消息表
CREATE TABLE IF NOT EXISTS zl_message (
  zl_id INT AUTO_INCREMENT PRIMARY KEY COMMENT '消息编号',
  zl_session_id INT NOT NULL COMMENT '所属会话编号',
  zl_role ENUM('user','assistant') NOT NULL COMMENT '消息角色',
  zl_content TEXT NOT NULL COMMENT '消息内容',
  zl_tokens INT NOT NULL DEFAULT 0 COMMENT '粗估Token数',
  zl_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  INDEX idx_zl_session (zl_session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI聊天消息表';

-- ============================================================
-- 测试数据：8 个会话
-- ============================================================
INSERT INTO zl_session (zl_title) VALUES
('弹幕礼仪怎么学'),
('大会员值不值得开'),
('投稿视频如何涨播放'),
('B站历史小问答'),
('充电计划是什么'),
('硬核会员答题攻略'),
('社区规则咨询'),
('番剧推荐求安利');

-- ============================================================
-- 测试数据：12 条消息（会话 id 按 1-8 对应上表插入顺序）
-- ============================================================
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
