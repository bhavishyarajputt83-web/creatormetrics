// CreatorMetrics core library — pure functions, no dependencies.
// Works in browser (ES module) and Node (tests).

export const NUMERIC_FIELDS = ['views', 'likes', 'comments', 'shares', 'saves', 'follows'];
export const REQUIRED_COLUMNS = ['date', 'title', 'platform', 'views', 'likes', 'comments', 'shares', 'saves', 'follows'];

/** Parse CSV text (RFC-4180 style: quoted fields, escaped quotes, CRLF). */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  const s = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0].trim() !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.length > 1 || row[0].trim() !== '') rows.push(row);
  return rows;
}

function toNumber(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(String(v).replace(/[,_\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parse performance CSV into records.
 * Returns { records, errors, columns } — errors are human-readable strings.
 */
export function parsePerformanceCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return { records: [], errors: ['CSV me header ke saath kam se kam ek data row chahiye.'], columns: [] };
  const columns = rows[0].map(h => h.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter(c => !columns.includes(c));
  if (missing.length) {
    return { records: [], errors: [`Missing columns: ${missing.join(', ')}. docs/CSV-FORMAT.md dekhein.`], columns };
  }
  const idx = Object.fromEntries(columns.map((c, i) => [c, i]));
  const records = [], errors = [];
  rows.slice(1).forEach((r, n) => {
    const date = (r[idx.date] || '').trim();
    const d = new Date(date);
    if (!date || Number.isNaN(d.getTime())) { errors.push(`Row ${n + 2}: invalid date "${date}" — skipped.`); return; }
    const rec = {
      date: d.toISOString().slice(0, 10),
      datetime: d.toISOString(),
      title: (r[idx.title] || '').trim() || '(untitled)',
      platform: (r[idx.platform] || '').trim() || 'Unknown',
    };
    for (const f of NUMERIC_FIELDS) rec[f] = Math.max(0, toNumber(r[idx[f]]));
    rec.engagement = rec.likes + rec.comments + rec.shares + rec.saves;
    rec.engagementRate = rec.views > 0 ? rec.engagement / rec.views : 0;
    rec.shareRate = rec.views > 0 ? rec.shares / rec.views : 0;
    rec.followRate = rec.views > 0 ? rec.follows / rec.views : 0;
    records.push(rec);
  });
  records.sort((a, b) => a.datetime.localeCompare(b.datetime));
  return { records, errors, columns };
}

export function filterRecords(records, { platform = 'all', from = null, to = null } = {}) {
  return records.filter(r =>
    (platform === 'all' || r.platform === platform) &&
    (!from || r.date >= from) &&
    (!to || r.date <= to));
}

export function summarize(records) {
  const t = { videos: records.length, views: 0, likes: 0, comments: 0, shares: 0, saves: 0, follows: 0, engagement: 0 };
  for (const r of records) for (const f of [...NUMERIC_FIELDS, 'engagement']) t[f] += r[f];
  t.avgEngagementRate = t.views > 0 ? t.engagement / t.views : 0;
  t.avgViews = t.videos ? t.views / t.videos : 0;
  t.followerConversion = t.views > 0 ? t.follows / t.views : 0;
  t.bestVideo = records.length ? [...records].sort((a, b) => b.views - a.views)[0] : null;
  t.platforms = [...new Set(records.map(r => r.platform))].sort();
  return t;
}

/** Views grouped by date (for time-series chart). */
export function viewsByDate(records) {
  const map = new Map();
  for (const r of records) map.set(r.date, (map.get(r.date) || 0) + r.views);
  return [...map.entries()].sort().map(([date, views]) => ({ date, views }));
}

export function engagementByPlatform(records) {
  const map = new Map();
  for (const r of records) {
    const p = map.get(r.platform) || { platform: r.platform, videos: 0, views: 0, engagement: 0 };
    p.videos++; p.views += r.views; p.engagement += r.engagement;
    map.set(r.platform, p);
  }
  return [...map.values()]
    .map(p => ({ ...p, engagementRate: p.views > 0 ? p.engagement / p.views : 0 }))
    .sort((a, b) => b.engagementRate - a.engagementRate);
}

export function topVideos(records, n = 10, by = 'views') {
  return [...records].sort((a, b) => b[by] - a[by]).slice(0, n);
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Data-driven insights. Every insight is derived from the given records only. */
export function insights(records) {
  if (!records.length) return {};
  const byDay = new Map(), byHour = new Map();
  for (const r of records) {
    const d = new Date(r.datetime);
    const day = DAYS[d.getUTCDay()], hour = d.getUTCHours();
    const dd = byDay.get(day) || { day, videos: 0, views: 0 };
    dd.videos++; dd.views += r.views; byDay.set(day, dd);
    const hh = byHour.get(hour) || { hour, videos: 0, views: 0 };
    hh.videos++; hh.views += r.views; byHour.set(hour, hh);
  }
  const avg = x => x.views / x.videos;
  const bestDay = [...byDay.values()].sort((a, b) => avg(b) - avg(a))[0];
  const bestHour = [...byHour.values()].sort((a, b) => avg(b) - avg(a))[0];
  const shareLeaders = topVideos(records.filter(r => r.views >= 100), 3, 'shareRate');
  // Retention proxy: saves+shares per view signal "worth keeping/sharing".
  const retentionLeaders = [...records]
    .map(r => ({ ...r, retentionProxy: r.views > 0 ? (r.saves + r.shares) / r.views : 0 }))
    .filter(r => r.views >= 100)
    .sort((a, b) => b.retentionProxy - a.retentionProxy)
    .slice(0, 3);
  return {
    bestDay: { ...bestDay, avgViews: avg(bestDay) },
    bestHour: { ...bestHour, avgViews: avg(bestHour) },
    shareLeaders, retentionLeaders,
  };
}

export function formatNumber(n) {
  if (n >= 1e7) return (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (n >= 1e5) return (n / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}

export function formatPercent(x, digits = 2) { return (x * 100).toFixed(digits) + '%'; }

/** Markdown summary report (export). */
export function markdownReport(records, { title = 'CreatorMetrics Report', generatedOn = new Date().toISOString().slice(0, 10) } = {}) {
  const s = summarize(records), ins = insights(records);
  const lines = [
    `# ${title}`, '', `Generated: ${generatedOn} · Videos: ${s.videos} · Platforms: ${s.platforms.join(', ') || '-'}`, '',
    '## Totals', '',
    '| Metric | Value |', '| --- | --- |',
    `| Total views | ${s.views.toLocaleString('en-IN')} |`,
    `| Avg views / video | ${Math.round(s.avgViews).toLocaleString('en-IN')} |`,
    `| Engagement (likes+comments+shares+saves) | ${s.engagement.toLocaleString('en-IN')} |`,
    `| Avg engagement rate | ${formatPercent(s.avgEngagementRate)} |`,
    `| New follows | ${s.follows.toLocaleString('en-IN')} |`,
    `| Follower conversion (follows/views) | ${formatPercent(s.followerConversion)} |`, '',
  ];
  if (s.bestVideo) lines.push('## Best video', '', `- **${s.bestVideo.title}** (${s.bestVideo.platform}, ${s.bestVideo.date}) — ${s.bestVideo.views.toLocaleString('en-IN')} views`, '');
  lines.push('## Top 10 videos by views', '', '| # | Title | Platform | Date | Views | Engagement rate |', '| --- | --- | --- | --- | --- | --- |');
  topVideos(records, 10).forEach((r, i) =>
    lines.push(`| ${i + 1} | ${r.title.replace(/\|/g, '\\|')} | ${r.platform} | ${r.date} | ${r.views.toLocaleString('en-IN')} | ${formatPercent(r.engagementRate)} |`));
  lines.push('', '## Insights', '');
  if (ins.bestDay) lines.push(`- Best posting day (avg views): **${ins.bestDay.day}** — ${Math.round(ins.bestDay.avgViews).toLocaleString('en-IN')} avg views over ${ins.bestDay.videos} video(s).`);
  if (ins.bestHour) lines.push(`- Best posting hour (UTC, avg views): **${String(ins.bestHour.hour).padStart(2, '0')}:00** — ${Math.round(ins.bestHour.avgViews).toLocaleString('en-IN')} avg views.`);
  if (ins.shareLeaders?.length) lines.push(`- Highest share rate: **${ins.shareLeaders[0].title}** — ${formatPercent(ins.shareLeaders[0].shareRate)}.`);
  lines.push('', '_Report generated locally by CreatorMetrics. Your data never left your browser._', '');
  return lines.join('\n');
}
