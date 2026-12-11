/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * js/zl_ai.js - AI 聊天页交互逻辑（手机端B站风格，原生 JavaScript）
 * 功能：会话抽屉/新建/重命名/删除、历史回放、SSE 流式逐字渲染、
 *       Token 用量统计显示、语音提问（Web Audio 采集 PCM 合成 16kHz WAV → 语音识别 → 自动发送）、
 *       图片识别（上传图片找同款B站视频）、加载状态、中断、控制台留证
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
    var zlBtnImg = document.getElementById('zlBtnImg');
    var zlFileImg = document.getElementById('zlFileImg');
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
                if (r.code !== 0) {
                    // 接口降级（如静态服务器模式 code=5000）：给出可见提示，不再静默返回
                    console.error('【接口降级】/api/zl_sessions', r.msg);
                    zlShowEmptyTip(false);
                    zlAppendMessage('assistant', '⚠️ ' + (r.msg || '后端未启动，接口不可用'), false);
                    return;
                }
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

    // ===== 语音提问：Web Audio 采集 PCM 合成 16kHz WAV → POST /api/ai/asr 识别 → 填入输入框并自动发送 =====
    // 说明：不用 MediaRecorder 的 webm/opus，部分语音识别服务对 webm 容器解码不完整导致识别失败，WAV 格式识别准确
    var zlVoice = { ctx: null, stream: null, source: null, processor: null, chunks: [], sampleCount: 0, rate: 0, timer: null, seconds: 0, maxLevel: 0 };
    var ZL_VOICE_MAX = 30;    // 单段录音上限（秒）
    var ZL_VOICE_RATE = 16000; // 目标采样率（16kHz 单声道，SenseVoiceSmall 推荐）

    function zlMicClick() {
        // 录音中再次点击 = 结束录音
        if (zlVoice.ctx) {
            zlVoiceStop();
            return;
        }
        if (zlState.sending) return;
        if (!navigator.mediaDevices || !window.AudioContext) {
            zlAppendMessage('assistant', '⚠️ 当前浏览器不支持录音，请使用 Chrome / Edge 浏览器', false);
            return;
        }
        // 关闭浏览器自带降噪/回声处理，保证原始人声送识别
        navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        }).then(function (stream) {
            zlVoice.stream = stream;
            zlVoice.ctx = new AudioContext();
            zlVoice.rate = zlVoice.ctx.sampleRate;
            zlVoice.chunks = [];
            zlVoice.sampleCount = 0;
            zlVoice.maxLevel = 0;
            var maxSamples = ZL_VOICE_RATE * ZL_VOICE_MAX;

            // 打印当前使用的麦克风设备名，方便排查选错设备
            var track = stream.getAudioTracks()[0];
            console.log('【语音】当前使用的麦克风设备：', track ? track.label : '(未知)');
            if (track && track.getSettings && track.getSettings().deviceId) {
                console.log('【语音】设备 deviceId：', track.getSettings().deviceId);
            }

            zlVoice.source = zlVoice.ctx.createMediaStreamSource(stream);
            zlVoice.processor = zlVoice.ctx.createScriptProcessor(4096, 1, 1);
            zlVoice.processor.onaudioprocess = function (e) {
                var data = e.inputBuffer.getChannelData(0);
                zlVoice.chunks.push(new Float32Array(data));
                zlVoice.sampleCount += data.length;
                // 实时计算音量（RMS），驱动麦克风按钮缩放，直观显示是否采到声音
                var sum = 0;
                for (var i = 0; i < data.length; i++) sum += data[i] * data[i];
                var rms = Math.sqrt(sum / data.length);
                if (rms > zlVoice.maxLevel) zlVoice.maxLevel = rms;
                zlBtnMic.style.transform = 'scale(' + (1 + Math.min(rms * 8, 0.35)) + ')';
                if (zlVoice.sampleCount >= maxSamples) zlVoiceStop();
            };
            zlVoice.source.connect(zlVoice.processor);
            zlVoice.processor.connect(zlVoice.ctx.destination);

            zlVoice.seconds = 0;
            zlBtnMic.classList.add('zhouli-rec');
            zlInputBox.placeholder = '正在录音… 对着麦克风说话，按钮会随音量变大；说完再点一次结束';
            console.log('【语音】开始录音，采样率', zlVoice.rate, 'Hz，最长', ZL_VOICE_MAX, '秒');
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
        zlBtnMic.style.transform = '';
        if (zlVoice.processor) {
            try {
                zlVoice.processor.disconnect();
                zlVoice.source.disconnect();
            } catch (e) { /* 忽略 */ }
            zlVoice.processor = null;
            zlVoice.source = null;
        }
        if (zlVoice.ctx) {
            var ctx = zlVoice.ctx;
            zlVoice.ctx = null;
            ctx.close();
            zlVoiceOnStop();
        }
    }

    // 将 Float32 采样降采样到 16kHz 并转为 16-bit PCM 单声道
    function zlToWavBlob(merged, sampleRate) {
        var ratio = sampleRate / ZL_VOICE_RATE;
        var outLen = Math.floor(merged.length / ratio);
        var pcm = new Int16Array(outLen);
        for (var i = 0; i < outLen; i++) {
            var v = merged[Math.floor(i * ratio)];
            pcm[i] = Math.max(-32768, Math.min(32767, v < 0 ? v * 32768 : v * 32767));
        }
        var buf = new ArrayBuffer(44 + outLen * 2);
        var view = new DataView(buf);
        var zlWriteStr = function (offset, s) {
            for (var j = 0; j < s.length; j++) view.setUint8(offset + j, s.charCodeAt(j));
        };
        zlWriteStr(0, 'RIFF');
        view.setUint32(4, 36 + outLen * 2, true);
        zlWriteStr(8, 'WAVE');
        zlWriteStr(12, 'fmt ');
        view.setUint32(16, 16, true);      // fmt 块长度
        view.setUint16(20, 1, true);       // PCM
        view.setUint16(22, 1, true);       // 单声道
        view.setUint32(24, ZL_VOICE_RATE, true);
        view.setUint32(28, ZL_VOICE_RATE * 2, true); // 字节率
        view.setUint16(32, 2, true);       // 块对齐
        view.setUint16(34, 16, true);      // 位深
        zlWriteStr(36, 'data');
        view.setUint32(40, outLen * 2, true);
        new Int16Array(buf, 44).set(pcm);
        return new Blob([view], { type: 'audio/wav' });
    }

    function zlVoiceOnStop() {
        zlBtnMic.classList.remove('zhouli-rec');
        zlInputBox.placeholder = '输入消息，向小哔提问…';
        if (zlVoice.stream) {
            zlVoice.stream.getTracks().forEach(function (t) { t.stop(); });
            zlVoice.stream = null;
        }
        var rate = zlVoice.rate || ZL_VOICE_RATE;
        var total = 0;
        zlVoice.chunks.forEach(function (c) { total += c.length; });
        var merged = new Float32Array(total);
        var off = 0;
        zlVoice.chunks.forEach(function (c) { merged.set(c, off); off += c.length; });
        zlVoice.chunks = [];
        var seconds = total / rate;
        var maxLevel = zlVoice.maxLevel;
        zlVoice.maxLevel = 0;
        console.log('【语音】录音结束：', seconds.toFixed(1), '秒，最大音量(RMS)：', maxLevel.toFixed(4));
        if (seconds < 1) {
            console.log('【语音】录音太短，已忽略');
            zlAppendMessage('assistant', '⚠️ 录音太短，请点击麦克风后正常说话，说完再点一次结束', false);
            return;
        }
        if (maxLevel < 0.005) {
            // 采到的声音接近静音：基本可判定为选错输入设备或设备音量为0
            console.warn('【语音】麦克风采集的声音接近静音，很可能是浏览器选错了输入设备');
            if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
                navigator.mediaDevices.enumerateDevices().then(function (devs) {
                    console.log('【语音】本机全部音频输入设备：');
                    devs.forEach(function (d) {
                        if (d.kind === 'audioinput') console.log('  -', d.label || '(未授权设备)', d.deviceId);
                    });
                });
            }
            zlAppendMessage('assistant', '⚠️ 麦克风没有采集到声音（音量接近0）。请检查：<br>1. 地址栏输入 chrome://settings/content/microphone 选择正确的麦克风<br>2. Windows「声音设置 → 输入」中选对设备且音量不为0<br>3. 笔记本若有外接耳机，试试拔掉后重录', false);
            return;
        }
        console.log('【语音】录音结束：', seconds.toFixed(1), '秒，', rate, 'Hz，合成 WAV 上传识别中…');

        var blob = zlToWavBlob(merged, rate);
        var fd = new FormData();
        fd.append('file', blob, 'voice.wav');

        fetch(ZL_API_BASE + '/api/ai/asr', { method: 'POST', body: fd })
            .then(function (resp) { return resp.json(); })
            .then(function (r) {
                console.log('【语音识别响应】', r);
                if (r.code !== 0 || !r.data) {
                    console.error('【语音识别失败】', r.msg);
                    zlAppendMessage('assistant', '⚠️ 语音识别失败：' + (r.msg || '请重试'), false);
                    return;
                }
                var text = (r.data.text || '').trim();
                if (!text) {
                    zlAppendMessage('assistant', '⚠️ 没有识别到语音内容，请靠近麦克风、确认浏览器选对了麦克风设备后再说一次', false);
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

    // ===== 图片识别：选择图片 → 显示缩略图 → POST /api/ai/vision → 渲染识别结果与B站搜索链接 =====
    zlBtnImg.addEventListener('click', function () {
        if (zlState.sending) return;
        zlFileImg.value = '';
        zlFileImg.click();
    });

    zlFileImg.addEventListener('change', function () {
        var file = zlFileImg.files && zlFileImg.files[0];
        if (!file) return;
        if (file.type.indexOf('image/') !== 0) {
            zlAppendMessage('assistant', '⚠️ 请选择图片文件（支持 jpg / png / gif / webp）', false);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            zlAppendMessage('assistant', '⚠️ 图片超过 5MB，请压缩后再上传', false);
            return;
        }
        zlSendImage(file);
    });

    function zlSendImage(file) {
        if (!zlState.sessionId) {
            // 未选会话则自动新建；接口降级（如静态模式 code=5000）与网络异常均给出可见提示
            zlRequest('/api/zl_sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            }).then(function (r) {
                if (r.code !== 0) {
                    console.error('【接口降级】/api/zl_sessions', r.msg);
                    zlShowEmptyTip(false);
                    zlAppendMessage('assistant', '⚠️ ' + (r.msg || '后端未启动，接口不可用'), false);
                    return;
                }
                zlState.sessionId = r.data.zl_id;
                zlDoSendImage(file);
            }).catch(function () {
                zlShowEmptyTip(false);
                zlAppendMessage('assistant', '⚠️ 无法连接后端服务，请先启动后端：进入 bilibili-llm/backend 目录执行 npm start，再用 http://localhost:8532/ai.html 访问', false);
            });
        } else {
            zlDoSendImage(file);
        }
    }

    // 将识别回复中「去B站搜同款」后的关键词列表转为可点击的B站搜索链接（前端编码，保证URL正确）
    function zlFixSearchLinks(md) {
        var marker = '去B站搜同款';
        var idx = md.indexOf(marker);
        if (idx === -1) return md;
        var head = md.slice(0, idx + marker.length);
        var tail = md.slice(idx + marker.length);
        tail = tail.replace(/^\s*[-*]\s*(.+)$/gm, function (whole, kw) {
            kw = kw.trim().replace(/[*`]/g, '');
            if (!kw || /\]\(http/.test(kw)) return whole; // 已是链接格式则不动
            return '- [' + kw + '](https://search.bilibili.com/all?keyword=' + encodeURIComponent(kw) + ')';
        });
        return head + tail;
    }

    function zlDoSendImage(file) {
        if (zlState.sending) return;
        zlState.sending = true;
        zlBtnSend.textContent = '识别中';
        zlBtnSend.classList.add('zhouli-stop-mode');

        // 用户消息：图片缩略图气泡
        zlShowEmptyTip(false);
        var row = document.createElement('div');
        row.className = 'zhouli-ai-row zhouli-user';
        var avatar = document.createElement('div');
        avatar.className = 'zhouli-ai-avatar';
        avatar.textContent = '我';
        var bubble = document.createElement('div');
        bubble.className = 'zhouli-ai-bubble';
        var img = document.createElement('img');
        img.className = 'zhouli-ai-upimg';
        img.alt = '上传的图片';
        img.src = URL.createObjectURL(file);
        bubble.appendChild(img);
        row.appendChild(avatar);
        row.appendChild(bubble);
        zlMsgList.appendChild(row);
        zlMsgList.scrollTop = zlMsgList.scrollHeight;

        var pending = zlAppendMessage('assistant', '', true);

        var fd = new FormData();
        fd.append('file', file);
        fd.append('sessionId', zlState.sessionId);
        console.log('【前端请求】/api/ai/vision 图片上传：', file.name, file.size, '字节');

        fetch(ZL_API_BASE + '/api/ai/vision', { method: 'POST', body: fd })
            .then(function (resp) { return resp.json(); })
            .then(function (r) {
                console.log('【前端响应】/api/ai/vision', r);
                pending.row.parentNode.removeChild(pending.row);
                if (r.code === 0) {
                    zlAppendMessage('assistant', zlFixSearchLinks(r.data.reply), false);
                } else {
                    console.error('【图像识别失败】', r.msg);
                    zlAppendMessage('assistant', '⚠️ 图片识别失败：' + r.msg, false);
                }
            })
            .catch(function (err) {
                console.error('【网络错误】/api/ai/vision', err);
                pending.row.parentNode.removeChild(pending.row);
                zlAppendMessage('assistant', '⚠️ 图片识别请求失败，请确认后端已启动（npm start）', false);
            })
            .finally(function () {
                zlState.sending = false;
                zlBtnSend.textContent = '发送';
                zlBtnSend.classList.remove('zhouli-stop-mode');
            });
    }

    document.getElementById('zlBtnSheet').addEventListener('click', zlOpenSheet);
    document.getElementById('zlBtnSheetClose').addEventListener('click', zlCloseSheet);
    document.getElementById('zlBtnNewSession').addEventListener('click', zlCreateSession);
    zlSheetMask.addEventListener('click', zlCloseSheet);
})();
