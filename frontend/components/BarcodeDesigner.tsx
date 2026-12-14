import React, { useState, useEffect, useRef, useMemo } from 'react';
import bwipjs from '@bwip-js/browser';
import type { Table, Record as AirtableRecord } from '@airtable/blocks/base/models';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Download,
  Play,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  AlertTriangle,
  QrCode,
  Barcode as BarcodeIcon,
} from 'lucide-react';
import { BarcodeOptions, BarcodePreset, DEFAULT_OPTIONS } from '../types';
import { symdesc, POPULAR_SYMBOLOGIES } from '../symdesc';
import {
  buildBwipOptions,
  getSampleFallbackText,
  isSquarishBarcode,
  resolveAirtablePattern,
} from '../barcodeEngine';
import {
  FONT_OPTIONS_LIST,
  loadCdnFont,
  isFontLoaded,
  isBuiltInFont,
  DEFAULT_FALLBACK_FONT,
} from '../fonts';
import { FieldTokenInserter } from './FieldTokenInserter';

interface BarcodeDesignerProps {
  table: Table;
  records: AirtableRecord[];
  presets: BarcodePreset[];
  activePreset: BarcodePreset;
  onSelectPreset: (presetId: string) => void;
  onSavePreset: (preset: BarcodePreset) => Promise<void>;
  onCreatePreset: (preset: BarcodePreset) => Promise<void>;
  onDeletePreset: (presetId: string) => Promise<void>;
  onRunBatchWithPreset: (preset: BarcodePreset) => void;
}

const COLOR_PRESETS = [
  '#000000',
  '#0f172a',
  '#334155',
  '#64748b',
  '#ffffff',
  '#166ee1',
  '#0369a1',
  '#0f766e',
  '#15803d',
  '#b45309',
  '#be123c',
];

const ColorInput: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
  fallback?: string;
}> = ({ label, value, onChange, fallback = '#000000' }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const current = value || fallback;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }} ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Choose ${label}`}
        style={{
          width: 32,
          height: 32,
          borderRadius: 6,
          border: '1px solid #cbd5e1',
          backgroundColor: current,
          cursor: 'pointer',
          flexShrink: 0,
        }}
      />
      <input
        ref={nativeRef}
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(current) ? current : fallback}
        onChange={(e) => onChange(e.target.value)}
        style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
        tabIndex={-1}
      />
      <input
        type="text"
        value={value}
        maxLength={7}
        placeholder={fallback}
        onChange={(e) => {
          let v = e.target.value;
          if (v && !v.startsWith('#') && v.length <= 7) v = `#${v}`;
          onChange(v);
        }}
        className="bbg-input bbg-mono"
        style={{ height: 32, textTransform: 'uppercase' }}
      />
      {open && (
        <div className="bbg-dropdown" style={{ width: 200, right: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4, marginBottom: 6 }}>
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  onChange(c);
                  setOpen(false);
                }}
                style={{
                  height: 22,
                  borderRadius: 4,
                  border: '1px solid #cbd5e1',
                  backgroundColor: c,
                  cursor: 'pointer',
                }}
                title={c}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => nativeRef.current?.click()}
            className="bbg-btn bbg-btn-sm"
            style={{ width: '100%' }}
          >
            Custom Color...
          </button>
        </div>
      )}
    </div>
  );
};

export const BarcodeDesigner: React.FC<BarcodeDesignerProps> = ({
  table,
  records,
  presets,
  activePreset,
  onSelectPreset,
  onSavePreset,
  onCreatePreset,
  onDeletePreset,
  onRunBatchWithPreset,
}) => {
  const tablePresets = useMemo(
    () => presets.filter((p) => p.tableId === table.id),
    [presets, table.id]
  );

  const [presetName, setPresetName] = useState(activePreset.name);
  const [options, setOptions] = useState<BarcodeOptions>(() => ({
    ...DEFAULT_OPTIONS,
    ...activePreset.options,
  }));
  const [tab, setTab] = useState<'data' | 'display' | 'text' | 'advanced' | 'ean'>('data');
  const [textSlot, setTextSlot] = useState(1);
  const [symSearch, setSymSearch] = useState('');
  const [symMenuOpen, setSymMenuOpen] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [fontVersion, setFontVersion] = useState(0);
  const [loadingFont, setLoadingFont] = useState<string | null>(null);
  const [canvasDims, setCanvasDims] = useState({ w: 0, h: 0 });
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const symDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPresetName(activePreset.name);
    setOptions({
      ...DEFAULT_OPTIONS,
      ...activePreset.options,
    });
    setSaveNotice(null);
  }, [activePreset.id, table.id]);

  useEffect(() => {
    setSampleIndex(0);
  }, [table.id]);

  useEffect(() => {
    if (!symMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (symDropdownRef.current && !symDropdownRef.current.contains(e.target as Node)) {
        setSymMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [symMenuOpen]);

  const sampleRecord =
    records.length > 0 ? records[Math.min(sampleIndex, records.length - 1)] : null;

  const isEan = useMemo(() => {
    const id = String(options.bcid || '').toLowerCase();
    return (
      id.startsWith('ean') ||
      id.startsWith('upc') ||
      id === 'isbn' ||
      id === 'ismn' ||
      id === 'issn'
    );
  }, [options.bcid]);

  useEffect(() => {
    if (tab === 'ean' && !isEan) setTab('data');
  }, [isEan, tab]);

  const update = (patch: Partial<BarcodeOptions>) => {
    setOptions((prev) => {
      const next = { ...prev, ...patch };
      if (patch.showborder) next.showbearer = false;
      if (patch.showbearer) next.showborder = false;
      return next;
    });
  };

  const selectSymbology = (bcid: string) => {
    const meta = symdesc[bcid];
    const isSquarish = isSquarishBarcode(bcid);
    const hasGuard = Boolean(meta?.opts && /\bguardwhitespace\b/.test(meta.opts));
    const cleanedRaw = meta?.opts
      ? meta.opts
          .split(/\s+/)
          .filter((t) => t !== 'includetext' && t !== 'guardwhitespace' && !t.startsWith('height='))
          .join(' ')
      : '';

    update({
      bcid,
      rawOptions: cleanedRaw,
      includetext: isSquarish ? Boolean(options.text1?.trim()) : true,
      guardwhitespace: hasGuard,
      height: isSquarish ? '' : options.height || 12,
      width: '',
    });
    setSymMenuOpen(false);
    setSymSearch('');
  };

  const handleFontChange = async (slotKey: string, fontName: string) => {
    const isMain = slotKey === 'text1font' || slotKey === 'textfont';
    const patch = isMain ? { textfont: fontName, text1font: fontName } : { [slotKey]: fontName };
    update(patch as Partial<BarcodeOptions>);

    if (fontName && !isBuiltInFont(fontName) && !isFontLoaded(fontName)) {
      setLoadingFont(fontName);
      try {
        await loadCdnFont(fontName);
        setFontVersion((v) => v + 1);
      } catch {
        const fb = isMain
          ? { textfont: DEFAULT_FALLBACK_FONT, text1font: DEFAULT_FALLBACK_FONT }
          : { [slotKey]: DEFAULT_FALLBACK_FONT };
        update(fb as Partial<BarcodeOptions>);
        setPreviewError(`Font "${fontName}" unavailable; reverted to ${DEFAULT_FALLBACK_FONT}.`);
      } finally {
        setLoadingFont(null);
      }
    }
  };

  const evaluatedText = useMemo(() => {
    const raw = String(options.text || '');
    if (!raw.trim()) return getSampleFallbackText(options.bcid);
    const resolved = resolveAirtablePattern(raw, sampleRecord, table, sampleIndex + 1).trim();
    return resolved || getSampleFallbackText(options.bcid);
  }, [options.text, options.bcid, sampleRecord, table, sampleIndex]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resolvedOpts: Partial<BarcodeOptions> = { ...options };
    const isSquarish = isSquarishBarcode(options.bcid);
    if (isSquarish && (!resolvedOpts.text1 || !String(resolvedOpts.text1).trim())) {
      resolvedOpts.includetext = false;
    }

    for (let i = 1; i <= 9; i++) {
      const key = `text${i}` as keyof BarcodeOptions;
      const val = resolvedOpts[key];
      if (typeof val === 'string' && val.includes('{')) {
        (resolvedOpts as Record<string, unknown>)[key] = resolveAirtablePattern(
          val,
          sampleRecord,
          table,
          sampleIndex + 1
        );
      }
      const fKey = `text${i}font` as keyof BarcodeOptions;
      const fVal = resolvedOpts[fKey] as string | undefined;
      if (fVal && !isBuiltInFont(fVal) && !isFontLoaded(fVal)) {
        (resolvedOpts as Record<string, unknown>)[fKey] = DEFAULT_FALLBACK_FONT;
      }
    }
    if (resolvedOpts.textfont && !isBuiltInFont(resolvedOpts.textfont) && !isFontLoaded(resolvedOpts.textfont)) {
      resolvedOpts.textfont = DEFAULT_FALLBACK_FONT;
    }

    try {
      const bwipOpts = buildBwipOptions(resolvedOpts, evaluatedText);
      bwipjs.toCanvas(canvas, bwipOpts);
      setPreviewError(null);
      setCanvasDims({ w: canvas.width, h: canvas.height });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to render barcode.';
      const fallback = symdesc[options.bcid]?.text;
      if (fallback && fallback !== evaluatedText) {
        try {
          const fbOpts = buildBwipOptions(resolvedOpts, fallback);
          bwipjs.toCanvas(canvas, fbOpts);
          setPreviewError(
            `Record value "${evaluatedText}" is invalid for ${symdesc[options.bcid]?.desc || options.bcid}. Previewing sample "${fallback}".`
          );
          setCanvasDims({ w: canvas.width, h: canvas.height });
          return;
        } catch {
          // fall through
        }
      }
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      setPreviewError(msg);
      setCanvasDims({ w: 0, h: 0 });
    }
  }, [options, evaluatedText, sampleRecord, table, sampleIndex, fontVersion]);

  const filteredSymbologies = useMemo(() => {
    const q = symSearch.trim().toLowerCase();
    return Object.entries(symdesc)
      .filter(([k, v]) => !q || k.toLowerCase().includes(q) || v.desc.toLowerCase().includes(q))
      .sort((a, b) => a[1].desc.localeCompare(b[1].desc));
  }, [symSearch]);

  const primaryFieldName = table.getPrimaryFieldIfExists()?.name || table.fields[0]?.name || 'Record ID';

  const buildUpdatedPreset = (): BarcodePreset => ({
    ...activePreset,
    name: presetName.trim() || 'Untitled Design',
    tableId: table.id,
    options: { ...options },
    updatedAt: new Date().toISOString(),
  });

  const handleSave = async () => {
    const saved = buildUpdatedPreset();
    await onSavePreset(saved);
    setSaveNotice('Saved to base');
    setTimeout(() => setSaveNotice(null), 2500);
  };

  const handleCreate = async () => {
    const created: BarcodePreset = {
      id: `pre_${Date.now()}`,
      name: `${table.name} Preset ${tablePresets.length + 1}`,
      tableId: table.id,
      options: { ...DEFAULT_OPTIONS, text: `{${primaryFieldName}}` },
      updatedAt: new Date().toISOString(),
    };
    await onCreatePreset(created);
  };

  const handleDownloadSample = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvasDims.w === 0) return;
    const a = document.createElement('a');
    a.download = `${(evaluatedText || 'barcode').replace(/[^a-z0-9-_]+/gi, '_')}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  const isQr = String(options.bcid).toLowerCase().includes('qr') || isSquarishBarcode(options.bcid);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Preset Action Bar */}
      <div className="bbg-card">
        <div
          style={{
            padding: '10px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Preset</span>
            <select
              value={activePreset.id}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="bbg-select"
              style={{ width: 220 }}
            >
              {tablePresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void handleCreate()} className="bbg-btn bbg-btn-sm">
              <Plus size={13} />
              <span>New</span>
            </button>
            {tablePresets.length > 1 && (
              <button
                type="button"
                onClick={() => void onDeletePreset(activePreset.id)}
                className="bbg-btn bbg-btn-sm bbg-btn-danger"
                title="Delete preset"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {saveNotice && (
              <span style={{ fontSize: 12, fontWeight: 600, color: '#059669' }}>{saveNotice}</span>
            )}
            <button type="button" onClick={() => void handleSave()} className="bbg-btn">
              <Save size={14} />
              <span>Save Design</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const saved = buildUpdatedPreset();
                await onSavePreset(saved);
                onRunBatchWithPreset(saved);
              }}
              className="bbg-btn bbg-btn-primary"
            >
              <Play size={13} />
              <span>Process All Rows</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Preview + Parameter Editor */}
      <div className="bbg-split">
        {/* Live Preview Card */}
        <div className="bbg-card">
          <div className="bbg-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: '#eef5ff',
                  color: '#166ee1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isQr ? <QrCode size={15} /> : <BarcodeIcon size={15} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {symdesc[options.bcid]?.desc || options.bcid}
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  {canvasDims.w > 0 ? `${canvasDims.w} × ${canvasDims.h} px` : 'Preview'} · Scale{' '}
                  {options.scale}x
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadSample}
              disabled={canvasDims.w === 0}
              className="bbg-btn bbg-btn-sm"
            >
              <Download size={13} />
              <span>PNG</span>
            </button>
          </div>

          <div className="bbg-stage">
            <div className="bbg-canvas-frame">
              <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
            </div>
          </div>

          {previewError && (
            <div className="bbg-alert bbg-alert-warn" style={{ borderRadius: 0, borderWidth: '0 0 1px 0' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{previewError}</span>
              </div>
            </div>
          )}

          <div className="bbg-card-body">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
                Live Airtable Record Preview
              </span>
              {records.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setSampleIndex((i) => Math.max(0, i - 1))}
                    disabled={sampleIndex === 0}
                    className="bbg-btn bbg-btn-sm"
                    style={{ width: 26, padding: 0 }}
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <span className="bbg-mono" style={{ fontSize: 11, color: '#64748b' }}>
                    {sampleIndex + 1}/{records.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSampleIndex((i) => Math.min(records.length - 1, i + 1))}
                    disabled={sampleIndex >= records.length - 1}
                    className="bbg-btn bbg-btn-sm"
                    style={{ width: 26, padding: 0 }}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div
              style={{
                border: '1px solid #e2e5ea',
                background: '#f7f8fa',
                borderRadius: 7,
                padding: '8px 10px',
                fontSize: 11,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: '#64748b' }}>Record</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                  {sampleRecord ? sampleRecord.name || sampleRecord.id : 'No records in view'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: '#64748b' }}>Evaluated Data</span>
                <span className="bbg-mono" style={{ fontWeight: 600, color: '#166ee1' }}>
                  {evaluatedText}
                </span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                Popular Formats
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {POPULAR_SYMBOLOGIES.slice(0, 8).map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => selectSymbology(sym)}
                    className="bbg-btn bbg-btn-sm"
                    style={{
                      borderColor: options.bcid === sym ? '#166ee1' : '#cbd5e1',
                      background: options.bcid === sym ? '#eef5ff' : '#ffffff',
                      color: options.bcid === sym ? '#166ee1' : '#334155',
                    }}
                  >
                    {symdesc[sym]?.desc || sym}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 5-Tab Parameter Editor */}
        <div className="bbg-card">
          <div className="bbg-subtabs">
            {[
              { id: 'data', label: 'Data & Format' },
              { id: 'display', label: 'Colors & Padding' },
              { id: 'text', label: 'Human-Readable Text' },
              { id: 'advanced', label: 'Advanced' },
              ...(isEan ? [{ id: 'ean', label: 'EAN / UPC' }] : []),
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`bbg-subtab ${tab === t.id ? 'active' : ''}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="bbg-card-body">
            {tab === 'data' && (
              <>
                <div>
                  <label className="bbg-label">Preset Name</label>
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    className="bbg-input"
                  />
                </div>

                <div style={{ position: 'relative' }} ref={symDropdownRef}>
                  <label className="bbg-label">
                    Barcode / QR Symbology ({Object.keys(symdesc).length} Formats)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSymMenuOpen((v) => !v);
                      setSymSearch('');
                    }}
                    className="bbg-input"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <span>
                      <strong>{symdesc[options.bcid]?.desc || options.bcid}</strong>{' '}
                      <span className="bbg-mono" style={{ color: '#94a3b8', fontSize: 11 }}>
                        ({options.bcid})
                      </span>
                    </span>
                    <ChevronDown size={14} color="#64748b" />
                  </button>

                  {symMenuOpen && (
                    <div className="bbg-dropdown">
                      <input
                        type="text"
                        autoFocus
                        value={symSearch}
                        onChange={(e) => setSymSearch(e.target.value)}
                        placeholder="Search QR Code, Code 128, EAN-13, GS1..."
                        className="bbg-input"
                        style={{ height: 30 }}
                      />
                      <div className="bbg-list-scroll">
                        {filteredSymbologies.map(([key, meta]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => selectSymbology(key)}
                            className={`bbg-list-item ${options.bcid === key ? 'active' : ''}`}
                          >
                            <span>
                              {meta.desc}{' '}
                              <span className="bbg-mono" style={{ fontSize: 11, color: '#94a3b8' }}>
                                ({key})
                              </span>
                            </span>
                            {options.bcid === key && <Check size={13} />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="bbg-label">Encoded Data / Field Pattern</label>
                  <FieldTokenInserter
                    value={options.text}
                    onChange={(val) => update({ text: val })}
                    fields={table.fields}
                    placeholder={`{${primaryFieldName}}`}
                    rows={2}
                  />
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                    Use Airtable field names such as <code className="bbg-mono">{`{${primaryFieldName}}`}</code> or{' '}
                    <code className="bbg-mono">{'{Record ID}'}</code>.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16, paddingTop: 4 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.parse)}
                      onChange={(e) => update({ parse: e.target.checked })}
                    />
                    <span>Parse ASCII (^NNN)</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.parsefnc)}
                      onChange={(e) => update({ parsefnc: e.target.checked })}
                    />
                    <span>Parse GS1 FNC1 (^FNC1)</span>
                  </label>
                </div>
              </>
            )}

            {tab === 'display' && (
              <>
                <div className="bbg-grid-2">
                  <div>
                    <label className="bbg-label">Render Scale (1–10)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={options.scale}
                      onChange={(e) =>
                        update({ scale: Math.max(1, Math.min(10, Number(e.target.value) || 2)) })
                      }
                      className="bbg-input"
                    />
                  </div>
                  <div>
                    <label className="bbg-label">Rotation</label>
                    <select
                      value={options.rotate}
                      onChange={(e) => update({ rotate: e.target.value as BarcodeOptions['rotate'] })}
                      className="bbg-select"
                    >
                      <option value="N">0° (Normal)</option>
                      <option value="R">90° (Clockwise)</option>
                      <option value="L">-90° (Counter-Clockwise)</option>
                      <option value="I">180° (Inverted)</option>
                    </select>
                  </div>
                </div>

                <div className="bbg-grid-2">
                  <div>
                    <label className="bbg-label">Bar / Module Color</label>
                    <ColorInput
                      label="Bar Color"
                      value={options.barcolor}
                      onChange={(v) => update({ barcolor: v })}
                      fallback="#000000"
                    />
                  </div>
                  <div>
                    <label className="bbg-label">Background Color</label>
                    <ColorInput
                      label="Background Color"
                      value={options.backgroundcolor}
                      onChange={(v) => update({ backgroundcolor: v })}
                      fallback="#ffffff"
                    />
                  </div>
                </div>

                <div>
                  <label className="bbg-label">Quiet Zone Padding (Top / Right / Bottom / Left)</label>
                  <div className="bbg-grid-4">
                    {(['paddingtop', 'paddingright', 'paddingbottom', 'paddingleft'] as const).map((k) => (
                      <input
                        key={k}
                        type="number"
                        min={0}
                        aria-label={k}
                        value={(options[k] as number) ?? 0}
                        onChange={(e) => update({ [k]: Math.max(0, Number(e.target.value) || 0) })}
                        className="bbg-input"
                      />
                    ))}
                  </div>
                </div>

                <div className="bbg-grid-2">
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        showborder: !options.showborder,
                        showbearer: false,
                        borderwidth: options.borderwidth || 1,
                      })
                    }
                    className={`bbg-btn ${options.showborder ? 'bbg-btn-primary' : ''}`}
                  >
                    Frame Border
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        showbearer: !options.showbearer,
                        showborder: false,
                        bearerwidth: options.bearerwidth || 1,
                      })
                    }
                    className={`bbg-btn ${options.showbearer ? 'bbg-btn-primary' : ''}`}
                  >
                    Bearer Bars
                  </button>
                </div>
              </>
            )}

            {tab === 'text' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 3 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTextSlot(n)}
                      className="bbg-btn bbg-btn-sm"
                      style={{
                        padding: 0,
                        borderColor: textSlot === n ? '#166ee1' : '#e2e5ea',
                        background: textSlot === n ? '#eef5ff' : '#ffffff',
                        color: textSlot === n ? '#166ee1' : '#475569',
                      }}
                    >
                      T{n}
                    </button>
                  ))}
                </div>

                {textSlot === 1 && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.includetext)}
                      onChange={(e) => update({ includetext: e.target.checked })}
                    />
                    <span>Show Human-Readable Text</span>
                  </label>
                )}

                <div>
                  <label className="bbg-label">
                    {textSlot === 1 ? 'Caption Override (Slot 1)' : `Extra Caption Slot ${textSlot}`}
                  </label>
                  <FieldTokenInserter
                    value={String((options as Record<string, unknown>)[`text${textSlot}`] || '')}
                    onChange={(v) => update({ [`text${textSlot}`]: v } as Partial<BarcodeOptions>)}
                    fields={table.fields}
                    placeholder={`Optional caption or {${primaryFieldName}}`}
                    multiline={false}
                  />
                </div>

                <div className="bbg-grid-3">
                  <div>
                    <label className="bbg-label">
                      Font {loadingFont ? '(Loading...)' : ''}
                    </label>
                    <select
                      value={String((options as Record<string, unknown>)[`text${textSlot}font`] || '')}
                      onChange={(e) => handleFontChange(`text${textSlot}font`, e.target.value)}
                      className="bbg-select"
                    >
                      <option value="">OCR-B (Default)</option>
                      {FONT_OPTIONS_LIST.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="bbg-label">Size (pt)</label>
                    <input
                      type="number"
                      min={4}
                      max={48}
                      placeholder="10"
                      value={String((options as Record<string, unknown>)[`text${textSlot}size`] ?? '')}
                      onChange={(e) =>
                        update({
                          [`text${textSlot}size`]: e.target.value ? Number(e.target.value) : '',
                        } as Partial<BarcodeOptions>)
                      }
                      className="bbg-input"
                    />
                  </div>
                  <div>
                    <label className="bbg-label">Y Offset</label>
                    <input
                      type="number"
                      value={Number((options as Record<string, unknown>)[`text${textSlot}yoffset`] ?? 0)}
                      onChange={(e) =>
                        update({
                          [`text${textSlot}yoffset`]: Number(e.target.value) || 0,
                        } as Partial<BarcodeOptions>)
                      }
                      className="bbg-input"
                    />
                  </div>
                </div>

                <div className="bbg-grid-2">
                  <div>
                    <label className="bbg-label">Horizontal Align</label>
                    <select
                      value={String((options as Record<string, unknown>)[`text${textSlot}xalign`] || '')}
                      onChange={(e) =>
                        update({ [`text${textSlot}xalign`]: e.target.value } as Partial<BarcodeOptions>)
                      }
                      className="bbg-select"
                    >
                      <option value="">Auto</option>
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="bbg-label">Vertical Position</label>
                    <select
                      value={String((options as Record<string, unknown>)[`text${textSlot}yalign`] || '')}
                      onChange={(e) =>
                        update({ [`text${textSlot}yalign`]: e.target.value } as Partial<BarcodeOptions>)
                      }
                      className="bbg-select"
                    >
                      <option value="">Auto</option>
                      <option value="below">Below</option>
                      <option value="above">Above</option>
                      <option value="center">Center</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {tab === 'advanced' && (
              <>
                <div className="bbg-grid-2">
                  <div>
                    <label className="bbg-label">Bar Height (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      placeholder="Auto"
                      value={options.height}
                      onChange={(e) =>
                        update({ height: e.target.value ? Number(e.target.value) : '' })
                      }
                      className="bbg-input"
                    />
                  </div>
                  <div>
                    <label className="bbg-label">Bar Width (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      placeholder="Auto"
                      value={options.width}
                      onChange={(e) =>
                        update({ width: e.target.value ? Number(e.target.value) : '' })
                      }
                      className="bbg-input"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.includecheck)}
                      onChange={(e) => update({ includecheck: e.target.checked })}
                    />
                    <span>Include Check Digit</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.gridfit)}
                      onChange={(e) => update({ gridfit: e.target.checked })}
                    />
                    <span>Grid Fit</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(options.dotty)}
                      onChange={(e) => update({ dotty: e.target.checked })}
                    />
                    <span>Dotty Mode (2D)</span>
                  </label>
                </div>

                <div>
                  <label className="bbg-label">Raw bwip-js Directives</label>
                  <input
                    type="text"
                    value={options.rawOptions}
                    onChange={(e) => update({ rawOptions: e.target.value })}
                    placeholder="eclevel=H columns=4"
                    className="bbg-input bbg-mono"
                  />
                </div>
              </>
            )}

            {tab === 'ean' && (
              <>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(options.guardwhitespace)}
                    onChange={(e) => update({ guardwhitespace: e.target.checked })}
                  />
                  <span>Draw Quiet Zone Guard Marks (&lt; and &gt;)</span>
                </label>
                <div className="bbg-grid-2">
                  <div>
                    <label className="bbg-label">Add-on Gap</label>
                    <input
                      type="number"
                      step={0.5}
                      value={options.addongap}
                      onChange={(e) => update({ addongap: Number(e.target.value) || 0 })}
                      className="bbg-input"
                    />
                  </div>
                  <div>
                    <label className="bbg-label">Add-on Text Size</label>
                    <input
                      type="number"
                      placeholder="Auto"
                      value={options.addontextsize}
                      onChange={(e) =>
                        update({ addontextsize: e.target.value ? Number(e.target.value) : '' })
                      }
                      className="bbg-input"
                    />
                  </div>
                </div>
              </>
            )}

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
              <button
                type="button"
                onClick={() =>
                  setOptions({
                    ...DEFAULT_OPTIONS,
                    text: `{${primaryFieldName}}`,
                  })
                }
                className="bbg-btn bbg-btn-sm"
              >
                <RotateCcw size={13} />
                <span>Reset Options</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
