# Chrome Web Store Listing — TableSnap Local — Web Table to Excel & CSV

> Last Updated: 2026-12-03

## Store Listing

**Extension Name** [REQUIRED]
TableSnap Local — Web Table to Excel & CSV

**Short Description** [REQUIRED]
Extract any webpage table or product list into clean Excel (.xlsx), CSV, Google Sheets, Markdown, JSON, or SQL — 100% local.

**Detailed Description** [REQUIRED]
Turn any webpage table or repeating list into a clean spreadsheet in one click — without uploading your data to any external server.

TableSnap Local automatically detects tables and structured lists on the active webpage, highlights them visually as you hover, and lets you clean, filter, and export them straight to Excel or Google Sheets.

Key features:
One-click detection of standard webpage tables and modern interactive data grids on any website.
Instant copy formatted for Google Sheets and Microsoft Excel paste.
UTF-8 CSV export with full international character support so accented text opens cleanly in Excel.
Clean Markdown table export for documentation, GitHub, and Notion.
Interactive Studio to rename columns, exclude unwanted columns, and filter rows by keyword before exporting.
Optional Pro Lifetime upgrade unlocks real styled Microsoft Excel (.xlsx) workbook downloads, smart detection of repeating product cards and directory lists, automatic row deduplication, currency and number cleaning, multi-page merge queue to combine paginated tables into one sheet, and JSON or SQL INSERT export.

How to use:
1. Open any webpage containing a table, report, or repeating list.
2. Click the TableSnap Local toolbar icon (or press Alt+Shift+T) to scan the current page.
3. Hover any detected table to see it highlighted on the page, then click Copy for Sheets or Open in Studio.
4. Clean columns or filter rows if needed, then download your Excel, CSV, or Markdown file locally.

Privacy first:
Everything runs 100% locally in your browser with minimal permissions. No account or login is required, and no webpage content or exported data ever leaves your device. The only network request occurs if you voluntarily enter a Pro license key to verify your purchase.

Support & feedback:
Questions or feature requests? Contact tienthanh.phamm@gmail.com or visit https://khoaixinhgai.github.io/tablesnap-local/

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Extracts tables and structured lists from the currently active webpage into local spreadsheet formats such as Excel, CSV, and Markdown.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `extension/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-2-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/small-promo-440x280.png` |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Grants temporary access strictly to the currently active tab when the user clicks the extension icon, context menu, or Alt+Shift+T shortcut so the extension can detect and highlight tables on that page without requesting access to all websites. |
| `scripting` | permissions | Used exclusively when the user opens the extension or triggers extraction on the active tab to read visible table and list text and temporarily outline the hovered table on screen. |
| `storage` | permissions | Stores recent locally extracted datasets, the optional multi-page merge queue, user preferences, and optional Pro license status strictly in local browser storage on-device. |
| `contextMenus` | permissions | Adds a right-click page menu item ("Extract Tables with TableSnap Local") so users can launch extraction directly from any webpage. |
| `https://api.gumroad.com/*` | host_permissions | Used solely when a user voluntarily enters a purchased Pro license key to verify validity against Gumroad's public license verification endpoint. No webpage content or extracted tables are ever sent. |

## Privacy & Data Use

**Does the extension collect user data?** No

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
`https://khoaixinhgai.github.io/tablesnap-local/privacy.html`

## Developer Info

**Publisher Name**: Tien Thanh Pham (TableSnap Local)
**Contact Email**: tienthanh.phamm@gmail.com
**Homepage URL**: `https://khoaixinhgai.github.io/tablesnap-local/`

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-03 | Initial release: HTML/ARIA table & smart card list detection, interactive column/row cleaning studio, UTF-8 CSV, TSV, Markdown, real styled Excel (.xlsx), JSON, SQL, and multi-page merge queue. | Draft |
