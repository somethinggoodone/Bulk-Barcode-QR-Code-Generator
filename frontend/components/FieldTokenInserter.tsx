import React, { useState, useRef, useEffect } from 'react';
import { Plus, Search } from 'lucide-react';
import { FieldType, type Field } from '@airtable/blocks/base/models';

interface FieldTokenInserterProps {
  value: string;
  onChange: (value: string) => void;
  fields: Field[];
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}

const SYSTEM_TOKENS = [
  { token: '{Record ID}', desc: 'Unique Airtable Record ID' },
  { token: '{Table Name}', desc: 'Active Airtable Table Name' },
  { token: '{Row Number}', desc: '1-based batch row index' },
  { token: '{Created Date}', desc: 'Current date (YYYY-MM-DD)' },
  { token: '{ISO Timestamp}', desc: 'Current UTC ISO timestamp' },
];

export const FieldTokenInserter: React.FC<FieldTokenInserterProps> = ({
  value,
  onChange,
  fields,
  placeholder = '{SKU}',
  multiline = true,
  rows = 2,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const insertToken = (token: string) => {
    const el = inputRef.current;
    if (el) {
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      const next = value.slice(0, start) + token + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.focus();
        const cursor = start + token.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      onChange(value ? `${value}${token}` : token);
    }
    setOpen(false);
    setQuery('');
  };

  const q = query.trim().toLowerCase();
  const nonAttachmentFields = fields.filter((f) => f.type !== FieldType.MULTIPLE_ATTACHMENTS);
  const filteredFields = nonAttachmentFields.filter(
    (f) => !q || f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q)
  );
  const filteredSystem = SYSTEM_TOKENS.filter(
    (s) => !q || s.token.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)
  );

  return (
    <div style={{ position: 'relative' }} ref={wrapRef}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start' }}>
        {multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="bbg-textarea bbg-mono"
            style={{ paddingRight: 38 }}
          />
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="bbg-input bbg-mono"
            style={{ paddingRight: 38 }}
          />
        )}

        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setQuery('');
          }}
          title="Insert Airtable field token"
          aria-label="Insert Airtable field token"
          className="bbg-btn bbg-btn-sm"
          style={{
            position: 'absolute',
            right: 4,
            top: 4,
            width: 26,
            height: 26,
            padding: 0,
            borderColor: '#c7dcf9',
            background: '#eef5ff',
            color: '#166ee1',
          }}
        >
          <Plus size={13} />
        </button>
      </div>

      {open && (
        <div className="bbg-dropdown">
          <div style={{ position: 'relative' }}>
            <Search
              size={13}
              style={{
                position: 'absolute',
                left: 9,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
              }}
            />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Airtable fields..."
              className="bbg-input"
              style={{ height: 30, paddingLeft: 28 }}
            />
          </div>

          <div className="bbg-list-scroll">
            {filteredFields.length > 0 && (
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', padding: '4px 8px' }}>
                  Table Fields
                </div>
                {filteredFields.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => insertToken(`{${f.name}}`)}
                    className="bbg-list-item"
                  >
                    <span className="bbg-mono" style={{ color: '#166ee1', fontWeight: 600 }}>
                      {`{${f.name}}`}
                    </span>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>{f.type}</span>
                  </button>
                ))}
              </div>
            )}

            {filteredSystem.length > 0 && (
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', padding: '4px 8px' }}>
                  System Tokens
                </div>
                {filteredSystem.map((s) => (
                  <button
                    key={s.token}
                    type="button"
                    onClick={() => insertToken(s.token)}
                    className="bbg-list-item"
                    style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}
                  >
                    <span className="bbg-mono" style={{ fontWeight: 600, color: '#0f172a' }}>
                      {s.token}
                    </span>
                    <span style={{ fontSize: 11, color: '#64748b' }}>{s.desc}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
