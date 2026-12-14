# website

李文涛的个人主页 —— 单页滚动式简历站点 + 科技爱好者周刊归档。**依赖预编译后提交进仓库，Pages 直接托管，离线也能打开，支持深浅双主题。**

## 目录结构

```
website/
├── index.html                 # 主站骨架（结构层）：单页简历
├── resume.html                # 简历页：一页式简历，可打印 / 存为 PDF
├── weekly.html                # 周刊归档页：最近 20 期 + 全量检索
├── hotnews.html               # 科技热点页：IT之家 / Hacker News / 少数派 三源热榜
├── skill.html                 # Skill 指南页：17 张仓库指南入口卡（由 content/skills.json 生成）
├── *-doc.html                 # 17 个仓库的完整指南页（每页 8 节，各自手写）
├── content/
│   └── skills.json            # ★ Skill 卡片唯一录入源：标题 / 描述 / 仓库 / 统计 / 指南页
├── 404.html                   # GitHub Pages 自定义 404
├── robots.txt / sitemap.xml   # 搜索引擎收录
├── package.json               # 仅构建期依赖（devDependencies），运行时不需要
├── assets/
│   ├── favicon.svg
│   ├── og-image.png           # 社交分享卡片图（1200×630）
│   ├── resume.pdf             # 简历原件 PDF（首页「下载 PDF」与简历页都指向它）
│   ├── css/
│   │   ├── tailwind.css       # 自动生成：Tailwind 预编译产物（勿手改）
│   │   └── style.css          # 主题变量 + 组件定制类 + 动效 + 打印样式
│   └── js/
│       ├── data.js            # ★ 内容层：全部简历内容（index / resume 共用）
│       ├── app.js             # 主站逻辑层：主题、站内搜索、Arco 注册、指令、雷达图
│       ├── resume.js          # 简历页逻辑层：主题、打印 / 导出 PDF
│       ├── weekly.js          # 归档页逻辑层：搜索、折叠、主题
│       ├── weekly-index.js    # 自动生成：全量索引（期号/标题/年月）
│       ├── weekly-latest.js   # 自动生成：最近 20 期正文条目
│       ├── hotnews.js         # 自动生成：三个科技源的热榜（window.HOTNEWS）
│       ├── wool.js            # 自动生成：首页羊毛速递（window.WOOL_DATA，30 分钟同步）
│       └── hotnews-page.js    # 热点页逻辑层：主题、跨源检索、相对时间
│   └── skill-page.js          # Skill 指南页逻辑层：主题、指令复制
├── tools/
│   ├── generate-skills.mjs    # ★ 由 skills.json 生成两处卡片区 + sitemap + 首页随机技能池
│   ├── verify.mjs             # ★ 全站结构 / 内容一致性校验（npm run verify）
│   ├── sync_weekly.py         # 周刊同步脚本，生成 weekly-*.js
│   ├── sync_hotnews.py        # 热点同步脚本，生成 hotnews.js
│   ├── sync_wool.mjs          # 羊毛速递同步脚本，生成 wool.js（公开接口，无需密钥）
│   ├── build.mjs              # ★ 构建总入口：下面三步一条命令跑完
│   ├── vendor-entry.js        # 打包入口：声明实际用到的 Arco 组件
│   ├── calendar-entry.js      # 打包入口：v-calendar 的 Calendar 组件
│   ├── vue-global.cjs         # 让日历 bundle 复用页面已有的 Vue（不再打一份）
│   ├── tailwind.config.js     # Tailwind 配置（content 扫描范围在这里）
│   ├── prerender.mjs          # 生成爬虫可见的静态快照（写入 noscript）
│   └── make_og.py             # 重新生成分享卡片图（需 pillow）
├── .github/workflows/
│   ├── sync-weekly.yml        # 每日定时同步科技爱好者周刊
│   ├── sync-hotnews.yml       # 每日定时同步科技热点
│   ├── sync-hot.yml           # 定时同步 AI 行业热点
│   ├── sync-wool.yml          # 每 30 分钟同步羊毛速递（有变化才提交）
│   └── mail-digest.yml        # 邮件早报（凭据走 Secrets 或 Variables）
└── vendor/
    ├── arco-bundle.js         # 自动生成：Vue 3 完整版 + 按需 Arco 组件
    ├── arco-bundle.css        # 自动生成：上述组件的样式
    ├── calendar-bundle.js     # 自动生成：v-calendar 的 Calendar（首页滚到才加载）
    └── calendar-bundle.css    # 自动生成：日历样式
```

| 我想改什么 | 改哪个文件 | 改完要做什么 |
|---|---|---|
| 个人信息、经历、项目、技能、教育、荣誉（不含生活年表） | `assets/js/data.js` | 直接刷新即可 |
| 配色（含深浅两套） | `assets/css/style.css` 里的 `:root` 与 `html.dark` | 直接刷新 |
| 主站板块顺序、布局、增删区块 | `index.html` | 若新增了 Tailwind 类，需重新 `npm run build` |
| 简历页版式 | `resume.html`（打印样式在 `style.css` 的 `.resume-*`） | 同上 |
| 站内搜索的检索范围 | `assets/js/app.js` 的 `searchDocs` | 同上 |
| 日历上的标记（周刊发布月、可约面工作日） | `assets/js/app.js` 的 `calAttrs` / `interviewDates` | 同上 |
| 顶部导航要显示哪些板块 | `assets/js/data.js` 的 `nav` | 同上（日历板块默认不在导航里） |
| 周刊数据来源与数量 | `tools/sync_weekly.py` | 跑一次脚本（勿手改 `weekly-*.js`） |
| 热点页抓哪些源、每源几条 | `tools/sync_hotnews.py` 的 `SOURCES` / `--limit` | 跑一次脚本（勿手改 `hotnews.js`） |
| **羊毛速递的筛选口径 / 条数 / 刷新间隔** | **`tools/sync_wool.mjs` 的 `API` / `LIMIT` / `INTERVAL_MINUTES`** | **`npm run wool`，再 `npm run verify`；改频率还要同步改 `sync-wool.yml` 与 `app.js`** |
| 换 Arco 组件 / 升级依赖 | `tools/vendor-entry.js` + `package.json` | `npm run build` |
| **新增 / 修改 Skill 指南卡片** | **`content/skills.json` 的 `cards`** | **`npm run skills`，再 `npm run verify`** |
| **修改生活年表（这几年）** | **`content/life.md`** | **`npm run life`，再 `npm run verify`** |
| **新增 / 修改日常分享全文** | **`content/posts/<短名>.md` + `content/life.md` 里一行 `- 文章：<短名>`** | **`npm run life`，再 `npm run verify`** |

## 页面分工（2026-11 改版）

站点现在是「一页讲生活、一页讲工作、一页给求职」的三分结构：

| 页面 | 讲什么 | 数据来源 |
|---|---|---|
| `index.html` | 生活首页：人格锚点、这几年年表、照片墙、站点更新热力图、日历 + 羊毛速递、联系、留言 | `data.js` 的 `life` / `photos` / `growth` + `skill-cards.js` 的随机技能池 + `wool.js` 的羊毛条目 |
| `work.html` | 工作经历：两段经历、三个五段式项目案例、技能矩阵、教育证书 | `data.js` 的 `timeline` / `projects` / `skillGroups` / `education`，逻辑层 `assets/js/work.js` |
| `resume.html` / `resume-template.html` / `assets/resume.pdf` | 求职专用：一页式简历、A4 打印模板、PDF | `data.js`，与上面同源 |

**生活年表结构**：真实条目（`2015` 独立文章 + 3 条 `站点记录`）由 `content/life.md` 自动滚动切分，首页展示最新 3 条真实记录 + 1 个紧凑占位节点，第 4 条起自动收进 `archive.html`；待补充条目仍保留在 `content/life.md` 中，不要替本人编造生活内容。`growth.days` 是近 91 天 git 提交量分级，由 `git log` 统计，不用手工维护。

**照片墙**：桌面端一排 6 张拍立得样式照片（窗口 `<900px` 降为 3 列、`<640px` 降为 2 列，见 `style.css` 的 `.photo-grid`），支持点击放大看图与键盘左右翻页；图片存放在 `assets/photos/`，元数据与顺序在 `data.js` 的 `photos` 数组维护。
首页内部锚点仍叫 `#work`（暂时保留，方便兼容），求职入口在首屏按钮、顶部导航与移动抽屉里。

**视觉**：`assets/css/style.css` 的 `:root` / `html.dark` 两组变量统一控制原有的 slate 底色 + sky 蓝强调 +
sky/indigo 渐变，标题与正文一律使用系统无衬线字体；`.chapter-*` / `.life-*` / `.heat-*` / `.case-*`
只负责生活首页与工作经历页的版式，颜色全部继承主题变量。改配色只改变量，不要重写 DOM。
（曾短暂改成暖纸 + 墨绿的编辑式配色，2026-11-11 已按本人偏好回退。）

**页面节奏**：首页各章节用 `py-10`（上下 40px），首屏底部 `pb-8`（32px），章节标题下方由
`.chapter-head` 的 `margin-bottom` 控制。调疏密改这几处即可，不要逐个改 `mt-*`；
`.pb-8` 等未进 Tailwind 编译产物的类手工补在 `style.css` 末尾。改完 `style.css` 要同步刷新
全站 HTML 的 `style.css?v=` 版本号，否则浏览器仍读旧样式。

## 生活年表：一份 Markdown 管全部

`content/life.md` 是首页「01 这几年」的唯一内容源，条目的写法：

```markdown
### 2019 — 2021 | 第一份工作
那年从校园走进机房，第一次独立扛下一件事。
- 标签：生活
```

- `### 年份 | 标题` 起一条，下面的正文是描述，可写多行。
- `- 占位：是` 会显示虚线占位框；补上真实内容时删掉这一行，框就消失。
- `- 标签：xxx` 可选，显示蓝色小标签；不写就不显示。
- `- 文章：<短名>` 可选，见下节「点标题看全文」。
- `- 照片：待补` 显示虚线照片占位；把图片放进 `assets/` 目录后，改成 `- 封面：assets/xxx.jpg` 即出图，
  首页卡片、归档页与文章页同时显示。竖图老照片会居中按原比例展示，不会被拉伸或裁切。
- `- 图注：xxx` 可选，只在文章页照片下方显示一行说明（例如拍摄地点）。
- 「## 章节文案」的五个键对应章节标签、首屏金句、导语、便签金句、侧栏备注。

改完运行：

```bash
npm run life        # 同步 data.js 的 life/archive 段、两页 SEO 快照、文章页、sitemap、缓存版本号
npm run verify      # 校验，覆盖 life:check、归档切分与文章页全链路
```

### 点标题看全文：独立文章页

年表卡片默认只显示摘要。想让某条能点进去读全文，两步（都只改 md）：

1. 新建 `content/posts/<英文短名>.md`，开头可写 `---` / `title: "标题"` / `---`，
   正文用 `# 小标题` 分节，`**加粗**` 会保留；`#` 小标题自动生成页首目录。
2. 在 `content/life.md` 对应条目加一行 `- 文章：<英文短名>`。

生成器会产出静态 `posts/<短名>.html`（含全文 SEO 快照、章节目录、照片占位框、
返回与相邻文章）、把 data.js 条目注入 `url`、首页与归档页标题变成可点链接、
并把文章页登记进 `sitemap.xml`。**不用手写 HTML、不用改 CSS、不用改导航。**
文章页是纯静态页，不依赖 Vue，所以不用在 `tools/prerender.mjs` 里登记。



### 首页固定 4 条 + 归档页自动切分

`archive.html`（「更早的日常」）由同一个 `content/life.md` 自动生成，不需要单独维护：

- 非占位记录按 md 书写顺序，**前 3 条** + **1 个紧凑占位槽** = 首页固定 4 条（多条占位自动合并），版面紧凑平衡；
- **第 4 条起**全部进归档页，旧记录永久留在 md 里，不会丢；
- 写第 4 条真实记录并推送，最旧的一条会自动从首页沉到归档页；
- 占位条目不进归档；如果没有占位条目，生成器自动补 1 个空槽；
- 归档页固定文案（标题 / 标签 / 空态）在 `tools/generate-life.mjs` 顶部的 `ARCHIVE_META`。
- 归档页入口**只在首页底部「加载更多」**；顶部导航、移动端抽屉与其他页面都不再放「归档」链接，避免重复入口。

`life-sync` 工作流监听 `content/life.md`、`content/posts/**` 与生成器本身，
把 `assets/js/data.js`、`index.html`、`archive.html`、`sitemap.xml`、`posts/*.html` 一起自动提交。
**图片文件本身不会被工作流上传**：新增封面时记得把 `assets/` 下的图片和 md 一起提交，否则线上会缺图。

> ✅ **推荐流程**：改 `content/life.md` → 推到 GitHub（或在 GitHub 网页直接编辑）→
> `.github/workflows/life-sync.yml` 自动跑生成器、校验，并提交年表 / 归档 / 文章页 / sitemap
> → Pages 自动更新。产物只在有变化时提交；远程自动同步后本地记得 `git pull`。
> ⚠️ 只在本机保存、不推送，线上不会变；也可本地手动 `npm run life` → `npm run verify` → commit + push。
> 这份 md 只管生活年表，其它内容见上面的维护表。

`npm run life:check` 只校验不写文件。版本号取 md 内容 hash，内容不变则产物字节不变，可以反复运行。
生成器靠结构锚点定位，不依赖自定义标记；但首页的 SEO 快照目前是**手写精简文字**，
别用 `npm run build` 去重渲染（会把整份快照换成 jsdom DOM 并重新打包 vendor，diff 很大）。

## Skill 卡片：一次录入，多处生成

`skill.html` 下现有 17 张仓库指南入口卡。以前加一张卡要手工改 5 个地方（实时模板、SEO 快照、sitemap、一整个指南页、对应 JS），
历史上有多次「快照标签损坏 / 卡片错位」都出在前两处的手工同步上。现在**加卡、改文案、改统计，只改 `content/skills.json` 一条记录**：

```bash
npm run skills        # 生成 skill.html 实时卡片区 + SEO 快照 + sitemap.xml + 首页随机技能池
npm run verify        # 全站校验（13 项，任一失败退出码 1）
npm run skills:check  # 只比对不写入，适合 CI 或提交前确认没漏跑
```

生成器幂等，重复运行不会叠加卡片；内容没变就不写文件。

`cards[]` 字段：

| 字段 | 说明 |
|---|---|
| `id` | 唯一标识，小写连字符 |
| `kicker` / `title` | 卡片上方小标题 / 主标题 |
| `desc` | 描述；字符串数组按行输出（也可写成单行字符串），主卡允许内嵌 `<span class="font-semibold text-ink">` 强调 |
| `repo` | 上游 GitHub 仓库地址 |
| `stats` | 恰好 4 项 `{ label, value }` |
| `doc` | 指南页文件名，必须 `*-doc.html`，对应 `assets/js/*-doc.js` |
| `blurb` | **必填**；≤40 字的一句话说明，显示在首页随机四格技能名下方 | 
| `featured` | 只能有 1 张；主卡用 `<h1>`、整卡可点击跳转 |
| `ariaLabel` / `comment` | 主卡无障碍标签 / 后续卡源码注释文字，可省略 |

### 首页四格：每次刷新随机换一批技能

首页「03 可回看的轨迹」热力图下方的四格，不再写死数字，而是每次加载从
`assets/js/skill-cards.js`（由同一个 `skills.json` 生成）里**随机抽 4 个**，每张卡显示
「技能名 + 一行 `blurb` 简短说明」，点卡片可进对应指南页；刷新页面重新抽，
并用 `sessionStorage` 尽量避免和上一次完全相同。
`assets/js/app.js` 负责抽取，`.skill-spin-*` 样式在 `style.css` 末尾。

加卡 / 改标题后跑一次 `npm run skills` 即可，随机池会自动跟着变，**不用改首页 HTML 或 JS**。
`content/skills.json` 或生成器被推到 `main` 时，`.github/workflows/skills-sync.yml` 也会自动同步。
简历页顶部那四个数字仍读 `data.js` 的 `stats`，不受首页随机影响（简历和 PDF 需要稳定）。

### 新增一张 Skill 的完整清单（首页随机池是硬要求）

**首页这四格必须自动包含以后新增的每一张 Skill**，这是明确约定，不要手工去改 `index.html`
或 `assets/js/app.js`、也不要在别处另建一份技能清单：

1. 在 `content/skills.json` 的 `cards` 里加一张（字段见上表；`featured` 全站仍只能有 1 张），
   并写好 `blurb`：一句 ≤40 字的话，说明这技能是干嘛的，会显示在首页四格里。
2. 写好对应的 `*-doc.html` 指南页与 `*-doc.js`（`npm run verify` 会检查文件存在、8 节结构与目录锚点）。
3. 跑 `npm run skills`：一次重算 skill.html 实时卡片区 + SEO 快照、sitemap.xml、
   `assets/js/skill-cards.js` 随机池，并自动刷新首页 `skill-cards.js?v=skills-<hash>` 缓存版本。
4. 跑 `npm run verify`：其中「首页随机技能四格」那一项会逐卡比对 `skills.json` 与随机池的 id / 短名 / 指南页，
   **少一张就报错**，防止新卡没进池或指南页漏建导致死链。

推到 `main` 后 `skills-sync.yml` 会自动再跑一遍生成 + `skills:check` + `npm run verify`，
所以即使本地忘了第 3 步，线上产物也会被自动补齐；校验不通过则不会提交。

**为什么不用自定义标记**：生成器靠现有 HTML 的结构锚点切分两处卡片区，所以 `npm run build` 里的
`prerender.mjs` 重新渲染 noscript 快照后锚点依然成立，随时可以再跑一次 `npm run skills` 把快照规范化
（清掉手工补卡时混进来的 svg 装饰、补齐描述文字空格）。

**指南页本身仍需手写**：17 个 `*-doc.html`（每页 8 节）与 `*-doc.js`（主题 + 复制块）属于创作内容、
彼此不同，不进配置。新增卡片时复制同款页面改内容即可；`npm run verify` 会逐页检查 8 个章节与目录锚点、
Vue 模板变量与 JS 复制块 key 一一对齐、本地链接可达、Vue 编译 0 错误、JS 语法与 `#skill-app` 挂载。

`npm run verify` 共 13 项：配置与生成产物同步 / 四处卡片数一致 / `skill.html` 标签与编译 /
指南页与脚本成对 / 17 个指南页逐页结构 / 生活年表与归档 / 文章页 / 首页随机技能池 /
`sitemap.xml` 无重复 URL 等（任一失败退出码 1）。

## 依赖是怎么构建的（重要）

页面加载的 `vendor/arco-bundle.js` 和 `assets/css/tailwind.css` 都是**构建产物**，源码在 `tools/`：

- **Arco 按需打包**：全量 UMD 约 1.0 MB，实际只用了十来个组件。esbuild 只把用到的组件 + Vue 完整版（in-DOM 模板需要编译器）打进一个文件。当前用到：Button / Tag / Tooltip / Timeline / Collapse / Drawer / Avatar / Divider / Message + 周刊页的 Input / Empty / Link / Space / Radio / Badge，`vendor/arco-bundle.js` 约 282 KB（gzip 93 KB）+ CSS 109 KB
  - 试过再加 Card / Statistic / List / Grid，CSS 会多 72 KB，所以这几块改用站点自己的 `.card` 与 Tailwind 栅格实现
- **Tailwind 预编译**：不再用浏览器端 JIT 的 Play CDN（约 139 KB gzip 且首屏会闪），改为 CLI 扫描 `tools/tailwind.config.js` 中 content 列出的文件，产出静态 CSS
- **v-calendar 单独打包**：`vendor/calendar-bundle.js`（约 141 KB / gzip 46 KB）只含 Calendar 组件。打包时 `'vue'` 被 alias 到 `tools/vue-global.cjs`，运行时从 `window.Vue` 取，避免重复打包一份 Vue；**因此它必须在 arco-bundle.js 之后加载**。首页用 IntersectionObserver 观察 `#calendar`，距视口 400px 时才插入 link + script 并注册组件，首屏不受影响
- **静态快照**：`tools/prerender.mjs` 用 jsdom 渲染一遍页面，把结果写进 `<noscript id="seo-snapshot">`（见 SEO 一节）。日历网格（`.vc-container`）会从快照里剔除——纯日期数字对爬虫是噪声，只保留板块标题与图例

效果：**首页首屏传输量（gzip）从约 526 KB 降到约 144 KB**，且不再有运行时样式编译。

重新构建（三步一条命令）：

```bash
npm install        # 首次
npm run build      # 改了 tools/ 下的构建配置、页面类名或内容后执行
```

产物必须提交进仓库（Pages 不跑构建）。快照那步会**改写 `index.html`、`resume.html`、`weekly.html`、`hotnews.html` 末尾的 noscript 区块**（页面清单在 `tools/prerender.mjs` 的 `PAGES`），幂等，重复运行只替换不叠加。

### Arco 的接入要点（排过的坑）

1. **UMD 导出名不带 `a-` 前缀**，而 in-DOM 模板必须写小写 kebab。`app.js` 里显式补注册了 `a-button`、`a-timeline` 等别名，否则组件静默失效。
2. **Vue 必须用含编译器的版本**（`vue.esm-browser.prod.js`），runtime-only 版本编译不了 in-DOM 模板，且不报明确错误。
3. **Arco 暗色主题写在同一份 CSS 里**，给 `<body>` 加 `arco-theme="dark"` 激活，由 `app.js` 的 `applyTheme()` 同步。

## 本地预览

```bash
python3 -m http.server 8000   # 访问 http://localhost:8000
```

## 部署

推送后 Pages 自动构建（1–2 分钟延迟，看不到变化先 Cmd+Shift+R 强刷）。

## SEO 与分享

### 为什么要有静态快照

整站是 Vue 在浏览器里渲染的，`index.html` 源码里原本只有 `{{ meta.name }}` 这类占位符。Google 会执行 JS 但排在渲染队列里、延迟不定；**百度、Bing、微信搜一搜基本不执行 JS**，抓到的就是空壳。

所以构建时多跑一步：用 jsdom 真渲染一遍，把结果写进页面末尾的 `<noscript>`。浏览器开启 JS 时这段是纯文本、不参与渲染（真实用户完全无感），爬虫则能读到全部正文。

效果（源码中去掉 script 后的可见文字）：

| 页面 | 之前 | 之后 |
|---|---|---|
| `index.html` | 1399 字（全是 `{{ }}`） | 约 3200 字（晖致医药、资产台账、ITIL 等正文全在） |
| `resume.html` | 约 0 | 约 2200 字（整份简历正文） |
| `weekly.html` | 约 0 | 约 46800 字（含 413 期标题） |

> noscript 必须放在 `#app` **外面**：放进 `#app` 会被 Vue 当成 in-DOM 模板一起编译，页面直接炸。

### 其余 SEO 项

- `index.html` 带 Open Graph / Twitter Card：分享到微信、领英、X 会出卡片（图：`assets/og-image.png`，改文案后跑 `npm run og` 重新生成，需 pillow）
- JSON-LD `Person` 结构化数据（搜索引擎直接读取）
- `sitemap.xml` + `robots.txt` + canonical

### 提交收录（需要手动做一次）

标签和快照只解决"抓得到、读得懂"，**不会自动被收录**。新站主动提交入口：

1. [Google Search Console](https://search.google.com/search-console) → 添加资源（网址前缀）→ 提交 `sitemap.xml`
2. [Bing Webmaster Tools](https://www.bing.com/webmasters) → 可导入 Google 的数据，一次搞定
3. 在 GitHub 个人主页 README 或仓库 About 里挂上站点链接（外链是爬虫发现新站的主要途径）

提交后 Google 通常几天到几周收录，Bing 快一些。

## 双主题

所有颜色走 CSS 变量，Tailwind 侧封装语义类（`bg-base` / `text-ink` / `border-hair` / `text-accent` …），切 `html.dark` 整体换肤。头部前置脚本先读 localStorage（无记录跟随系统）打标记，避免首屏闪白。

## 简历页 resume.html

与首页**共用同一份 `data.js`**，改一次两处同步。专为打印设计：

- 版式：单栏 A4 友好，层级只靠字号与一条分隔线；`style.css` 里 `.resume-*` 一套类 + `@media print` 覆盖
- 操作：`打印 / 存为 PDF`（走浏览器原生打印）、`下载 PDF`（`meta.resumeUrl`，置空则按钮自动隐藏）
- 打印时自动隐藏顶栏与按钮、去掉卡片阴影与圆角，放开全局那条 `article{break-inside:avoid}`（否则整份简历会被压成一页）

> 坑：简历正文的头部不能用 `<header>` 标签 —— 全局打印样式会隐藏 `header`（顶栏也是 `header`），会让姓名区块在打印时消失。

## 首页站内搜索

导航栏右侧（窄屏是一个图标，点开浮出面板）。**纯前端检索，无后端**，索引在打开页面时就地构建：

| 来源 | 内容 |
|---|---|
| 本站 | 7 个板块、工作经历、项目、技能、工具栈、核心优势、教育、证书 |
| 页面 | 简历页、周刊归档页 |
| 周刊 | 全量 413 期（期号 + 标题，支持 `issue-100`、`weekly` 这类关键词） |

- 多关键词按空格拆分，**全部命中才入选**（AND）；标题开头命中权重最高
- 结果分「本站 / 周刊」两组，各最多 8 条，命中词 `<mark>` 高亮，摘要自动截取命中位置附近
- 点击本站结果 → 平滑滚动到对应板块并**闪一下**提示；周刊结果 → 新标签打开 GitHub 原文
- 键盘：`/` 或 `⌘K`(`Ctrl+K`) 唤起，`↑↓` 选择、`Enter` 打开、`Esc` 关闭；点击面板外自动收起

新增可检索内容时，在 `assets/js/app.js` 的 `searchDocs` 里 `add()` 一行即可。

## 科技爱好者周刊板块

接入 [ruanyf/weekly](https://github.com/ruanyf/weekly)（阮一峰《科技爱好者周刊》）：

- **主站**：「在读周刊」板块展示最近 6 期；导航栏和 Hero 侧栏有归档页入口
- **归档页** `weekly.html`：最近 **20 期**完整条目 + 全部 **413 期**标题/期号搜索

归档页是 Arco Design 版式（概览条 → 全刊检索 → 年份筛选 → 折叠期刊卡）：

| 区域 | 说明 |
|---|---|
| 概览条 | 全量期数 / 本地收录 / 收录条目 / 最近同步，四格数字 |
| 全刊检索 | Arco `InputSearch`，结果列表按期号跳转 GitHub；无结果走 `Empty` 空态 |
| 筛选栏 | Arco `RadioGroup`（年份）+ 排序切换 + 全部展开/收起；打印时隐藏（`.no-print`） |
| 期刊卡 | Arco `Collapse` 自定义 `#header`（期号徽章 + 标题 + 「最新」标签）与 `#extra`（年月 · 条目数） |
| 分页 | 首屏 8 期，「加载更多」每次 +8 |

> SEO 细节：分页会让爬虫只抓到前 8 期，所以 `prerender.mjs` 渲染快照时带 `?all=1`，
> `weekly.js` 检测到这个参数就关掉分页——真实用户访问不带参数，仍是 8 期一屏。

数据由 `tools/sync_weekly.py` 生成（只用标准库；网络异常退避重试，再失败退回 curl）。GitHub Actions 每天 **北京时间 09:30** 自动同步，**内容变了才提交**。

> 版权说明：周刊正文版权归原作者阮一峰所有，归档页标注来源，每期保留「在 GitHub 阅读原文」链接。

## 科技热点页 hotnews.html

聚合 [NewsNow](https://github.com/newsnext/newsnow)（MIT 开源聚合项目）公开接口上的三个科技源：

| 源 id | 名称 | 说明 |
|---|---|---|
| `ithome` | IT 之家 | 国内科技资讯 |
| `hackernews` | Hacker News | 海外技术社区 |
| `sspai` | 少数派 | 效率工具与数码 |

页面结构：概览条（数据源 / 收录条目 / 最近同步 / 同步频率）→ 跨源标题检索 → 三栏并排的榜单卡片（每源 20 条，前三名序号高亮，条目一律新标签打开并带 `rel=noopener`）。

> **两个坑（改这个脚本时一定会遇到）**
> 1. NewsNow 架在 Cloudflare 后面，**非浏览器 UA 直接 403**，`sync_hotnews.py` 里的 UA 必须伪装成 Chrome
> 2. 接口响应**没有 CORS 头**，浏览器前端无法直连；所以只能像周刊一样走「定时任务抓成静态 JS」的路子

数据由 `tools/sync_hotnews.py` 生成（标准库 + curl 回退），产出 `assets/js/hotnews.js`。GitHub Actions 每天 **北京时间 10:00** 同步，同样只在内容变化时提交。

> 版权说明：热点标题版权归各原平台所有，页面只做标题聚合与原文跳转，不转存正文。

## 首页羊毛速递（每 30 分钟刷新）

首页「更新日历」右侧不再是月份摘要，而是一张 **羊毛速递** 卡：展示资源雷达
（<https://radar.zichuanlan.top/>）「真福利精选」的最新 5 条，每条直达原文；卡片不单独显示来源说明，
底部「查看全部羊毛 →」可回到原站。

数据链路分两层，缺一不可：

1. **服务端同步**：该站 `/api/items` 没有返回 CORS 头，浏览器无法直接跨域读。
   `.github/workflows/sync-wool.yml` 每小时第 7 / 37 分跑一次 `tools/sync_wool.mjs`，
   抓公开只读接口 → 过滤（未过期 / AI 验真 / 7 天内 / 评分 ≥ 50 / 有发布时间 / 中文优先）
   → 生成 `assets/js/wool.js`（`window.WOOL_DATA`）。**条目没变化就不写盘、不提交**，
   避免每半小时制造一次空提交；拉取失败也保留上一次的数据。
2. **页面刷新**：`index.html` 用不带版本号的 `<script src="assets/js/wool.js">` 保证首屏有内容；
   `app.js` 加载后立刻、以及每 **30 分钟** 重新挂一次带 `?t=时间戳` 的脚本绕开 CDN 缓存，
   页面开着也会自动更新；从后台标签切回来超过 30 分钟会补刷一次，右上角 ↻ 可手动刷新。

```bash
npm run wool          # 手动抓一次并生成 assets/js/wool.js
npm run wool:check    # 离线校验现有数据文件结构
npm run verify        # 全站校验含羊毛速递（数据 / 模板 / 30 分钟逻辑 / 工作流）
```

想调整口径：改 `tools/sync_wool.mjs` 顶部的 `API`（筛选参数）、`LIMIT`（默认 5 条）、
`SOURCE_NAMES`（来源显示名）与 `INTERVAL_MINUTES`（默认 30）；改刷新频率要同时改
`.github/workflows/sync-wool.yml` 的 cron 和 `app.js` 的 `WOOL_REFRESH_MS`。

> 版权说明：只展示标题、摘要与原文链接，不转存正文；卡片通过「查看全部羊毛 →」链接回到原站。

## 内容与数据来源

内容整理自个人简历（原件 `assets/resume.pdf`，首页与简历页都有「下载 PDF」入口）：

| 板块 | 内容 |
|---|---|
| Hero | 姓名 / 头衔 / 求职意向 / 所在地、电话、邮箱 |
| 关于 | 自我简介 + 核心数据（7 年 / 500+ / 90%+ / 20+）+ 核心优势 |
| 技能 | 四大技能组（含自评等级）+ 能力雷达图 + 工具栈 |
| 经历 | 晖致医药、北京鲨鱼公园，明细可折叠展开 |
| 项目 | 资产台账规范化、终端资产运营、新零售现场交付 |
| 教育 | 教育背景 + 证书荣誉 + 语言能力 |

> 技能里的 `level` 是按简历上的「精通 / 熟练 / 了解」换算的参考值（90+ 精通、80+ 熟练、65+ 熟悉），可在 `data.js` 中微调。

## 交互、动效与无障碍

- 主题切换（持久化 + 跟随系统）、滚动入场、技能条生长、数字滚动计数、卡片光标聚光、悬停抬升
- **站内搜索**（`/` 或 `⌘K` 唤起，见上一节）
- 导航 scroll spy、移动端抽屉、返回顶部、复制电话 → Arco Message 提示
- 打印样式：Cmd+P 或「存为 PDF」时自动白底黑字、隐藏导航与动效、折叠面板全展开、卡片不跨页断裂
- 无障碍：skip-link（Tab 直达正文）、`:focus-visible` 统一焦点环、`section` 锚点 `scroll-margin-top` 防顶栏遮挡
- 已适配 `prefers-reduced-motion`
