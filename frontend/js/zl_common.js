/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 * js/zl_common.js - 全站公共脚本：接口地址、fetch 封装、ZL_LOCAL_MOCK 本地写死兜底数据、登录态、格式化、底部导航高亮
 */

// 后端接口基址：file:// 直接打开时走本地绝对地址，否则同源相对地址
var ZL_API_BASE = (location.protocol === 'file:') ? 'http://localhost:8532' : '';

// ===== 本地写死兜底数据（ZL_LOCAL_MOCK）：后端未启动/网络异常时展示，避免页面空白 =====
var ZL_LOCAL_MOCK = {
  '/api/categories': { code: 0, msg: 'ok（本地兜底）', data: [
    { zl_id: 1, zl_name: '动画', zl_sort: 1 },
    { zl_id: 2, zl_name: '番剧', zl_sort: 2 },
    { zl_id: 3, zl_name: '影视', zl_sort: 3 },
    { zl_id: 4, zl_name: '美食', zl_sort: 4 },
    { zl_id: 5, zl_name: '知识', zl_sort: 5 },
    { zl_id: 6, zl_name: '游戏', zl_sort: 6 }
  ]},
  '/api/videos': { code: 0, msg: 'ok（本地兜底）', data: { total: 6, size: 20, list: [
    { zl_id: 1, zl_title: '【官方】当语文远离考试，才是它的真正迷人之处', zl_up_name: '央视新闻', zl_category_name: '知识', zl_cover: 'images/picture/sp_1.jpg', zl_duration: '11:53', zl_play_count: 98737000, zl_like_count: 671000 },
    { zl_id: 2, zl_title: '凡人修仙传：第196话 慕兰之战20', zl_up_name: ' biliblili国创', zl_category_name: '动画', zl_cover: 'images/picture/hot1.jpg', zl_duration: '24:31', zl_play_count: 1205000, zl_like_count: 89000 },
    { zl_id: 3, zl_title: '火爆全网 光速塌房 老赖之女也能洗白？', zl_up_name: '热点速递', zl_category_name: '影视', zl_cover: 'images/picture/hot2.jpg', zl_duration: '08:42', zl_play_count: 745000, zl_like_count: 45000 },
    { zl_id: 4, zl_title: '沉浸式做日式厚松饼 治愈所有不开心', zl_up_name: '小厨娘日记', zl_category_name: '美食', zl_cover: 'images/picture/hot3.jpg', zl_duration: '15:20', zl_play_count: 320000, zl_like_count: 28000 },
    { zl_id: 5, zl_title: '用Python 30行代码写一个贪吃蛇', zl_up_name: '编程教学', zl_category_name: '知识', zl_cover: 'images/picture/hot4.jpg', zl_duration: '22:10', zl_play_count: 560000, zl_like_count: 36000 },
    { zl_id: 6, zl_title: '原神：枫丹主线全剧情精编版', zl_up_name: '游戏研究所', zl_category_name: '游戏', zl_cover: 'images/picture/hot5.jpg', zl_duration: '48:00', zl_play_count: 890000, zl_like_count: 52000 }
  ]}},
  '/api/comics': { code: 0, msg: 'ok（本地兜底）', data: [
    { zl_id: 1, zl_name: '名侦探柯南', zl_cover: 'images/picture/comic_conan.jpg', zl_rank: 'japan' },
    { zl_id: 2, zl_name: '入间同学入魔了', zl_cover: 'images/picture/comic_iruma.jpg', zl_rank: 'japan' },
    { zl_id: 3, zl_name: '海贼王', zl_cover: 'images/picture/comic_onepiece.jpg', zl_rank: 'japan' },
    { zl_id: 4, zl_name: '香格里拉边境', zl_cover: 'images/picture/comic_shangrila.jpg', zl_rank: 'china' }
  ]}
};

// 根据 url 匹配兜底数据：去掉 query 部分后查表
function zlGetMock(url) {
  var path = url.split('?')[0];
  if (ZL_LOCAL_MOCK[path]) return ZL_LOCAL_MOCK[path];
  // 详情接口 /api/videos/1 → 用列表里的第一条凑
  var m = path.match(/^\/api\/videos\/(\d+)$/);
  if (m && ZL_LOCAL_MOCK['/api/videos']) {
    var list = ZL_LOCAL_MOCK['/api/videos'].data.list;
    var id = Number(m[1]);
    var item = list.find(function (x) { return x.zl_id === id; }) || list[0];
    return { code: 0, msg: 'ok（本地兜底）', data: Object.assign({}, item, { zl_desc: '这是视频的详细介绍（本地兜底数据）。后端启动后将展示真实简介内容。' }) };
  }
  return null;
}

// 统一 fetch 封装：自动携带 token，解析统一响应 { code, msg, data }
// 后端未启动/网络异常时回退到 ZL_LOCAL_MOCK 写死数据，避免页面空白
async function zlFetch(url, options) {
  options = options || {};
  const token = localStorage.getItem('zl_token');
  const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  if (token) headers['Authorization'] = 'Bearer ' + token;

  let resp = null;
  try {
    resp = await fetch(ZL_API_BASE + url, Object.assign({}, options, { headers }));
  } catch (err) {
    // 网络层异常：先查本地兜底数据；查不到才返回 code=5000
    console.warn('接口网络异常（' + url + '），尝试本地兜底数据：', err.message);
    var mock = zlGetMock(url);
    if (mock) return mock;
    return { code: 5000, msg: '接口请求失败（后端未启动）', data: null };
  }

  let body = null;
  try { body = await resp.json(); } catch (e) {
    console.warn('接口响应异常（' + url + '，HTTP ' + resp.status + '），尝试本地兜底数据');
    var mock2 = zlGetMock(url);
    if (mock2) return mock2;
    return { code: 5000, msg: '接口响应异常（HTTP ' + resp.status + '）', data: null };
  }

  if (resp.status === 401 || body.code === 401) {
    localStorage.removeItem('zl_token');
    localStorage.removeItem('zl_user');
    // 未登录拦截：跳转登录页（后台/个人相关页面）
    if (!/login\.html|register\.html/.test(location.href)) {
      location.href = 'login.html';
    }
  }
  return body;
}

// 登录态读写
function zlSaveLogin(token, user) {
  localStorage.setItem('zl_token', token);
  localStorage.setItem('zl_user', JSON.stringify(user || {}));
}
function zlGetLoginUser() {
  try { return JSON.parse(localStorage.getItem('zl_user') || '{}'); } catch (e) { return {}; }
}
function zlLogout() {
  localStorage.removeItem('zl_token');
  localStorage.removeItem('zl_user');
}
function zlIsLogin() {
  return !!localStorage.getItem('zl_token');
}

// 数字格式化：1.2万
function zlFormatCount(n) {
  n = Number(n) || 0;
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(n);
}

// 页面底部导航高亮：根据当前文件名匹配（支持 data-alias 指定子页面归属）
function zlHighlightNav() {
  var page = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.zhouli-footer-nav .zhouli-nav-link').forEach(function (link) {
    var href = (link.getAttribute('href') || '').split('/').pop();
    var alias = (link.getAttribute('data-alias') || '').split(',').map(function (s) { return s.trim(); });
    link.classList.remove('zhouli-active');
    if (href === page || alias.indexOf(page) > -1) link.classList.add('zhouli-active');
  });
}

document.addEventListener('DOMContentLoaded', zlHighlightNav);

