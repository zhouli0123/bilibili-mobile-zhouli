/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * js/zl_ai.js - AI 聊天页交互逻辑（手机端B站风格，原生 JavaScript）
 * 功能：会话抽屉/新建/重命名/删除、历史回放、SSE 流式逐字渲染、
 *       Token 用量统计显示、语音提问（录音→语音识别→自动发送）、加载状态、中断、控制台留证
 */
(function () {
    'use strict';

    // file:// 直接打开页面时，接口自动适配为后端绝对地址；同源访问时留空走相对路径
    var ZL_API_BASE = (location.protocol === 'file:') ? 'http://localhost:8532' : '';

    var zlState = {
        sessionId: null,   // 当前会话 id
        sending: false,    // 是否正在请求
        abortCtrl: null    // 中断控制器
    };

    var zlMsgList = document.getElementById('zlMsgList');
    var zlSessionList = document.getElementById('zlSessionList');
    var zlInputBox = document.getElementById('zlInputBox');
    var zlBtnSend = document.getElementById('zlBtnSend');
    var zlBtnMic = document.getElementById('zlBtnMic');
    var zlSheet = document.getElementById('zlSheet');
    var zlSheetMask = document.getElementById('zlSheetMask');

    // ===== 通用请求封装（统一输出到控制台留证） =====
    function zlRequest(url, options) {
        console.log('【前端请求】', url, options && options.body ? JSON.parse(options.body) : '');
        return fetch(ZL_API_BASE + url, options)
            .then(function (resp) { return resp.json(); })
            .then(function (result) {
                console.log('【前端响应】', url, result);
                if (result.code !== 0) {
                    console.error('【业务错误】', result.msg);
                }
                return result;
            })
            .catch(function (err) {
                console.error('【网络错误】', url, err);
                throw err;
            });
    }

    // ===== 会话抽屉开关 =====
    function zlOpenSheet() {
        zlLoadSessions();
        zlSheet.classList.add('zhouli-show');
        zlSheetMask.classList.add('zhouli-show');
    }

    function zlCloseSheet() {
        zlSheet.classList.remove('zhouli-show');
        zlSheetMask.classList.remove('zhouli-show');
    }

    // ===== 会话管理 =====
    function zlLoadSessions() {
        zlRequest('/api/zl_sessions').then(function (r) {
            if (r.code !== 0) return;
            zlSessionList.innerHTML = '';
            r.data.forEach(function (s) {
                var item = document.createElement('div');
                item.className = 'zhouli-ai-session-item' + (s.zl_id === zlState.sessionId ? ' zhouli-active' : '');

                var name = document.createElement('span');
                name.className = 'zhouli-ai-session-name';
                name.textContent = s.zl_title;

                var rename = document.createElement('span');
                rename.className = 'zhouli-ai-session-rename';
                rename.textContent = '✎';
                rename.title = '重命名';
                rename.addEventListener('click', function (e) {
                    e.stopPropagation();
                    zlRenameSession(s.zl_id, s.zl_title);
                });

                var del = document.createElement('span');
                del.className = 'zhouli-ai-session-del';
                del.textContent = '🗑';
                del.title = '删除';
                del.addEventListener('click', function (e) {
                    e.stopPropagation();
                    zlDeleteSession(s.zl_id, s.zl_title);
                });

                item.appendChild(name);
                item.appendChild(rename);
                item.appendChild(del);
                item.addEventListener('click', function () {
                    zlState.sessionId = s.zl_id;
                    zlCloseSheet();
                    zlLoadMessages(s.zl_id);
                });
                zlSessionList.appendChild(item);
            });
        });
    }

    function zlCreateSession() {
        zlRequest('/api/zl_sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        }).then(function (r) {
            if (r.code !== 0) return;
            zlState.sessionId = r.data.zl_id;
            zlClearMessages();
            zlCloseSheet();
        });
    }

    function zlRenameSession(id, oldTitle) {
        var title = prompt('重命名会话：', oldTitle);
        if (title === null || !title.trim() || title === oldTitle) return;
        zlRequest('/api/zl_sessions/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: title.trim() })
        }).then(function (r) {
            if (r.code === 0) zlLoadSessions();
        });
    }

    function zlDeleteSession(id, title) {
        if (!confirm('确定删除会话「' + title + '」及其全部聊天记录吗？')) return;
        zlRequest('/api/zl_sessions/' + id, { method: 'DELETE' }).then(function (r) {
            if (r.code !== 0) return;
            if (zlState.sessionId === id) {
                zlState.sessionId = null;
                zlClearMessages();
            }
            zlLoadSessions();
        });
    }

    function zlLoadMessages(id) {
        zlRequest('/api/zl_sessions/' + id + '/messages').then(function (r) {
            if (r.code !== 0) return;
            zlClearMessages();
            r.data.forEach(function (m) {
                zlAppendMessage(m.zl_role, m.zl_content, false);
            });
        });
    }

    // ===== 消息渲染 =====
    function zlClearMessages() {
        zlMsgList.innerHTML = '';
    }

    function zlShowEmptyTip(show) {
        if (show && !document.getElementById('zlEmptyTip')) {
            var tip = document.createElement('div');
            tip.className = 'zhouli-ai-empty';
            tip.id = 'zlEmptyTip';
            tip.innerHTML = '<div class="zhouli-ai-empty-face">(゜-゜)つロ</div>你好，我是B站智能助手「小哔」～<br>可以问我：B站功能怎么用 · 社区规范 · 投稿技巧 · 日常闲聊';
            zlMsgList.appendChild(tip);
        } else if (!show) {
            var tip2 = document.getElementById('zlEmptyTip');
            if (tip2) tip2.parentNode.removeChild(tip2);
        }
    }

    function zlAppendMessage(role, content, isPending) {
        zlShowEmptyTip(false);
        var row = document.createElement('div');
        row.className = 'zhouli-ai-row ' + (role === 'user' ? 'zhouli-user' : 'zhouli-ai-assistant');

        var avatar = document.createElement('div');
        avatar.className = 'zhouli-ai-avatar';
        avatar.textContent = role === 'user' ? '我' : '哔';

        var bubble = document.createElement('div');
        bubble.className = 'zhouli-ai-bubble';

        if (isPending) {
            bubble.innerHTML = '<span class="zhouli-ai-loading"><span class="zl-dot"></span><span class="zl-dot"></span><span class="zl-dot"></span>小哔正在思考…</span>';
        } else if (role === 'user') {
            bubble.textContent = content;
        } else {
            bubble.classList.add('zhouli-md');
            bubble.innerHTML = zlMarkdown.zlRender(content);
        }

        row.appendChild(avatar);
        row.appendChild(bubble);
        zlMsgList.appendChild(row);
        zlMsgList.scrollTop = zlMsgList.scrollHeight;
        return { row: row, bubble: bubble };
    }

    // 在助手气泡下方追加 Token 用量统计行
    function zlShowToken(bubble, completionTokens, totalTokens) {
        var old = bubble.querySelector('.zhouli-ai-token');
        if (old) old.parentNode.removeChild(old);
        if (!completionTokens && !totalTokens) return;
        var meta = document.createElement('div');
        meta.className = 'zhouli-ai-token';
        var parts = [];
        if (completionTokens) parts.push('本次消耗 ' + completionTokens + ' tokens');
        if (totalTokens) parts.push('会话累计 ' + totalTokens + ' tokens');
        meta.textContent = parts.join(' · ');
        bubble.appendChild(meta);
    }

    // ===== 发送消息 =====
    function zlSend() {
        if (zlState.sending) return;
        var content = zlInputBox.value.trim();
        if (!content) return;

        if (!zlState.sessionId) {
            // 未选会话则自动新建；失败时给出可见提示
            zlRequest('/api/zl_sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            }).then(function (r) {
                if (r.code !== 0) return;
                zlState.sessionId = r.data.zl_id;
                zlDoSend(content);
            }).catch(function () {
                zlShowEmptyTip(false);
                zlAppendMessage('assistant', '⚠️ 无法连接后端服务，请先启动后端：进入 bilibili-llm/backend 目录执行 npm start，再用 http://localhost:8532/ai.html 访问', false);
            });
        } else {
            zlDoSend(content);
        }
    }

    // 流式发送：fetch + ReadableStream 逐字渲染 SSE 增量
    function zlDoSend(content) {
        zlState.sending = true;
        zlInputBox.value = '';
        zlAutoGrow();
        zlBtnSend.textContent = '停止';
        zlBtnSend.classList.add('zhouli-stop-mode');

        zlAppendMessage('user', content, false);
        var pending = zlAppendMessage('assistant', '', true);
        var bubble = pending.bubble;
        var full = '';        // 已累计的回复全文
        var gotFirst = false; // 是否已收到首个增量

        zlState.abortCtrl = new AbortController();

        fetch(ZL_API_BASE + '/api/ai/chat/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: zlState.sessionId, content: content }),
            signal: zlState.abortCtrl.signal
        })
            .then(function (resp) {
                // 后端在升级 SSE 前校验失败时返回普通 JSON 错误
                var ct = resp.headers.get('Content-Type') || '';
                if (!resp.ok || ct.indexOf('text/event-stream') === -1) {
                    return resp.json().then(function (result) {
                        console.log('【前端响应】/api/ai/chat/stream', result);
                        throw new Error(result.msg || '请求失败');
                    });
                }
                console.log('【前端】SSE 流式连接已建立');
                var reader = resp.body.getReader();
                var decoder = new TextDecoder('utf-8');
                var buf = '';

                function handleEvent(obj) {
                    if (obj.delta) {
                        if (!gotFirst) {
                            gotFirst = true;
                            bubble.classList.add('zhouli-md');
                            bubble.innerHTML = '';
                        }
                        full += obj.delta;
                        bubble.innerHTML = zlMarkdown.zlRender(full);
                        zlMsgList.scrollTop = zlMsgList.scrollHeight;
                    } else if (obj.done) {
                        console.log('【流式完成】', obj);
                        if (obj.summaryUpdated) {
                            console.log('【上下文压缩】本轮已将早期消息压缩为摘要，预算内原文Token：', obj.budgetTokens);
                        }
                        zlShowToken(bubble, obj.usage && obj.usage.completion_tokens, obj.totalTokens);
                    } else if (obj.error) {
                        throw new Error(obj.msg);
                    }
                }

                function pump() {
                    return reader.read().then(function (r) {
                        if (r.done) return;
                        buf += decoder.decode(r.value, { stream: true });
                        // SSE 事件以空行分隔
                        var parts = buf.split('\n\n');
                        buf = parts.pop();
                        parts.forEach(function (part) {
                            part.split('\n').forEach(function (line) {
                                if (line.indexOf('data:') === 0) {
                                    var payload = line.slice(5).trim();
                                    if (payload && payload !== '[DONE]') {
                                        try { handleEvent(JSON.parse(payload)); } catch (e) { /* 忽略 */ }
                                    }
                                }
                            });
                        });
                        zlMsgList.scrollTop = zlMsgList.scrollHeight;
                        return pump();
                    });
                }
                return pump();
            })
            .catch(function (err) {
                if (err.name === 'AbortError') {
                    console.log('【前端】用户中断了本次请求');
                    if (!gotFirst) {
                        bubble.classList.add('zhouli-md');
                        bubble.innerHTML = zlMarkdown.zlRender('（已停止生成）');
                    } else {
                        // 已有部分内容保留在气泡中（后端同样会保存已生成部分）
                        zlShowToken(bubble, null, null);
                    }
                } else {
                    console.error('【网络错误】/api/ai/chat/stream', err);
                    bubble.classList.add('zhouli-md');
                    bubble.innerHTML = zlMarkdown.zlRender('⚠️ 出错了：' + (err.message || '网络异常，请确认后端已启动（npm start）'));
                }
            })
            .finally(function () {
                zlState.sending = false;
                zlState.abortCtrl = null;
                zlBtnSend.textContent = '发送';
                zlBtnSend.classList.remove('zhouli-stop-mode');
            });
    }

    function zlStop() {
        if (zlState.abortCtrl) zlState.abortCtrl.abort();
    }

    // ===== 语音提问：MediaRecorder 录音 → POST /api/ai/asr 识别 → 填入输入框并自动发送 =====
    var zlVoice = { stream: null, recorder: null, chunks: [], timer: null, seconds: 0 };
    var ZL_VOICE_MAX = 30; // 单段录音上限（秒），SenseVoiceSmall 支持时长内识别

    function zlMicClick() {
        // 录音中再次点击 = 结束录音
        if (zlVoice.recorder) {
            zlVoiceStop();
            return;
        }
        if (zlState.sending) return;
        if (!navigator.mediaDevices || !window.MediaRecorder) {
            zlAppendMessage('assistant', '⚠️ 当前浏览器不支持录音，请使用 Chrome / Edge 浏览器', false);
            return;
        }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
            zlVoice.stream = stream;
            zlVoice.chunks = [];
            zlVoice.recorder = new MediaRecorder(stream);
            zlVoice.recorder.ondataavailable = function (e) {
                if (e.data && e.data.size) zlVoice.chunks.push(e.data);
            };
            zlVoice.recorder.onstop = zlVoiceOnStop;
            zlVoice.recorder.start();
            zlVoice.seconds = 0;
            zlBtnMic.classList.add('zhouli-rec');
            zlInputBox.placeholder = '正在录音… 再次点击麦克风结束（最长 ' + ZL_VOICE_MAX + ' 秒）';
            console.log('【语音】开始录音');
            zlVoice.timer = setInterval(function () {
                zlVoice.seconds++;
                if (zlVoice.seconds >= ZL_VOICE_MAX) zlVoiceStop();
            }, 1000);
        }).catch(function (err) {
            console.error('【语音】无法访问麦克风：', err);
            zlAppendMessage('assistant', '⚠️ 无法访问麦克风，请在浏览器地址栏允许麦克风权限后重试', false);
        });
    }

    function zlVoiceStop() {
        if (zlVoice.timer) {
            clearInterval(zlVoice.timer);
            zlVoice.timer = null;
        }
        if (zlVoice.recorder && zlVoice.recorder.state !== 'inactive') {
            zlVoice.recorder.stop();
        }
    }

    function zlVoiceOnStop() {
        var mime = zlVoice.recorder.mimeType || 'audio/webm';
        zlVoice.recorder = null;
        zlBtnMic.classList.remove('zhouli-rec');
        zlInputBox.placeholder = '输入消息，向小哔提问…';
        if (zlVoice.stream) {
            zlVoice.stream.getTracks().forEach(function (t) { t.stop(); });
            zlVoice.stream = null;
        }
        var blob = new Blob(zlVoice.chunks, { type: mime });
        zlVoice.chunks = [];
        if (blob.size < 2000) {
            console.log('【语音】录音太短，已忽略');
            return;
        }
        console.log('【语音】录音结束：', mime, blob.size, '字节，上传识别中…');

        var ext = mime.indexOf('mp4') > -1 ? 'mp4' : (mime.indexOf('ogg') > -1 ? 'ogg' : 'webm');
        var fd = new FormData();
        fd.append('file', blob, 'voice.' + ext);

        fetch(ZL_API_BASE + '/api/ai/asr', { method: 'POST', body: fd })
            .then(function (resp) { return resp.json(); })
            .then(function (r) {
                console.log('【语音识别响应】', r);
                if (r.code !== 0 || !r.data || !r.data.text) {
                    console.error('【语音识别失败】', r.msg);
                    zlAppendMessage('assistant', '⚠️ 语音识别失败：' + (r.msg || '未识别到内容，请重试'), false);
                    return;
                }
                var text = r.data.text.trim();
                if (!text) {
                    zlAppendMessage('assistant', '⚠️ 没有识别到语音内容，请靠近麦克风再说一次', false);
                    return;
                }
                console.log('【语音识别】识别文字：', text);
                // 识别结果填入输入框并自动发送
                zlInputBox.value = text;
                zlAutoGrow();
                zlSend();
            })
            .catch(function (err) {
                console.error('【语音】识别请求异常：', err);
                zlAppendMessage('assistant', '⚠️ 语音识别请求失败，请确认后端已启动（npm start）', false);
            });
    }

    // ===== 输入框自适应高度 + Enter 发送（Shift+Enter 换行） =====
    function zlAutoGrow() {
        zlInputBox.style.height = 'auto';
        zlInputBox.style.height = Math.min(zlInputBox.scrollHeight, 110) + 'px';
    }

    zlInputBox.addEventListener('input', zlAutoGrow);
    zlInputBox.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            zlSend();
        }
    });

    zlBtnSend.addEventListener('click', function () {
        if (zlState.sending) zlStop();
        else zlSend();
    });

    zlBtnMic.addEventListener('click', zlMicClick);

    document.getElementById('zlBtnSheet').addEventListener('click', zlOpenSheet);
    document.getElementById('zlBtnSheetClose').addEventListener('click', zlCloseSheet);
    document.getElementById('zlBtnNewSession').addEventListener('click', zlCreateSession);
    zlSheetMask.addEventListener('click', zlCloseSheet);
})();
