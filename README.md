# Panaderya POS

A point of sale for a small Filipino bakery. It runs on a phone, works without
internet, and tracks the things a neighborhood bakery actually deals with: cash,
GCash, **utang** (store credit), unsold bread and daily income.

**Try it:** follow [Run it](#run-it), then tap "Try a sample bakery".

<img src="docs/sell.png" width="300" alt="Sell screen. Each bread is a tile that empties as pieces are sold.">

## What it does

- **Sell.** Tap breads to build a sale. The yellow in each tile is a tray that empties as stock goes down. Pay by cash (with change), GCash or utang.
- **Utang.** Every customer has a limit, a running balance and a full history. Part payments are fine.
- **Stock.** Add baked batches and record unsold or spoiled bread.
- **Reports.** Profit by day, week and month, cash and GCash in, GCash out, and best sellers.
- **Backup.** Save all records to a file and restore them on another phone.

## How it works

The app stores a list of events (a sale, a payment, a baked batch) and nothing
else. Stock and balances are never saved. They are worked out by replaying the
list in [`src/ledger.js`](src/ledger.js).

```
tap "Save sale" -> validate(events, sale) -> add to IndexedDB -> fold(events) -> redraw
```

| Decision | Why |
| --- | --- |
| Events are only added, never edited | A balance can always be explained line by line when a customer asks. Mistakes are cancelled with a `void` event, so nothing disappears. |
| Voids are checked by replaying history without the record | One rule catches every bad case, such as voiding a batch whose bread is already sold, or an utang that is already paid. |
| Money is whole centavos | `0.1 + 0.2` is not `0.3` in JavaScript. |
| Price and cost are copied into each sale | Changing a price today does not change last month's profit. |
| No framework, no build step | The whole app is a few small files that a browser runs as they are. |

| File | Job |
| --- | --- |
| `src/ledger.js` | The rules: replaying events and checking new ones |
| `src/reports.js` | Periods and totals |
| `src/money.js` | Reading and showing peso amounts |
| `src/store.js` | Saving to IndexedDB |
| `src/backup.js` | Backup files and checking them before restoring |
| `src/art.js` | Bread drawings and icons |
| `src/views/` | The four screens |
| `sw.js` | Lets the app open offline |

## Run it

Needs Node 22 for the tests and Python 3 for the local server. There is nothing to install.

```
npm start    # then open http://localhost:8080
npm test
```

## Limits

- Records stay on one device. Two phones do not sync, so use backups to move data.
- There is no login. Anyone who can open the phone can open the app.
- Replaying the whole list gets slower as it grows. A shop with years of records would need saved snapshots.

## Credits

Typefaces: [Gabarito](https://github.com/naipefoundry/gabarito) and [Archivo](https://github.com/Omnibus-Type/Archivo), both under the SIL Open Font License (see `fonts/`).
