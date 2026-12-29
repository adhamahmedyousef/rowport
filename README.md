# Rowport

A Manifest V3 Chrome extension for turning tables and links on multiple pages into a single Excel workbook. Select a source, choose the columns you need, review duplicates and download the matching rows.

[Try the demo](https://adhamahmedyousef.github.io/rowport/) · [Download the extension](https://github.com/adhamahmedyousef/rowport/raw/refs/heads/main/preview/Rowport-0.2.0.zip) · [Example workbook](preview/Store-orders.xlsx)

![Order Desk test rows in Rowport](preview/demo.png)

## Try it

The web demo runs on a three-page sample of 29 AURÉLLE test orders. Click **Collect pages**, search for **207**, and export the filtered workbook. The $165 order has a $25 refund and $140 net. The demo uses bundled sample data and cannot access your browser tabs.

## Install in Chrome

1. Unzip the extension package above or clone this repository.
2. Open `chrome://extensions` and enable Developer mode.
3. Choose **Load unpacked** and select the folder containing manifest.json. In the repository, this is `extension/`.
4. Open an authorized source page and click Rowport in the extensions menu. Select a table or the links list in the new tab.
5. When supported pagination is detected, keep the original tab open, set a total page limit and click **Collect pages**. Stop retains completed pages. You can continue up to 20 pages including the first.
6. Select columns, filter and sort. **Remove duplicates** compares the selected columns exactly. Export includes every matching row across preview pages.

## What gets collected

The initial capture reads rendered HTML tables, ARIA grids and HTTP(S) links in the main document. Standard next links fetch same-origin HTML without navigating away. The parser reads markup on those pages without executing their scripts. It cannot reproduce all CSS visibility rules. Compatible DataTables Next buttons advance the actual table in the original tab. Reloading the preview returns to the initial capture.

Cross-origin pagination, redirects, frames, infinite scrolling, images, virtualized lists and arbitrary JavaScript pagers are outside this version. Repeated pages and incompatible headers stop collection. Very large pages can hit the limits of 24 tables, 120 columns, 10,000 rows per source or the text and memory budgets. Review notices before exporting.

## Privacy and files

No analytics or external processing service. The extension uses activeTab, scripting and storage, with no permanent host grants. Extra page requests go to the source site. Chrome session storage holds the initial snapshot while the preview is open. Additional pages stay in the preview's memory. Downloads and clipboard contents remain under your control. Inspect URLs for sensitive query strings before sharing.

Excel files include a frozen header and filters. Formula-like text stays text. Plain decimals can export as numbers. Formatted prices, dates, long identifiers and codes with leading zeros stay text.

## Verification

The browser suite uses a temporary copy with test-only host permissions to invoke the toolbar handler in isolated Chromium. No test host grants ship in the ZIP. The suite checks pagination cycles, stopping, schema changes, cross-site rejection, row spans, ARIA grids, duplicate removal, clipboard formatting with a mock clipboard, and downloads. An independent openpyxl check compares all 290 sample cells.

Run from this directory with Python 3, openpyxl, Node.js and Playwright installed. Use `npx playwright install chromium` or set `ROWPORT_CHROME` to a Chromium executable supporting unpacked extensions.

```sh
python tests/fixture.py
node tests/check.cjs
python tests/verify.py
```

Set `LIVE=1` for the optional public-site tests. Three-page checks on [Scrape This Site](https://www.scrapethissite.com/pages/forms/) returned 75 hockey records, [DataTables](https://datatables.net/examples/basic_init/zero_configuration.html) returned 30 records, and [Books to Scrape](https://books.toscrape.com/) returned 284 links including navigation and 60 distinct product URLs. Sites can change. Test exports from these sites are excluded from the repository.

DM Sans is included with its license under extension/assets.
