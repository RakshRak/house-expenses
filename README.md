# 🏠 House Expenses

A private expense tracker for building a house: materials (cement, steel, sand…), labour, contractors and fees, with quantity × rate, vendor, construction stage and payment method.

- **App**: this repo, served free by GitHub Pages. It contains no data.
- **Data**: `data.json` in the private repo `house-expenses-data`. Only someone with a token for that repo can read it.

## First-time setup on a device

1. Create a fine-grained token: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token*
   - Expiration: your choice (you'll need to paste a new token when it expires)
   - Repository access: **Only select repositories** → `house-expenses-data`
   - Permissions → Repository permissions → **Contents: Read and write**
2. Open the site, paste the token, and tap **Unlock**. The token is saved only in that browser.

To revoke access, delete the token on GitHub or tap **Lock & forget token** in Settings.

## Features

- Add expenses with date, category, stage, vendor, quantity, unit, rate (amount auto-calculates), payment method, and note
- Filter by date, category, stage, vendor, and payment method, search the list, and export to CSV
- Summary: totals, monthly spend, totals by category, stage, and payment method, and material quantities with average rates
- Vendor totals
- Recurring monthly expenses (watchman, machinery rent, EMI)
- Edit lists, download a JSON backup, and restore from one
- Works offline. Changes sync when you're back online, and edits from two devices are merged.

## Develop locally

Built with React + Vite.

```sh
npm install
npm run dev      # http://localhost:5173 with live reload
npm run build    # production build into dist/
```

Pushing to `main` builds and deploys the site automatically (`.github/workflows/deploy.yml`).

- `src/components/`: one file per screen (Home, AddExpense, Expenses, Summary, Vendors, Recurring, Settings)
- `src/styles.css`: all styling. Colours and fonts are CSS variables at the top.
- `src/lib/store.js`: data and GitHub sync. `src/lib/github.js` is the GitHub API client.

## Troubleshooting

- **404 errors in the console / "Can't open RakshRak/house-expenses-data"**: the token can't see the data repo. Create a new fine-grained token with *Only select repositories → house-expenses-data* and *Contents: Read and write*, then lock (More → Settings) and unlock with it.
