/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-07 | 大模型：GLM-5.3-Flash
 * js/zl_common.js - 全站公共脚本：接口地址、fetch 封装、本地登录态、格式化、底部导航高亮
 */

// 后端接口基址：file:// 直接打开时走本地绝对地址，否则同源相对地址
var ZL_API_BASE = (location.protocol === 'file:') ? 'http://localhost:8532' : '';

// 统一 fetch 封装：自动携带 token，解析统一响应 { code, msg, data }
// 后端未启动/网络异常时返回 code=5000 错误，页面渲染空态/重试，不使用本地写死数据
async function zlFetch(url, options) {
  options = options || {};
  const token = localStorage.getItem('zl_token');
  const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  if (token) headers['Authorization'] = 'Bearer ' + token;

  let resp = null;
  try {
    resp = await fetch(ZL_API_BASE + url, Object.assign({}, options, { headers }));
  } catch (err) {
    // 网络层异常：断网、后端未启动、DNS 失败等 → 返回 code=5000，页面自行渲染空态
    console.warn('接口网络异常（' + url + '）：', err.message);
    return { code: 5000, msg: '接口请求失败（后端未启动）', data: null };
  }

  let body = null;
  try { body = await resp.json(); } catch (e) {
    console.warn('接口响应异常（' + url + '，HTTP ' + resp.status + '）');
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

