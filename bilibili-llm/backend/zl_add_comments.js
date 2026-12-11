// 姓名：周丽 | 学号：24001010532 | 给视频7批量插入评论
const mysql = require('mysql2/promise');
(async () => {
  const conn = await mysql.createConnection({
    host: 'localhost', user: 'root', password: '123456', database: 'zl_bilibili_llm'
  });
  await conn.execute("INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (7, '语文之美', '看完这个视频我哭了，原来语文这么浪漫！', 21500)");
  await conn.execute("INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (7, '路人甲', '高中时没好好学语文，现在后悔了', 12800)");
  await conn.execute("INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (7, '唐诗宋词爱好者', '桃花坞里桃花庵，桃花庵下桃花仙 —— 唐寅', 8600)");
  const [rows] = await conn.execute('SELECT zl_id, zl_user_name, zl_content, zl_like_count FROM zl_comment WHERE zl_video_id=7');
  console.log('视频7 现有评论数:', rows.length);
  rows.forEach(r => console.log(' -', r.zl_user_name, ':', r.zl_content, '(赞', r.zl_like_count, ')'));
  await conn.end();
})();
