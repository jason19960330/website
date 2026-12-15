/**
 * ============================================================================
 *  resume.js —— 简历页逻辑层
 * ============================================================================
 *  处理：
 *    1. 深浅主题切换（与首页共用 localStorage 键 site.theme）
 *    2. 打印 / 存为 PDF（走浏览器原生打印，样式由 style.css 的 @media print 段负责）
 *    3. 手机号 / 邮箱一键复制 + Arco Message 轻提示
 *    4. 宽屏右侧悬浮目录（IntersectionObserver 滚动高亮）与返回顶部
 *    5. 经历要点冒号前缀自动识别（splitBullet）+ 技能工具栈去重
 *    6. Arco 组件别名注册（UMD 导出名无 a- 前缀）
 *  内容全部来自 data.js，与首页同源，改一次两处同步生效。
 * ============================================================================
 */
(function () {
  'use strict';

  var VueNS = window.Vue;
  var ARCO = window.ArcoVue;
  var CONFIG = window.SITE_CONFIG;
  if (!VueNS) { console.error('[resume] 未找到 Vue，请确认 vendor/arco-bundle.js 已加载。'); return; }
  if (!CONFIG) { console.error('[resume] 未找到 SITE_CONFIG，请确认 assets/js/data.js 已加载。'); return; }

  var THEME_KEY = 'site.theme';
  var TOC_ITEMS = [
    { id: 'sec-intro',     label: '个人简介' },
    { id: 'sec-strengths', label: '核心优势' },
    { id: 'sec-work',      label: '工作经历' },
    { id: 'sec-projects',  label: '项目经验' },
    { id: 'sec-edu',       label: '教育背景' },
    { id: 'sec-skills',    label: '专业技能' },
    { id: 'sec-honors',    label: '荣誉与特质' }
  ];

  var app = VueNS.createApp({
    setup: function () {
      var meta = CONFIG.meta;
      var theme = VueNS.ref(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
      var activeSec = VueNS.ref(TOC_ITEMS[0].id);
      var showTop = VueNS.ref(false);
      var scrollObserver = null;

      function applyTheme(next) {
        document.documentElement.classList.toggle('dark', next === 'dark');
        document.body.setAttribute('arco-theme', next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* 隐私模式忽略 */ }
      }
      function toggleTheme() {
        theme.value = theme.value === 'dark' ? 'light' : 'dark';
        applyTheme(theme.value);
      }
      function doPrint() {
        // 等一帧，确保主题切换等样式变更已落地再唤起打印
        window.requestAnimationFrame(function () { window.print(); });
      }
      function levelLabel(level) {
        if (level >= 90) return '精通';
        if (level >= 80) return '熟练';
        if (level >= 65) return '熟悉';
        return '了解';
      }

      /* 经历 / 项目要点「小标题：正文」切分，便于 HR 扫读抓重点 */
      function splitBullet(text) {
        var s = String(text || '');
        var idx = s.indexOf('：');
        if (idx > 1 && idx <= 24) {
          var prefix = s.slice(0, idx + 1);
          if (!/[。！？；,.]/.test(prefix)) {
            return { lead: prefix, rest: s.slice(idx + 1).trimStart() };
          }
        }
        return { lead: '', rest: s };
      }

      /* 过滤掉 toolStack 里的「语言能力」，避免和底部「语言能力与个人特质」重复展示 */
      var resumeToolStack = (CONFIG.toolStack || []).filter(function (cat) {
        return cat && cat.title !== '语言能力';
      });

      /* 复制手机号 / 邮箱 */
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
      function copyEmail() { writeClipboard(meta.email, '邮箱已复制：' + meta.email); }

      function jumpSec(id) {
        var el = document.getElementById(id);
        if (!el) return;
        activeSec.value = id;
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: el.getBoundingClientRect().top + (window.scrollY || 0) - 72, behavior: 'smooth' });
        }
      }
      function toTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      function onScroll() {
        var y = window.scrollY || document.documentElement.scrollTop || 0;
        showTop.value = y > 360;
      }

      // 技能条配色（与首页 app.js 保持一致的一组色板）
      var BAR_COLORS = {
        sky:     { line: '#0ea5e9', soft: 'rgba(14,165,233,.16)' },
        indigo:  { line: '#6366f1', soft: 'rgba(99,102,241,.16)' },
        emerald: { line: '#10b981', soft: 'rgba(16,185,129,.16)' },
        amber:   { line: '#f59e0b', soft: 'rgba(245,158,11,.16)' },
        violet:  { line: '#8b5cf6', soft: 'rgba(139,92,246,.16)' },
        rose:    { line: '#f43f5e', soft: 'rgba(244,63,94,.16)' }
      };
      function barColor(name) { return BAR_COLORS[name] || BAR_COLORS.sky; }

      VueNS.onMounted(function () {
        applyTheme(theme.value);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        if ('IntersectionObserver' in window) {
          scrollObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
              if (e.isIntersecting) activeSec.value = e.target.id;
            });
          }, { rootMargin: '-25% 0px -65% 0px' });
          TOC_ITEMS.forEach(function (item) {
            var el = document.getElementById(item.id);
            if (el) scrollObserver.observe(el);
          });
        }
      });

      VueNS.onUnmounted(function () {
        window.removeEventListener('scroll', onScroll);
        if (scrollObserver) scrollObserver.disconnect();
      });

      return {
        meta: meta,
        stats: CONFIG.stats,
        strengths: CONFIG.strengths,
        timeline: CONFIG.timeline,
        projects: CONFIG.projects,
        education: CONFIG.education,
        honors: CONFIG.honors,
        languages: CONFIG.languages,
        personalTraits: CONFIG.personalTraits,
        skillGroups: CONFIG.skillGroups,
        toolStack: resumeToolStack,
        tocItems: TOC_ITEMS,
        activeSec: activeSec,
        showTop: showTop,
        theme: theme, toggleTheme: toggleTheme,
        doPrint: doPrint, levelLabel: levelLabel, barColor: barColor,
        splitBullet: splitBullet, copyPhone: copyPhone, copyEmail: copyEmail,
        jumpSec: jumpSec, toTop: toTop
      };
    }
  });

  /* ================= Arco 组件注册 ================= */
  if (ARCO) {
    app.use(ARCO);
    var aliasMap = {
      'a-button': 'Button', 'a-tag': 'Tag', 'a-divider': 'Divider',
      'a-avatar': 'Avatar', 'a-tooltip': 'Tooltip'
    };
    Object.keys(aliasMap).forEach(function (alias) {
      var comp = ARCO[aliasMap[alias]];
      if (comp) app.component(alias, comp);
    });
  } else {
    console.error('[resume] 未找到 ArcoVue，请确认 vendor/arco-bundle.js 已加载。');
  }

  /* 顶部滚动阅读进度条 */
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

  app.mount('#resume-app');
})();
