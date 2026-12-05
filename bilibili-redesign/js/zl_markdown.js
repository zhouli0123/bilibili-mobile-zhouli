/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-05 | 大模型：GLM-5.3-Flash
 * js/zl_markdown.js - 轻量 Markdown 渲染器（原生实现，无第三方库）
 * 支持：代码块、行内代码、标题、无序/有序列表、加粗、斜体、链接
 */
const zlMarkdown = (function () {

    // HTML 转义，防注入
    function zlEscapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function zlRenderInline(text) {
        let s = zlEscapeHtml(text);
        // 行内代码（先处理，避免内部被其他规则改写）
        s = s.replace(/`([^`]+)`/g, '<code class="zl-inline-code">$1</code>');
        // 加粗
        s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        // 斜体
        s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        // 链接 [text](url)
        s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
        return s;
    }

    function zlRender(src) {
        const lines = String(src || '').split(/\r?\n/);
        let html = '';
        let inCode = false;
        let codeBuf = [];
        let listMode = null; // 'ul' | 'ol'
        let paraBuf = [];

        function flushPara() {
            if (paraBuf.length) {
                html += '<p>' + zlRenderInline(paraBuf.join(' ')) + '</p>';
                paraBuf = [];
            }
        }

        function closeList() {
            if (listMode) {
                html += '</' + listMode + '>';
                listMode = null;
            }
        }

        for (const line of lines) {
            // 代码块围栏
            if (/^```/.test(line.trim())) {
                if (inCode) {
                    html += '<pre><code>' + zlEscapeHtml(codeBuf.join('\n')) + '</code></pre>';
                    codeBuf = [];
                    inCode = false;
                } else {
                    flushPara();
                    closeList();
                    inCode = true;
                }
                continue;
            }
            if (inCode) {
                codeBuf.push(line);
                continue;
            }

            const t = line.trim();
            if (!t) {
                flushPara();
                closeList();
                continue;
            }
            // 标题
            const h = t.match(/^(#{1,3})\s+(.+)$/);
            if (h) {
                flushPara();
                closeList();
                const level = h[1].length;
                html += '<h' + level + '>' + zlRenderInline(h[2]) + '</h' + level + '>';
                continue;
            }
            // 有序列表
            const ol = t.match(/^\d+[.、]\s+(.+)$/);
            if (ol) {
                flushPara();
                if (listMode !== 'ol') { closeList(); html += '<ol>'; listMode = 'ol'; }
                html += '<li>' + zlRenderInline(ol[1]) + '</li>';
                continue;
            }
            // 无序列表
            const ul = t.match(/^[-*•]\s+(.+)$/);
            if (ul) {
                flushPara();
                if (listMode !== 'ul') { closeList(); html += '<ul>'; listMode = 'ul'; }
                html += '<li>' + zlRenderInline(ul[1]) + '</li>';
                continue;
            }
            // 普通段落行
            closeList();
            paraBuf.push(t);
        }

        if (inCode && codeBuf.length) {
            html += '<pre><code>' + zlEscapeHtml(codeBuf.join('\n')) + '</code></pre>';
        }
        flushPara();
        closeList();
        return html;
    }

    return { zlRender };
})();
