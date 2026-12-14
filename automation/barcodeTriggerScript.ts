/**
 * Bulk Barcode & QR Code Generator — Airtable Automation "Run a script"
 *
 * Trigger this script automatically from Airtable Automations:
 *  - When a record is created
 *  - When a record matches conditions (e.g. Status = "Ready")
 *  - When a record enters a view
 *  - When a record is updated (e.g. SKU / Lot field changes)
 *
 * Input variables in the Airtable Automation script editor:
 *  - recordId: Trigger record ID
 *  - tableName: Name of the target table
 *  - sourceValue: Field value or composed barcode string
 *  - symbology: bwip-js format ID (e.g. "code128", "qrcode", "ean13")
 *  - attachmentField: Target Attachment field name (e.g. "Barcode Image")
 *  - barcodeApiUrl: Optional HTTPS PNG renderer URL
 */

const config = input.config();

const recordId = String(config.recordId || '').trim();
const tableName = String(config.tableName || '').trim();
const sourceValue = String(config.sourceValue || '').trim();
const symbology = String(config.symbology || 'code128').trim();
const attachmentField = String(config.attachmentField || 'Barcode Image').trim();
const barcodeApiUrl = String(
  config.barcodeApiUrl || 'https://bwipjs-api.metafloor.com/'
).trim();

if (!recordId || !tableName || !sourceValue) {
  console.log('Skipped: recordId, tableName, or sourceValue is empty.');
  output.set('status', 'skipped');
} else {
  const table = base.getTable(tableName);

  const params = new URLSearchParams({
    bcid: symbology,
    text: sourceValue,
    scale: '2',
    includetext: symbology === 'qrcode' ? 'false' : 'true',
  });

  const barcodeImageUrl = `${barcodeApiUrl.replace(/\/+$/, '')}/?${params.toString()}`;
  const safeFilename = `${sourceValue.replace(/[^a-z0-9-_]+/gi, '_')}.png`;

  await table.updateRecordAsync(recordId, {
    [attachmentField]: [
      {
        url: barcodeImageUrl,
        filename: safeFilename,
      },
    ],
  });

  output.set('status', 'generated');
  output.set('encodedValue', sourceValue);
  output.set('barcodeUrl', barcodeImageUrl);
}
