export const EXTENSION_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: auto;
    pointer-events: auto;
    background: #f8fafc;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    font-size: 13px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }
  .bbg-shell {
    min-height: 100%;
    position: relative;
    z-index: 1;
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    background: #f8fafc;
  }
  .bbg-header {
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .bbg-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .bbg-brand-icon {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: #2563eb;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .bbg-brand-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
  }
  .bbg-brand-sub {
    font-size: 11px;
    color: #64748b;
  }
  .bbg-tabs {
    display: flex;
    gap: 4px;
    background: #f1f5f9;
    padding: 3px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
  }
  .bbg-tab {
    border: 0;
    background: transparent;
    color: #475569;
    font-size: 12px;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .bbg-tab.active {
    background: #ffffff;
    color: #1d4ed8;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  }
  .bbg-context-bar {
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    padding: 10px 16px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
  }
  .bbg-main {
    flex: 1;
    padding: 16px;
    max-width: 1120px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .bbg-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
  }
  .bbg-card-header {
    padding: 10px 14px;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: #ffffff;
  }
  .bbg-card-body {
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .bbg-split {
    display: grid;
    grid-template-columns: minmax(280px, 1fr) minmax(300px, 1.35fr);
    gap: 14px;
    align-items: start;
  }
  @media (max-width: 720px) {
    .bbg-split { grid-template-columns: 1fr; }
  }
  .bbg-label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 4px;
  }
  .bbg-input, .bbg-select, .bbg-textarea {
    width: 100%;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 6px 10px;
    font-size: 12px;
    color: #0f172a;
    background: #ffffff;
    font-family: inherit;
  }
  .bbg-input, .bbg-select { height: 34px; }
  .bbg-input:focus, .bbg-select:focus, .bbg-textarea:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
  }
  .bbg-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .bbg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 34px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1e293b;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .bbg-btn:hover:not(:disabled) { background: #f8fafc; }
  .bbg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .bbg-btn-primary {
    background: #2563eb;
    border-color: #2563eb;
    color: #ffffff;
  }
  .bbg-btn-primary:hover:not(:disabled) { background: #1d4ed8; }
  .bbg-btn-sm { height: 28px; padding: 0 9px; font-size: 11px; }
  .bbg-btn-danger { color: #dc2626; border-color: #fecaca; }
  .bbg-btn-danger:hover:not(:disabled) { background: #fef2f2; }
  .bbg-subtabs {
    display: flex;
    border-bottom: 1px solid #e2e8f0;
    background: #f8fafc;
    overflow-x: auto;
  }
  .bbg-subtab {
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    padding: 9px 12px;
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    white-space: nowrap;
  }
  .bbg-subtab.active {
    color: #1d4ed8;
    border-bottom-color: #2563eb;
    background: #ffffff;
  }
  .bbg-stage {
    min-height: 200px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bbg-canvas-frame {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 14px;
    max-width: 100%;
    overflow: auto;
  }
  .bbg-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .bbg-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .bbg-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .bbg-alert {
    padding: 9px 12px;
    border-radius: 8px;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .bbg-alert-success { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; }
  .bbg-alert-warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
  .bbg-alert-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
  .bbg-dropdown {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 50;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 9px;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
    padding: 8px;
  }
  .bbg-list-scroll {
    max-height: 200px;
    overflow-y: auto;
    margin-top: 6px;
  }
  .bbg-list-item {
    width: 100%;
    text-align: left;
    border: 0;
    background: transparent;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 12px;
    color: #334155;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .bbg-list-item:hover { background: #f1f5f9; }
  .bbg-list-item.active { background: #eff6ff; color: #1d4ed8; font-weight: 600; }
  .bbg-progress-track {
    height: 8px;
    border-radius: 999px;
    background: #e2e8f0;
    overflow: hidden;
  }
  .bbg-progress-fill {
    height: 100%;
    background: #2563eb;
    transition: width 150ms ease;
  }
  .bbg-label-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 10px;
  }
  .bbg-label-card {
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    padding: 10px;
    background: #ffffff;
    text-align: center;
  }
  .bbg-label-card img { max-width: 100%; height: auto; display: block; margin: 0 auto 6px; }
  @media print {
    .bbg-no-print { display: none !important; }
    body, .bbg-shell { background: #ffffff !important; }
  }
`;
