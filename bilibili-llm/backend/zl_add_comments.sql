-- 给视频 7 添加 3 条评论（姓名：周丽 | 学号：24001010532）
USE zl_bilibili_llm;

INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count, zl_created_at)
VALUES (7, '语文之美', '看完这个视频我哭了，原来语文这么浪漫！', 21500, NOW());

INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count, zl_created_at)
VALUES (7, '路人甲', '高中时没好好学语文，现在后悔了', 12800, NOW());

INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count, zl_created_at)
VALUES (7, '唐诗宋词爱好者', '桃花坞里桃花庵，桃花庵下桃花仙 —— 唐寅', 8600, NOW());

SELECT zl_id, zl_user_name, zl_content, zl_like_count FROM zl_comment WHERE zl_video_id=7;
