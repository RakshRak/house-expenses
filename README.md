# 🏠 House Ledger

A private expense tracker for building a house: materials (cement, steel, sand…), labour, contractors and fees, with quantity × rate, vendor, construction stage and payment method.

**Live:** https://rakshrak.github.io/house-expenses/

## How it works

- **App**: this repo, a React app deployed free to GitHub Pages by GitHub Actions. It contains no data and no secrets.
- **Data**: a single `data.json` in the private repo `house-expenses-data`. The app reads and writes it with the GitHub API.
- **Access**: a fine-grained token that can only read and write `house-expenses-data`. It is pasted once per device and stored only in that browser. Without it, the site shows only the unlock screen.

## First-time setup on a device

1. Create a fine-grained token: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token* ([direct link](https://github.com/settings/personal-access-tokens/new))
   - Repository access: **Only select repositories** → `house-expenses-data`
   - Permissions → Repository permissions → **Contents: Read and write**
2. Open the site, paste the token, and click **Unlock**.

To revoke access, delete the token on GitHub or use **Settings → Lock this device**. The login is stored per address, so `localhost` and the live site each need the token once. Both use the same data.

## Features

**Recording expenses**
- Amount, category (with icons), quantity × rate (fills in the amount), unit, vendor, construction stage, date, payment method, and note
- Quick-add tiles for your most-used categories, Today/Yesterday shortcuts, and it remembers your last stage and payment method
- **Save & add another** keeps the date, stage, vendor and payment method for entering several items from one bill
- Click any expense to edit it. Deleting has **Undo**.
- Recurring monthly expenses (watchman, machinery rent, EMI) are added automatically

**Finding things**
- Search, quick periods (This month / Last month / This year), and filters by date, category, stage, vendor and payment method
- CSV export of the filtered list (opens in Excel or Google Sheets)
- Vendor totals with each vendor's payment history

**Insights**
- Period filter with change vs the previous period
- Plain-language highlights: largest cost, busiest month, cash share, price changes, top vendor, current stage
- Total invested over time, monthly spend stacked by top categories, category breakdown, and payment mix
- Construction stages with cost, date span and item count
- Material prices: quantity bought, average and latest rate, price range, and a trend line

**Everywhere**
- Laptop layout with a sidebar, phone layout with bottom navigation
- Light, dark, or match-device theme
- Installable on a phone's home screen and opens offline. Changes sync when you're back online, and edits from two devices are merged.
- Shortcuts on a laptop: **N** for a new expense, **/** to search
- Backup to JSON and restore, and editable lists of categories, stages, units, payment methods and vendors

## Develop locally

Requires Node 20+.

```sh
npm install
npm run dev      # http://localhost:5173 with live reload
npm run build    # production build into dist/
```

Pushing to `main` builds and deploys the site automatically (`.github/workflows/deploy.yml`).

| Path | What's there |
|---|---|
| `src/App.jsx` | Layout (sidebar, bottom nav), routing, unlock flow, toasts, shortcuts |
| `src/components/` | One file per screen: Home, AddExpense, Expenses, Summary (Insights), Vendors, Recurring, Settings, More, Unlock |
| `src/styles.css` | All styling. Colours, fonts and chart colours are CSS variables at the top. |
| `src/lib/store.js` | Data, offline cache, and GitHub sync with conflict merging |
| `src/lib/github.js` | GitHub Contents API client |
| `src/lib/recurring.js` | Generates monthly entries from recurring templates |
| `src/lib/format.js` | ₹ / lakh / crore formatting and date helpers |
| `public/` | Icons, web app manifest, service worker |

## Troubleshooting

- **"Can't open RakshRak/house-expenses-data" or 404 errors**: the token can't see the data repo. Create a new fine-grained token with *Only select repositories → house-expenses-data* and *Contents: Read and write*, then lock (Settings) and unlock with it.
- **Still seeing an old version**: hard-refresh (Cmd+Shift+R), or close and reopen the installed app.
- **"Not synced" badge**: click it to retry. Changes are kept on the device until they sync.
