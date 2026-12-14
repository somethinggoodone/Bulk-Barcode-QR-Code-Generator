import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import {
  initializeBlock,
  loadCSSFromString,
  useBase,
  useGlobalConfig,
  useRecords,
  useViewport,
} from '@airtable/blocks/base/ui';
import {
  FieldType,
  type Record as AirtableRecord,
  type Table,
  type View,
} from '@airtable/blocks/base/models';
import { QrCode, Layers, Zap, Sliders, Maximize2, Minimize2 } from 'lucide-react';
import {
  AutomationRunLog,
  BarcodePreset,
  DEFAULT_OPTIONS,
  ExtensionTab,
  TriggerRule,
} from './types';
import { EXTENSION_CSS } from './styles';
import { renderBarcodePngBlob, resolveAirtablePattern } from './barcodeEngine';
import { BarcodeDesigner } from './components/BarcodeDesigner';
import { BatchRunner } from './components/BatchRunner';
import { TriggerManager } from './components/TriggerManager';

let cssInjected = false;

const KEY_TABLE_ID = 'bbg_tableId';
const KEY_VIEW_ID = 'bbg_viewId';
const KEY_PRESETS = 'bbg_presets';
const KEY_ACTIVE_PRESET_ID = 'bbg_activePresetId';
const KEY_TRIGGERS = 'bbg_triggers';
const KEY_LOGS = 'bbg_logs';

type GlobalConfigSetValue = Parameters<ReturnType<typeof useGlobalConfig>['setAsync']>[1];

function asGlobalValue(val: unknown): GlobalConfigSetValue {
  return JSON.parse(JSON.stringify(val)) as GlobalConfigSetValue;
}

function makeDefaultPreset(table: Table): BarcodePreset {
  const primaryField = table.getPrimaryFieldIfExists()?.name || table.fields[0]?.name || 'Record ID';
  const attachmentField = table.fields.find((f) => f.type === FieldType.MULTIPLE_ATTACHMENTS);
  return {
    id: `pre_${table.id}_default`,
    name: `${table.name} Standard Barcode`,
    tableId: table.id,
    targetAttachmentFieldId: attachmentField?.id,
    options: {
      ...DEFAULT_OPTIONS,
      text: `{${primaryField}}`,
    },
    updatedAt: new Date().toISOString(),
  };
}

function recordMatchesRule(
  rec: AirtableRecord,
  table: Table,
  rule: TriggerRule
): boolean {
  if (rule.eventType === 'record_matches_condition' && rule.conditionFieldName) {
    const field = table.getFieldByNameIfExists(rule.conditionFieldName);
    if (!field) return false;
    const raw = (rec.getCellValueAsString(field) || '').trim();
    const target = (rule.conditionValue || '').trim();
    switch (rule.conditionOperator) {
      case 'equals':
        return raw.toLowerCase() === target.toLowerCase();
      case 'not_equals':
        return raw.toLowerCase() !== target.toLowerCase();
      case 'contains':
        return raw.toLowerCase().includes(target.toLowerCase());
      case 'is_empty':
        return raw.length === 0;
      case 'is_not_empty':
      default:
        return raw.length > 0;
    }
  }
  return true;
}

interface WorkspaceProps {
  table: Table;
  tables: Table[];
  selectedViewId: string;
  onSelectTable: (tableId: string) => void;
  onSelectView: (viewId: string) => void;
}

const ExtensionWorkspace: React.FC<WorkspaceProps> = ({
  table,
  tables,
  selectedViewId,
  onSelectTable,
  onSelectView,
}) => {
  const globalConfig = useGlobalConfig();
  const viewport = useViewport();
  const activeView: View | null = useMemo(
    () => (selectedViewId ? table.getViewByIdIfExists(selectedViewId) : null),
    [table, selectedViewId]
  );

  const records = useRecords(activeView ? activeView : table);

  const [tab, setTab] = useState<ExtensionTab>('designer');

  const rawPresets = globalConfig.get(KEY_PRESETS);
  const rawActivePresetId = globalConfig.get(KEY_ACTIVE_PRESET_ID);
  const rawTriggers = globalConfig.get(KEY_TRIGGERS);
  const rawLogs = globalConfig.get(KEY_LOGS);

  const storedPresets = useMemo(
    () => (Array.isArray(rawPresets) ? (rawPresets as unknown as BarcodePreset[]) : []),
    [rawPresets]
  );
  const storedActivePresetId = typeof rawActivePresetId === 'string' ? rawActivePresetId : '';
  const storedTriggers = useMemo(
    () => (Array.isArray(rawTriggers) ? (rawTriggers as unknown as TriggerRule[]) : []),
    [rawTriggers]
  );
  const storedLogs = useMemo(
    () => (Array.isArray(rawLogs) ? (rawLogs as unknown as AutomationRunLog[]) : []),
    [rawLogs]
  );

  const presets = useMemo(() => {
    const hasForTable = storedPresets.some((p) => p.tableId === table.id);
    if (hasForTable) return storedPresets;
    return [...storedPresets, makeDefaultPreset(table)];
  }, [storedPresets, table]);

  const tablePresets = useMemo(
    () => presets.filter((p) => p.tableId === table.id),
    [presets, table.id]
  );

  const activePreset = useMemo(() => {
    return (
      tablePresets.find((p) => p.id === storedActivePresetId) ||
      tablePresets[0] ||
      makeDefaultPreset(table)
    );
  }, [tablePresets, storedActivePresetId, table]);

  const setGlobalSafe = useCallback(
    async (key: string, value: unknown) => {
      if (!globalConfig.hasPermissionToSet(key)) return;
      await globalConfig.setAsync(key, asGlobalValue(value));
    },
    [globalConfig]
  );

  const handleSavePreset = async (updated: BarcodePreset) => {
    const exists = presets.some((p) => p.id === updated.id);
    const next = exists
      ? presets.map((p) => (p.id === updated.id ? updated : p))
      : [...presets, updated];
    await setGlobalSafe(KEY_PRESETS, next);
    await setGlobalSafe(KEY_ACTIVE_PRESET_ID, updated.id);
  };

  const handleCreatePreset = async (created: BarcodePreset) => {
    const next = [...presets, created];
    await setGlobalSafe(KEY_PRESETS, next);
    await setGlobalSafe(KEY_ACTIVE_PRESET_ID, created.id);
  };

  const handleDeletePreset = async (presetId: string) => {
    const next = presets.filter((p) => p.id !== presetId);
    await setGlobalSafe(KEY_PRESETS, next);
    const nextActive = next.find((p) => p.tableId === table.id);
    if (nextActive) {
      await setGlobalSafe(KEY_ACTIVE_PRESET_ID, nextActive.id);
    }
  };

  const handleSavePresetFields = async (
    presetId: string,
    attachmentFieldId: string,
    valueFieldId: string
  ) => {
    const next = presets.map((p) =>
      p.id === presetId
        ? {
            ...p,
            targetAttachmentFieldId: attachmentFieldId || undefined,
            targetValueFieldId: valueFieldId || undefined,
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    await setGlobalSafe(KEY_PRESETS, next);
  };

  const triggersRef = useRef(storedTriggers);
  triggersRef.current = storedTriggers;
  const logsRef = useRef(storedLogs);
  logsRef.current = storedLogs;

  const inFlightUploadsRef = useRef<Set<string>>(new Set());
  const recentUploadsRef = useRef<Map<string, number>>(new Map());

  const handleLogRun = useCallback(
    async (log: AutomationRunLog) => {
      const next = [log, ...logsRef.current].slice(0, 40);
      logsRef.current = next;
      await setGlobalSafe(KEY_LOGS, next);
    },
    [setGlobalSafe]
  );

  const executeRuleOnRecords = useCallback(
    async (
      rule: TriggerRule,
      candidateRecords: AirtableRecord[],
      options?: { isManual?: boolean }
    ) => {
      const preset = presets.find((p) => p.id === rule.presetId) || activePreset;
      const attField =
        (preset.targetAttachmentFieldId &&
          table.getFieldByIdIfExists(preset.targetAttachmentFieldId)) ||
        table.fields.find((f) => f.type === FieldType.MULTIPLE_ATTACHMENTS) ||
        null;

      if (!attField) {
        await handleLogRun({
          id: `log_${Date.now()}`,
          timestamp: new Date().toISOString(),
          triggerName: rule.name,
          source: 'trigger',
          tableName: table.name,
          presetName: preset.name,
          recordsProcessed: 0,
          recordsSucceeded: 0,
          recordsFailed: 0,
          status: 'error',
          summary: 'Skipped: no Attachment field found in table.',
        });
        return;
      }

      const now = Date.now();
      const matched = candidateRecords.filter((rec, idx) => {
        if (!recordMatchesRule(rec, table, rule)) return false;

        const opKey = `${attField.id}:${rec.id}`;
        if (inFlightUploadsRef.current.has(opKey)) return false;

        if (!rule.overwriteExisting) {
          const existing = rec.getCellValue(attField);
          if (Array.isArray(existing) && existing.length > 0) return false;
          const lastUploaded = recentUploadsRef.current.get(opKey) || 0;
          if (!options?.isManual && now - lastUploaded < 12000) return false;
        }

        const evaluated = resolveAirtablePattern(
          String(preset.options.text || ''),
          rec,
          table,
          idx + 1
        ).trim();
        if (!evaluated && !options?.isManual) {
          // Skip blank newly-added rows silently until source field has a value
          return false;
        }

        return true;
      });

      if (matched.length === 0) return;

      const lockedKeys: string[] = [];
      for (const rec of matched) {
        const opKey = `${attField.id}:${rec.id}`;
        inFlightUploadsRef.current.add(opKey);
        lockedKeys.push(opKey);
      }

      let succeeded = 0;
      try {
        for (let i = 0; i < matched.length; i++) {
          const rec = matched[i];
          const opKey = `${attField.id}:${rec.id}`;
          try {
            if (!table.hasPermissionToUploadAttachmentBlobs(rec, attField)) continue;

            if (!rule.overwriteExisting) {
              const latestExisting = rec.getCellValue(attField);
              if (Array.isArray(latestExisting) && latestExisting.length > 0) continue;
            }

            const rendered = await renderBarcodePngBlob(preset.options, rec, table, i + 1);
            if (rule.overwriteExisting) {
              const existing = rec.getCellValue(attField);
              if (Array.isArray(existing) && existing.length > 0) {
                const clearPayload = [{ id: rec.id, fields: { [attField.id]: [] } }];
                if (table.hasPermissionToUpdateRecords(clearPayload)) {
                  await table.updateRecordsAsync(clearPayload);
                }
              }
            }
            await table.uploadAttachmentBlobsToRecordAsync(rec, attField, [
              { blob: rendered.blob, filename: rendered.filename },
            ]);
            recentUploadsRef.current.set(opKey, Date.now());
            succeeded++;
          } catch {
            // continue remaining records
          }
        }
      } finally {
        for (const opKey of lockedKeys) {
          inFlightUploadsRef.current.delete(opKey);
        }
      }

      const updatedTriggers = triggersRef.current.map((t) =>
        t.id === rule.id
          ? { ...t, runCount: t.runCount + 1, lastTriggeredAt: new Date().toISOString() }
          : t
      );
      triggersRef.current = updatedTriggers;
      await setGlobalSafe(KEY_TRIGGERS, updatedTriggers);

      await handleLogRun({
        id: `log_${Date.now()}`,
        timestamp: new Date().toISOString(),
        triggerName: rule.name,
        source: 'trigger',
        tableName: table.name,
        presetName: preset.name,
        recordsProcessed: matched.length,
        recordsSucceeded: succeeded,
        recordsFailed: matched.length - succeeded,
        status: succeeded === matched.length ? 'success' : succeeded > 0 ? 'partial' : 'error',
        summary: `Generated ${succeeded}/${matched.length} barcode attachment(s) in "${attField.name}".`,
      });
    },
    [presets, activePreset, table, setGlobalSafe, handleLogRun]
  );

  // Live reactive watcher for new records or watched field edits while extension is open
  const prevSnapshotsRef = useRef<Map<string, string>>(new Map());
  const initializedTableRef = useRef<string>('');
  const pendingNewIdsRef = useRef<Set<string>>(new Set());
  const pendingUpdatedIdsRef = useRef<Set<string>>(new Set());
  const debounceTimerRef = useRef<number | null>(null);
  const latestRecordsRef = useRef(records);
  latestRecordsRef.current = records;

  useEffect(() => {
    const activeRules = storedTriggers.filter(
      (r) => r.enabled && r.tableId === table.id
    );
    const currentSnapshots = new Map<string, string>();
    const fieldMap = new Map<string, NonNullable<ReturnType<Table['getFieldByNameIfExists']>>>();

    for (const r of activeRules) {
      const explicitName = r.watchedFieldName || r.conditionFieldName;
      if (explicitName) {
        const f = table.getFieldByNameIfExists(explicitName);
        if (f) fieldMap.set(f.id, f);
      }
      const preset = presets.find((p) => p.id === r.presetId) || activePreset;
      const matches = String(preset.options.text || '').matchAll(/\{\{?\s*([^{}]+?)\s*\}?\}/g);
      for (const m of matches) {
        const tokenField = table.getFieldByNameIfExists(m[1].trim());
        if (tokenField) fieldMap.set(tokenField.id, tokenField);
      }
    }
    const watchedFields = Array.from(fieldMap.values());

    for (const rec of records) {
      const fingerprint = watchedFields
        .map((f) => `${f.id}:${rec.getCellValueAsString(f)}`)
        .join('|');
      currentSnapshots.set(rec.id, fingerprint);
    }

    if (initializedTableRef.current !== table.id) {
      initializedTableRef.current = table.id;
      prevSnapshotsRef.current = currentSnapshots;
      pendingNewIdsRef.current.clear();
      pendingUpdatedIdsRef.current.clear();
      return;
    }

    if (activeRules.length === 0) {
      prevSnapshotsRef.current = currentSnapshots;
      return;
    }

    const prevMap = prevSnapshotsRef.current;
    let detectedChanges = false;

    for (const rec of records) {
      const prevFp = prevMap.get(rec.id);
      const currFp = currentSnapshots.get(rec.id) || '';
      if (prevFp === undefined) {
        pendingNewIdsRef.current.add(rec.id);
        detectedChanges = true;
      } else if (prevFp !== currFp) {
        pendingUpdatedIdsRef.current.add(rec.id);
        detectedChanges = true;
      }
    }

    prevSnapshotsRef.current = currentSnapshots;

    if (!detectedChanges) return;

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const newIds = new Set(pendingNewIdsRef.current);
      const updatedIds = new Set(pendingUpdatedIdsRef.current);
      pendingNewIdsRef.current.clear();
      pendingUpdatedIdsRef.current.clear();

      const currentRecords = latestRecordsRef.current;
      const newRecords = currentRecords.filter((r) => newIds.has(r.id));
      const updatedRecords = currentRecords.filter((r) => updatedIds.has(r.id) && !newIds.has(r.id));
      const latestActiveRules = triggersRef.current.filter(
        (r) => r.enabled && r.tableId === table.id
      );

      void (async () => {
        for (const rule of latestActiveRules) {
          if (rule.eventType === 'record_created') {
            const candidates = rule.overwriteExisting
              ? newRecords
              : [...newRecords, ...updatedRecords];
            if (candidates.length > 0) {
              await executeRuleOnRecords(rule, candidates);
            }
          } else if (
            rule.eventType === 'record_enters_view' &&
            (!rule.viewId || activeView?.id === rule.viewId) &&
            newRecords.length > 0
          ) {
            await executeRuleOnRecords(rule, newRecords);
          } else if (
            (rule.eventType === 'field_updated' ||
              rule.eventType === 'record_matches_condition') &&
            (newRecords.length > 0 || updatedRecords.length > 0)
          ) {
            await executeRuleOnRecords(rule, [...newRecords, ...updatedRecords]);
          }
        }
      })();
    }, 650);
  }, [records, storedTriggers, table, activeView, presets, activePreset, executeRuleOnRecords]);

  // Scheduled triggers polling while extension is open
  useEffect(() => {
    const scheduledRules = storedTriggers.filter(
      (r) => r.enabled && r.tableId === table.id && r.eventType === 'scheduled'
    );
    if (scheduledRules.length === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      void (async () => {
        for (const rule of scheduledRules) {
          const intervalMs =
            rule.scheduleInterval === '15m'
              ? 15 * 60 * 1000
              : rule.scheduleInterval === 'daily'
              ? 24 * 60 * 60 * 1000
              : 60 * 60 * 1000;
          const last = rule.lastTriggeredAt ? Date.parse(rule.lastTriggeredAt) : 0;
          if (!last || now - last >= intervalMs) {
            await executeRuleOnRecords(rule, records);
          }
        }
      })();
    }, 60 * 1000);

    return () => window.clearInterval(timer);
  }, [storedTriggers, table.id, records, executeRuleOnRecords]);

  return (
    <div className="bbg-shell">
      <header className="bbg-header bbg-no-print">
        <div className="bbg-brand">
          <div className="bbg-brand-icon">
            <QrCode size={14} />
          </div>
          <h1 className="bbg-brand-title">Bulk Barcode & QR Code Generator</h1>
        </div>

        <div className="bbg-header-actions">
          <button
            type="button"
            onClick={() => {
              if (viewport.isFullscreen) {
                viewport.exitFullscreen();
              } else {
                viewport.enterFullscreenIfPossible();
              }
            }}
            className="bbg-btn bbg-btn-sm"
            title={viewport.isFullscreen ? 'Exit fullscreen' : 'Expand workspace'}
          >
            {viewport.isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{viewport.isFullscreen ? 'Collapse' : 'Expand'}</span>
          </button>
        </div>
      </header>

      <nav className="bbg-tabs bbg-no-print">
        <button
          type="button"
          onClick={() => setTab('designer')}
          className={`bbg-tab ${tab === 'designer' ? 'active' : ''}`}
        >
          <Sliders size={13} />
          <span>Designer</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('batch')}
          className={`bbg-tab ${tab === 'batch' ? 'active' : ''}`}
        >
          <Layers size={13} />
          <span>Bulk Process</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('triggers')}
          className={`bbg-tab ${tab === 'triggers' ? 'active' : ''}`}
        >
          <Zap size={13} />
          <span>Auto Triggers</span>
        </button>
      </nav>

      <div className="bbg-context-bar bbg-no-print">
        <div className="bbg-context-field">
          <span className="bbg-context-tag">Table</span>
          <select
            value={table.id}
            onChange={(e) => onSelectTable(e.target.value)}
            className="bbg-select"
            style={{ height: 28, fontSize: 12 }}
          >
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bbg-context-field">
          <span className="bbg-context-tag">View</span>
          <select
            value={activeView?.id || ''}
            onChange={(e) => onSelectView(e.target.value)}
            className="bbg-select"
            style={{ height: 28, fontSize: 12 }}
          >
            <option value="">All records</option>
            {table.views.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <main className="bbg-main">
        {tab === 'designer' && (
          <BarcodeDesigner
            table={table}
            records={records}
            presets={presets}
            activePreset={activePreset}
            onSelectPreset={(id) => void setGlobalSafe(KEY_ACTIVE_PRESET_ID, id)}
            onSavePreset={handleSavePreset}
            onCreatePreset={handleCreatePreset}
            onDeletePreset={handleDeletePreset}
            onRunBatchWithPreset={(saved) => {
              void setGlobalSafe(KEY_ACTIVE_PRESET_ID, saved.id);
              setTab('batch');
            }}
          />
        )}

        {tab === 'batch' && (
          <BatchRunner
            table={table}
            view={activeView}
            records={records}
            presets={presets}
            activePreset={activePreset}
            onSelectPreset={(id) => void setGlobalSafe(KEY_ACTIVE_PRESET_ID, id)}
            onSavePresetFields={handleSavePresetFields}
            onLogRun={handleLogRun}
          />
        )}

        {tab === 'triggers' && (
          <TriggerManager
            table={table}
            presets={presets}
            activePreset={activePreset}
            triggers={storedTriggers}
            logs={storedLogs}
            onSaveTriggers={(next) => setGlobalSafe(KEY_TRIGGERS, next)}
            onTestTrigger={(rule) =>
              executeRuleOnRecords(rule, records.slice(0, 25), { isManual: true })
            }
          />
        )}
      </main>
    </div>
  );
};

function BulkBarcodeGeneratorApp() {
  useLayoutEffect(() => {
    if (!cssInjected) {
      cssInjected = true;
      loadCSSFromString(EXTENSION_CSS);
    }
  }, []);

  const base = useBase();
  const globalConfig = useGlobalConfig();

  const storedTableId = (globalConfig.get(KEY_TABLE_ID) as string | undefined) || '';
  const storedViewId = (globalConfig.get(KEY_VIEW_ID) as string | undefined) || '';

  const activeTable = useMemo(
    () => base.getTableByIdIfExists(storedTableId) || base.tables[0] || null,
    [base, storedTableId]
  );

  const handleSelectTable = (tableId: string) => {
    if (globalConfig.hasPermissionToSet(KEY_TABLE_ID)) {
      void globalConfig.setAsync(KEY_TABLE_ID, tableId);
    }
    if (globalConfig.hasPermissionToSet(KEY_VIEW_ID)) {
      void globalConfig.setAsync(KEY_VIEW_ID, '');
    }
  };

  const handleSelectView = (viewId: string) => {
    if (globalConfig.hasPermissionToSet(KEY_VIEW_ID)) {
      void globalConfig.setAsync(KEY_VIEW_ID, viewId);
    }
  };

  if (!activeTable) {
    return (
      <div className="bbg-shell" style={{ padding: 24 }}>
        <div className="bbg-alert bbg-alert-warn">
          No tables available in this Airtable base.
        </div>
      </div>
    );
  }

  return (
    <ExtensionWorkspace
      table={activeTable}
      tables={base.tables}
      selectedViewId={storedViewId}
      onSelectTable={handleSelectTable}
      onSelectView={handleSelectView}
    />
  );
}

class ExtensionErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 20, fontFamily: 'system-ui, sans-serif', color: '#991b1b' }}>
          <h3 style={{ marginTop: 0 }}>Extension failed to render</h3>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
            {this.state.error.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

initializeBlock(() => (
  <ExtensionErrorBoundary>
    <BulkBarcodeGeneratorApp />
  </ExtensionErrorBoundary>
));
