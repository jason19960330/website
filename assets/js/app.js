/**
 * ============================================================================
 *  app.js —— 站点逻辑层
 * ============================================================================
 *  只处理「行为」，不含任何内容数据（内容全在 data.js）
 *    1. 深浅主题：切换、持久化、同步 Arco 主题
 *    2. Arco 按需注册（UMD 导出名无 a- 前缀，这里显式注册别名）
 *    3. 指令：v-reveal 入场、v-count 数字滚动、v-spotlight 光标聚光
 *    4. 导航：滚动监听、scroll spy、移动端抽屉
 *    5. 能力雷达图的 SVG 坐标计算
 *    6. 邮箱 / 电话复制 + Arco Message 提示
 * ============================================================================
 */
(function () {
  'use strict';

  var VueNS = window.Vue;
  var ARCO = window.ArcoVue;
  var CONFIG = window.SITE_CONFIG;
  if (!VueNS) { console.error('[site] 未找到 Vue，请确认 vendor/vue.global.prod.js 已加载。'); return; }
  if (!CONFIG) { console.error('[site] 未找到 SITE_CONFIG，请确认 assets/js/data.js 已加载。'); return; }

  var createApp = VueNS.createApp;
  var ref = VueNS.ref;
  var computed = VueNS.computed;
  var onMounted = VueNS.onMounted;
  var onUnmounted = VueNS.onUnmounted;

  /* 首页「03 可回看的轨迹」下方四格：每次加载从 skill-cards.js 的技能池
     随机抽 4 个；用 sessionStorage 记住上一次组合，尽量避免刷新后完全一样。 */
  var ALL_SKILLS = Array.isArray(window.SKILL_CARDS) ? window.SKILL_CARDS.slice() : [];
  /* 首屏「工具指南」大数字：直接读技能池长度，新增 Skill 后自动同步，不再手写 */
  var skillTotal = ALL_SKILLS.length;
  function shuffleSkills(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickRandomSkills(avoidSig) {
    if (!ALL_SKILLS.length) return [];
    var key = 'site.skillSpin';
    var last = avoidSig || null;
    if (!last) {
      try { last = window.sessionStorage.getItem(key); } catch (e) { /* 隐私模式忽略 */ }
    }
    var picked = [], sig = '';
    for (var n = 0; n < 6; n++) {
      picked = shuffleSkills(ALL_SKILLS).slice(0, 4);
      sig = picked.map(function (s) { return s.id; }).join(',');
      if (sig !== last) break;
    }
    try { window.sessionStorage.setItem(key, sig); } catch (e) { /* 隐私模式忽略 */ }
    return picked;
  }
  var RANDOM_SKILLS = pickRandomSkills();
  var randomSkills = ref(RANDOM_SKILLS);
  function rerollSkills() {
    var curSig = randomSkills.value.map(function (s) { return s.id; }).join(',');
    randomSkills.value = pickRandomSkills(curSig);
  }
  function skillKicker(k) {
    return String(k || '').replace(/\s*·\s*使用指南\s*$/, '').trim() || 'Skill';
  }

  /* 首页「羊毛速递」小工具：数据由同步脚本写进 window.WOOL_DATA，
     页面每 30 分钟重新挂一次带时间戳的 <script>，绕开 CDN 缓存。 */
  function readWoolItems() {
    var d = window.WOOL_DATA;
    return d && Array.isArray(d.items) ? d.items.slice() : [];
  }
  function woolIndex(i) { return i < 9 ? '0' + (i + 1) : String(i + 1); }
  function woolTime(iso) {
    var t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return '';
    var diff = Date.now() - t;
    if (diff < 0) return '即将开始';
    var m = Math.floor(diff / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' 小时前';
    var d = Math.floor(h / 24);
    if (d < 7) return d + ' 天前';
    var dt = new Date(t);
    return (dt.getMonth() + 1) + '-' + String(dt.getDate()).padStart(2, '0');
  }

  var THEME_KEY = 'site.theme';

  /* ================= 留言板：giscus（GitHub Discussions） =================
     静态站没有后端，留言就借用 GitHub Discussions 存储，由 giscus 提供 UI
     （iframe 形式嵌入），访客用 GitHub 账号登录后即可真实留言。

     配置含义见 https://giscus.app/zh-CN —— 四项 ID 在开启 Discussions 并安装
     giscus App 后可从 https://giscus.app 的生成器里取到。
     --------------------------------------------------------------------- */
  var GIS_REPO = 'jason19960330/website';   // 仓库（owner/repo）
  var GIS_REPO_ID = 'R_kgDOUeY6tQ';         // 仓库 node id（REST API 的 node_id）
  var GIS_CATEGORY = 'Announcements';       // 讨论分类名（推荐用 Announcements）
  var GIS_CATEGORY_ID = 'DIC_kwDOUeY6tc4DGkZO'; // 讨论分类 id（giscus.app 生成）
  var GIS_LANG = 'zh-CN';
  var GIS_HOST = 'https://giscus.app';

  var gbReady = ref(false);
  var gbFailed = ref(false);
  var gbLoading = ref(false);
  var gbLoadingScript = false;
  var gbTimer = null;

  function postToGiscus(cfg) {
    var frame = document.querySelector('iframe.giscus-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ giscus: cfg }, GIS_HOST);
    }
  }

  // 站点主题切换时同步给 iframe，否则浅色站点里会嵌着一块深色评论区
  function syncGuestbookTheme(next) {
    postToGiscus({ setConfig: { theme: next === 'dark' ? 'dark' : 'light' } });
  }

  function loadGuestbook() {
    if (gbLoadingScript || gbReady.value) return;
    // 只在 http(s) 下加载：file:// 场景（构建期 jsdom 预渲染、直接双击 html）
    // 既跑不通跨域 iframe，也会让构建过程依赖外网，这里直接跳过。
    if (!/^https?:$/.test(window.location.protocol)) return;
    gbLoadingScript = true;
    gbLoading.value = true;

    // giscus 通过 postMessage 告知状态：成功会带 discussion 数据，失败带 error
    window.addEventListener('message', function (e) {
      if (e.origin !== GIS_HOST || !e.data || !e.data.giscus) return;
      if (e.data.giscus.error) {
        // 「Discussion not found」是良性的：页面还没有对应讨论帖，
        // giscus 仍会正常渲染评论框，首条评论提交后自动建帖，不能当失败处理
        if (/discussion not found/i.test(e.data.giscus.error)) {
          gbReady.value = true;
          gbLoading.value = false;
          syncGuestbookTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
          scheduleHeightFix();
          return;
        }
        gbFailed.value = true;
        gbLoading.value = false;
        return;
      }
      gbReady.value = true;
      gbLoading.value = false;
      syncGuestbookTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
      scheduleHeightFix();
    });

    var s = document.createElement('script');
    s.src = GIS_HOST + '/client.js';
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.setAttribute('data-repo', GIS_REPO);
    s.setAttribute('data-repo-id', GIS_REPO_ID);
    s.setAttribute('data-category', GIS_CATEGORY);
    s.setAttribute('data-category-id', GIS_CATEGORY_ID);
    s.setAttribute('data-mapping', 'pathname');
    s.setAttribute('data-strict', '0');
    s.setAttribute('data-reactions-enabled', '1');
    s.setAttribute('data-emit-metadata', '0');
    s.setAttribute('data-input-position', 'bottom');
    s.setAttribute('data-lang', GIS_LANG);
    // 主题由本页面控制（见 syncGuestbookTheme），这里只给初始值
    s.setAttribute('data-theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    // giscus.client.js 找不到服务端 / 被网络拦截时的兜底
    s.onerror = function () { gbFailed.value = true; gbLoading.value = false; };
    document.head.appendChild(s);

    // 超时兜底：国内访问 giscus.app 偶发很慢。
    // 只要 iframe 已经注入就说明 client.js 到手、giscus 在干活，继续等；
    // 30 秒连 iframe 都没有才算真失败（其间每隔 5 秒复查一次，避免一次性误判）。
    var waited = 0;
    gbTimer = setInterval(function () {
      waited += 5;
      if (gbReady.value) { clearInterval(gbTimer); return; }
      var hasFrame = !!document.querySelector('iframe.giscus-frame');
      if (!hasFrame && waited >= 30) {
        clearInterval(gbTimer);
        gbFailed.value = true;
        gbLoading.value = false;
      }
    }, 5000);
  }

  // iframe 里内容高度变化时让整页高度跟着变（避免底部被裁切）
  function scheduleHeightFix() {
    var frame = document.querySelector('iframe.giscus-frame');
    if (!frame) return;
    frame.setAttribute('scrolling', 'no');
    frame.style.width = '100%';
  }

  /* ================= 日历：v-calendar 按需加载 =================
     日历 bundle 有 140KB，没必要跟着首屏下载。等页面滚近 #calendar 板块
     才插 script，注册完组件再把 calReady 置 true，模板随即渲染。
     注意 'vue' 在打包时被 alias 成取 window.Vue，所以 arco-bundle 必须先加载完。 */
  var calReady = ref(false);
  var calFailed = ref(false);
  var calLoading = false;

  function loadCalendar() {
    if (calReady.value || calFailed.value || calLoading) return;
    // v-calendar 内部用 ResizeObserver 做尺寸自适应；老内核（Safari < 13.1）
    // 与 jsdom 都没有，缺了会直接抛 ReferenceError，这里兜一个空实现
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = function () {
        this.observe = function () {};
        this.unobserve = function () {};
        this.disconnect = function () {};
      };
    }
    calLoading = true;
    if (!document.querySelector('link[data-cal-css]')) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'vendor/calendar-bundle.css';
      link.setAttribute('data-cal-css', '1');
      document.head.appendChild(link);
    }
    var s = document.createElement('script');
    s.src = 'vendor/calendar-bundle.js';
    s.onload = function () {
      var VC = window.VCalendar;
      var Comp = VC && (VC.Calendar || (VC.default && VC.default.Calendar));
      if (Comp) {
        app.component('VCalendar', Comp);
        app.component('v-calendar', Comp);   // in-DOM 模板里写的是 kebab
        calReady.value = true;
      } else {
        calFailed.value = true;
      }
      calLoading = false;
    };
    s.onerror = function () { calFailed.value = true; calLoading = false; };
    document.body.appendChild(s);
  }

  var app = createApp({
    setup: function () {
      var meta = CONFIG.meta;

      /* ---------------- 主题 ---------------- */
      // index.html 的头部脚本已提前写入 html.dark，这里只做状态同步，避免首屏闪白
      var theme = ref(document.documentElement.classList.contains('dark') ? 'dark' : 'light');

      function applyTheme(next) {
        document.documentElement.classList.toggle('dark', next === 'dark');
        document.body.setAttribute('arco-theme', next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* 隐私模式忽略 */ }
        syncGuestbookTheme(next);   // 评论区跟着换肤
      }
      function toggleTheme() {
        theme.value = theme.value === 'dark' ? 'light' : 'dark';
        applyTheme(theme.value);
      }

      /* ---------------- 照片墙大图（lightbox） ---------------- */
      var photoIndex = ref(-1);
      function openPhoto(i) {
        if (!CONFIG.photos[i] || !CONFIG.photos[i].src) return;
        photoIndex.value = i;
        document.body.classList.add('lb-open');
      }
      function closePhoto() {
        photoIndex.value = -1;
        document.body.classList.remove('lb-open');
      }
      function photoStep(delta) {
        var n = CONFIG.photos.length;
        var next = photoIndex.value;
        // 只在有图的照片间切换，跳过占位格
        for (var k = 0; k < n; k++) {
          next = (next + delta + n) % n;
          if (CONFIG.photos[next] && CONFIG.photos[next].src) break;
        }
        photoIndex.value = next;
      }
      function onPhotoKey(e) {
        if (photoIndex.value === -1) return;
        if (e.key === 'Escape') { e.preventDefault(); closePhoto(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); photoStep(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); photoStep(1); }
      }

      /* ---------------- 滚动 / 导航 ---------------- */
      var scrolled = ref(false);
      var showTop = ref(false);
      var activeSection = ref(CONFIG.nav[0].id);
      var menuOpen = ref(false);

      function onScroll() {
        var y = window.scrollY || document.documentElement.scrollTop;
        scrolled.value = y > 8;
        showTop.value = y > 640;
      }
      function jump(id) {
        menuOpen.value = false;
        var el = document.getElementById(id);
        if (!el) return;
        // scrollIntoView 在个别环境（jsdom / 老内核）不存在，降级为 scrollTo，避免抛错
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: el.getBoundingClientRect().top + (window.scrollY || 0) - 8, behavior: 'smooth' });
        }
      }
      function toTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      function navActive(id) { return activeSection.value === id ? 'nav-link is-active' : 'nav-link'; }

      /* ---------------- 复制 + Arco Message ---------------- */
      var Message = ARCO && ARCO.Message;
      function toast(text) { if (Message) Message.success(text); }

      function writeClipboard(text, okText) {
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); toast(okText); } catch (e) { toast(text); }
          document.body.removeChild(ta);
        }
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function () { toast(okText); }, fallback);
        } else {
          fallback();
        }
      }
      function copyPhone() { writeClipboard(meta.phone, '电话已复制：' + meta.phone); }

      /* ---------------- 热点速览：每个源取最新 1 条，放在首页速览卡片 ---------------- */
      // 数据由 tools/sync_hotnews.py 生成（assets/js/hotnews.js），缺失时该板块自动留空
      var HOT = window.HOTNEWS;
      var hotBrief = (HOT && HOT.sources ? HOT.sources : [])
        .map(function (s) {
          var it = s.items && s.items[0];
          return it ? { source: s.name, title: it.t, url: it.u } : null;
        })
        .filter(Boolean);

      /* ---------------- 日历板块 ---------------- */
      var calToday = new Date();
      calToday.setHours(0, 0, 0, 0);
      var calPage = ref({ month: calToday.getMonth() + 1, year: calToday.getFullYear() });
      // v-calendar 的 title 用 date-fns 的 token；weekdays 是它自定义的 W/WW/WWWW。
      // 周起始日：v-calendar 的 firstDayOfWeek 值域是 1~7，且 1 = 周日，所以周一要写 2
      var calLocale = { id: 'zh-CN', firstDayOfWeek: 2, masks: { title: 'YYYY 年 M 月', weekdays: 'WW' } };
      var calMinDate = new Date(calToday.getFullYear() - 3, 0, 1);
      var calMaxDate = new Date(calToday.getFullYear() + 1, 11, 31);

      function pad2(n) { return String(n).padStart(2, '0'); }
      function ymKey(date) { return date.getFullYear() + '-' + pad2(date.getMonth() + 1); }
      function ymdKey(date) { return ymKey(date) + '-' + pad2(date.getDate()); }

      // 站点真实更新日：优先取近 91 天人工代码/内容提交日期（来自 git log）
      var calUpdateMap = {};
      var calUpdateDates = (function () {
        var out = [];
        var g = CONFIG.growth || {};
        var counts = Array.isArray(g.humanCounts) ? g.humanCounts : (Array.isArray(g.counts) ? g.counts : g.days);
        var m = g.span ? g.span.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
        if (!Array.isArray(counts) || !m) return out;
        var base = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        base.setHours(0, 0, 0, 0);
        for (var i = 0; i < counts.length; i++) {
          if (counts[i] > 0) {
            var d = new Date(base);
            d.setDate(base.getDate() + i);
            out.push(d);
            calUpdateMap[ymdKey(d)] = counts[i];
          }
        }
        return out;
      })();

      // 可约面时间：从 7 天后起 8 周内的工作日（周一至周五）
      var interviewDates = (function () {
        var out = [];
        for (var i = 7; i <= 62; i++) {
          var d = new Date(calToday);
          d.setDate(calToday.getDate() + i);
          var w = d.getDay();
          if (w >= 1 && w <= 5) out.push(d);
        }
        return out;
      })();
      function isInterviewDate(date) {
        var t = new Date(date);
        t.setHours(0, 0, 0, 0);
        var key = t.getTime();
        return interviewDates.some(function (d) { return d.getTime() === key; });
      }

      var calAttrs = computed(function () {
        var list = [{
          key: 'interview',
          highlight: { color: 'green', fillMode: 'light' },
          dates: interviewDates,
          popover: { label: '工作日 · 可约面，点击发邮件', visibility: 'hover' }
        }];
        // 站点更新：近期实际功能 / 内容更新日
        if (calUpdateDates.length) {
          list.push({
            key: 'site-update',
            dot: { color: 'blue' },
            dates: calUpdateDates,
            popover: { label: '站点功能 / 内容更新日（来自 git 记录）', visibility: 'hover' }
          });
        }
        return list;
      });

      var calMonthLabel = computed(function () {
        return calPage.value.year + ' 年 ' + calPage.value.month + ' 月';
      });
      var calMonthSummary = computed(function () {
        var ym = calPage.value.year + '-' + pad2(calPage.value.month);
        var n = 0;
        calUpdateDates.forEach(function (d) {
          if (d.getFullYear() + '-' + pad2(d.getMonth() + 1) === ym) n++;
        });
        return n ? '本月有 ' + n + ' 个站点更新日' : '本月暂无手动更新记录（热点与羊毛每日自动同步）';
      });

      /* ---------------- 羊毛速递（更新日历右侧） ---------------- */
      var WOOL_REFRESH_MS = 30 * 60 * 1000;
      var woolItems = ref(readWoolItems());
      var woolUpdatedAt = ref(window.WOOL_DATA && window.WOOL_DATA.updatedAt ? window.WOOL_DATA.updatedAt : '');
      var woolLoading = ref(false);
      var woolTimer = null;
      var woolLastSync = Date.now();

      function applyWool(d) {
        if (!d || !Array.isArray(d.items)) return;
        woolItems.value = d.items;
        if (d.updatedAt) woolUpdatedAt.value = d.updatedAt;
        woolLastSync = Date.now();
      }
      function refreshWool() {
        if (woolLoading.value) return;
        woolLoading.value = true;
        var tag = document.createElement('script');
        var settled = false;
        /* 网络挂起时 onload / onerror 都可能不来，8 秒后强制收尾，别让按钮一直转 */
        var guard = setTimeout(function () { done(false); }, 8000);
        function done(ok) {
          if (settled) return;
          settled = true;
          clearTimeout(guard);
          if (tag.parentNode) tag.parentNode.removeChild(tag);
          if (ok) applyWool(window.WOOL_DATA);
          woolLoading.value = false;
        }
        tag.onload = function () { done(true); };
        tag.onerror = function () { done(false); };
        tag.src = 'assets/js/wool.js?t=' + Date.now();
        document.head.appendChild(tag);
      }
      function onWoolEvent(e) { applyWool(e && e.detail ? e.detail : window.WOOL_DATA); }
      /* 后台标签页的定时器会被浏览器节流，切回来时补一次 */
      function onWoolVisible() {
        if (!document.hidden && Date.now() - woolLastSync >= WOOL_REFRESH_MS) refreshWool();
      }
      var woolUpdatedLabel = computed(function () {
        var t = Date.parse(woolUpdatedAt.value || '');
        if (!Number.isFinite(t)) return '刚刚';
        var d = new Date(t);
        return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
          String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      });

      // 翻月：payload 是 pages 数组，取第一个
      function onCalPages(pages) {
        var p = Array.isArray(pages) ? pages[0] : pages;
        if (p && p.year) calPage.value = { month: p.month, year: p.year };
      }

      function onDayClick(day) {
        var raw = day && day.date ? day.date : day;
        var d = raw instanceof Date ? raw : (raw ? new Date(raw) : null);
        if (!d || isNaN(d.getTime())) return;
        if (isInterviewDate(d)) {
          var dateText = ymdKey(d);
          var subject = encodeURIComponent('面试邀约 · ' + dateText);
          var body = encodeURIComponent(
            '你好 ' + meta.name + '，\n\n希望约在 ' + dateText + ' 沟通，方便的时间段是：\n\n'
          );
          window.location.href = 'mailto:' + meta.email + '?subject=' + subject + '&body=' + body;
          toast('已打开邮件客户端，日期：' + dateText);
          return;
        }
        if (calUpdateMap[ymdKey(d)]) {
          toast(ymdKey(d) + ' · 当日有 ' + calUpdateMap[ymdKey(d)] + ' 次功能/内容更新');
          return;
        }
        toast(ymdKey(d) + ' · 日常数据自动同步中');
      }

      /* ---------------- 全站搜索 ---------------- */
      // 索引来源：站点板块 / 经历 / 项目 / 技能 / 教育 / 证书 + 页级入口 + 全部周刊标题。
      // 全部在浏览器内存里检索，无需后端；周刊索引由 tools/sync_weekly.py 每日更新。
      var SECTION_DESC = {
        home:     '生活首页 · 人格锚点 · 快速入口',
        life:     '这几年 · 生活年表 · 待补真实事件',
        growth:   '站点更新热力图 · 核心数据',
        work:     '照片墙 · 生活照片',
        calendar: '更新日历 · 站点维护记录 · 可约面工作日',
        contact:  '邮箱 · 电话 · 社交链接'
      };

      // 同类结果之间的排序倾向：板块 / 页面 > 经历 > 生活 / 工具 > 项目 > 技能 / 教育 / 关于
      // （分值之外的加权，避免「技能」这类词被大量技能条目压过导航入口）
      var GROUP_WEIGHT = { '本站': 6, '页面': 6, '经历': 3, '生活': 2, '工具': 2, '项目': 1, '技能': 1, '教育': 1, '关于': 1 };

      var searchDocs = (function () {
        var list = [];
        function add(d) {
          if (!d.title) return;
          d.hay = (d.title + ' ' + (d.desc || '') + ' ' + (d.kw || '')).toLowerCase();
          d.w = GROUP_WEIGHT[d.group] || 0;
          list.push(d);
        }

        // 1) 板块快捷入口（空关键词时作为默认推荐，命中后滚动到对应板块）
        CONFIG.nav.forEach(function (n) {
          add({ kind: 'section', group: '本站', badge: '板块', title: n.label, desc: SECTION_DESC[n.id] || '', section: n.id });
        });
        // 2) 独立页面
        add({ kind: 'page', group: '页面', badge: '页面', title: '个人简历（完整版）', desc: '一页式简历 · 支持打印 / 导出 PDF · 与首页同源', href: 'resume.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: '工作经历（五段式案例）',
              desc: '两段经历、三个项目、技能矩阵与教育背景；项目按「为什么做—重新定义问题—怎么落地—真实数据—复盘」展开',
              kw: '工作经历 项目 案例 技能 教育 work 晖致医药 资产台账', href: 'work.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: 'AI 行业热点速览',
              desc: '每日热点榜、精选条目与 AI 日报 · 每 3 小时自动同步',
              kw: 'ai 速览 行业热点 日报 热点榜 weekly', href: 'weekly.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: '今日科技热点',
              desc: 'IT 之家 · Hacker News · 少数派 三个源的实时热榜，每日同步',
              kw: 'hot news 热点 热榜 ithome hackernews sspai it之家 hacker news 少数派', href: 'hotnews.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: 'Skill 工具指南库（共 ' + skillTotal + ' 篇）',
              desc: '收录 ' + skillTotal + ' 篇开源 Agent Skill、AI 创作工作台与前端工具实战指南',
              kw: 'skill 技能 工具 指南 agent mcp opencreator lieflat charts', href: 'skill.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: 'AIHOT 开源框架使用指南',
              desc: '自己找热点、自己写日报的网站框架：六步链路、六种信源、聚簇与热度算法',
              kw: 'aihot 自建 热点站 日报 聚簇 热度 信源 self-hosted 精选 mcp', href: 'aihot.html' });
        add({ kind: 'page', group: '页面', badge: '页面', title: '更早的日常（生活归档）',
              desc: '生活年表里更早的日常分享与站点记录归档',
              kw: '归档 日常 生活 archive 更早', href: 'archive.html' });

        // 3) 内容条目：命中后跳到所属板块
        CONFIG.timeline.forEach(function (t) {
          add({ kind: 'site', group: '经历', badge: t.org, title: t.role + ' · ' + t.org,
                desc: t.summary + ' ' + t.points.join(' '), href: 'work.html#experience' });
        });
        CONFIG.projects.forEach(function (p) {
          add({ kind: 'site', group: '项目', badge: p.period, title: p.name,
                desc: p.summary + ' ' + p.details.join(' '), href: 'work.html#projects' });
        });
        CONFIG.skillGroups.forEach(function (g) {
          g.skills.forEach(function (s) {
            add({ kind: 'site', group: '技能', badge: g.title, title: s.name,
                  desc: g.title + ' · ' + g.desc + ' · ' + levelLabel(s.level), href: 'work.html#skills' });
          });
        });
        CONFIG.toolStack.forEach(function (cat) {
          cat.items.forEach(function (item) {
            add({ kind: 'site', group: '技能', badge: '工具栈', title: item, desc: cat.title + ' · 日常在用工具', href: 'work.html#skills' });
          });
        });
        CONFIG.strengths.forEach(function (s) {
          add({ kind: 'site', group: '关于', badge: '核心优势', title: s.title, desc: s.desc, href: 'work.html' });
        });
        CONFIG.education.forEach(function (e) {
          add({ kind: 'site', group: '教育', badge: e.degree, title: e.school,
                desc: e.major + ' · ' + e.degree + (e.note ? ' · ' + e.note : '') + ' · ' + e.period, href: 'work.html#education' });
        });
        CONFIG.honors.forEach(function (h) {
          add({ kind: 'site', group: '教育', badge: '证书荣誉', title: h, desc: '证书与荣誉', href: 'work.html#education' });
        });

        // 4) 全部 Skill 指南（读 skill-cards.js，新增 Skill 后自动进搜索池）
        ALL_SKILLS.forEach(function (s) {
          add({
            kind: 'site',
            group: '工具',
            badge: 'Skill 指南',
            title: s.title || (s.name + ' 使用指南'),
            desc: s.blurb || '',
            kw: 'skill 技能 工具 指南 ' + (s.id || '') + ' ' + (s.name || '') + ' ' + (s.kicker || ''),
            href: s.doc
          });
        });

        // 5) 生活年表与归档（跳过虚线占位，直接可搜索并跳往文章或年表）
        if (CONFIG.life && Array.isArray(CONFIG.life.entries)) {
          CONFIG.life.entries.forEach(function (e) {
            if (e.placeholder) return;
            add({
              kind: 'site',
              group: '生活',
              badge: e.year || '这几年',
              title: e.title,
              desc: e.desc || '',
              kw: '这几年 生活 年表 文章 ' + (e.year || '') + ' ' + (e.tag || '') + ' ' + (e.caption || ''),
              href: e.url || null,
              section: e.url ? null : 'life'
            });
          });
        }
        if (CONFIG.archive && Array.isArray(CONFIG.archive.entries)) {
          CONFIG.archive.entries.forEach(function (e) {
            if (e.placeholder) return;
            add({
              kind: 'site',
              group: '生活',
              badge: '归档 · ' + (e.year || ''),
              title: e.title,
              desc: e.desc || '',
              kw: '归档 更早的日常 生活 ' + (e.year || '') + ' ' + (e.tag || ''),
              href: e.url || 'archive.html'
            });
          });
        }

        return list;
      })();

      // 空关键词时展示的快捷入口（板块 + 独立页面）
      var quickLinks = searchDocs.filter(function (d) { return d.kind === 'section' || d.kind === 'page'; });

      function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
      function escapeHtml(s) {
        return String(s).replace(/[&<>"]/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
      }
      // 先转义再高亮，避免 weekly 标题里的特殊字符破坏结构
      function hl(text, terms) {
        var out = escapeHtml(text);
        if (!terms.length) return out;
        try {
          return out.replace(new RegExp('(' + terms.map(escRe).join('|') + ')', 'gi'), '<mark class="search-mark">$1</mark>');
        } catch (e) { return out; }
      }
      // 摘要：从命中位置附近截一段，前后加省略号
      function snippet(text, terms) {
        if (!text) return '';
        var low = text.toLowerCase(), pos = -1;
        terms.forEach(function (t) {
          var p = low.indexOf(t);
          if (p >= 0 && (pos < 0 || p < pos)) pos = p;
        });
        var start = pos > 24 ? pos - 24 : 0;
        var cut = text.slice(start, start + 96);
        if (start > 0) cut = '…' + cut;
        if (start + 96 < text.length) cut = cut + '…';
        return hl(cut, terms);
      }
      function scoreOf(doc, terms) {
        var title = doc.title.toLowerCase(), desc = (doc.desc || '').toLowerCase(), total = 0;
        for (var i = 0; i < terms.length; i++) {
          var t = terms[i], ti = title.indexOf(t), di = desc.indexOf(t), kw = (doc.kw || '').indexOf(t);
          if (ti < 0 && di < 0 && kw < 0) return 0;             // 有一个词没命中就整条淘汰（AND）
          if (ti === 0) total += 14; else if (ti > 0) total += 7;
          if (di >= 0) total += 2;
          if (kw >= 0) total += 3;
        }
        return total + (doc.w || 0);
      }

      var query = ref('');
      var searchOpen = ref(false);
      var activeIndex = ref(0);
      var searchBox = ref(null);
      var searchInput = ref(null);
      var mobileInput = ref(null);

      var searchState = computed(function () {
        var terms = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        var empty = { terms: [], site: [], weekly: [], flat: [], weeklyTotal: 0 };
        if (!terms.length) return empty;

        var scored = [];
        searchDocs.forEach(function (d) {
          var s = scoreOf(d, terms);
          if (s > 0) scored.push({ doc: d, score: s });
        });
        scored.sort(function (a, b) { return b.score - a.score || a.doc.title.length - b.doc.title.length; });

        function decorate(item) {
          var d = item.doc;
          return {
            key: d.kind + ':' + (d.href || d.title),
            titleHtml: hl(d.title, terms),
            descHtml: snippet(d.desc, terms),
            badge: d.badge || '',
            doc: d
          };
        }
        // 分组配额：下拉最多各 8 条，避免周刊 400+ 条把本站结果全挤掉
        var site = [], weekly = [], weeklyTotal = 0;
        scored.forEach(function (it) {
          if (it.doc.kind === 'weekly') {
            weeklyTotal++;
            if (weekly.length < 8) weekly.push(decorate(it));
          } else if (site.length < 10) {
            site.push(decorate(it));
          }
        });
        return { terms: terms, site: site, weekly: weekly, flat: site.concat(weekly), weeklyTotal: weeklyTotal };
      });

      function openSearch() {
        searchOpen.value = true;
        activeIndex.value = 0;
        VueNS.nextTick(function () {
          var isNarrow = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
          var el = (isNarrow && mobileInput.value) ? mobileInput.value : searchInput.value;
          if (el && el.offsetParent !== null) el.focus();
        });
      }
      function closeSearch() { searchOpen.value = false; }
      function onQueryInput() { activeIndex.value = 0; searchOpen.value = true; }
      function openResult(r) {
        if (!r) return;
        var d = r.doc;
        closeSearch();
        if (d.href) {
          if (d.external) window.open(d.href, '_blank', 'noopener');
          else window.location.href = d.href;
          return;
        }
        if (d.section) { jump(d.section); flashSection(d.section); }
      }
      // 跳转后让目标板块闪一下，告诉用户「你被带到这里了」
      function flashSection(id) {
        setTimeout(function () {
          var el = document.getElementById(id);
          if (!el) return;
          el.classList.remove('section-flash');
          void el.offsetWidth;                 // 强制回流，保证动画能重复触发
          el.classList.add('section-flash');
          setTimeout(function () { el.classList.remove('section-flash'); }, 2000);
        }, 420);
      }
      function onSearchKey(e) {
        var flat = searchState.value.flat;
        if (e.key === 'ArrowDown') { e.preventDefault(); activeIndex.value = flat.length ? (activeIndex.value + 1) % flat.length : 0; }
        else if (e.key === 'ArrowUp') { e.preventDefault(); activeIndex.value = flat.length ? (activeIndex.value - 1 + flat.length) % flat.length : 0; }
        else if (e.key === 'Enter') { if (flat[activeIndex.value]) { e.preventDefault(); openResult(flat[activeIndex.value]); } }
        else if (e.key === 'Escape') { closeSearch(); if (searchInput.value) searchInput.value.blur(); }
      }
      function onDocDown(e) {
        if (!searchOpen.value) return;
        if (searchBox.value && !searchBox.value.contains(e.target)) closeSearch();
      }
      function onGlobalKey(e) {
        var tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
        var typing = tag === 'input' || tag === 'textarea';
        if (photoIndex.value !== -1) { onPhotoKey(e); return; }  // 大图打开时优先处理方向键/ESC
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); return; }
        if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
      }
      function activeOf(r) { return searchState.value.flat.indexOf(r) === activeIndex.value; }

      /* ---------------- 技能等级文案 ---------------- */
      function levelLabel(level) {
        if (level >= 90) return '精通';
        if (level >= 80) return '熟练';
        if (level >= 65) return '熟悉';
        return '了解 · 可快速上手';
      }
      function levelTagColor(level) {
        if (level >= 90) return 'green';
        if (level >= 80) return 'arcoblue';
        if (level >= 65) return 'orange';
        return 'gray';
      }

      var BAR_COLORS = {
        sky:     { line: '#0ea5e9', soft: 'rgba(14,165,233,.16)' },
        indigo:  { line: '#6366f1', soft: 'rgba(99,102,241,.16)' },
        emerald: { line: '#10b981', soft: 'rgba(16,185,129,.16)' },
        amber:   { line: '#f59e0b', soft: 'rgba(245,158,11,.16)' },
        violet:  { line: '#8b5cf6', soft: 'rgba(139,92,246,.16)' },
        rose:    { line: '#f43f5e', soft: 'rgba(244,63,94,.16)' }
      };
      function barColor(name) { return BAR_COLORS[name] || BAR_COLORS.sky; }

      /* ---------------- 能力雷达图 ---------------- */
      var RADAR = { size: 300, cx: 150, cy: 150, r: 96 };
      var radar = computed(function () {
        var groups = CONFIG.skillGroups;
        var n = groups.length;
        if (n < 3) return null;
        var values = groups.map(function (g) {
          if (!g.skills.length) return 0;
          return Math.round(g.skills.reduce(function (a, s) { return a + s.level; }, 0) / g.skills.length);
        });
        function point(i, radius) {
          var angle = (-90 + (360 / n) * i) * (Math.PI / 180);
          return { x: RADAR.cx + Math.cos(angle) * radius, y: RADAR.cy + Math.sin(angle) * radius };
        }
        var axes = [], labels = [];
        for (var i = 0; i < n; i++) {
          var outer = point(i, RADAR.r);
          axes.push({ x1: RADAR.cx, y1: RADAR.cy, x2: outer.x, y2: outer.y });
          var lp = point(i, RADAR.r + 26);
          labels.push({
            x: lp.x, y: lp.y, text: groups[i].title, value: values[i],
            anchor: lp.x > RADAR.cx + 4 ? 'start' : (lp.x < RADAR.cx - 4 ? 'end' : 'middle')
          });
        }
        function polygonByLevel(level) {
          var pts = [];
          for (var j = 0; j < n; j++) {
            var p = point(j, RADAR.r * (level / 100));
            pts.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
          }
          return pts.join(' ');
        }
        return {
          rings: [25, 50, 75, 100].map(polygonByLevel),
          axes: axes,
          labels: labels,
          dataPoints: values.map(function (v, idx) {
            var p = point(idx, RADAR.r * (v / 100));
            return p.x.toFixed(1) + ',' + p.y.toFixed(1);
          }).join(' '),
          dots: values.map(function (v, idx) { return point(idx, RADAR.r * (v / 100)); })
        };
      });

      /* ---------------- 身份关键词轮换 ---------------- */
      var roleIndex = ref(0);
      var roleTimer = null;
      var spyObserver = null;
      var calIo = null;      // 日历 bundle 的懒加载观察器
      var gbIo = null;       // 留言板 iframe 的懒加载观察器
      var year = new Date().getFullYear();

      onMounted(function () {
        applyTheme(theme.value);
        /* 羊毛速递：先拉一次最新版，之后每 30 分钟自动刷新 */
        window.addEventListener('wool:update', onWoolEvent);
        document.addEventListener('visibilitychange', onWoolVisible);
        woolTimer = setInterval(refreshWool, WOOL_REFRESH_MS);
        setTimeout(refreshWool, 1200);
        window.addEventListener('scroll', onScroll, { passive: true });
        document.addEventListener('pointerdown', onDocDown);
        document.addEventListener('keydown', onGlobalKey);
        onScroll();
        if (meta.roles.length > 1) {
          roleTimer = setInterval(function () {
            roleIndex.value = (roleIndex.value + 1) % meta.roles.length;
          }, 3000);
        }
        // 日历：滚到附近才下载 140KB 的 v-calendar（不支持 IO 就直接加载）
        var calEl = document.getElementById('calendar');
        if (calEl) {
          if ('IntersectionObserver' in window) {
            calIo = new IntersectionObserver(function (entries) {
              entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                loadCalendar();
              });
            }, { rootMargin: '400px' });
            calIo.observe(calEl);
          } else {
            loadCalendar();
          }
        }

        if ('IntersectionObserver' in window) {
          spyObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) { if (e.isIntersecting) activeSection.value = e.target.id; });
          }, { rootMargin: '-45% 0px -50% 0px' });
          CONFIG.nav.forEach(function (n) {
            var el = document.getElementById(n.id);
            if (el) spyObserver.observe(el);
          });

        }

        // 留言板同样懒加载：滚到板块附近才去拉 giscus 的 iframe
        var gbEl = document.getElementById('guestbook');
        if (gbEl) {
          if ('IntersectionObserver' in window) {
            gbIo = new IntersectionObserver(function (entries) {
              entries.forEach(function (e) { if (e.isIntersecting) loadGuestbook(); });
            }, { rootMargin: '600px' });
            gbIo.observe(gbEl);
          } else {
            loadGuestbook();
          }
        }
      });

      onUnmounted(function () {
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('pointerdown', onDocDown);
        document.removeEventListener('keydown', onGlobalKey);
        document.body.classList.remove('lb-open');
        clearInterval(roleTimer);
        clearInterval(gbTimer);
        clearInterval(woolTimer);
        window.removeEventListener('wool:update', onWoolEvent);
        document.removeEventListener('visibilitychange', onWoolVisible);
        if (spyObserver) spyObserver.disconnect();
        if (calIo) calIo.disconnect();
        if (gbIo) gbIo.disconnect();
      });

      /* 成长轨迹热力图：计算每天的真实日期、星期、提交数与动态月份表头 */
      var hoveredHeatDay = ref(null);
      var heatDays = computed(function () {
        var g = CONFIG.growth || {};
        var days = Array.isArray(g.days) ? g.days : [];
        var counts = Array.isArray(g.counts) ? g.counts : null;
        var humanCounts = Array.isArray(g.humanCounts) ? g.humanCounts : null;
        var weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        var levelLabels = {
          0: '无提交',
          1: '少量提交',
          2: '中度活跃',
          3: '高度活跃',
          4: '极高活跃'
        };
        var startMatch = g.span ? g.span.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
        var startYear = startMatch ? parseInt(startMatch[1], 10) : 2026;
        var startMonth = startMatch ? parseInt(startMatch[2], 10) - 1 : 7;
        var startDay = startMatch ? parseInt(startMatch[3], 10) : 13;

        return days.map(function (lvl, i) {
          var d = new Date(startYear, startMonth, startDay);
          d.setDate(d.getDate() + i);
          var y = d.getFullYear();
          var m = String(d.getMonth() + 1).padStart(2, '0');
          var day = String(d.getDate()).padStart(2, '0');
          var w = weekDays[d.getDay()];
          var dateStr = y + '-' + m + '-' + day;
          var count = counts && typeof counts[i] === 'number' ? counts[i] : null;
          var human = humanCounts && typeof humanCounts[i] === 'number' ? humanCounts[i] : 0;
          var desc;
          if (count !== null) {
            if (count === 0) desc = '无提交';
            else if (human > 0) desc = count + ' 次提交（含 ' + human + ' 次手动）';
            else desc = count + ' 次自动同步';
          } else {
            desc = levelLabels[lvl] || (lvl + ' 级活跃');
          }
          var tooltip = count !== null
            ? dateStr + ' (' + w + ') · ' + desc
            : dateStr + ' (' + w + ') · ' + (lvl === 0 ? '无提交' : (desc + ' (等级 ' + lvl + ')'));
          return {
            index: i,
            monthNum: d.getMonth() + 1,
            yearNum: y,
            date: dateStr,
            weekDay: w,
            level: lvl,
            desc: desc,
            tooltip: tooltip
          };
        });
      });

      var heatMonths = computed(function () {
        var list = heatDays.value;
        var cols = Math.ceil(list.length / 7);
        var groups = [];
        for (var c = 0; c < cols; c++) {
          var sample = list[Math.min(c * 7 + 3, list.length - 1)];
          if (!sample) continue;
          var key = sample.yearNum + '-' + sample.monthNum;
          var last = groups[groups.length - 1];
          if (last && last.key === key) {
            last.colEnd = c + 2;
          } else {
            groups.push({
              key: key,
              label: sample.monthNum + '月',
              colStart: c + 1,
              colEnd: c + 2
            });
          }
        }
        return groups;
      });

      var heatStats = computed(function () {
        var list = heatDays.value;
        var activeDays = 0;
        var peakCount = 0;
        var peakDate = '';
        var g = CONFIG.growth || {};
        var counts = Array.isArray(g.counts) ? g.counts : [];
        for (var i = 0; i < list.length; i++) {
          var c = typeof counts[i] === 'number' ? counts[i] : list[i].level;
          if (c > 0) activeDays++;
          if (c > peakCount) {
            peakCount = c;
            peakDate = list[i].date;
          }
        }
        var total = Number(g.totalCommits) || 0;
        var human = Number(g.humanCommits) || 0;
        var humanPct = total > 0 ? Math.round((human / total) * 100) : 0;
        return {
          totalDays: list.length,
          activeDays: activeDays,
          peakCount: peakCount,
          peakDate: peakDate || '—',
          humanPct: humanPct
        };
      });

      return {
        meta: meta, nav: CONFIG.nav, social: CONFIG.social,
        life: CONFIG.life, growth: CONFIG.growth, photos: CONFIG.photos,
        heatDays: heatDays, heatMonths: heatMonths, hoveredHeatDay: hoveredHeatDay, heatStats: heatStats,
        photoIndex: photoIndex, openPhoto: openPhoto, closePhoto: closePhoto, photoStep: photoStep,
        stats: CONFIG.stats, skillGroups: CONFIG.skillGroups, toolStack: CONFIG.toolStack,
        randomSkills: randomSkills, skillTotal: skillTotal, rerollSkills: rerollSkills, skillKicker: skillKicker,
        /* 羊毛速递 */
        woolItems: woolItems, woolUpdatedLabel: woolUpdatedLabel, woolLoading: woolLoading,
        refreshWool: refreshWool, woolIndex: woolIndex, woolTime: woolTime,
        timeline: CONFIG.timeline, projects: CONFIG.projects,
        education: CONFIG.education, honors: CONFIG.honors, strengths: CONFIG.strengths,
        scrolled: scrolled, showTop: showTop, activeSection: activeSection, menuOpen: menuOpen,
        jump: jump, toTop: toTop, navActive: navActive,
        theme: theme, toggleTheme: toggleTheme,
        copyPhone: copyPhone, toast: toast,
        levelLabel: levelLabel, levelTagColor: levelTagColor,
        barColor: barColor,
        hotBrief: hotBrief,
        /* 留言板（giscus，滚到底部才加载） */
        gbReady: gbReady, gbFailed: gbFailed, gbLoading: gbLoading,
        loadGuestbook: loadGuestbook, reload: function () { window.location.reload(); },
        /* 日历（v-calendar，滚到才加载） */
        calReady: calReady, calFailed: calFailed, calAttrs: calAttrs, calLocale: calLocale,
        calPage: calPage, calMinDate: calMinDate, calMaxDate: calMaxDate,
        calMonthLabel: calMonthLabel, calMonthSummary: calMonthSummary,
        onCalPages: onCalPages, onDayClick: onDayClick,
        radar: radar, roleIndex: roleIndex, year: year,
        /* 搜索 */
        query: query, searchOpen: searchOpen, activeIndex: activeIndex,
        searchBox: searchBox, searchInput: searchInput, mobileInput: mobileInput,
        searchState: searchState, quickLinks: quickLinks,
        openSearch: openSearch, closeSearch: closeSearch, onQueryInput: onQueryInput,
        openResult: openResult, onSearchKey: onSearchKey, activeOf: activeOf
      };
    }
  });

  /* ================= Arco 组件注册 ================= */
  if (ARCO) {
    app.use(ARCO);
    // UMD 的导出名不带 a- 前缀，这里补注册模板里使用的 kebab 别名
    var aliasMap = {
      'a-button': 'Button', 'a-link': 'Link', 'a-tag': 'Tag', 'a-divider': 'Divider',
      'a-avatar': 'Avatar', 'a-space': 'Space', 'a-tooltip': 'Tooltip', 'a-popover': 'Popover',
      'a-timeline': 'Timeline', 'a-timeline-item': 'TimelineItem',
      'a-collapse': 'Collapse', 'a-collapse-item': 'CollapseItem',
      'a-drawer': 'Drawer', 'a-card': 'Card', 'a-progress': 'Progress'
    };
    Object.keys(aliasMap).forEach(function (alias) {
      var comp = ARCO[aliasMap[alias]];
      if (comp) app.component(alias, comp);
    });
  } else {
    console.error('[site] 未找到 ArcoVue，请确认 vendor/arco-vue.min.js 已加载。');
  }

  /* ================= 指令：滚动入场 ================= */
  var revealObserver = ('IntersectionObserver' in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-visible');
          revealObserver.unobserve(e.target);
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' })
    : null;

  app.directive('reveal', {
    mounted: function (el, binding) {
      el.classList.add('reveal');
      if (binding.value) el.style.transitionDelay = binding.value + 'ms';
      if (!revealObserver) { el.classList.add('is-visible'); return; }
      revealObserver.observe(el);
    },
    unmounted: function (el) { if (revealObserver) revealObserver.unobserve(el); }
  });

  /* ================= 指令：数字滚动计数 ================= */
  app.directive('count', {
    mounted: function (el, binding) {
      if (!(binding.value > 0)) return;
      function ease(t) { return 1 - Math.pow(1 - t, 3); }
      function run() {
        var target = binding.value, startTs = null, dur = 1200;
        function frame(ts) {
          if (startTs === null) startTs = ts;
          var p = Math.min(1, (ts - startTs) / dur);
          el.textContent = String(Math.round(target * ease(p)));
          if (p < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }
      if (!('IntersectionObserver' in window)) { run(); return; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.disconnect();
          setTimeout(run, 120);
        });
      }, { threshold: 0.4 });
      io.observe(el);
    }
  });

  /* ================= 指令：光标聚光 ================= */
  app.directive('spotlight', {
    mounted: function (el) {
      el.classList.add('spot');
      function move(e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }
      el._spotMove = move;
      el.addEventListener('pointermove', move);
    },
    unmounted: function (el) {
      if (el._spotMove) el.removeEventListener('pointermove', el._spotMove);
    }
  });

  /* ================= 指令：3D 微倾斜与光斑跟随 (Parallax 3D Tilt & Spotlight) ================= */
  app.directive('tilt', {
    mounted: function (el, binding) {
      if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      el.classList.add('tilt-card');
      var maxTilt = (binding && binding.value && binding.value.max) || 6;
      var rafId = null;

      function onMove(e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(function () {
          var r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          var px = (e.clientX - r.left) / r.width;
          var py = (e.clientY - r.top) / r.height;
          var tiltX = (py - 0.5) * -maxTilt;
          var tiltY = (px - 0.5) * maxTilt;

          el.classList.add('is-tilting');
          el.style.transform = 'perspective(900px) rotateX(' + tiltX.toFixed(2) + 'deg) rotateY(' + tiltY.toFixed(2) + 'deg) translateY(-2px)';
          el.style.setProperty('--spot-x', (px * 100).toFixed(1) + '%');
          el.style.setProperty('--spot-y', (py * 100).toFixed(1) + '%');
          el.style.setProperty('--spot-opacity', '1');
        });
      }

      function onLeave() {
        if (rafId) cancelAnimationFrame(rafId);
        el.classList.remove('is-tilting');
        el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0)';
        el.style.setProperty('--spot-opacity', '0');
      }

      el._tiltMove = onMove;
      el._tiltLeave = onLeave;
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
    },
    unmounted: function (el) {
      if (el._tiltMove) el.removeEventListener('pointermove', el._tiltMove);
      if (el._tiltLeave) el.removeEventListener('pointerleave', el._tiltLeave);
    }
  });

  /* ================= 顶部阅读/滚动进度条 (Scroll-Based Progress Bar) ================= */
  (function initScrollProgress() {
    var bar = document.getElementById('scroll-progress');
    if (!bar) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var st = window.scrollY || window.pageYOffset || 0;
      var p = max > 0 ? (max - st < 2 ? 1 : Math.max(0, Math.min(1, st / max))) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  })();

  app.mount('#app');
})();
