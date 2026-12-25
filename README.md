![CreatorMetrics](assets/banner.svg)

# CreatorMetrics

**Hindi:** CreatorMetrics ek free, open-source analytics dashboard hai jo poori tarah aapke browser me chalta hai. Apne videos ka CSV import karo — total views, engagement rate, best video, follower conversion, charts aur insights turant milenge. **Aapka data kabhi browser se bahar nahi jaata** — koi server nahi, koi account nahi, koi tracking nahi.

**English:** CreatorMetrics is a free, open-source analytics dashboard that runs entirely in your browser. Import a CSV of your video performance and instantly see totals, engagement, charts and data-driven insights. **Your data never leaves your browser** — no server, no account, no tracking.

## Features

- 📥 CSV import (file ya paste) — format: [docs/CSV-FORMAT.md](docs/CSV-FORMAT.md)
- 🧪 Sample data included, clearly labelled **SAMPLE** (not real numbers)
- 📊 Dashboard cards: total views, avg engagement rate, best video, follower conversion
- 📈 Inline SVG charts: views over time, engagement by platform, top 10 videos
- 🔍 Filters: platform + date range
- 💡 Insights from your data only: best posting day/hour, share-rate leaders, retention proxy (saves+shares per view)
- 📝 Export a Markdown summary report
- 💾 localStorage persistence — refresh ke baad bhi data rehta hai
- 🌐 Hindi + English UI toggle
- 🔒 100% offline-capable static app, zero dependencies, no CDN

## Run it

```bash
git clone https://github.com/bhavishyarajputt83-web/creatormetrics.git
cd creatormetrics
npm run serve   # http://localhost:8000
npm test        # unit tests (Node >= 18)
```

Or deploy the folder as-is on GitHub Pages — no build step.

> Note: opening `index.html` via `file://` blocks loading the sample CSV (browser fetch restriction). Use `npm run serve` or GitHub Pages. Importing your own CSV by file/paste works either way.

## Privacy

Sab calculation client-side hoti hai. Imported CSV sirf aapke browser ke localStorage me rehta hai, "Data saaf karo / Clear data" se kabhi bhi delete kar sakte hain. No analytics, no cookies, no network calls in the app code.

## Contributing

Issues aur pull requests welcome hain — [CONTRIBUTING.md](CONTRIBUTING.md) padhein. Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md).

## License

MIT © Bhavishya Rajput — [LICENSE](LICENSE)
