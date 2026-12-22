# Panaderya POS

A point of sale for a small Filipino bakery. It runs on a phone, saves records
online, and tracks the things a neighborhood bakery actually deals with: cash,
GCash, **utang** (store credit), unsold bread and daily income.

**Try it:** https://franks1-byte.github.io/panaderya-pos/ (tap "Try a sample bakery", no account needed)

<img src="docs/sell.png" width="800" alt="Sell screen with the bread list and the current sale.">

## What it does

- **Sell.** Tap breads to build a sale. Stock goes down as you add. Charge retail or wholesale prices, change the wholesale price for one sale, paid by cash (with change), GCash or utang.
- **Utang.** Every customer has a limit, a running balance, the date of each utang and a full history. Part payments are fine.
- **Breads.** Add baked batches and record unsold or spoiled bread.
- **Stock.** Ingredients in groups, with how much is left and the price of each.
- **QR code.** Add your own GCash QR code once. It shows whenever a customer pays a sale or utang by GCash.
- **Reports.** Profit (sales minus ingredients and expenses) by day, week and month, cash and GCash in, GCash out, and best sellers.
- **Accounts.** Sign in on any phone to open the same bakery.
- **Backup.** Save all records to a file and restore them later.

## How it works

The app stores a list of events (a sale, a payment, a baked batch) and nothing
else. Stock and balances are never saved. They are worked out by replaying the
list in [`src/ledger.js`](src/ledger.js).

```
tap "Save sale" -> validate(events, sale) -> append_event() in Supabase -> fold(events) -> redraw
```

| Decision | Why |
| --- | --- |
| Events are only added, never edited | A balance can always be explained line by line when a customer asks. Mistakes are cancelled with a `void` event, so nothing disappears. |
| Voids are checked by replaying history without the record | One rule catches every bad case, such as voiding a batch whose bread is already sold, or an utang that is already paid. |
| The database refuses an event from a phone that is behind | Two phones could otherwise both sell the last bread. The late phone loads the newer events, checks the sale again, and only then saves it. |
| Row level security on every row | The key in the app is public, so the database itself makes sure an owner reaches only their own records. |
| Money is whole centavos | `0.1 + 0.2` is not `0.3` in JavaScript. |
| The price is copied into each sale | Changing a price today does not change last month's profit. |
| No framework, no build step | The whole app is a few small files that a browser runs as they are. |

| File | Job |
| --- | --- |
| `src/ledger.js` | The rules: replaying events and checking new ones |
| `src/reports.js` | Periods and totals |
| `src/money.js` | Reading and showing peso amounts |
| `src/store.js` | Loading from and saving to Supabase |
| `src/account.js` | Signing in and out |
| `src/qr.js`, `src/qrph.js` | Reading, checking and drawing the owner's QR code |
| `supabase/migrations/` | The table, access rules and functions |
| `src/backup.js` | Backup files and checking them before restoring |
| `src/icons.js` | Menu icons |
| `src/views/` | The four screens |
| `sw.js` | Lets the app be installed and open fast |

## Run it

Needs Node 22 for the tests and Python 3 for the local server. There is nothing to install.

```
npm start    # then open http://localhost:8080
npm test
```

To use your own database, create a Supabase project, run the file in
`supabase/migrations/`, and put the project's URL and publishable key in
`src/config.js`.

## Limits

- Saving needs internet.
- One account is one bakery. Staff share the same sign-in, so records do not show who made a sale.
- The app shows a GCash QR code but cannot see whether the money arrived. Check GCash before handing over the bread.
- Replaying the whole list gets slower as it grows. A shop with years of records would need saved snapshots.

## Credits

Libraries, copied into `vendor/`: [supabase-js](https://github.com/supabase/supabase-js) (MIT), [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).

Typeface: [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), SIL Open Font License (`fonts/OFL.txt`).
