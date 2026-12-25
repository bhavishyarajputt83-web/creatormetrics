import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseCSV, parsePerformanceCSV, filterRecords, summarize, viewsByDate,
  engagementByPlatform, topVideos, insights, formatNumber, markdownReport,
} from '../src/creatormetrics.js';

const CSV = `date,title,platform,views,likes,comments,shares,saves,follows
2026-12-01T19:00:00Z,"Shera, the Lion",Instagram,100000,6000,200,300,400,500
2026-12-02T19:00:00Z,Tony ka Plan,Facebook,50000,2000,100,50,100,100
2026-12-03T07:00:00Z,"He said ""Jai Ho""",YouTube,20000,1000,50,200,300,50
bad-date,Broken,Instagram,10,1,1,1,1,1`;

test('parseCSV handles quoted fields, commas and escaped quotes', () => {
  const rows = parseCSV('a,b\n"x,y","he said ""hi"""');
  assert.deepEqual(rows[1], ['x,y', 'he said "hi"']);
});

test('parsePerformanceCSV parses records, computes rates, skips bad rows', () => {
  const { records, errors } = parsePerformanceCSV(CSV);
  assert.equal(records.length, 3);
  assert.equal(errors.length, 1);
  assert.equal(records[0].title, 'Shera, the Lion');
  assert.equal(records[2].title, 'He said "Jai Ho"');
  assert.equal(records[0].engagement, 6900);
  assert.ok(Math.abs(records[0].engagementRate - 0.069) < 1e-9);
});

test('missing columns produce a clear error', () => {
  const { records, errors } = parsePerformanceCSV('date,title\n2026-01-01,X');
  assert.equal(records.length, 0);
  assert.match(errors[0], /Missing columns/);
});

test('summarize totals, conversion and best video', () => {
  const { records } = parsePerformanceCSV(CSV);
  const s = summarize(records);
  assert.equal(s.views, 170000);
  assert.equal(s.follows, 650);
  assert.equal(s.bestVideo.title, 'Shera, the Lion');
  assert.deepEqual(s.platforms, ['Facebook', 'Instagram', 'YouTube']);
});

test('filterRecords by platform and date range', () => {
  const { records } = parsePerformanceCSV(CSV);
  assert.equal(filterRecords(records, { platform: 'Instagram' }).length, 1);
  assert.equal(filterRecords(records, { from: '2026-12-02', to: '2026-12-03' }).length, 2);
});

test('viewsByDate and engagementByPlatform aggregate correctly', () => {
  const { records } = parsePerformanceCSV(CSV);
  assert.equal(viewsByDate(records).length, 3);
  const byP = engagementByPlatform(records);
  assert.equal(byP[0].platform, 'YouTube'); // 1550/20000 = 7.75% highest
});

test('topVideos and insights derive from data only', () => {
  const { records } = parsePerformanceCSV(CSV);
  assert.equal(topVideos(records, 2)[1].platform, 'Facebook');
  const ins = insights(records);
  assert.ok(ins.bestDay.day);
  assert.equal(ins.shareLeaders[0].title, 'He said "Jai Ho"'); // 200/20000 = 1%
  assert.ok(ins.retentionLeaders.length >= 1);
});

test('formatNumber uses Indian units', () => {
  assert.equal(formatNumber(150000), '1.5 L');
  assert.equal(formatNumber(25000000), '2.5 Cr');
  assert.equal(formatNumber(950), '950');
});

test('markdownReport contains totals and top videos', () => {
  const { records } = parsePerformanceCSV(CSV);
  const md = markdownReport(records, { generatedOn: '2026-12-25' });
  assert.match(md, /Total views \| 1,70,000/);
  assert.match(md, /Shera, the Lion/);
  assert.match(md, /never left your browser/);
});

test('bundled sample.csv parses cleanly and is labelled SAMPLE', () => {
  const text = readFileSync(new URL('../data/sample.csv', import.meta.url), 'utf8');
  const { records, errors } = parsePerformanceCSV(text);
  assert.equal(errors.length, 0);
  assert.ok(records.length >= 30);
  assert.ok(records.every(r => r.title.startsWith('SAMPLE')));
});
