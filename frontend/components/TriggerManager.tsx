import React, { useState, useMemo } from 'react';
import type { Table } from '@airtable/blocks/base/models';
import {
  Zap,
  Plus,
  Trash2,
  Play,
  Copy,
  Check,
  Clock,
  Code2,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import {
  AutomationRunLog,
  BarcodePreset,
  ConditionOperator,
  TriggerEventType,
  TriggerRule,
} from '../types';
import { isBuiltInFont } from '../fonts';

interface TriggerManagerProps {
  table: Table;
  presets: BarcodePreset[];
  activePreset: BarcodePreset;
  triggers: TriggerRule[];
  logs: AutomationRunLog[];
  onSaveTriggers: (triggers: TriggerRule[]) => Promise<void>;
  onTestTrigger: (rule: TriggerRule) => Promise<void>;
}

const EVENT_LABELS: Record<TriggerEventType, string> = {
  record_created: 'When a record is created',
  record_matches_condition: 'When a record matches conditions',
  record_enters_view: 'When a record enters a view',
  field_updated: 'When a watched field is updated',
  scheduled: 'At a scheduled time',
  webhook: 'When an Airtable webhook runs',
};

const OPERATOR_LABELS: Record<ConditionOperator, string> = {
  equals: 'Equals',
  not_equals: 'Does not equal',
  contains: 'Contains',
  is_not_empty: 'Is not empty',
  is_empty: 'Is empty',
};

export const TriggerManager: React.FC<TriggerManagerProps> = ({
  table,
  presets,
  activePreset,
  triggers,
  logs,
  onSaveTriggers,
  onTestTrigger,
}) => {
  const tablePresets = useMemo(
    () => presets.filter((p) => p.tableId === table.id),
    [presets, table.id]
  );
  const tableTriggers = useMemo(
    () => triggers.filter((t) => t.tableId === table.id),
    [triggers, table.id]
  );

  const defaultFieldName =
    table.getPrimaryFieldIfExists()?.name || table.fields[0]?.name || 'Name';

  const [showNewForm, setShowNewForm] = useState(false);
  const [showOptionalScript, setShowOptionalScript] = useState(false);
  const [name, setName] = useState('Auto-Generate Barcode on New Row');
  const [eventType, setEventType] = useState<TriggerEventType>('record_created');
  const [presetId, setPresetId] = useState(activePreset.id);
  const [watchedFieldName, setWatchedFieldName] = useState(defaultFieldName);
  const [conditionFieldName, setConditionFieldName] = useState(defaultFieldName);
  const [conditionOperator, setConditionOperator] = useState<ConditionOperator>('is_not_empty');
  const [conditionValue, setConditionValue] = useState('');
  const [viewId, setViewId] = useState(table.views[0]?.id || '');
  const [scheduleInterval, setScheduleInterval] = useState<'15m' | 'hourly' | 'daily'>('hourly');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [testingRuleId, setTestingRuleId] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const handleAddTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPreset =
      tablePresets.find((p) => p.id === presetId) || activePreset;
    const rule: TriggerRule = {
      id: `trg_${Date.now()}`,
      name: name.trim() || EVENT_LABELS[eventType],
      enabled: true,
      tableId: table.id,
      presetId: targetPreset.id,
      eventType,
      watchedFieldName: eventType === 'field_updated' ? watchedFieldName : undefined,
      conditionFieldName:
        eventType === 'record_matches_condition' ? conditionFieldName : undefined,
      conditionOperator:
        eventType === 'record_matches_condition' ? conditionOperator : undefined,
      conditionValue:
        eventType === 'record_matches_condition' ? conditionValue : undefined,
      viewId: eventType === 'record_enters_view' ? viewId : undefined,
      scheduleInterval: eventType === 'scheduled' ? scheduleInterval : undefined,
      overwriteExisting,
      runCount: 0,
    };

    await onSaveTriggers([...triggers, rule]);
    setShowNewForm(false);
  };

  const handleToggle = async (id: string) => {
    const next = triggers.map((t) =>
      t.id === id ? { ...t, enabled: !t.enabled } : t
    );
    await onSaveTriggers(next);
  };

  const handleDelete = async (id: string) => {
    const next = triggers.filter((t) => t.id !== id);
    await onSaveTriggers(next);
  };

  const handleRunTest = async (rule: TriggerRule) => {
    setTestingRuleId(rule.id);
    try {
      await onTestTrigger(rule);
    } finally {
      setTestingRuleId(null);
    }
  };

  const attachmentFieldName = useMemo(() => {
    if (activePreset.targetAttachmentFieldId) {
      const f = table.getFieldByIdIfExists(activePreset.targetAttachmentFieldId);
      if (f) return f.name;
    }
    return 'Barcode Image';
  }, [activePreset.targetAttachmentFieldId, table]);

  const automationSnippet = useMemo(() => {
    return `// Airtable Automation -> Run a script
// Table: ${table.name} | Preset: ${activePreset.name} (${activePreset.options.bcid})
const config = input.config();
const recordId = String(config.recordId || '').trim();
const sourceValue = String(config.sourceValue || '').trim();
const table = base.getTable(${JSON.stringify(table.name)});
const attachmentField = ${JSON.stringify(attachmentFieldName)};
const symbology = ${JSON.stringify(activePreset.options.bcid)};

if (!recordId || !sourceValue) {
  output.set('status', 'skipped');
} else {
  const params = new URLSearchParams({
    bcid: symbology,
    text: sourceValue,
    scale: ${JSON.stringify(String(activePreset.options.scale || 2))},
    includetext: ${JSON.stringify(activePreset.options.includetext ? 'true' : 'false')},
  });
  const url = \`https://bwipjs-api.metafloor.com/?\${params.toString()}\`;
  const filename = \`\${sourceValue.replace(/[^a-z0-9-_]+/gi, '_')}.png\`;
  await table.updateRecordAsync(recordId, {
    [attachmentField]: [{ url, filename }],
  });
  output.set('status', 'generated');
}`;
  }, [table.name, activePreset, attachmentFieldName]);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(automationSnippet);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const customFontsInTriggers = useMemo(() => {
    const referencedPresets = [
      activePreset,
      ...tableTriggers
        .map((t) => tablePresets.find((p) => p.id === t.presetId))
        .filter((p): p is BarcodePreset => Boolean(p)),
    ];
    const fonts = new Set<string>();
    for (const preset of referencedPresets) {
      const opts = preset.options;
      if (opts.textfont && !isBuiltInFont(opts.textfont)) fonts.add(opts.textfont);
      if (opts.addontextfont && !isBuiltInFont(opts.addontextfont)) fonts.add(opts.addontextfont);
      for (let i = 1; i <= 9; i++) {
        const val = (opts as Record<string, unknown>)[`text${i}font`];
        if (typeof val === 'string' && val.trim() && !isBuiltInFont(val)) {
          fonts.add(val.trim());
        }
      }
    }
    return Array.from(fonts);
  }, [activePreset, tableTriggers, tablePresets]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {customFontsInTriggers.length > 0 && (
        <div className="bbg-alert bbg-alert-warn">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Font notice for Airtable Automations (&ldquo;Run a script&rdquo;):</strong>{' '}
              Custom font{customFontsInTriggers.length > 1 ? 's' : ''}{' '}
              <strong>{customFontsInTriggers.join(', ')}</strong> render inside this Extension, but
              when running via an <strong>Airtable Automation (&ldquo;Run a script&rdquo;)</strong>{' '}
              action, fonts other than <strong>OCR-A</strong> and <strong>OCR-B</strong> may revert
              to <strong>OCR-A</strong> or <strong>OCR-B</strong>.
            </div>
          </div>
        </div>
      )}

      <div className="bbg-card">
        <div className="bbg-card-header">
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>Automatic Triggers</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Switch any trigger ON to generate barcodes automatically on <strong>{table.name}</strong> while this extension is open.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="bbg-btn bbg-btn-primary bbg-btn-sm"
          >
            <Plus size={13} />
            <span>{showNewForm ? 'Cancel' : 'New Trigger'}</span>
          </button>
        </div>

        <div className="bbg-card-body">
          {showNewForm && (
            <form
              onSubmit={(e) => void handleAddTrigger(e)}
              style={{
                border: '1px solid #cbd5e1',
                background: '#f7f8fa',
                borderRadius: 8,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div className="bbg-grid-2">
                <div>
                  <label className="bbg-label">Trigger Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bbg-input"
                  />
                </div>
                <div>
                  <label className="bbg-label">Barcode Design Preset</label>
                  <select
                    value={presetId}
                    onChange={(e) => setPresetId(e.target.value)}
                    className="bbg-select"
                  >
                    {tablePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bbg-grid-2">
                <div>
                  <label className="bbg-label">Trigger Event</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as TriggerEventType)}
                    className="bbg-select"
                  >
                    {Object.entries(EVENT_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {eventType === 'field_updated' && (
                  <div>
                    <label className="bbg-label">Watched Field</label>
                    <select
                      value={watchedFieldName}
                      onChange={(e) => setWatchedFieldName(e.target.value)}
                      className="bbg-select"
                    >
                      {table.fields.map((f) => (
                        <option key={f.id} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {eventType === 'record_enters_view' && (
                  <div>
                    <label className="bbg-label">Target View</label>
                    <select
                      value={viewId}
                      onChange={(e) => setViewId(e.target.value)}
                      className="bbg-select"
                    >
                      {table.views.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {eventType === 'scheduled' && (
                  <div>
                    <label className="bbg-label">Interval</label>
                    <select
                      value={scheduleInterval}
                      onChange={(e) =>
                        setScheduleInterval(e.target.value as '15m' | 'hourly' | 'daily')
                      }
                      className="bbg-select"
                    >
                      <option value="15m">Every 15 minutes</option>
                      <option value="hourly">Every hour</option>
                      <option value="daily">Daily</option>
                    </select>
                  </div>
                )}
              </div>

              {eventType === 'record_matches_condition' && (
                <div className="bbg-grid-3">
                  <div>
                    <label className="bbg-label">Condition Field</label>
                    <select
                      value={conditionFieldName}
                      onChange={(e) => setConditionFieldName(e.target.value)}
                      className="bbg-select"
                    >
                      {table.fields.map((f) => (
                        <option key={f.id} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="bbg-label">Operator</label>
                    <select
                      value={conditionOperator}
                      onChange={(e) =>
                        setConditionOperator(e.target.value as ConditionOperator)
                      }
                      className="bbg-select"
                    >
                      {Object.entries(OPERATOR_LABELS).map(([op, label]) => (
                        <option key={op} value={op}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="bbg-label">Match Value</label>
                    <input
                      type="text"
                      value={conditionValue}
                      disabled={
                        conditionOperator === 'is_empty' ||
                        conditionOperator === 'is_not_empty'
                      }
                      onChange={(e) => setConditionValue(e.target.value)}
                      placeholder="e.g. Ready"
                      className="bbg-input"
                    />
                  </div>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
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
                  />
                  <span>Overwrite existing attachments on trigger</span>
                </label>

                <button type="submit" className="bbg-btn bbg-btn-primary bbg-btn-sm">
                  <Zap size={13} />
                  <span>Save Trigger Rule</span>
                </button>
              </div>
            </form>
          )}

          {tableTriggers.length === 0 ? (
            <div
              style={{
                border: '1px dashed #cbd5e1',
                borderRadius: 8,
                padding: 18,
                textAlign: 'center',
                color: '#64748b',
                fontSize: 12,
              }}
            >
              No triggers configured for <strong>{table.name}</strong> yet. Click{' '}
              <strong>New Trigger</strong> to add one and toggle it ON.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {tableTriggers.map((rule) => {
                const preset = tablePresets.find((p) => p.id === rule.presetId);
                return (
                  <div
                    key={rule.id}
                    style={{
                      border: `1px solid ${rule.enabled ? '#bfdbfe' : '#e2e5ea'}`,
                      borderRadius: 8,
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      background: rule.enabled ? '#ffffff' : '#f7f8fa',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {/* ON / OFF Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`Toggle ${rule.name}`}
                        onClick={() => void handleToggle(rule.id)}
                        style={{
                          width: 40,
                          height: 22,
                          borderRadius: 999,
                          border: 0,
                          padding: 2,
                          cursor: 'pointer',
                          background: rule.enabled ? '#166ee1' : '#cbd5e1',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: rule.enabled ? 'flex-end' : 'flex-start',
                          transition: 'background 150ms ease',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            background: '#ffffff',
                            boxShadow: '0 1px 2px rgba(15,23,42,0.2)',
                          }}
                        />
                      </button>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontWeight: 700, fontSize: 12.5 }}>{rule.name}</span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: rule.enabled ? '#dcfce7' : '#e2e5ea',
                              color: rule.enabled ? '#166534' : '#475569',
                            }}
                          >
                            {rule.enabled ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          {EVENT_LABELS[rule.eventType]}
                          {rule.watchedFieldName ? ` (${rule.watchedFieldName})` : ''}
                          {rule.conditionFieldName
                            ? ` (${rule.conditionFieldName} ${OPERATOR_LABELS[rule.conditionOperator || 'is_not_empty'].toLowerCase()}${
                                rule.conditionValue ? ` "${rule.conditionValue}"` : ''
                              })`
                            : ''}
                          {' · '}Preset: <strong>{preset?.name || 'Default'}</strong>
                          {' · '}Runs: {rule.runCount}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => void handleRunTest(rule)}
                        disabled={testingRuleId === rule.id}
                        className="bbg-btn bbg-btn-sm"
                      >
                        <Play size={12} />
                        <span>{testingRuleId === rule.id ? 'Running...' : 'Run Now'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(rule.id)}
                        className="bbg-btn bbg-btn-sm bbg-btn-danger"
                        title="Delete trigger"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Execution History */}
      <div className="bbg-card">
        <div className="bbg-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
            <Clock size={14} />
            <span>Recent Execution Log ({logs.length})</span>
          </div>
        </div>
        <div className="bbg-card-body">
          {logs.length === 0 ? (
            <div style={{ fontSize: 12, color: '#64748b' }}>
              No runs recorded yet. Toggle a trigger ON or click Run Now above.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {logs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 7,
                    padding: '8px 10px',
                    fontSize: 11.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>
                      {log.triggerName} · {log.presetName}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{log.summary}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color:
                          log.status === 'success'
                            ? '#059669'
                            : log.status === 'partial'
                            ? '#b45309'
                            : '#dc2626',
                      }}
                    >
                      {log.status.toUpperCase()}
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8' }}>
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Optional Airtable Automation ("Run a script") (collapsed by default) */}
      <div className="bbg-card">
        <button
          type="button"
          onClick={() => setShowOptionalScript((v) => !v)}
          className="bbg-card-header"
          style={{
            width: '100%',
            border: 0,
            borderBottom: showOptionalScript ? '1px solid #e2e5ea' : 0,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Code2 size={15} color="#64748b" />
            <div>
              <div style={{ fontWeight: 600, fontSize: 12.5, color: '#334155' }}>
                Optional: Airtable Automation (&ldquo;Run a script&rdquo;) when extension is closed
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                Not required while the extension is open—use only in Airtable Automations when rows arrive from Forms or API while closed.
              </div>
            </div>
          </div>
          {showOptionalScript ? <ChevronDown size={15} color="#64748b" /> : <ChevronRight size={15} color="#64748b" />}
        </button>

        {showOptionalScript && (
          <div className="bbg-card-body">
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => void handleCopySnippet()} className="bbg-btn bbg-btn-sm">
                {copiedScript ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
              </button>
            </div>
            <pre
              className="bbg-mono"
              style={{
                margin: 0,
                background: '#0f172a',
                color: '#e2e8f0',
                borderRadius: 8,
                padding: 12,
                fontSize: 11,
                overflowX: 'auto',
                lineHeight: 1.5,
              }}
            >
              {automationSnippet}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
