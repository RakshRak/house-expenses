# Changelog

A summary of how House Ledger was built.

## 2026-11-30: Richer insights and UI polish

- **Insights** rebuilt:
  - Period filter (All time, This year, 6 months, 3 months, This month) with change vs the previous period
  - Plain-language highlights
  - Running total of money invested over time
  - Monthly spend stacked by the top 4 categories plus "Other"
  - Payment mix bar
  - Construction stage timeline
  - Material price tracking: average, latest, range and a trend line
- **Chart colours**: a categorical palette (green, slate, terracotta, violet, neutral "Other") tested for colour-blind separation and contrast in both themes. Colours follow each category's all-time rank, so they don't change when the period changes.
- **Theme switch**: Light, Dark or Match device, in the sidebar and in Settings.
- **Home**: the hero card shows the last six months as small bars.
- **Add expense**: "Save & add another" keeps the date, stage, vendor and payment method.
- **Laptop shortcuts**: **N** for a new expense, **/** to search.

## 2026-11-19: React rewrite with a refined design

- Rebuilt with **React + Vite**, **Recharts** for charts, and **Lucide** line icons. The `data.json` format and sync logic are unchanged, so existing data carries over.
- **Design**: warm ivory and ink palette with a deep green accent and gold highlights, serif display type (Fraunces) with Inter for text, and light and dark themes.
- **Layout**: a sidebar on laptops; on phones, bottom navigation with a floating ＋ button.
- **Editing**: click any expense to edit it. Edit and delete buttons appear on hover, and deleting has undo. The edit form has its own Delete button.
- **Settings**: lists are editable as tags you add or remove.
- **Hosting**: GitHub Pages now deploys through GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main`. Charts load only when Insights is opened, which keeps the app fast to start.

## 2026-11-19: Mobile-friendly redesign (vanilla JS)

- Bottom navigation, home dashboard, category tiles, payment buttons, quick period filters, tap-to-expand rows, undo delete, and vendor search.
- Installable as a phone app: manifest, icons and an offline service worker.
- **Fix**: when the token couldn't see the data repo, the app had treated it as "no data yet" and retried every 1.5 s. It now shows a clear error and stops retrying refused saves.

## 2026-11-19: First version

- Plain HTML/CSS/JS app hosted free on GitHub Pages (`RakshRak/house-expenses`, public, no data).
- Data stored as `data.json` in the private repo `RakshRak/house-expenses-data` and accessed with a fine-grained token kept only in the browser.
- **Construction defaults**: categories (cement, steel, sand, aggregate, bricks, labour, contractor, and more), stages (planning through finishing), units (bags, tonne, cft, load, and more), and Indian payment methods (UPI, cash, cards, bank transfer, cheque).
- **Features**: quantity × rate amounts, vendors, stages, filters, search, CSV export, charts, material quantity totals, recurring monthly expenses, editable lists, and JSON backup and restore.
- **Sync**: offline cache, conflict merging when two devices save at once (newest edit wins, deletions are kept), and ₹ amounts formatted in lakh and crore.
