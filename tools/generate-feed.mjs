/**
 * ============================================================================
 *  generate-feed.mjs —— 从 content/life.md + content/skills.json 生成 RSS 2.0 feed.xml
 * ============================================================================
 *  由 generate-life.mjs 与 generate-skills.mjs 共用，保证任意内容源更新后
 *  feed.xml 幂等同步；不依赖当前时间戳，确保 `--check` 校验结果确定。
 *
 *  用法：
 *    node tools/generate-feed.mjs           # 写入 feed.xml
 *    node tools/generate-feed.mjs --check   # 校验 feed.xml 是否一致
 * ============================================================================
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SITE = 'https://jason19960330.github.io/website/';
const FEED_URL = SITE + 'feed.xml';

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripHtml(str) {
  return String(str).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function parseLifeEntries(mdText) {
  const entries = [];
  let section = '';
  let cur = null;

  const flush = () => {
    if (!cur) return;
    cur.desc = cur._desc.join(' ').trim();
    delete cur._desc;
    entries.push(cur);
    cur = null;
  };

  for (const raw of mdText.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('## ')) {
      flush();
      section = line.slice(3).trim();
      continue;
    }
    if (line.startsWith('### ')) {
      flush();
      const head = line.slice(4).trim();
      const sep = head.indexOf('|');
      if (sep < 0) continue;
      cur = {
        year: head.slice(0, sep).trim(),
        title: head.slice(sep + 1).trim(),
        _desc: []
      };
      continue;
    }
    if (line.startsWith('- ') && line.includes('：')) {
      const sep = line.indexOf('：');
      const key = line.slice(2, sep).trim();
      const val = line.slice(sep + 1).trim();
      if (section === '年表' && cur) {
        if (key === '标签') cur.tag = val;
        if (key === '占位' && (val === '是' || val.toLowerCase() === 'true')) cur.placeholder = true;
        if (key === '文章') cur.post = val.replace(/\.md$/i, '').trim();
      }
      continue;
    }
    if (!line || line.startsWith('#') || line.startsWith('>') || line.startsWith('`')) continue;
    if (section === '年表' && cur) cur._desc.push(line);
  }
  flush();
  return entries.filter((e) => !e.placeholder);
}

export function buildFeedXml(root, opts = {}) {
  const lifeMdPath = opts.lifeMdPath || path.join(root, 'content/life.md');
  const skillsJsonPath = opts.skillsJsonPath || path.join(root, 'content/skills.json');

  const lifeEntries = parseLifeEntries(fs.readFileSync(lifeMdPath, 'utf8'));
  const skillsCfg = JSON.parse(fs.readFileSync(skillsJsonPath, 'utf8'));
  const baseUrl = skillsCfg.site || SITE;

  const items = [];

  lifeEntries.forEach((e, idx) => {
    const link = e.post
      ? `${baseUrl}posts/${e.post}.html`
      : `${baseUrl}${idx < 3 ? 'index.html#life' : 'archive.html'}`;
    const hash = crypto.createHash('sha1').update(`${e.year}|${e.title}`).digest('hex').slice(0, 8);
    const guid = e.post
      ? `<guid isPermaLink="true">${escXml(link)}</guid>`
      : `<guid isPermaLink="false">life:${escXml(hash)}</guid>`;
    const category = e.tag ? `生活年表 · ${e.tag}` : '生活年表';
    items.push(
      '    <item>\n' +
      `      <title>${escXml(`${e.year} · ${e.title}`)}</title>\n` +
      `      <link>${escXml(link)}</link>\n` +
      `      ${guid}\n` +
      `      <category>${escXml(category)}</category>\n` +
      `      <description>${escXml(e.desc)}</description>\n` +
      '    </item>'
    );
  });

  // 技能指南按最新追加倒序输出，方便订阅者先看到新整理的仓库指南
  const cards = Array.isArray(skillsCfg.cards) ? [...skillsCfg.cards].reverse() : [];
  cards.forEach((c) => {
    const link = `${baseUrl}${c.doc}`;
    const descArr = Array.isArray(c.desc) ? c.desc : [c.desc];
    const fullDesc = stripHtml(descArr.join(' '));
    const summary = c.blurb ? `${c.blurb} —— ${fullDesc}` : fullDesc;
    items.push(
      '    <item>\n' +
      `      <title>${escXml(c.title)}</title>\n` +
      `      <link>${escXml(link)}</link>\n` +
      `      <guid isPermaLink="true">${escXml(link)}</guid>\n` +
      `      <category>${escXml(`工具指南 · ${c.kicker}`)}</category>\n` +
      `      <description>${escXml(summary)}</description>\n` +
      '    </item>'
    );
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>李文涛 · 这几年</title>',
    `    <link>${escXml(baseUrl)}</link>`,
    '    <description>李文涛的个人主页：生活年表、日常分享文章与开源工具指南。</description>',
    '    <language>zh-CN</language>',
    `    <atom:link href="${escXml(FEED_URL)}" rel="self" type="application/rss+xml"/>`,
    ...items,
    '  </channel>',
    '</rss>',
    ''
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const feedPath = path.join(root, 'feed.xml');
  const xml = buildFeedXml(root);
  const check = process.argv.includes('--check');
  if (check) {
    const old = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, 'utf8') : '';
    if (old !== xml) {
      console.error('[feed] feed.xml 与内容源不一致，请运行 node tools/generate-feed.mjs');
      process.exit(1);
    }
    console.log('[feed] feed.xml 一致');
  } else {
    const old = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, 'utf8') : '';
    if (old !== xml) {
      fs.writeFileSync(feedPath, xml, 'utf8');
      console.log('[feed] 已更新 feed.xml');
    } else {
      console.log('[feed] feed.xml 无变化');
    }
  }
}
