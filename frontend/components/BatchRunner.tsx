import React, { useState, useMemo } from 'react';
import {
  FieldType,
  type Field,
  type Record as AirtableRecord,
  type Table,
  type View,
} from '@airtable/blocks/base/models';
import {
  Play,
  Printer,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileImage,
} from 'lucide-react';
import {
  AutomationRunLog,
  BarcodePreset,
  BatchScope,
} from '../types';
import { renderBarcodePngBlob } from '../barcodeEngine';
import { symdesc } from '../symdesc';

interface BatchRunnerProps {
  table: Table;
  view: View | null;
  records: AirtableRecord[];
  presets: BarcodePreset[];
  activePreset: BarcodePreset;
  onSelectPreset: (presetId: string) => void;
  onSavePresetFields: (
    presetId: string,
    attachmentFieldId: string,
    valueFieldId: string
  ) => Promise<void>;
  onLogRun: (log: AutomationRunLog) => Promise<void>;
}

interface GeneratedLabelItem {
  recordId: string;
  recordTitle: string;
  encodedValue: string;
  dataUrl: string;
}

export const BatchRunner: React.FC<BatchRunnerProps> = ({
  table,
  view,
  records,
  presets,
  activePreset,
  onSelectPreset,
  onSavePresetFields,
  onLogRun,
}) => {
  const tablePresets = useMemo(
    () => presets.filter((p) => p.tableId === table.id),
    [presets, table.id]
  );

  const attachmentFields = useMemo(
    () => table.fields.filter((f) => f.type === FieldType.MULTIPLE_ATTACHMENTS),
    [table.fields]
  );

  const textValueFields = useMemo(
    () =>
      table.fields.filter(
        (f) =>
          f.type === FieldType.SINGLE_LINE_TEXT ||
          f.type === FieldType.MULTILINE_TEXT ||
          f.type === FieldType.URL
      ),
    [table.fields]
  );

  const [attachmentFieldId, setAttachmentFieldId] = useState<string>(
    () =>
      activePreset.targetAttachmentFieldId &&
      attachmentFields.some((f) => f.id === activePreset.targetAttachmentFieldId)
        ? activePreset.targetAttachmentFieldId
        : attachmentFields[0]?.id || ''
  );

  const [valueFieldId, setValueFieldId] = useState<string>(
    () =>
      activePreset.targetValueFieldId &&
      textValueFields.some((f) => f.id === activePreset.targetValueFieldId)
        ? activePreset.targetValueFieldId
        : ''
  );

  const [scope, setScope] = useState<BatchScope>('missing_attachment');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [running, setRunning] = useState(false);
  const [creatingField, setCreatingField] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'warn' | 'error';
    text: string;
  } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [labels, setLabels] = useState<GeneratedLabelItem[]>([]);
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  const selectedAttachmentField: Field | null = useMemo(
    () => attachmentFields.find((f) => f.id === attachmentFieldId) || attachmentFields[0] || null,
    [attachmentFields, attachmentFieldId]
  );

  const selectedValueField: Field | null = useMemo(
    () => textValueFields.find((f) => f.id === valueFieldId) || null,
    [textValueFields, valueFieldId]
  );

  const targetRecords = useMemo(() => {
    if (scope === 'all_in_view') return records;
    if (!selectedAttachmentField) return records;
    return records.filter((rec) => {
      const cell = rec.getCellValue(selectedAttachmentField);
      return !Array.isArray(cell) || cell.length === 0;
    });
  }, [records, scope, selectedAttachmentField]);

  const handleCreateAttachmentField = async () => {
    const baseName = 'Barcode Image';
    let candidate = baseName;
    let suffix = 2;
    while (table.getFieldByNameIfExists(candidate)) {
      candidate = `${baseName} ${suffix++}`;
    }

    if (!table.hasPermissionToCreateField(candidate, FieldType.MULTIPLE_ATTACHMENTS)) {
      setStatusMessage({
        kind: 'error',
        text: 'You do not have permission to create fields in this table.',
      });
      return;
    }

    setCreatingField(true);
    try {
      const created = await table.createFieldAsync(candidate, FieldType.MULTIPLE_ATTACHMENTS);
      setAttachmentFieldId(created.id);
      await onSavePresetFields(activePreset.id, created.id, valueFieldId);
      setStatusMessage({
        kind: 'success',
        text: `Created attachment field "${created.name}".`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to create attachment field.',
      });
    } finally {
      setCreatingField(false);
    }
  };

  const handleRunBatch = async () => {
    if (!selectedAttachmentField) {
      setStatusMessage({
        kind: 'warn',
        text: 'Select or create an Attachment field to store generated barcode PNGs.',
      });
      return;
    }
    if (targetRecords.length === 0) {
      setStatusMessage({
        kind: 'warn',
        text: 'No matching rows to process in the current scope.',
      });
      return;
    }

    await onSavePresetFields(activePreset.id, selectedAttachmentField.id, valueFieldId);

    setRunning(true);
    setErrors([]);
    setLabels([]);
    setStatusMessage(null);
    setProgress({ done: 0, total: targetRecords.length });

    const generatedLabels: GeneratedLabelItem[] = [];
    const textUpdates: Array<{ id: string; fields: Record<string, string> }> = [];
    const runErrors: string[] = [];
    let succeeded = 0;

    for (let i = 0; i < targetRecords.length; i++) {
      const rec = targetRecords[i];
      try {
        if (!table.hasPermissionToUploadAttachmentBlobs(rec, selectedAttachmentField)) {
          throw new Error(`No attachment upload permission for record ${rec.id}`);
        }

        const rendered = await renderBarcodePngBlob(
          activePreset.options,
          rec,
          table,
          i + 1
        );

        const existingCell = rec.getCellValue(selectedAttachmentField);
        if (overwriteExisting && Array.isArray(existingCell) && existingCell.length > 0) {
          const clearPayload = [{ id: rec.id, fields: { [selectedAttachmentField.id]: [] } }];
          if (table.hasPermissionToUpdateRecords(clearPayload)) {
            await table.updateRecordsAsync(clearPayload);
          }
        }

        await table.uploadAttachmentBlobsToRecordAsync(rec, selectedAttachmentField, [
          { blob: rendered.blob, filename: rendered.filename },
        ]);

        if (selectedValueField) {
          textUpdates.push({
            id: rec.id,
            fields: { [selectedValueField.id]: rendered.encodedValue },
          });
        }

        generatedLabels.push({
          recordId: rec.id,
          recordTitle: rec.name || rec.id,
          encodedValue: rendered.encodedValue,
          dataUrl: rendered.dataUrl,
        });
        succeeded++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        runErrors.push(`${rec.name || rec.id}: ${msg}`);
      }
      setProgress({ done: i + 1, total: targetRecords.length });
    }

    // Batch update encoded value text field in chunks of 50 (Airtable limit)
    if (selectedValueField && textUpdates.length > 0) {
      for (let i = 0; i < textUpdates.length; i += 50) {
        const chunk = textUpdates.slice(i, i + 50);
        if (table.hasPermissionToUpdateRecords(chunk)) {
          await table.updateRecordsAsync(chunk);
        }
      }
    }

    const failedCount = targetRecords.length - succeeded;
    const status: AutomationRunLog['status'] =
      failedCount === 0 ? 'success' : succeeded > 0 ? 'partial' : 'error';

    await onLogRun({
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      triggerName: `Bulk Batch (${scope === 'all_in_view' ? 'All Rows' : 'Missing Only'})`,
      source: 'batch',
      tableName: table.name,
      presetName: activePreset.name,
      recordsProcessed: targetRecords.length,
      recordsSucceeded: succeeded,
      recordsFailed: failedCount,
      status,
      summary: `Uploaded ${succeeded}/${targetRecords.length} barcodes to "${selectedAttachmentField.name}".`,
    });

    setLabels(generatedLabels);
    setErrors(runErrors);
    setStatusMessage({
      kind: failedCount === 0 ? 'success' : succeeded > 0 ? 'warn' : 'error',
      text:
        failedCount === 0
          ? `Processed ${succeeded} row${succeeded === 1 ? '' : 's'} into "${selectedAttachmentField.name}".`
          : `Processed ${succeeded} row(s); ${failedCount} row(s) failed.`,
    });
    setRunning(false);
  };

  const pct =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="bbg-card bbg-no-print">
        <div className="bbg-card-header">
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>Bulk Barcode Processor</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Table: <strong>{table.name}</strong>
              {view ? ` · View: ${view.name}` : ''} · {records.length} rows loaded
            </div>
          </div>
          {labels.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPrintSheet((v) => !v)}
              className="bbg-btn bbg-btn-sm"
            >
              <Printer size={13} />
              <span>{showPrintSheet ? 'Hide Label Sheet' : `Print Label Sheet (${labels.length})`}</span>
            </button>
          )}
        </div>

        <div className="bbg-card-body">
          <div className="bbg-grid-2">
            <div>
              <label className="bbg-label">Barcode Design Preset</label>
              <select
                value={activePreset.id}
                onChange={(e) => onSelectPreset(e.target.value)}
                className="bbg-select"
                disabled={running}
              >
                {tablePresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({symdesc[p.options.bcid]?.desc || p.options.bcid})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="bbg-label">Row Scope</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as BatchScope)}
                className="bbg-select"
                disabled={running}
              >
                <option value="missing_attachment">
                  Only rows missing barcode attachment
                </option>
                <option value="all_in_view">
                  All rows in {view ? `"${view.name}"` : 'table'} ({records.length})
                </option>
              </select>
            </div>
          </div>

          <div className="bbg-grid-2">
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 4,
                }}
              >
                <label className="bbg-label" style={{ marginBottom: 0 }}>
                  Target Attachment Field
                </label>
                <button
                  type="button"
                  onClick={() => void handleCreateAttachmentField()}
                  disabled={creatingField || running}
                  className="bbg-btn bbg-btn-sm"
                  style={{ height: 22, padding: '0 7px', fontSize: 10 }}
                >
                  <Plus size={11} />
                  <span>{creatingField ? 'Creating...' : 'Create "Barcode Image"'}</span>
                </button>
              </div>
              {attachmentFields.length > 0 ? (
                <select
                  value={selectedAttachmentField?.id || ''}
                  onChange={(e) => setAttachmentFieldId(e.target.value)}
                  className="bbg-select"
                  disabled={running}
                >
                  {attachmentFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="bbg-alert bbg-alert-warn">
                  <span>No Attachment field found in this table. Click Create above.</span>
                </div>
              )}
            </div>

            <div>
              <label className="bbg-label">Optional Encoded Text Field</label>
              <select
                value={valueFieldId}
                onChange={(e) => setValueFieldId(e.target.value)}
                className="bbg-select"
                disabled={running}
              >
                <option value="">None (only upload PNG attachment)</option>
                {textValueFields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              paddingTop: 4,
            }}
          >
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                disabled={running}
              />
              <span>Replace existing attachments instead of appending</span>
            </label>

            <button
              type="button"
              onClick={() => void handleRunBatch()}
              disabled={running || !selectedAttachmentField || targetRecords.length === 0}
              className="bbg-btn bbg-btn-primary"
            >
              {running ? <Loader2 size={14} /> : <Play size={14} />}
              <span>
                {running
                  ? `Processing ${progress.done}/${progress.total}...`
                  : `Generate Barcodes for ${targetRecords.length} Row${targetRecords.length === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>

          {running && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#475569' }}>
                <span>Rendering PNGs and uploading directly to Airtable...</span>
                <span className="bbg-mono">{pct}%</span>
              </div>
              <div className="bbg-progress-track">
                <div className="bbg-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              className={`bbg-alert ${
                statusMessage.kind === 'success'
                  ? 'bbg-alert-success'
                  : statusMessage.kind === 'warn'
                  ? 'bbg-alert-warn'
                  : 'bbg-alert-error'
              }`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {statusMessage.kind === 'success' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertTriangle size={15} />
                )}
                <span>{statusMessage.text}</span>
              </div>
            </div>
          )}

          {errors.length > 0 && (
            <div
              style={{
                border: '1px solid #fecaca',
                background: '#fef2f2',
                borderRadius: 8,
                padding: 10,
                fontSize: 11,
                color: '#991b1b',
                maxHeight: 120,
                overflowY: 'auto',
              }}
            >
              {errors.map((e, idx) => (
                <div key={idx}>{e}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showPrintSheet && labels.length > 0 && (
        <div className="bbg-card">
          <div className="bbg-card-header bbg-no-print">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
              <FileImage size={15} />
              <span>Printable Label Sheet ({labels.length})</span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="bbg-btn bbg-btn-primary bbg-btn-sm"
            >
              <Printer size={13} />
              <span>Print Sheet</span>
            </button>
          </div>
          <div className="bbg-card-body">
            <div className="bbg-label-grid">
              {labels.map((item) => (
                <div key={item.recordId} className="bbg-label-card">
                  <img src={item.dataUrl} alt={item.encodedValue} />
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#0f172a' }}>
                    {item.recordTitle}
                  </div>
                  <div className="bbg-mono" style={{ fontSize: 10, color: '#64748b' }}>
                    {item.encodedValue}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
