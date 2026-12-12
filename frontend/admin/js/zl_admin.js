/**
 * 姓名：周丽 | 学号：24001010532
 * 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 * admin/js/zl_admin.js - 后台管理逻辑：鉴权拦截、Tab 切换、四实体增删改查、Canvas 手绘柱状图（无第三方库）
 */

// ===== 鉴权拦截：未登录跳转后台登录页 =====
if (!zlIsLogin()) {
  location.href = 'login.html';
}

var zlAdminUser = zlGetLoginUser();
document.getElementById('zlAdminName').textContent = zlAdminUser.nickname || zlAdminUser.username || '管理员';

document.getElementById('zlLogout').addEventListener('click', function () {
  zlLogout();
  location.href = 'login.html';
});

// ===== Tab 切换 =====
document.querySelectorAll('.zl-side-item').forEach(function (item) {
  item.addEventListener('click', function () {
    document.querySelectorAll('.zl-side-item').forEach(function (x) { x.classList.remove('zl-active'); });
    item.classList.add('zl-active');
    var tab = item.dataset.tab;
    ['dashboard', 'video', 'category', 'user', 'comment'].forEach(function (t) {
      document.getElementById('zlTab-' + t).classList.toggle('zl-hidden', t !== tab);
    });
    if (tab === 'dashboard') zlLoadDashboard();
    if (tab === 'video') zlLoadVideos();
    if (tab === 'category') zlLoadCategories();
    if (tab === 'user') zlLoadUsers();
    if (tab === 'comment') zlLoadComments();
  });
});

// ===== 分页状态 =====
var zlVideoPage = 1, zlUserPage = 1;
var zlVideoKw = '', zlUserKw = '';

// ===== 仪表盘：统计 + 图表（Canvas 手绘柱状图，无第三方库；数据来自 /api/admin/stat/overview） =====
async function zlLoadDashboard() {
  try {
    var body = await zlFetch('/api/admin/stat/overview');
    if (body.code !== 0) return;
    var d = body.data;
    document.getElementById('zlStatCards').innerHTML =
      statCard('视频总数', d.totals.video) + statCard('用户总数', d.totals.user) + statCard('评论总数', d.totals.comment);

    zlDrawVerticalBar('zlChartCategory', d.categoryStat, '#fb7299');
    zlDrawHorizontalBar('zlChartHot', d.hotVideos, '#00a1d6');
  } catch (e) {
    console.error('仪表盘加载失败', e);
  }
}

function statCard(label, num) {
  return '<div class="zl-stat-card"><div class="zl-num">' + num + '</div><div class="zl-label">' + label + '</div></div>';
}

// 纵向柱状图（各分类视频数量）
function zlDrawVerticalBar(canvasId, data, color) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!data || !data.length) { ctx.fillStyle = '#9499a0'; ctx.fillText('暂无数据', W / 2 - 30, H / 2); return; }

  var padL = 30, padR = 10, padT = 10, padB = 30;
  var chartW = W - padL - padR, chartH = H - padT - padB;
  var maxV = Math.max.apply(null, data.map(function (x) { return x.value; })) || 1;
  var slot = chartW / data.length;
  var barW = slot * 0.5;

  // 纵轴刻度
  ctx.strokeStyle = '#e5e7eb'; ctx.fillStyle = '#9499a0'; ctx.font = '10px sans-serif';
  for (var i = 0; i <= 4; i++) {
    var y = padT + chartH * (1 - i / 4);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText(Math.round(maxV * i / 4), 4, y + 3);
  }

  // 柱
  data.forEach(function (x, i) {
    var h = chartH * (x.value / maxV);
    var bx = padL + slot * i + (slot - barW) / 2;
    var by = padT + chartH - h;
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, barW, h);
    // 数值标签
    ctx.fillStyle = '#5b6068'; ctx.textAlign = 'center';
    ctx.fillText(x.value, bx + barW / 2, by - 4);
    // X 轴标签（截断）
    var name = x.name.length > 4 ? x.name.slice(0, 4) + '…' : x.name;
    ctx.fillText(name, bx + barW / 2, H - padB + 14);
    ctx.textAlign = 'start';
  });
}

// 横向柱状图（播放量 Top5）
function zlDrawHorizontalBar(canvasId, data, color) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!data || !data.length) { ctx.fillStyle = '#9499a0'; ctx.fillText('暂无数据', W / 2 - 30, H / 2); return; }

  var padL = 90, padR = 30, padT = 10, padB = 20;
  var chartW = W - padL - padR, chartH = H - padT - padB;
  var maxV = Math.max.apply(null, data.map(function (x) { return x.value; })) || 1;
  var slot = chartH / data.length;
  var barH = slot * 0.6;

  data.forEach(function (x, i) {
    var w = chartW * (x.value / maxV);
    var by = padT + slot * i + (slot - barH) / 2;
    ctx.fillStyle = color;
    ctx.fillRect(padL, by, w, barH);
    // 名称标签（左侧，截断）
    ctx.fillStyle = '#5b6068'; ctx.textAlign = 'right';
    var name = x.name.length > 7 ? x.name.slice(0, 7) + '…' : x.name;
    ctx.fillText(name, padL - 6, by + barH / 2 + 4);
    // 数值（右侧）
    ctx.fillStyle = '#5b6068'; ctx.textAlign = 'left';
    ctx.fillText(zlFormatCount(x.value), padL + w + 6, by + barH / 2 + 4);
    ctx.textAlign = 'start';
  });
}

// ===== 视频管理 =====
async function zlLoadVideos() {
  var body = await zlFetch('/api/admin/videos?page=' + zlVideoPage + '&size=8&kw=' + encodeURIComponent(zlVideoKw));
  if (body.code !== 0) return;
  var data = body.data;
  var tbody = document.getElementById('zlVideoTbody');
  tbody.innerHTML = data.list.map(function (v) {
    return '<tr><td>' + v.zl_id + '</td><td>' + esc(v.zl_title) + '</td><td>' + esc(v.zl_up_name) + '</td><td>' + esc(v.zl_category_name || '-') +
      '</td><td>' + zlFormatCount(v.zl_play_count) + '</td><td>' + zlFormatCount(v.zl_like_count) + '</td>' +
      '<td><span class="zl-op" data-act="edit" data-id="' + v.zl_id + '">编辑</span><span class="zl-op zl-del" data-act="del" data-id="' + v.zl_id + '">删除</span></td></tr>';
  }).join('') || '<tr><td colspan="7" style="text-align:center;color:#9499a0">暂无数据</td></tr>';
  var totalPage = Math.max(1, Math.ceil(data.total / data.size));
  document.getElementById('zlVideoPage').textContent = zlVideoPage + ' / ' + totalPage;
  bindVideoOps();
}

function bindVideoOps() {
  document.querySelectorAll('#zlVideoTbody .zl-op').forEach(function (el) {
    el.onclick = function () {
      var id = el.dataset.id, act = el.dataset.act;
      if (act === 'del') { zlDeleteVideo(id); } else { zlOpenVideoModal(id); }
    };
  });
}

async function zlDeleteVideo(id) {
  if (!confirm('确认删除该视频及其评论？')) return;
  var body = await zlFetch('/api/admin/videos/' + id, { method: 'DELETE' });
  if (body.code === 0) { zlLoadVideos(); } else { alert(body.msg); }
}

// 视频新增/编辑弹窗
var zlCategoryOptions = [];
async function zlOpenVideoModal(id) {
  var cats = await zlFetch('/api/categories');
  zlCategoryOptions = cats.code === 0 ? cats.data : [];
  var row = null;
  if (id) {
    var body = await zlFetch('/api/admin/videos?page=1&size=100');
    if (body.code === 0) row = body.data.list.find(function (x) { return String(x.zl_id) === String(id); });
  }
  document.getElementById('zlModalTitle').textContent = id ? '编辑视频' : '新增视频';
  document.getElementById('zlModalBody').innerHTML =
    modalField('标题', '<input id="mTitle" value="' + escAttr(row ? row.zl_title : '') + '">') +
    modalField('UP主', '<input id="mUp" value="' + escAttr(row ? row.zl_up_name : '') + '">') +
    modalField('分类', '<select id="mCategory">' + zlCategoryOptions.map(function (c) {
      return '<option value="' + c.zl_id + '"' + (row && row.zl_category_id === c.zl_id ? ' selected' : '') + '>' + esc(c.zl_name) + '</option>';
    }).join('') + '</select>') +
    modalField('封面路径', '<input id="mCover" value="' + escAttr(row ? row.zl_cover : '') + '">') +
    modalField('简介', '<textarea id="mDesc">' + esc(row ? row.zl_desc || '' : '') + '</textarea>') +
    modalField('时长', '<input id="mDuration" value="' + escAttr(row ? row.zl_duration : '00:00') + '">');
  openModal();
  document.getElementById('zlModalSave').onclick = function () { zlSaveVideo(id); };
}

async function zlSaveVideo(id) {
  var payload = {
    title: document.getElementById('mTitle').value.trim(),
    upName: document.getElementById('mUp').value.trim(),
    categoryId: Number(document.getElementById('mCategory').value),
    cover: document.getElementById('mCover').value.trim(),
    desc: document.getElementById('mDesc').value.trim(),
    duration: document.getElementById('mDuration').value.trim()
  };
  if (!payload.title || !payload.upName) { alert('标题和UP主不能为空'); return; }
  var url = id ? '/api/admin/videos/' + id : '/api/admin/videos';
  var method = id ? 'PUT' : 'POST';
  var body = await zlFetch(url, { method: method, body: JSON.stringify(payload) });
  if (body.code === 0) { closeModal(); zlLoadVideos(); } else { alert(body.msg); }
}

document.getElementById('zlVideoAdd').onclick = function () { zlOpenVideoModal(null); };
document.getElementById('zlVideoSearch').onclick = function () { zlVideoKw = document.getElementById('zlVideoKw').value.trim(); zlVideoPage = 1; zlLoadVideos(); };
document.getElementById('zlVideoPrev').onclick = function () { if (zlVideoPage > 1) { zlVideoPage--; zlLoadVideos(); } };
document.getElementById('zlVideoNext').onclick = function () { zlVideoPage++; zlLoadVideos(); };

// ===== 分类管理（字典表，前端按名称过滤） =====
var zlCategoryAll = [];
var zlCategoryKw = '';
async function zlLoadCategories() {
  var body = await zlFetch('/api/admin/categories');
  if (body.code !== 0) return;
  zlCategoryAll = body.data || [];
  renderCategoryTable();
}
function renderCategoryTable() {
  var kw = zlCategoryKw.trim();
  var list = kw ? zlCategoryAll.filter(function (c) { return (c.zl_name || '').indexOf(kw) > -1; }) : zlCategoryAll;
  document.getElementById('zlCategoryTbody').innerHTML = list.map(function (c) {
    return '<tr><td>' + c.zl_id + '</td><td>' + esc(c.zl_name) + '</td><td>' + c.zl_sort +
      '</td><td><span class="zl-op" data-act="edit" data-id="' + c.zl_id + '">编辑</span><span class="zl-op zl-del" data-act="del" data-id="' + c.zl_id + '">删除</span></td></tr>';
  }).join('') || '<tr><td colspan="4" style="text-align:center;color:#9499a0">暂无数据</td></tr>';
  bindCategoryOps();
}
document.getElementById('zlCategorySearch').onclick = function () {
  zlCategoryKw = document.getElementById('zlCategoryKw').value;
  renderCategoryTable();
};

function bindCategoryOps() {
  document.querySelectorAll('#zlCategoryTbody .zl-op').forEach(function (el) {
    el.onclick = function () {
      var id = el.dataset.id, act = el.dataset.act;
      if (act === 'del') {
        if (!confirm('确认删除该分类？')) return;
        zlFetch('/api/admin/categories/' + id, { method: 'DELETE' }).then(function (b) { if (b.code === 0) zlLoadCategories(); else alert(b.msg); });
      } else {
        var row = null;
        zlFetch('/api/admin/categories').then(function (b) { if (b.code === 0) row = b.data.find(function (x) { return String(x.zl_id) === String(id); }); openCategoryModal(row); });
      }
    };
  });
}

function openCategoryModal(row) {
  document.getElementById('zlModalTitle').textContent = row ? '编辑分类' : '新增分类';
  document.getElementById('zlModalBody').innerHTML =
    modalField('分类名称', '<input id="mName" value="' + escAttr(row ? row.zl_name : '') + '">') +
    modalField('排序权重', '<input id="mSort" type="number" value="' + (row ? row.zl_sort : 0) + '">');
  openModal();
  document.getElementById('zlModalSave').onclick = function () {
    var payload = { name: document.getElementById('mName').value.trim(), sort: Number(document.getElementById('mSort').value) || 0 };
    if (!payload.name) { alert('分类名称不能为空'); return; }
    var url = row ? '/api/admin/categories/' + row.zl_id : '/api/admin/categories';
    var method = row ? 'PUT' : 'POST';
    zlFetch(url, { method: method, body: JSON.stringify(payload) }).then(function (b) {
      if (b.code === 0) { closeModal(); zlLoadCategories(); } else { alert(b.msg); }
    });
  };
}
document.getElementById('zlCategoryAdd').onclick = function () { openCategoryModal(null); };

// ===== 用户管理 =====
async function zlLoadUsers() {
  var body = await zlFetch('/api/admin/users?page=' + zlUserPage + '&size=8&kw=' + encodeURIComponent(zlUserKw));
  if (body.code !== 0) return;
  var data = body.data;
  document.getElementById('zlUserTbody').innerHTML = data.list.map(function (u) {
    return '<tr><td>' + u.zl_id + '</td><td>' + esc(u.zl_username) + '</td><td>' + esc(u.zl_nickname) +
      '</td><td>' + (u.zl_created_at || '-') + '</td>' +
      '<td><span class="zl-op" data-id="' + u.zl_id + '">编辑</span><span class="zl-op zl-del" data-del="' + u.zl_id + '">删除</span></td></tr>';
  }).join('') || '<tr><td colspan="5" style="text-align:center;color:#9499a0">暂无数据</td></tr>';
  var totalPage = Math.max(1, Math.ceil(data.total / data.size));
  document.getElementById('zlUserPage').textContent = zlUserPage + ' / ' + totalPage;
  bindUserOps();
}

function bindUserOps() {
  document.querySelectorAll('#zlUserTbody .zl-op').forEach(function (el) {
    el.onclick = function () {
      var id = el.dataset.id || el.dataset.del;
      if (el.dataset.del) {
        if (!confirm('确认删除该用户？')) return;
        zlFetch('/api/admin/users/' + id, { method: 'DELETE' }).then(function (b) { if (b.code === 0) zlLoadUsers(); else alert(b.msg); });
      } else {
        var row = null;
        zlFetch('/api/admin/users?page=1&size=100').then(function (b) {
          if (b.code === 0) row = b.data.list.find(function (x) { return String(x.zl_id) === String(id); });
          document.getElementById('zlModalTitle').textContent = '编辑用户';
          document.getElementById('zlModalBody').innerHTML = modalField('昵称', '<input id="mNick" value="' + escAttr(row ? row.zl_nickname : '') + '">');
          openModal();
          document.getElementById('zlModalSave').onclick = function () {
            zlFetch('/api/admin/users/' + id, { method: 'PUT', body: JSON.stringify({ nickname: document.getElementById('mNick').value.trim() }) })
              .then(function (r) { if (r.code === 0) { closeModal(); zlLoadUsers(); } else { alert(r.msg); } });
          };
        });
      }
    };
  });
}
document.getElementById('zlUserSearch').onclick = function () { zlUserKw = document.getElementById('zlUserKw').value.trim(); zlUserPage = 1; zlLoadUsers(); };
document.getElementById('zlUserPrev').onclick = function () { if (zlUserPage > 1) { zlUserPage--; zlLoadUsers(); } };
document.getElementById('zlUserNext').onclick = function () { zlUserPage++; zlLoadUsers(); };

// 新增用户：弹窗填写账号/密码/昵称/手机号，密码 SHA256 由后端加密存储
document.getElementById('zlUserAdd').onclick = function () {
  document.getElementById('zlModalTitle').textContent = '新增用户';
  document.getElementById('zlModalBody').innerHTML =
    modalField('账号（3-20位字母数字下划线）', '<input id="mUsername" placeholder="如 zhouli01">') +
    modalField('密码（不少于6位）', '<input id="mPassword" type="password" placeholder="不少于6位">') +
    modalField('昵称', '<input id="mNick" placeholder="默认 bili_账号">') +
    modalField('手机号（选填）', '<input id="mPhone" placeholder="11位手机号">');
  openModal();
  document.getElementById('zlModalSave').onclick = function () {
    var payload = {
      username: document.getElementById('mUsername').value.trim(),
      password: document.getElementById('mPassword').value,
      nickname: document.getElementById('mNick').value.trim(),
      phone: document.getElementById('mPhone').value.trim()
    };
    if (!payload.username || !payload.password) { alert('账号与密码不能为空'); return; }
    zlFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }).then(function (r) {
      console.log('新增用户接口返回：', r);
      if (r.code === 0) { closeModal(); zlUserPage = 1; zlLoadUsers(); } else { alert(r.msg); }
    });
  };
};

// ===== 评论管理（后台审核删除；前端按内容/评论者过滤） =====
var zlCommentAll = [];
var zlCommentKw = '';
async function zlLoadComments() {
  var body = await zlFetch('/api/admin/comments?page=1&size=50');
  if (body.code !== 0) return;
  zlCommentAll = (body.data && body.data.list) || [];
  renderCommentTable();
}
function renderCommentTable() {
  var kw = zlCommentKw.trim();
  var list = kw ? zlCommentAll.filter(function (c) {
    return (c.zl_content || '').indexOf(kw) > -1 || (c.zl_user_name || '').indexOf(kw) > -1;
  }) : zlCommentAll;
  document.getElementById('zlCommentTbody').innerHTML = list.map(function (c) {
    return '<tr><td>' + c.zl_id + '</td><td>' + esc(c.zl_title || '视频#' + c.zl_video_id) + '</td><td>' + esc(c.zl_user_name) +
      '</td><td>' + esc(c.zl_content) + '</td><td>' + zlFormatCount(c.zl_like_count) +
      '</td><td><span class="zl-op zl-edit" data-id="' + c.zl_id + '">编辑</span> <span class="zl-op zl-del" data-id="' + c.zl_id + '">删除</span></td></tr>';
  }).join('') || '<tr><td colspan="6" style="text-align:center;color:#9499a0">暂无数据</td></tr>';
  document.querySelectorAll('#zlCommentTbody .zl-del').forEach(function (el) {
    el.onclick = function () {
      if (!confirm('确认删除该评论？')) return;
      zlFetch('/api/admin/comments/' + el.dataset.id, { method: 'DELETE' }).then(function (b) { if (b.code === 0) zlLoadComments(); else alert(b.msg); });
    };
  });
  document.querySelectorAll('#zlCommentTbody .zl-edit').forEach(function (el) {
    el.onclick = function () {
      var row = zlCommentAll.filter(function (c) { return String(c.zl_id) === el.dataset.id; })[0];
      zlOpenCommentModal(row);
    };
  });
}

// 评论编辑弹窗（只改内容与点赞数）
function zlOpenCommentModal(row) {
  document.getElementById('zlModalTitle').textContent = '编辑评论 #' + (row ? row.zl_id : '');
  document.getElementById('zlModalBody').innerHTML =
    modalField('评论内容', '<textarea id="mCommentContent">' + esc(row ? row.zl_content || '' : '') + '</textarea>') +
    modalField('点赞数', '<input id="mCommentLike" value="' + escAttr(row ? String(row.zl_like_count || 0) : '0') + '">');
  openModal();
  document.getElementById('zlModalSave').onclick = async function () {
    var payload = {
      content: document.getElementById('mCommentContent').value.trim(),
      likeCount: Number(document.getElementById('mCommentLike').value) || 0
    };
    if (!payload.content) { alert('评论内容不能为空'); return; }
    var body = await zlFetch('/api/admin/comments/' + row.zl_id, { method: 'PUT', body: JSON.stringify(payload) });
    if (body.code === 0) { closeModal(); zlLoadComments(); } else { alert(body.msg); }
  };
}
document.getElementById('zlCommentSearch').onclick = function () {
  zlCommentKw = document.getElementById('zlCommentKw').value;
  renderCommentTable();
};

// ===== 弹窗与工具函数 =====
function modalField(label, control) {
  return '<div class="zl-field"><label>' + label + '</label>' + control + '</div>';
}
function openModal() { document.getElementById('zlModalMask').classList.add('zl-show'); }
function closeModal() { document.getElementById('zlModalMask').classList.remove('zl-show'); }
document.getElementById('zlModalCancel').onclick = closeModal;
document.getElementById('zlModalMask').addEventListener('click', function (e) { if (e.target === this) closeModal(); });

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
function escAttr(s) { return esc(s); }

// 首屏加载仪表盘
zlLoadDashboard();
