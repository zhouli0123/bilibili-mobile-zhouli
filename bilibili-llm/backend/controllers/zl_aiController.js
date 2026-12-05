/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * controllers/zl_aiController.js - AI 聊天核心控制器
 * 实现：消息落库 / 多轮上下文组装 / Token 预算控制与历史压缩 /
 *       SSE 流式输出 / Token 用量统计 / 60 秒请求超时控制 /
 *       语音识别（录音转文字，转发硅基流动 SenseVoiceSmall）/
 *       图像识别（上传图片找同款，转发硅基流动 Qwen3-VL）/ 控制台留证
 */
const { zlPool } = require('../config/zl_db');
const multer = require('multer');

// 语音上传仅入内存（单文件，字段名 file，上限 10MB）
const zlUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

// 系统提示词（角色设定 + 任务约束 + 输出格式）
const zlSystemPrompt = [
  '你是哔哩哔哩（bilibili）的官方智能助手「小哔」。',
  '【角色】热情、专业，语气轻快，可适度使用颜文字，但不过度。',
  '【任务】解答用户关于B站产品功能、社区规范、创作投稿、会员权益、番剧文化等问题，也可进行日常闲聊与知识问答。',
  '【约束】',
  '1. 全程使用简体中文回答。',
  '2. 不确定的事实要明确说明可能不准确，禁止编造具体数字、活动链接或UP主数据。',
  '3. 涉及社区行为时提醒用户遵守《哔哩哔哩社区规则》。',
  '4. 默认回答控制在300字以内，用户要求详细展开时可放宽。',
  '【输出格式】使用 Markdown：重点用**加粗**，步骤用有序列表，代码用代码块包裹。'
].join('\n');

// 历史消息 Token 预算（超出部分压缩为摘要）
const HISTORY_TOKEN_BUDGET = 3000;

// 大模型请求超时时间（毫秒）
const LLM_TIMEOUT = 60000;

// 粗估 Token 数：中日韩字符按 1 计，其余按 0.3 计
function zlEstimateTokens(text) {
  let t = 0;
  for (const ch of String(text || '')) {
    t += /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : 0.3;
  }
  return Math.ceil(t);
}

// 后端代理调用大模型（非流式），API Key 仅保存在服务端
// 返回 { content, usage }，usage 为模型实际 Token 用量（可能为 null）
async function zlCallLLM(messages) {
  const resp = await fetch(process.env.LLM_BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.LLM_API_KEY
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL,
      messages,
      stream: false
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT) // 超时控制：60 秒
  });
  const data = await resp.json();
  if (!resp.ok || !data.choices || !data.choices[0]) {
    throw new Error('模型返回异常：' + JSON.stringify(data).slice(0, 300));
  }
  return { content: data.choices[0].message.content, usage: data.usage || null };
}

// 后端代理调用大模型（流式），返回原始 Response 供调用方逐块读取 SSE
async function zlCallLLMStream(messages) {
  const resp = await fetch(process.env.LLM_BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.LLM_API_KEY
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL,
      messages,
      stream: true,
      stream_options: { include_usage: true } // 最后一帧携带 usage
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT + 60000) // 流式生成时间更长，放宽到 120 秒
  });
  if (!resp.ok || !resp.body) {
    const text = await resp.text().catch(() => '');
    throw new Error('模型返回异常：' + text.slice(0, 300));
  }
  return resp;
}

// 将早期对话压缩为摘要
async function zlSummarize(olderMessages) {
  const dialogText = olderMessages
    .map(m => (m.zl_role === 'user' ? '用户：' : '助手：') + m.zl_content)
    .join('\n');
  const sumMessages = [
    {
      role: 'system',
      content: '你是对话摘要助手。请把用户提供的多轮对话压缩成一段不超过300字的中文摘要，保留关键事实、结论与未决问题，不要添加评论。直接输出摘要正文。'
    },
    { role: 'user', content: dialogText }
  ];
  const r = await zlCallLLM(sumMessages);
  return r.content;
}

// 公共前置流程：校验会话 → 用户消息落库 → 自动标题 → 上下文组装（含压缩）
// 返回 { messages, olderCount, budgetTokens }，失败时抛出带 code 的错误
async function zlPrepareContext(sessionId, content) {
  // 1. 校验会话存在
  const [sessions] = await zlPool.query('SELECT * FROM zl_session WHERE zl_id=?', [sessionId]);
  if (!sessions.length) {
    const err = new Error('会话不存在：' + sessionId);
    err.zlCode = 4002;
    throw err;
  }
  const session = sessions[0];

  // 2. 用户消息落库
  await zlPool.query(
    'INSERT INTO zl_message (zl_session_id, zl_role, zl_content, zl_tokens) VALUES (?,?,?,?)',
    [sessionId, 'user', String(content), zlEstimateTokens(content)]
  );

  // 首条用户消息自动作为会话标题
  if (!session.zl_title || session.zl_title === '新会话') {
    await zlPool.query('UPDATE zl_session SET zl_title=? WHERE zl_id=?', [String(content).slice(0, 20), sessionId]);
  }

  // 3. 组装上下文：从最新往前累加，超出预算的早期消息压缩为摘要
  const [msgs] = await zlPool.query(
    'SELECT zl_role, zl_content FROM zl_message WHERE zl_session_id=? ORDER BY zl_id ASC',
    [sessionId]
  );
  let recent = [];
  let acc = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const tk = zlEstimateTokens(msgs[i].zl_content);
    if (acc + tk > HISTORY_TOKEN_BUDGET && recent.length >= 2) break; // 至少保留最近两轮
    acc += tk;
    recent.unshift(msgs[i]);
  }
  const olderCount = msgs.length - recent.length;
  let summary = session.zl_summary || '';
  if (olderCount > 0) {
    // 早期消息（含已压缩过的）统一重新生成摘要，直接替换旧摘要避免重复
    const older = msgs.slice(0, olderCount);
    const newSummary = await zlSummarize(older);
    summary = newSummary;
    await zlPool.query('UPDATE zl_session SET zl_summary=? WHERE zl_id=?', [summary, sessionId]);
    console.log('【上下文压缩】早期', olderCount, '条消息已压缩为摘要写入会话表：', summary);
  }

  // 4. 组装 messages：system + 摘要 + 最近原文
  const messages = [{ role: 'system', content: zlSystemPrompt }];
  if (summary) {
    messages.push({ role: 'system', content: '以下是本会话较早对话的摘要，仅作背景参考：\n' + summary });
  }
  recent.forEach(m => messages.push({ role: m.zl_role, content: m.zl_content }));

  return { messages, olderCount, budgetTokens: acc };
}

// 助手消息落库，返回会话累计 Token 总数
async function zlSaveReply(sessionId, reply, tokens) {
  await zlPool.query(
    'INSERT INTO zl_message (zl_session_id, zl_role, zl_content, zl_tokens) VALUES (?,?,?,?)',
    [sessionId, 'assistant', reply, tokens]
  );
  const [rows] = await zlPool.query(
    'SELECT COALESCE(SUM(zl_tokens),0) AS total FROM zl_message WHERE zl_session_id=?',
    [sessionId]
  );
  return rows[0].total;
}

// POST /api/ai/chat  { sessionId, content }（非流式）
async function zlChat(req, res) {
  const { sessionId, content } = req.body || {};
  if (!sessionId || !content || !String(content).trim()) {
    return res.json({ code: 4001, msg: '参数缺失：sessionId 与 content 不能为空', data: null });
  }
  try {
    console.log('请求体：', JSON.stringify([{ sessionId, content }], null, 2));
    const { messages, olderCount, budgetTokens } = await zlPrepareContext(sessionId, String(content));
    console.log('请求体（模型）：', JSON.stringify(messages, null, 2));
    const { content: reply, usage } = await zlCallLLM(messages);
    console.log('模型返回：', reply);
    console.log('Token 用量：', usage);

    // 助手消息落库（优先使用模型返回的真实用量，缺失时用估算值）
    const completionTokens = usage ? usage.completion_tokens : zlEstimateTokens(reply);
    const totalTokens = await zlSaveReply(sessionId, reply, completionTokens);

    res.json({
      code: 0,
      msg: 'ok',
      data: {
        reply,
        usage: usage || { completion_tokens: completionTokens },
        totalTokens,
        contextCount: messages.length,
        summaryUpdated: olderCount > 0,
        budgetTokens
      }
    });
  } catch (e) {
    console.error('调用失败：', e.message);
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return res.json({ code: 5002, msg: '大模型请求超时（' + LLM_TIMEOUT / 1000 + ' 秒），请稍后重试', data: null });
    }
    res.json({ code: e.zlCode || 5001, msg: e.zlCode ? e.message : '大模型调用失败：' + e.message, data: null });
  }
}

// POST /api/ai/chat/stream  { sessionId, content }（SSE 流式）
// 事件格式：data: {"delta":"..."}\n\n 逐字增量；data: {"done":true,...} 结束帧
async function zlChatStream(req, res) {
  const { sessionId, content } = req.body || {};
  if (!sessionId || !content || !String(content).trim()) {
    return res.json({ code: 4001, msg: '参数缺失：sessionId 与 content 不能为空', data: null });
  }

  let olderCount = 0;
  let budgetTokens = 0;
  let messagesCache = null;
  try {
    const prepared = await zlPrepareContext(sessionId, String(content));
    messagesCache = prepared.messages;
    olderCount = prepared.olderCount;
    budgetTokens = prepared.budgetTokens;
    console.log('请求体（模型，流式）：', JSON.stringify(prepared.messages, null, 2));
  } catch (e) {
    console.error('流式前置流程失败：', e.message);
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return res.json({ code: 5002, msg: '上下文准备超时，请稍后重试', data: null });
    }
    return res.json({ code: e.zlCode || 5001, msg: e.zlCode ? e.message : '大模型调用失败：' + e.message, data: null });
  }

  // 升级为 SSE 连接
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  if (typeof res.flush === 'function') res.flush();

  const zlSendEvent = obj => {
    res.write('data: ' + JSON.stringify(obj) + '\n\n');
  };

  // 客户端断开标记：断开后停止转发，但仍保存已生成部分
  let clientClosed = false;
  req.on('close', () => { clientClosed = true; });

  let full = '';
  let usage = null;
  try {
    const upstream = await zlCallLLMStream(messagesCache);
    const decoder = new TextDecoder('utf-8');
    let buf = '';

    for await (const chunk of upstream.body) {
      if (clientClosed) {
        console.log('【流式】客户端已断开，停止转发');
        break;
      }
      buf += decoder.decode(chunk, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('data:')) continue;
        const payload = t.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          if (j.usage) usage = j.usage;
          const delta = j.choices && j.choices[0] && j.choices[0].delta ? (j.choices[0].delta.content || '') : '';
          if (delta) {
            full += delta;
            zlSendEvent({ delta });
          }
        } catch (_) { /* 忽略无法解析的行 */ }
      }
    }

    // 助手消息落库（客户端中途断开也保存已生成部分），统计会话累计 Token
    const completionTokens = usage && usage.completion_tokens ? usage.completion_tokens : zlEstimateTokens(full);
    let totalTokens = 0;
    if (full) {
      console.log('【流式】模型完整返回：', full);
      console.log('【流式】Token 用量：', usage);
      totalTokens = await zlSaveReply(sessionId, full, completionTokens);
    }

    zlSendEvent({
      done: true,
      usage: usage || { completion_tokens: completionTokens },
      totalTokens,
      summaryUpdated: olderCount > 0,
      budgetTokens,
      stopped: clientClosed
    });
    res.end();
  } catch (e) {
    console.error('流式调用失败：', e.message);
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      if (!res.writableEnded) {
        zlSendEvent({ error: true, msg: '大模型请求超时（' + LLM_TIMEOUT / 1000 + ' 秒），请稍后重试' });
        res.end();
      }
      return;
    }
    if (!res.writableEnded) {
      zlSendEvent({ error: true, msg: '大模型调用失败：' + e.message });
      res.end();
    }
  }
}

// POST /api/ai/asr 语音识别（multipart/form-data：file = 录音文件）
// 后端转发硅基流动 /audio/transcriptions（SenseVoiceSmall），API Key 不出服务端
async function zlAsr(req, res) {
  try {
    if (!req.file || !req.file.buffer || !req.file.buffer.length) {
      return res.json({ code: 4003, msg: '参数缺失：未收到录音文件（字段名 file）', data: null });
    }
    const model = process.env.LLM_ASR_MODEL || 'FunAudioLLM/SenseVoiceSmall';
    console.log('【语音识别】收到录音：', req.file.originalname, req.file.mimetype, req.file.buffer.length, '字节，模型：', model);

    // 用 Node 内置 FormData/Blob 组装 multipart 转发
    const fd = new FormData();
    fd.append('file', new Blob([req.file.buffer], { type: req.file.mimetype || 'audio/webm' }), req.file.originalname || 'voice.webm');
    fd.append('model', model);

    const resp = await fetch(process.env.LLM_BASE_URL + '/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.LLM_API_KEY },
      body: fd,
      signal: AbortSignal.timeout(LLM_TIMEOUT)
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error('语音识别接口返回异常：' + JSON.stringify(data).slice(0, 300));
    }
    const text = (data.text || '').trim();
    console.log('【语音识别】结果：', text);
    res.json({ code: 0, msg: 'ok', data: { text } });
  } catch (e) {
    console.error('语音识别失败：', e.message);
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return res.json({ code: 5002, msg: '语音识别请求超时（' + LLM_TIMEOUT / 1000 + ' 秒），请稍后重试', data: null });
    }
    res.json({ code: 5003, msg: '语音识别失败：' + e.message, data: null });
  }
}

// POST /api/ai/vision 图像识别（multipart/form-data：file = 图片文件, sessionId 可选）
// 后端将图片转 base64 转发硅基流动视觉模型，识别内容/出处并给出B站搜索同款关键词，消息落库
async function zlVision(req, res) {
  try {
    if (!req.file || !req.file.buffer || !req.file.buffer.length) {
      return res.json({ code: 4003, msg: '参数缺失：未收到图片文件（字段名 file）', data: null });
    }
    const sessionId = req.body && req.body.sessionId ? Number(req.body.sessionId) : null;
    const mime = req.file.mimetype || 'image/jpeg';
    const dataUrl = 'data:' + mime + ';base64,' + req.file.buffer.toString('base64');
    const model = process.env.LLM_VLM_MODEL || 'Qwen/Qwen3-VL-8B-Instruct';
    console.log('【图像识别】收到图片：', req.file.originalname, mime, req.file.buffer.length, '字节，模型：', model, '会话：', sessionId);

    const messages = [
      {
        role: 'system',
        content: [
          '你是哔哩哔哩的图片识别助手「小哔」。用户上传一张图片，想找同款的B站视频或图片。',
          '请用 Markdown 回复，结构如下：',
          '**识别结果**：一句话描述图片内容（不超过50字）',
          '**可能出处**：作品名/人物/场景（不确定时必须说明可能不准确，禁止编造具体信息）',
          '**去B站搜同款**：给出3个最适合的搜索关键词，每行一个，用 Markdown 无序列表格式（- 关键词），只写纯文本关键词，不要自己拼接或编码URL，前端会自动生成搜索链接',
          '全程简体中文，总字数不超过200字。'
        ].join('\n')
      },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: dataUrl } },
          { type: 'text', text: '请识别这张图片，并帮我去B站找同款视频' }
        ]
      }
    ];
    console.log('【图像识别】请求体（模型）：', JSON.stringify([{ role: 'system', content: '(system 提示词共6行省略)' }, { role: 'user', content: '[图片 base64 + 指令文本]' }]));

    const resp = await fetch(process.env.LLM_BASE_URL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + process.env.LLM_API_KEY
      },
      body: JSON.stringify({ model, messages, stream: false }),
      signal: AbortSignal.timeout(LLM_TIMEOUT)
    });
    const data = await resp.json();
    if (!resp.ok || !data.choices || !data.choices[0]) {
      throw new Error('视觉模型返回异常：' + JSON.stringify(data).slice(0, 300));
    }
    const reply = data.choices[0].message.content;
    console.log('【图像识别】模型返回：', reply);
    console.log('【图像识别】Token 用量：', data.usage);

    // 会话消息落库：用户消息以占位文本记录（回放时显示 [图片识别请求]），助手消息存识别结果
    if (sessionId) {
      await zlPool.query(
        'INSERT INTO zl_message (zl_session_id, zl_role, zl_content, zl_tokens) VALUES (?,?,?,?)',
        [sessionId, 'user', '[图片识别请求]', zlEstimateTokens('[图片识别请求]')]
      );
      const completionTokens = data.usage ? data.usage.completion_tokens : zlEstimateTokens(reply);
      await zlSaveReply(sessionId, reply, completionTokens);
    }

    res.json({ code: 0, msg: 'ok', data: { reply, usage: data.usage || null } });
  } catch (e) {
    console.error('图像识别失败：', e.message);
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return res.json({ code: 5002, msg: '图像识别请求超时（' + LLM_TIMEOUT / 1000 + ' 秒），请稍后重试', data: null });
    }
    res.json({ code: 5004, msg: '图像识别失败：' + e.message, data: null });
  }
}

module.exports = { zlChat, zlChatStream, zlAsr, zlVision, zlUpload, zlEstimateTokens };
