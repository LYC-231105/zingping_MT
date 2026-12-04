/* =========================================================================
   子平研习 · 移动端交互层（MT）
   职责：只做“手机才需要的”补充，不参与命理计算，不改动任何业务逻辑。
   1) 宽表自动套横向滚动容器（不改各页面渲染函数）
   2) 资料抽屉点外部自动收起
   3) 输入框聚焦后滚到可视区（避开软键盘遮挡）
   4) 老机型 dvh 兜底
   5) 底部 Tab 重复点击回到顶部
   6) AI 对话新消息后滚到底
   ========================================================================= */
(function () {
  'use strict';

  var isMobile = window.matchMedia('(max-width:1024px)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. 宽表自动包裹横向滚动容器 ---------- */
  // 这些表要么本身就贴合屏宽，要么已经自带滚动容器，不重复包。
  var SKIP = ['chart-table', 'ref-table-wrap'];

  function shouldWrap(table) {
    if (!table || !table.parentElement) return false;
    var p = table.parentElement;
    if (p.classList.contains('mt-scroll')) return false;
    if (p.classList.contains('ref-table-wrap')) return false;
    if (table.classList.contains('chart-table')) return false;
    // 表头只有 1—2 列的窄表不必横滑
    var firstRow = table.querySelector('tr');
    if (firstRow && firstRow.children.length <= 2 && table.classList.contains('definition-table')) return false;
    return true;
  }

  function wrapTable(table) {
    if (!shouldWrap(table)) return;
    var wrap = document.createElement('div');
    wrap.className = 'mt-scroll';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
    // 等一帧再量，否则拿到的是未布局的宽度
    requestAnimationFrame(function () {
      if (wrap.scrollWidth > wrap.clientWidth + 2) wrap.setAttribute('data-scrollable', '1');
    });
  }

  // 已经自带横滚容器的表（专业细盘、速查表），不包裹，但给一行“可滑动”提示
  function markWideScrollers(root) {
    if (!root || !root.querySelectorAll) return;
    ['.pro-wrap', '.ref-table-wrap', '.reference-table-wrap'].forEach(function (sel) {
      var list = root.querySelectorAll(sel);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (el.scrollWidth <= el.clientWidth + 2) continue;
        var prev = el.previousElementSibling;
        if (prev && prev.classList.contains('mt-swipe-hint')) continue;
        var hint = document.createElement('p');
        hint.className = 'mt-swipe-hint';
        hint.textContent = '表格较宽，左右滑动看完整';
        el.parentNode.insertBefore(hint, el);
      }
    });
  }

  function wrapTables(root) {
    if (!root || !isMobile.matches) return;
    if (root.nodeType === 1 && root.tagName === 'TABLE') {
      wrapTable(root);
      return;
    }
    var list = root.querySelectorAll ? root.querySelectorAll('main table') : [];
    for (var i = 0; i < list.length; i++) wrapTable(list[i]);
  }

  var pending = false;
  function scheduleWrap() {
    if (pending || !isMobile.matches) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      var main = document.querySelector('main');
      wrapTables(main);
      markWideScrollers(main);
    });
  }

  var mainEl = document.getElementById('main');
  if (mainEl && window.MutationObserver) {
    new MutationObserver(scheduleWrap).observe(mainEl, { childList: true, subtree: true });
  }
  window.addEventListener('hashchange', function () {
    // 路由整体换页，等渲染完再包一次
    setTimeout(scheduleWrap, 30);
  });
  window.addEventListener('resize', scheduleWrap);
  scheduleWrap();

  /* ---------- 2. 资料抽屉：点外面 / 选中条目后收起 ---------- */
  var more = document.querySelector('.mobile-more');
  if (more) {
    document.addEventListener('click', function (e) {
      if (!more.open) return;
      if (more.contains(e.target)) return;
      more.open = false;
    });
    more.addEventListener('click', function (e) {
      if (e.target.closest('a')) more.open = false;
    });
  }

  /* ---------- 3. 输入框聚焦后滚到可视区 ---------- */
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || !el.matches) return;
    if (!el.matches('input, textarea, select')) return;
    if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'button') return;
    // 等软键盘把视口顶起来之后再滚，否则算的是旧高度
    setTimeout(function () {
      try {
        el.scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      } catch (err) {
        el.scrollIntoView();
      }
    }, 320);
  });

  /* ---------- 4. 视口高度兜底（老安卓 / 老 iOS 没有 dvh） ---------- */
  function setVH() {
    document.documentElement.style.setProperty('--vh', (window.innerHeight * 0.01) + 'px');
  }
  var hasDvh = window.CSS && CSS.supports && CSS.supports('height', '100dvh');
  if (!hasDvh) {
    setVH();
    window.addEventListener('resize', setVH);
    window.addEventListener('orientationchange', function () {
      setTimeout(setVH, 240);
    });
  }

  /* ---------- 4b. 软键盘弹出时让底部导航退场 ----------
     iOS Safari 会把 position:fixed 的元素顶到键盘上方，
     结果一行导航条悬在键盘和输入框之间，既挡字又碍事。
     这里用 visualViewport 判断“视口被键盘压缩”，压缩超过 140px 就收起导航。 */
  if (window.visualViewport) {
    var vv = window.visualViewport;
    var onViewportChange = function () {
      var covered = window.innerHeight - vv.height - (vv.offsetTop || 0);
      var open = covered > 140;
      if (open !== document.body.classList.contains('kb-open')) {
        document.body.classList.toggle('kb-open', open);
      }
    };
    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
  }

  /* ---------- 5. 底部 Tab 重复点击回顶 ---------- */
  var tabbar = document.querySelector('.sidebar nav[aria-label="主导航"]');
  if (tabbar) {
    tabbar.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-route]');
      if (!a) return;
      var current = document.querySelector('.sidebar nav a.active');
      var same = current === a || location.hash.slice(1).split('/')[0] === a.dataset.route;
      if (same) {
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
    });
  }

  /* ---------- 6. AI 对话：新消息后贴底 ---------- */
  if (window.MutationObserver) {
    var threadWatcher = null;
    function watchThread() {
      var thread = document.getElementById('ai-thread');
      if (!thread || thread === threadWatcher) return;
      threadWatcher = thread;
      new MutationObserver(function () {
        // 用户手动往上翻时不打断阅读
        var nearBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 140;
        if (nearBottom) thread.scrollTop = thread.scrollHeight;
      }).observe(thread, { childList: true, subtree: true, characterData: true });
    }
    if (mainEl) new MutationObserver(watchThread).observe(mainEl, { childList: true, subtree: true });
    watchThread();
  }

  /* ---------- 7. 横竖屏切换后重算滚动容器 ---------- */
  window.addEventListener('orientationchange', function () {
    setTimeout(function () {
      var wraps = document.querySelectorAll('.mt-scroll');
      for (var i = 0; i < wraps.length; i++) {
        if (wraps[i].scrollWidth > wraps[i].clientWidth + 2) wraps[i].setAttribute('data-scrollable', '1');
        else wraps[i].removeAttribute('data-scrollable');
      }
      scheduleWrap();
    }, 260);
  });
})();
