/**
 * ============================================================================
 *  opencreator-doc.js —— OpenCreator 使用指南页 逻辑层
 * ============================================================================
 *  纯文档页，只做两件事：
 *    1. 深浅主题（与全站共用 localStorage 键 site.theme）
 *    2. 命令块的「复制」按钮（优先 Clipboard API，降级用 textarea + execCommand）
 * ============================================================================
 */
(function () {
  'use strict';

  var VueNS = window.Vue;

  if (!VueNS) { console.error('[opencreator-doc] 未找到 Vue，请确认 vendor/arco-bundle.js 已加载。'); return; }

  var THEME_KEY = 'site.theme';

  /* ---------------- 可复制的命令 / 指令文本 ---------------- */
  var TEXTS = {
    quickstart:
      '# 1. 确认本机依赖（Node 22+ / pnpm 9.15.0 / Codex CLI）\n' +
      'node --version\n' +
      'pnpm --version\n' +
      'codex --version\n' +
      '\n' +
      '# 2. 克隆 OpenCreator 仓库并启动 Web 工作台\n' +
      'git clone https://github.com/krillinai/OpenCreator.git\n' +
      'cd OpenCreator\n' +
      'corepack enable\n' +
      'pnpm install\n' +
      'pnpm web:dev\n' +
      '\n' +
      '# 3. 浏览器打开 http://127.0.0.1:19861/\n' +
      '# 首次启动会检测本机 Codex 登录态或 API Key；也可直接下载 Releases 桌面安装包',
    cli_build:
      '# 1. 编译内嵌 KrillinAI CLI 二进制\n' +
      'pnpm krillinai:build\n' +
      '\n' +
      '# 2. 按当前系统架构定位 CLI 可执行文件\n' +
      'TARGET="$(node -p "process.platform + \'-\' + process.arch")"\n' +
      'SUFFIX="$(node -p "process.platform === \'win32\' ? \'.exe\' : \'\'")"\n' +
      'KRILLINAI_CLI="$PWD/.runtime/build/krillinai/$TARGET/bin/krillinai-cli$SUFFIX"\n' +
      'test -f "$KRILLINAI_CLI"\n' +
      '\n' +
      '# 3. 初始化配置（以 runtime/krillinai 为工作目录）并用 --dry-run 校验流程计划\n' +
      'cp -n runtime/krillinai/config/config-example.toml runtime/krillinai/config/config.toml\n' +
      '(cd runtime/krillinai && "$KRILLINAI_CLI" pipeline \\\n' +
      '  --outputs "subtitle,tts,vertical-bilingual" \\\n' +
      '  --dry-run)',
    video_pipeline:
      'REPO_ROOT="$PWD"\n' +
      'WORKDIR="$REPO_ROOT/tasks/demo"\n' +
      'mkdir -p "$WORKDIR"\n' +
      '\n' +
      '# 第 1 步：抓取字幕或 Whisper 转写，生成双语字幕与短竖屏字幕（同时下载原视频）\n' +
      '(cd "$REPO_ROOT/runtime/krillinai" && "$KRILLINAI_CLI" subtitle \\\n' +
      '  "https://www.youtube.com/watch?v=VIDEO_ID" \\\n' +
      '  --origin-lang en \\\n' +
      '  --target-lang zh_cn \\\n' +
      '  --workdir "$WORKDIR" \\\n' +
      '  --caption-source any \\\n' +
      '  --prepare-video)\n' +
      '\n' +
      '# 第 2 步：基于目标语言字幕生成 TTS 配音\n' +
      '(cd "$REPO_ROOT/runtime/krillinai" && "$KRILLINAI_CLI" tts \\\n' +
      '  --workdir "$WORKDIR" \\\n' +
      '  --input-srt "$WORKDIR/target_language_srt.srt" \\\n' +
      '  --line-mode target-only \\\n' +
      '  --video "$WORKDIR/origin_video.mp4")\n' +
      '\n' +
      '# 第 3 步：合成带主副标题与双语字幕的竖屏短视频\n' +
      '(cd "$REPO_ROOT/runtime/krillinai" && "$KRILLINAI_CLI" render-vertical \\\n' +
      '  --workdir "$WORKDIR" \\\n' +
      '  --video "$WORKDIR/origin_video.mp4" \\\n' +
      '  --subtitle "$WORKDIR/short_origin_mixed_srt.srt" \\\n' +
      '  --major-title "今日精选" \\\n' +
      '  --minor-title "OpenCreator")',
    agent_prompts:
      '# 场景 1：视频双语字幕 + 竖屏短视频流水线\n' +
      '"请使用 krillinai-cli 与对应分阶段 Skill，先把这段 YouTube 视频（<URL>）转录并翻译成中英双语字幕，再生成竖屏双语成片；全程把产物写进独立 workdir，先跑 --dry-run 校验命令，完成后读取 krillinai_manifest.json 汇报输出路径。"\n' +
      '\n' +
      '# 场景 2：长视频字幕 + 配音本地化（保持原产物可恢复）\n' +
      '"使用 krillinai-subtitle 和 krillinai-tts 处理本地视频 local:/abs/path/talk.mp4，源语言 en、目标语言 zh_cn；如果中途配音失败，保留已有字幕目录并在修正配置后从 tts 阶段继续重跑，不要重复下载转写。"\n' +
      '\n' +
      '# 场景 3：成片视觉与流验收\n' +
      '"合成完成后，用 ffprobe 检查音视频流与时长，并用 ffmpeg 抽一帧封面预览图确认中文断行和标题没有乱码或叠字。"'
  };

  var app = VueNS.createApp({
    setup: function () {
      var ref = VueNS.ref;

      /* ---------------- 主题（与全站保持一致） ---------------- */
      var theme = ref(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
      document.body.setAttribute('arco-theme', theme.value);
      function toggleTheme() {
        theme.value = theme.value === 'dark' ? 'light' : 'dark';
        document.documentElement.classList.toggle('dark', theme.value === 'dark');
        document.body.setAttribute('arco-theme', theme.value);
        try { localStorage.setItem(THEME_KEY, theme.value); } catch (e) { /* 隐私模式忽略 */ }
      }

      /* ---------------- 复制命令 ---------------- */
      var copied = ref('');
      var timer = null;

      function fallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) { /* 忽略 */ }
        document.body.removeChild(ta);
      }

      function copy(key) {
        var text = TEXTS[key];
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); });
        } else {
          fallbackCopy(text);
        }
        copied.value = key;
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { copied.value = ''; }, 1800);
      }

      return {
        texts: TEXTS,
        theme: theme, toggleTheme: toggleTheme,
        copied: copied, copy: copy
      };
    }
  });

  app.mount('#skill-app');
})();
