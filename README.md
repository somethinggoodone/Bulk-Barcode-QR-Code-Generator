# Bulk Barcode & QR Code Generator

An Airtable Custom Extension to design barcodes and QR codes (60+ symbologies via `bwip-js`), batch-process rows directly into Airtable Attachment fields, print label sheets, and configure automatic triggers.

## Project Structure

- `block.json` — Airtable Extension manifest pointing to `./frontend/index.tsx`
- `frontend/` — React + TypeScript Airtable Extension (`@airtable/blocks`)
  - `frontend/index.tsx` — Entry point (`initializeBlock`), table/view selectors, `globalConfig` state, and live trigger watcher
  - `frontend/components/BarcodeDesigner.tsx` — Live barcode/QR designer with Airtable `{Field}` tokens, colors, borders, T1–T9 text slots, and preset saving
  - `frontend/components/BatchRunner.tsx` — Bulk row processor uploading PNG blobs directly to Airtable Attachment fields plus printable label sheets
  - `frontend/components/TriggerManager.tsx` — Automatic trigger rule builder, rule tester, execution log, and Airtable Automation script snippet
- `automation/barcodeTriggerScript.ts` — Headless Airtable Automation **Run a script** action for background execution

## Remix from GitHub (Airtable)

1. Push this repository to GitHub.
2. In your Airtable base, open **Extensions** → **Add an extension** → **Build a custom extension** → **Remix from GitHub** and link your repository.
3. Or run locally with the Airtable Blocks CLI:

```bash
npm install
npx block run
```

To release to your Airtable base:

```bash
npx block release
```

## Type Check

```bash
npm run lint
```
