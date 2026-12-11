// 姓名：周丽 | 学号：24001010532 | 给所有视频批量添加评论
const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: 'localhost', user: 'root', password: '123456', database: 'zl_bilibili_llm'
  });

  // 先看有多少视频
  const [videos] = await conn.execute('SELECT zl_id, zl_title FROM zl_video ORDER BY zl_id');
  console.log('视频总数:', videos.length);

  // 评论素材池
  const commentPool = [
    { user: '小哔同学', content: '这个视频太赞了，三连支持！', likes: 5200 },
    { user: '路过的观众', content: '第一遍没看懂，二刷后完全被震撼了', likes: 3800 },
    { user: '弹幕护体', content: 'UP主更新好快，质量一直在线', likes: 2900 },
    { user: 'B站老粉', content: '从入门到入坑，这个系列追定了', likes: 1500 },
    { user: '深夜刷视频', content: '看完这个我久久不能平静', likes: 880 },
    { user: '萌新报到', content: '刚关注，请问这个视频是什么意思？', likes: 230 },
    { user: '周丽的小助手', content: '选题真不错，学到很多', likes: 450 },
    { user: '国创爱好者', content: '国创动画质量越来越高了', likes: 1200 },
    { user: '音乐区常客', content: 'BGM 很好听，求歌名', likes: 660 },
    { user: '美食探店', content: '看饿了，下次也要试试', likes: 310 }
  ];

  // 给每个视频插入 2 条评论（视频 7 已经有 3 条，跳过）
  let inserted = 0;
  for (const v of videos) {
    if (v.zl_id === 7) continue;
    const c1 = commentPool[v.zl_id % commentPool.length];
    const c2 = commentPool[(v.zl_id + 3) % commentPool.length];
    await conn.execute(
      'INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (?,?,?,?)',
      [v.zl_id, c1.user, c1.content, c1.likes]
    );
    await conn.execute(
      'INSERT INTO zl_comment (zl_video_id, zl_user_name, zl_content, zl_like_count) VALUES (?,?,?,?)',
      [v.zl_id, c2.user, c2.content, c2.likes]
    );
    inserted += 2;
  }

  // 汇总
  const [summary] = await conn.execute(
    'SELECT zl_video_id, COUNT(*) AS cnt FROM zl_comment GROUP BY zl_video_id ORDER BY zl_video_id'
  );
  console.log('本次插入:', inserted, '条');
  console.log('=== 各视频评论数 ===');
  summary.forEach(r => console.log(' 视频', r.zl_video_id, ':', r.cnt, '条评论'));
  await conn.end();
})();
