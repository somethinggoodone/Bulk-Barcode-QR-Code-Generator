import bwipjs from '@bwip-js/browser';
import type { Record as AirtableRecord, Table } from '@airtable/blocks/base/models';
import { BarcodeOptions, DEFAULT_OPTIONS } from './types';
import { symdesc } from './symdesc';

export const DEFAULT_BWIP_SCALE = 2;

export const SQUARISH_2D_BARCODES = new Set([
  'qrcode',
  'microqrcode',
  'swissqrcode',
  'rectangularmicroqrcode',
  'gs1qrcode',
  'gs1dlqrcode',
  'hibcqrcode',
  'datamatrix',
  'datamatrixrectangular',
  'datamatrixrectangularextension',
  'gs1datamatrix',
  'gs1datamatrixrectangular',
  'gs1dldatamatrix',
  'hibcdatamatrix',
  'hibcdatamatrixrectangular',
  'azteccode',
  'azteccodecompact',
  'aztecrune',
  'hibcazteccode',
  'maxicode',
  'codeone',
  'hanxin',
  'dotcode',
  'gs1dotcode',
  'ultracode',
  'mailmark',
]);

export function isSquarishBarcode(bcid?: string | null): boolean {
  if (!bcid) return false;
  const id = String(bcid).toLowerCase().trim();
  return (
    SQUARISH_2D_BARCODES.has(id) ||
    id.includes('qr') ||
    id.includes('datamatrix') ||
    id.includes('aztec') ||
    id.includes('maxicode') ||
    id.includes('codeone') ||
    id.includes('hanxin')
  );
}

export const cleanHex = (value: string) => String(value || '').replace(/^#/, '');

export function parseRawBarcodeOptions(rawOptions = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  rawOptions
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .forEach((part) => {
      const eq = part.indexOf('=');
      if (eq < 0) result[part] = true;
      else result[part.slice(0, eq)] = part.slice(eq + 1);
    });
  return result;
}

export function normalizeEanUpcText(bcid: string, text: string): string {
  if (typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (trimmed.includes('{')) return text;

  const lower = String(bcid).toLowerCase();
  const isEanUpc =
    lower.startsWith('ean') ||
    lower.startsWith('upc') ||
    lower === 'isbn' ||
    lower === 'ismn' ||
    lower === 'issn';
  if (!isEanUpc) return text;

  const plusMatch = trimmed.match(/^(.*?)\+(.*)$/);
  if (plusMatch) {
    let mainPart = plusMatch[1].trim();
    const rawAddon = plusMatch[2].trim();
    if (lower === 'ean13' || lower === 'ean8' || lower === 'upca' || lower === 'upce') {
      mainPart = mainPart.replace(/[\s+]+/g, '');
    }
    const isAddonValid = /^\d{2}$/.test(rawAddon) || /^\d{5}$/.test(rawAddon);
    return isAddonValid ? `${mainPart} ${rawAddon}` : mainPart;
  }

  if (lower === 'ean13' || lower === 'ean8' || lower === 'upca' || lower === 'upce') {
    const spaceMatch = trimmed.match(/^(.*?)\s+([^\s]+)$/);
    if (spaceMatch) {
      const rawMain = spaceMatch[1].replace(/[\s+]+/g, '');
      const rawAddon = spaceMatch[2].trim();
      const isAddonValid = /^\d{2}$/.test(rawAddon) || /^\d{5}$/.test(rawAddon);
      const reqDigits =
        lower === 'ean13'
          ? [12, 13]
          : lower === 'ean8'
          ? [7, 8]
          : lower === 'upca'
          ? [11, 12]
          : [6, 7, 8];
      if (reqDigits.includes(rawMain.length)) {
        return isAddonValid ? `${rawMain} ${rawAddon}` : rawMain;
      }
    }
    return trimmed.replace(/[\s+]+/g, '');
  }

  return trimmed;
}

export type BwipRenderOptions = Parameters<typeof bwipjs.toCanvas>[1];

export function buildBwipOptions(
  rawOptions: Partial<BarcodeOptions>,
  resolvedText: string
): BwipRenderOptions {
  const bcid = String(rawOptions.bcid || 'code128');
  const text = normalizeEanUpcText(bcid, resolvedText);

  const clean: Record<string, unknown> = {
    bcid,
    text,
    scale: Number(rawOptions.scale) > 0 ? Number(rawOptions.scale) : DEFAULT_BWIP_SCALE,
  };

  if (rawOptions.rotate && rawOptions.rotate !== 'N') {
    clean.rotate = rawOptions.rotate;
  }
  if (rawOptions.height !== undefined && rawOptions.height !== null && rawOptions.height !== '') {
    const h = Number(rawOptions.height);
    if (Number.isFinite(h) && h > 0) clean.height = h;
  }
  if (rawOptions.width !== undefined && rawOptions.width !== null && rawOptions.width !== '') {
    const w = Number(rawOptions.width);
    if (Number.isFinite(w) && w > 0) clean.width = w;
  }

  if (rawOptions.includetext) clean.includetext = true;

  const effectiveMainFont = rawOptions.textfont || rawOptions.text1font;
  if (effectiveMainFont && String(effectiveMainFont).trim() !== '') {
    clean.textfont = String(effectiveMainFont).trim();
  }
  if (rawOptions.textsize && Number(rawOptions.textsize) > 0) {
    clean.textsize = Number(rawOptions.textsize);
  }

  if (rawOptions.barcolor) {
    const hex = cleanHex(rawOptions.barcolor);
    if (hex) clean.barcolor = hex;
  }
  if (rawOptions.backgroundcolor) {
    const hex = cleanHex(rawOptions.backgroundcolor);
    if (hex) clean.backgroundcolor = hex;
  }

  if (rawOptions.showborder) {
    clean.showborder = true;
    clean.borderwidth = Number(rawOptions.borderwidth) > 0 ? Number(rawOptions.borderwidth) : 1;
    if (rawOptions.bordercolor) {
      const hex = cleanHex(rawOptions.bordercolor);
      if (hex) clean.bordercolor = hex;
    }
  }

  if (rawOptions.showbearer) {
    clean.showbearer = true;
    const bw =
      Number(rawOptions.bearerwidth || rawOptions.borderwidth) > 0
        ? Number(rawOptions.bearerwidth || rawOptions.borderwidth)
        : 1;
    clean.borderwidth = bw;
    clean.bearerwidth = bw;
    if (rawOptions.bordercolor) {
      const hex = cleanHex(rawOptions.bordercolor);
      if (hex) clean.bordercolor = hex;
    }
  }

  if (rawOptions.includecheck === true) clean.includecheck = true;
  if (rawOptions.includecheckintext === true) clean.includecheckintext = true;
  if (rawOptions.parse === true) clean.parse = true;
  if (rawOptions.parsefnc === true) clean.parsefnc = true;

  if (rawOptions.guardwhitespace === true) {
    clean.guardwhitespace = true;
    if (rawOptions.guardwidth && Number(rawOptions.guardwidth) > 0)
      clean.guardwidth = Number(rawOptions.guardwidth);
    if (rawOptions.guardheight && Number(rawOptions.guardheight) > 0)
      clean.guardheight = Number(rawOptions.guardheight);
    if (rawOptions.guarddescent && Number(rawOptions.guarddescent) > 0)
      clean.guarddescent = Number(rawOptions.guarddescent);
  }

  if (rawOptions.addongap && Number(rawOptions.addongap) > 0)
    clean.addongap = Number(rawOptions.addongap);
  if (rawOptions.addontextfont && String(rawOptions.addontextfont).trim() !== '')
    clean.addontextfont = String(rawOptions.addontextfont).trim();
  if (rawOptions.addontextsize && Number(rawOptions.addontextsize) > 0)
    clean.addontextsize = Number(rawOptions.addontextsize);
  if (rawOptions.addondescent && Number(rawOptions.addondescent) > 0)
    clean.addondescent = Number(rawOptions.addondescent);

  for (let i = 1; i <= 9; i++) {
    const pfx = `text${i}` as keyof BarcodeOptions;
    const content = rawOptions[pfx];
    if (content && String(content).trim() !== '') {
      clean[pfx] = String(content).trim();
    }
    const attrs = ['font', 'size', 'gaps', 'subspace', 'split', 'linegaps', 'xalign', 'yalign', 'direction', 'xoffset', 'yoffset'];
    for (const attr of attrs) {
      const k = `${pfx}${attr}` as keyof BarcodeOptions;
      const val = rawOptions[k];
      if (val !== '' && val !== null && val !== undefined && val !== 0) {
        clean[k] = val;
      }
    }
    const colorKey = `${pfx}color` as keyof BarcodeOptions;
    const color = rawOptions[colorKey];
    if (color) {
      const hex = cleanHex(String(color));
      if (hex.toUpperCase() !== '000000' && hex !== '') clean[colorKey] = hex;
    }
  }

  clean.paddingtop = Number.isFinite(Number(rawOptions.paddingtop)) ? Number(rawOptions.paddingtop) : 6;
  clean.paddingleft = Number.isFinite(Number(rawOptions.paddingleft)) ? Number(rawOptions.paddingleft) : 10;
  clean.paddingright = Number.isFinite(Number(rawOptions.paddingright)) ? Number(rawOptions.paddingright) : 10;
  clean.paddingbottom = Number.isFinite(Number(rawOptions.paddingbottom)) ? Number(rawOptions.paddingbottom) : 6;

  if (rawOptions.inkspread) clean.inkspread = Number(rawOptions.inkspread);
  if (rawOptions.dotty === true) clean.dotty = true;
  if (rawOptions.gridfit === true) clean.gridfit = true;

  if (rawOptions.rawOptions && String(rawOptions.rawOptions).trim() !== '') {
    const rawParsed = parseRawBarcodeOptions(String(rawOptions.rawOptions));
    delete rawParsed.guardwhitespace;
    delete rawParsed.includetext;
    Object.assign(clean, rawParsed);
  }

  return clean as unknown as BwipRenderOptions;
}

/**
 * Resolves `{Field Name}` or `{{Field Name}}` tokens against an Airtable Record.
 */
export function resolveAirtablePattern(
  pattern: string,
  record: AirtableRecord | null,
  table: Table,
  rowIndex = 1
): string {
  if (!pattern || typeof pattern !== 'string') return '';

  const replaceToken = (_match: string, rawKey: string): string => {
    const key = rawKey.trim();
    const lower = key.toLowerCase();

    if (lower === 'record id' || lower === 'record_id') {
      return record?.id || 'recSample0001';
    }
    if (lower === 'table name' || lower === 'table_name') {
      return table.name;
    }
    if (lower === 'row number' || lower === 'row_number') {
      return String(rowIndex);
    }
    if (lower === 'created date' || lower === 'created_date') {
      return new Date().toISOString().slice(0, 10);
    }
    if (lower === 'iso timestamp' || lower === 'timestamp') {
      return new Date().toISOString();
    }

    if (!record) return '';
    const field = table.fields.find((f) => f.name.toLowerCase() === lower);
    if (!field) return '';
    return record.getCellValueAsString(field) || '';
  };

  return pattern
    .replace(/\{\{\s*([^{}]+?)\s*\}\}/g, replaceToken)
    .replace(/\{\s*([^{}]+?)\s*\}/g, replaceToken);
}

/**
 * Renders a PNG Blob + DataURL client-side for direct upload via `table.uploadAttachmentBlobsToRecordAsync`.
 */
export async function renderBarcodePngBlob(
  rawOptions: Partial<BarcodeOptions>,
  record: AirtableRecord,
  table: Table,
  rowIndex = 1
): Promise<{ blob: Blob; dataUrl: string; encodedValue: string; filename: string }> {
  const optionsCopy: Partial<BarcodeOptions> = { ...DEFAULT_OPTIONS, ...rawOptions };
  const isSquarish = isSquarishBarcode(optionsCopy.bcid);
  if (isSquarish && (!optionsCopy.text1 || !String(optionsCopy.text1).trim())) {
    optionsCopy.includetext = false;
  }

  for (let i = 1; i <= 9; i++) {
    const k = `text${i}` as keyof BarcodeOptions;
    const v = optionsCopy[k];
    if (typeof v === 'string' && v.includes('{')) {
      (optionsCopy as Record<string, unknown>)[k] = resolveAirtablePattern(
        v,
        record,
        table,
        rowIndex
      );
    }
  }

  const encodedValue = resolveAirtablePattern(
    String(optionsCopy.text || ''),
    record,
    table,
    rowIndex
  ).trim();

  if (!encodedValue) {
    throw new Error(
      `Pattern "${optionsCopy.text}" evaluated to an empty string for record ${record.id}`
    );
  }

  const bwipOpts = buildBwipOptions(optionsCopy, encodedValue);
  const canvas = document.createElement('canvas');
  bwipjs.toCanvas(canvas, bwipOpts);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode canvas PNG blob.'));
    }, 'image/png');
  });

  const safeSlug = encodedValue.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60) || record.id;
  const filename = `${safeSlug}_${optionsCopy.bcid || 'barcode'}.png`;

  return { blob, dataUrl, encodedValue, filename };
}

export function getSampleFallbackText(bcid: string): string {
  return symdesc[bcid]?.text || 'SKU-10492-A';
}
