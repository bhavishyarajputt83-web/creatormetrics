import {
  parsePerformanceCSV, filterRecords, summarize, viewsByDate,
  engagementByPlatform, topVideos, insights, formatNumber, formatPercent, markdownReport,
} from './src/creatormetrics.js';

const I18N = {
  hi: {
    tagline: 'Offline creator analytics — aapka data browser se bahar nahi jaata.',
    importTitle: '1. Apna CSV import karo',
    importHelp: 'Columns: date, title, platform, views, likes, comments, shares, saves, follows. Format guide: docs/CSV-FORMAT.md',
    chooseFile: 'CSV file chuno', loadSample: 'Sample data dekho (SAMPLE)', clear: 'Data saaf karo',
    pasteTitle: 'Ya CSV yahan paste karo', pasteLoad: 'Paste kiya data load karo',
    filterTitle: '2. Filter', platform: 'Platform', from: 'From', to: 'To',
    export: 'Markdown report export karo',
    viewsOverTime: 'Samay ke saath views', engByPlatform: 'Platform-wise engagement rate',
    top10: 'Top 10 videos (views)', insights: 'Insights (sirf aapke data se)',
    privacy: 'Privacy: sab calculation isi browser me hoti hai, koi server nahi, koi tracking nahi.',
    totalViews: 'Kul views', avgEng: 'Avg engagement rate', bestVideo: 'Sabse best video',
    conversion: 'Follower conversion', videos: 'Videos', follows: 'Naye follows',
    loaded: n => `${n} videos load ho gaye.`, sampleLoaded: 'SAMPLE data load hai — ye asli numbers nahi hain.',
    bestDay: 'Sabse best posting day (avg views)', bestHour: 'Sabse best posting hour (UTC, avg views)',
    shareLeader: 'Sabse zyada share rate', retentionLeader: 'Retention proxy leader (saves+shares/views)',
    noData: 'Is filter me koi video nahi hai.',
  },
  en: {
    tagline: 'Offline creator analytics — your data never leaves your browser.',
    importTitle: '1. Import your CSV',
    importHelp: 'Columns: date, title, platform, views, likes, comments, shares, saves, follows. See docs/CSV-FORMAT.md',
    chooseFile: 'Choose CSV file', loadSample: 'View sample data (SAMPLE)', clear: 'Clear data',
    pasteTitle: 'Or paste CSV here', pasteLoad: 'Load pasted data',
    filterTitle: '2. Filters', platform: 'Platform', from: 'From', to: 'To',
    export: 'Export Markdown report',
    viewsOverTime: 'Views over time', engByPlatform: 'Engagement rate by platform',
    top10: 'Top 10 videos (views)', insights: 'Insights (from your data only)',
    privacy: 'Privacy: all calculations happen in this browser. No server, no tracking.',
    totalViews: 'Total views', avgEng: 'Avg engagement rate', bestVideo: 'Best video',
    conversion: 'Follower conversion', videos: 'Videos', follows: 'New follows',
    loaded: n => `${n} videos loaded.`, sampleLoaded: 'SAMPLE data loaded — these are not real numbers.',
    bestDay: 'Best posting day (avg views)', bestHour: 'Best posting hour (UTC, avg views)',
    shareLeader: 'Highest share rate', retentionLeader: 'Retention proxy leader (saves+shares/views)',
    noData: 'No videos in this filter.',
  },
};

let lang = localStorage.getItem('cm-lang') || 'hi';
let records = [];
let isSample = false;
const $ = id => document.getElementById(id);
const t = () => I18N[lang];

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const v = t()[el.dataset.i18n];
    if (typeof v === 'string') el.textContent = v;
  });
  $('langToggle').textContent = lang === 'hi' ? 'English' : 'हिन्दी';
  localStorage.setItem('cm-lang', lang);
  if (records.length) render();
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* --- Inline SVG charts (no libraries) --- */
function lineChart(points) {
  if (!points.length) return '';
  const W = 640, H = 220, P = 36;
  const max = Math.max(...points.map(p => p.views), 1);
  const x = i => P + (points.length === 1 ? (W - 2 * P) / 2 : i * (W - 2 * P) / (points.length - 1));
  const y = v => H - P - (v / max) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.views).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.views)}" r="3"><title>${p.date}: ${p.views.toLocaleString('en-IN')}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Views over time">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" class="axis"/>
    <text x="${P}" y="16" class="lbl">${formatNumber(max)}</text>
    <text x="${P}" y="${H - 8}" class="lbl">${points[0].date}</text>
    <text x="${W - P}" y="${H - 8}" text-anchor="end" class="lbl">${points[points.length - 1].date}</text>
    <path d="${path}" class="line"/>${dots}</svg>`;
}

function barChart(items, valueFn, labelFn, fmt) {
  if (!items.length) return '';
  const W = 640, rowH = 30, P = 8, labelW = 230;
  const H = items.length * rowH + 16;
  const max = Math.max(...items.map(valueFn), 1e-9);
  const rows = items.map((it, i) => {
    const v = valueFn(it), w = (v / max) * (W - labelW - 90);
    const y = 8 + i * rowH;
    const label = labelFn(it);
    return `<text x="${P}" y="${y + 16}" class="lbl">${esc(label.length > 34 ? label.slice(0, 33) + '…' : label)}</text>
      <rect x="${labelW}" y="${y + 3}" width="${Math.max(w, 2)}" height="16" rx="3" class="bar"><title>${esc(label)}: ${fmt(v)}</title></rect>
      <text x="${labelW + Math.max(w, 2) + 6}" y="${y + 16}" class="lbl">${fmt(v)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img">${rows}</svg>`;
}

/* --- Rendering --- */
function currentFiltered() {
  return filterRecords(records, {
    platform: $('platformFilter').value,
    from: $('fromDate').value || null,
    to: $('toDate').value || null,
  });
}

function render() {
  const data = currentFiltered();
  const s = summarize(data);
  $('dashboard').hidden = false;
  $('filterCard').hidden = false;
  if (!data.length) { $('statCards').innerHTML = `<p>${t().noData}</p>`; return; }
  const card = (label, value, sub = '') =>
    `<div class="stat"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  $('statCards').innerHTML = [
    card(t().totalViews, formatNumber(s.views), s.views.toLocaleString('en-IN')),
    card(t().videos, s.videos, `avg ${formatNumber(s.avgViews)} views`),
    card(t().avgEng, formatPercent(s.avgEngagementRate)),
    card(t().follows, formatNumber(s.follows), s.follows.toLocaleString('en-IN')),
    card(t().conversion, formatPercent(s.followerConversion)),
    card(t().bestVideo, formatNumber(s.bestVideo.views), s.bestVideo.title),
  ].join('');
  $('chartTime').innerHTML = lineChart(viewsByDate(data));
  $('chartPlatform').innerHTML = barChart(engagementByPlatform(data), p => p.engagementRate, p => `${p.platform} (${p.videos})`, v => formatPercent(v));
  $('chartTop').innerHTML = barChart(topVideos(data, 10), r => r.views, r => r.title, v => formatNumber(v));
  const ins = insights(data);
  const li = [];
  if (ins.bestDay) li.push(`<li>${t().bestDay}: <b>${ins.bestDay.day}</b> — ${formatNumber(ins.bestDay.avgViews)} (${ins.bestDay.videos} videos)</li>`);
  if (ins.bestHour) li.push(`<li>${t().bestHour}: <b>${String(ins.bestHour.hour).padStart(2, '0')}:00</b> — ${formatNumber(ins.bestHour.avgViews)}</li>`);
  if (ins.shareLeaders[0]) li.push(`<li>${t().shareLeader}: <b>${esc(ins.shareLeaders[0].title)}</b> — ${formatPercent(ins.shareLeaders[0].shareRate)}</li>`);
  if (ins.retentionLeaders[0]) li.push(`<li>${t().retentionLeader}: <b>${esc(ins.retentionLeaders[0].title)}</b> — ${formatPercent(ins.retentionLeaders[0].retentionProxy)}</li>`);
  $('insightList').innerHTML = li.join('');
}

function setRecords(text, sample = false) {
  const { records: recs, errors } = parsePerformanceCSV(text);
  records = recs; isSample = sample;
  const sel = $('platformFilter');
  sel.innerHTML = '<option value="all">All</option>' +
    [...new Set(recs.map(r => r.platform))].sort().map(p => `<option>${esc(p)}</option>`).join('');
  $('status').textContent = (sample ? t().sampleLoaded + ' ' : '') + t().loaded(recs.length) +
    (errors.length ? ' ⚠ ' + errors.slice(0, 3).join(' ') : '');
  if (!sample && recs.length) localStorage.setItem('cm-csv', text);
  if (recs.length) render();
}

/* --- Events --- */
$('fileInput').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (f) setRecords(await f.text());
});
$('pasteBtn').addEventListener('click', () => setRecords($('pasteArea').value));
$('sampleBtn').addEventListener('click', async () => {
  try { setRecords(await (await fetch('data/sample.csv')).text(), true); }
  catch { $('status').textContent = 'Sample load nahi hua — page ko server/GitHub Pages se kholein (file:// par fetch block hota hai).'; }
});
$('clearBtn').addEventListener('click', () => {
  records = []; localStorage.removeItem('cm-csv');
  $('dashboard').hidden = true; $('filterCard').hidden = true; $('status').textContent = '';
});
['platformFilter', 'fromDate', 'toDate'].forEach(id => $(id).addEventListener('change', render));
$('exportBtn').addEventListener('click', () => {
  const md = markdownReport(currentFiltered(), { title: isSample ? 'CreatorMetrics Report (SAMPLE data)' : 'CreatorMetrics Report' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = 'creatormetrics-report.md';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('langToggle').addEventListener('click', () => { lang = lang === 'hi' ? 'en' : 'hi'; applyLang(); });

applyLang();
const saved = localStorage.getItem('cm-csv');
if (saved) setRecords(saved);
