/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 * zl_static_server.js - 独立前端静态服务器（零依赖，Node 内置模块，端口 8532）
 * 用途：与后端 server.js 同端口、二选一启动——后端数据库/接口关闭时，用本脚本打开
 *       http://localhost:8532 查看前端本地写死的兜底内容；
 *       页面内 /api/* 请求统一返回 { code: 5000 } 友好 JSON 降级，前端 zlFetch 按接口失败降级，不报连接错误。
 *       链接始终是 8532：静态服务器与后端轮流占用，切换模式地址不变。
 * 启动：在项目根目录执行 node zl_static_server.js（后端目录也可通过 npm run static 调用）
 * 注意：与后端 server.js 二选一，不能同时启动（同一 8532 端口）
 */
var zl_http = require('http');
var zl_fs = require('fs');
var zl_path = require('path');

var zl_PORT = process.env.PORT || 8532;
// 前端目录位于项目根目录下的 frontend/
var zl_ROOT = zl_path.join(__dirname, 'frontend');

// 常见静态资源 MIME 类型表（全部使用本地文件，禁止 CDN）
var zl_MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4'
};

function zl_sendJson(res, status, payload) {
    var body = JSON.stringify(payload);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache'
    });
    res.end(body);
}

var zl_server = zl_http.createServer(function (req, res) {
    // 统一安全处理：URL 解码并禁止目录穿越（..）
    var zl_urlPath = '';
    try {
        zl_urlPath = decodeURIComponent(req.url.split('?')[0]);
    } catch (e) {
        zl_urlPath = '/';
    }
    if (zl_urlPath === '/') zl_urlPath = '/index.html';

    // 接口请求：静态服务器统一返回降级响应，前端按 code!==0 降级，不报连接错误
    if (zl_urlPath.indexOf('/api/') === 0) {
        zl_sendJson(res, 200, { code: 5000, msg: '后端未启动，接口不可用（当前为静态服务器模式，接口无数据属正常现象）', data: null });
        console.log('[API降级] ' + zl_urlPath);
        return;
    }

    // favicon：返回 B 站风格粉色 SVG，避免浏览器自动请求报 404
    if (zl_urlPath === '/favicon.ico') {
        res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' });
        res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#fb7299"/><text y="0.9em" x="50" text-anchor="middle" font-size="70">📺</text></svg>');
        return;
    }

    var zl_filePath = zl_path.normalize(zl_path.join(zl_ROOT, zl_urlPath));
    // 目录穿越防护：最终路径必须位于 frontend 目录之内
    if (zl_filePath.indexOf(zl_path.normalize(zl_ROOT)) !== 0) {
        zl_sendJson(res, 403, { code: 403, msg: '路径非法', data: null });
        return;
    }

    zl_fs.stat(zl_filePath, function (err, stat) {
        if (err || !stat.isFile()) {
            zl_sendJson(res, 404, { code: 404, msg: '静态资源不存在：' + zl_urlPath, data: null });
            return;
        }
        var zl_ext = zl_path.extname(zl_filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': zl_MIME[zl_ext] || 'application/octet-stream',
            // HTML 禁用缓存；图片等静态资源允许缓存
            'Cache-Control': zl_ext === '.html' ? 'no-cache' : 'public, max-age=3600'
        });
        zl_fs.createReadStream(zl_filePath).pipe(res);
    });
});

zl_server.on('error', function (err) {
    if (err.code === 'EADDRINUSE') {
        console.log('8532 端口被占用：后端 server.js 或静态服务器已在运行，二选一启动，请勿重复。');
    } else {
        console.error('静态服务器异常：', err);
    }
    process.exit(1);
});

zl_server.listen(zl_PORT, function () {
    console.log('==========================================');
    console.log('前端静态服务器（无后端/无数据库）已启动: http://localhost:' + zl_PORT + '/index.html');
    console.log('个人中心: http://localhost:' + zl_PORT + '/personal.html');
    console.log('提示：与后端(8532)同端口二选一启动；后端启动后请先关闭本进程再启动后端。');
    console.log('==========================================');
});
