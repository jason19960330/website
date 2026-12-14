#!/usr/bin/env node
/**
 * ============================================================================
 *  sync_heatmap.mjs —— 自动从 git log 同步近 91 天站点更新热力图
 * ============================================================================
 *  读取最近 91 天（按北京时间 Asia/Shanghai 自然日）的 git 提交记录：
 *    - 统计每日总提交数（counts）与人工提交数（humanCounts，排除 github-actions[bot]）
 *    - 按提交量分级（0 无 / 1: 1-3 / 2: 4-6 / 3: 7-9 / 4: 10+）生成 days
 *    - 更新 assets/js/data.js 的 growth 字段，并自动调用 generate-life.mjs
 *      刷新 data.js?v=life-... 缓存版本号，确保 npm run life:check / verify 一致
 *
 *  用法：
 *    node tools/sync_heatmap.mjs            # 计算并写回（无变化则跳过）
 *    node tools/sync_heatmap.mjs --dry-run  # 仅打印统计结果，不改文件
 *    node tools/sync_heatmap.mjs --check    # 检查是否与当前 git log 一致
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_FILE = path.join(ROOT, 'assets/js/data.js');
const INDEX_FILE = path.join(ROOT, 'index.html');
const GEN_LIFE = path.join(ROOT, 'tools/generate-life.mjs');
const WINDOW_DAYS = 91;
const SNAP_HEAT_RE = /<p>每个格子是一天，颜色深浅按当天仓库提交次数分级，全部来自 git log，不是示意数据。[^<]*<\/p>/;

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const CHECK = args.includes('--check');

const shanghaiFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

function git(cmdArgs) {
  return execFileSync('git', cmdArgs, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function levelOf(count) {
  if (count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 9) return 3;
  return 4;
}

function isBotAuthor(name, email) {
  const s = `${name} ${email}`.toLowerCase();
  return s.includes('github-actions') || s.includes('[bot]');
}

function computeGrowth() {
  const isShallow = git(['rev-parse', '--is-shallow-repository']);
  if (isShallow === 'true') {
    throw new Error('当前为浅克隆仓库（shallow clone），缺少完整 git log，请使用 fetch-depth: 0');
  }

  const raw = git(['log', '--pretty=format:%ct|%an|%ae']);
  if (!raw) throw new Error('git log 为空，无法生成热力图');

  const lines = raw.split('\n').filter(Boolean);
  if (lines.length < 10) {
    throw new Error(`git log 仅 ${lines.length} 条记录，疑似历史不完整，拒绝覆盖热力图`);
  }

  const allByDay = Object.create(null);
  const humanByDay = Object.create(null);

  for (const line of lines) {
    const [secStr, name = '', email = ''] = line.split('|');
    const sec = Number(secStr);
    if (!Number.isFinite(sec)) continue;
    const dayKey = shanghaiFmt.format(new Date(sec * 1000));
    allByDay[dayKey] = (allByDay[dayKey] || 0) + 1;
    if (!isBotAuthor(name, email)) {
      humanByDay[dayKey] = (humanByDay[dayKey] || 0) + 1;
    }
  }

  // 以北京时间的今天为最后一天，向前推 90 天（共 91 天 = 13 周 × 7 天）
  const todayStr = shanghaiFmt.format(new Date());
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const endUtc = Date.UTC(ty, tm - 1, td);

  const dates = [];
  const counts = [];
  const humanCounts = [];
  const days = [];
  let totalCommits = 0;
  let humanCommits = 0;

  for (let offset = WINDOW_DAYS - 1; offset >= 0; offset--) {
    const d = new Date(endUtc - offset * 86400000);
    const key = d.toISOString().slice(0, 10);
    const c = allByDay[key] || 0;
    const h = humanByDay[key] || 0;
    dates.push(key);
    counts.push(c);
    humanCounts.push(h);
    days.push(levelOf(c));
    totalCommits += c;
    humanCommits += h;
  }

  return {
    span: `${dates[0]} ~ ${dates[dates.length - 1]}`,
    days,
    counts,
    humanCounts,
    totalCommits,
    humanCommits
  };
}

function buildGrowthBlock(g) {
  return [
    '  growth: {',
    "    kicker: 'CHAPTER 03 · 可回看的轨迹',",
    "    title: '站点更新热力图',",
    "    desc: '每个格子是一天。颜色深浅按当天仓库提交次数分级，全部来自 git log，不是示意数据。',",
    `    span: '${g.span}',`,
    `    days: [${g.days.join(', ')}],`,
    `    counts: [${g.counts.join(', ')}],`,
    `    humanCounts: [${g.humanCounts.join(', ')}],`,
    `    totalCommits: ${g.totalCommits},`,
    `    humanCommits: ${g.humanCommits},`,
    "    legend: ['少', '多']",
    '  },'
  ].join('\n');
}

function main() {
  const g = computeGrowth();
  if (DRY_RUN) {
    console.log(JSON.stringify(g, null, 2));
    return;
  }

  const src = fs.readFileSync(DATA_FILE, 'utf8');
  const GROWTH_RE = /^  growth: \{[\s\S]*?^  \},$/m;
  if (!GROWTH_RE.test(src)) {
    throw new Error('assets/js/data.js 找不到 growth 段结构锚点');
  }

  const nextBlock = buildGrowthBlock(g);
  const nextSrc = src.replace(GROWTH_RE, nextBlock);
  const dataChanged = nextSrc !== src;

  const idxSrc = fs.readFileSync(INDEX_FILE, 'utf8');
  if (!SNAP_HEAT_RE.test(idxSrc)) {
    throw new Error('index.html 找不到热力图 SEO 快照段落');
  }
  const snapLine = `<p>每个格子是一天，颜色深浅按当天仓库提交次数分级，全部来自 git log，不是示意数据。${g.span} 共 ${g.totalCommits} 次提交（含人工 ${g.humanCommits} 次）。</p>`;
  const nextIdx = idxSrc.replace(SNAP_HEAT_RE, snapLine);
  const idxChanged = nextIdx !== idxSrc;
  const changed = dataChanged || idxChanged;

  if (CHECK) {
    if (changed) {
      console.error(`[heatmap] data.js / index.html 热力图与当前 git log 不一致（应为 ${g.span} · ${g.totalCommits} 次），请运行 npm run heatmap`);
      process.exit(1);
    }
    console.log(`[heatmap] 一致 · ${g.span} · 共 ${g.totalCommits} 次提交（人工 ${g.humanCommits} 次）`);
    return;
  }

  if (!changed) {
    console.log(`[heatmap] 无变化 · ${g.span} · 共 ${g.totalCommits} 次提交（人工 ${g.humanCommits} 次）`);
    return;
  }

  if (dataChanged) {
    fs.writeFileSync(DATA_FILE, nextSrc, 'utf8');
    execFileSync(process.execPath, [GEN_LIFE], { cwd: ROOT, stdio: 'inherit' });
  }
  if (idxChanged) {
    // 重读 index.html，避免覆盖 generate-life 刚刷新的版本号与年表快照
    const latestIdx = fs.readFileSync(INDEX_FILE, 'utf8');
    fs.writeFileSync(INDEX_FILE, latestIdx.replace(SNAP_HEAT_RE, snapLine), 'utf8');
  }
  console.log(`[heatmap] 已更新热力图 · ${g.span} · 共 ${g.totalCommits} 次提交（人工 ${g.humanCommits} 次）`);
}

main();
