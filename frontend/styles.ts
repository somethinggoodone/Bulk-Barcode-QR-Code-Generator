export const EXTENSION_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: auto;
    pointer-events: auto;
    background: #ffffff;
    color: #1d1f25;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 13px;
    line-height: 1.4;
    -webkit-font-smoothing: antialiased;
  }
  .bbg-shell {
    min-height: 100%;
    position: relative;
    z-index: 1;
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    background: #ffffff;
  }

  /* Airtable Top Bar */
  .bbg-header {
    background: #ffffff;
    border-bottom: 1px solid #e2e5ea;
    padding: 0 12px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .bbg-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .bbg-brand-icon {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: #166ee1;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .bbg-brand-title {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: #1d1f25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bbg-header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  /* Primary Navigation Tabs (Airtable underline / segmented bar) */
  .bbg-tabs {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 12px;
    border-bottom: 1px solid #e2e5ea;
    background: #ffffff;
    overflow-x: auto;
    flex-shrink: 0;
  }
  .bbg-tab {
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: #616670;
    font-size: 12.5px;
    font-weight: 500;
    padding: 9px 10px;
    cursor: pointer;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: color 120ms ease, border-color 120ms ease;
  }
  .bbg-tab:hover { color: #1d1f25; }
  .bbg-tab.active {
    color: #166ee1;
    font-weight: 600;
    border-bottom-color: #166ee1;
  }

  /* Compact Source Context Strip */
  .bbg-context-bar {
    background: #f7f8fa;
    border-bottom: 1px solid #e2e5ea;
    padding: 8px 12px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    flex-shrink: 0;
  }
  .bbg-context-field {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .bbg-context-tag {
    font-size: 11px;
    font-weight: 600;
    color: #616670;
    white-space: nowrap;
  }

  /* Main Container */
  .bbg-main {
    flex: 1;
    padding: 12px;
    max-width: 1120px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* Airtable Flat Hairline Section / Card */
  .bbg-card {
    background: #ffffff;
    border: 1px solid #e2e5ea;
    border-radius: 6px;
    overflow: visible;
  }
  .bbg-card-header {
    padding: 9px 12px;
    border-bottom: 1px solid #e2e5ea;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: #ffffff;
    border-top-left-radius: 6px;
    border-top-right-radius: 6px;
  }
  .bbg-card-body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .bbg-split {
    display: grid;
    grid-template-columns: minmax(270px, 1fr) minmax(300px, 1.35fr);
    gap: 12px;
    align-items: start;
  }
  @media (max-width: 700px) {
    .bbg-split { grid-template-columns: 1fr; }
  }

  /* Labels & Form Controls (Airtable style) */
  .bbg-label {
    display: block;
    font-size: 11.5px;
    font-weight: 600;
    color: #3d4149;
    margin-bottom: 4px;
  }
  .bbg-input, .bbg-select, .bbg-textarea {
    width: 100%;
    border: 1px solid #d5d9df;
    border-radius: 6px;
    padding: 5px 9px;
    font-size: 12.5px;
    color: #1d1f25;
    background: #ffffff;
    font-family: inherit;
    transition: border-color 120ms ease, box-shadow 120ms ease;
  }
  .bbg-input, .bbg-select { height: 32px; }
  .bbg-input:hover:not(:disabled), .bbg-select:hover:not(:disabled), .bbg-textarea:hover:not(:disabled) {
    border-color: #b8bfc9;
  }
  .bbg-input:focus, .bbg-select:focus, .bbg-textarea:focus {
    outline: none;
    border-color: #166ee1;
    box-shadow: 0 0 0 2px rgba(22, 110, 225, 0.16);
  }
  .bbg-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  /* Airtable Buttons */
  .bbg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 32px;
    padding: 0 11px;
    border-radius: 6px;
    border: 1px solid #d5d9df;
    background: #ffffff;
    color: #1d1f25;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    box-shadow: 0 1px 1px rgba(0, 0, 0, 0.03);
    transition: background-color 120ms ease, border-color 120ms ease;
  }
  .bbg-btn:hover:not(:disabled) { background: #f5f6f8; border-color: #c4c9d1; }
  .bbg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .bbg-btn-primary {
    background: #166ee1;
    border-color: #166ee1;
    color: #ffffff;
    font-weight: 600;
  }
  .bbg-btn-primary:hover:not(:disabled) {
    background: #125ec2;
    border-color: #125ec2;
  }
  .bbg-btn-sm { height: 28px; padding: 0 8px; font-size: 12px; }
  .bbg-btn-danger { color: #dc2626; border-color: #f3c6c6; }
  .bbg-btn-danger:hover:not(:disabled) { background: #fef2f2; border-color: #fca5a5; }

  /* Subtabs (matching screenshot's exact underline style) */
  .bbg-subtabs {
    display: flex;
    border-bottom: 1px solid #e2e5ea;
    background: #ffffff;
    overflow-x: auto;
    padding: 0 8px;
  }
  .bbg-subtab {
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    padding: 9px 10px;
    font-size: 12px;
    font-weight: 500;
    color: #616670;
    cursor: pointer;
    white-space: nowrap;
  }
  .bbg-subtab:hover { color: #1d1f25; }
  .bbg-subtab.active {
    color: #166ee1;
    font-weight: 600;
    border-bottom-color: #166ee1;
  }

  /* Barcode Stage */
  .bbg-stage {
    min-height: 136px;
    background: #f7f8fa;
    border-bottom: 1px solid #e2e5ea;
    padding: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bbg-canvas-frame {
    background: #ffffff;
    border: 1px solid #e2e5ea;
    border-radius: 6px;
    padding: 10px;
    max-width: 100%;
    overflow: auto;
  }

  .bbg-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .bbg-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .bbg-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }

  .bbg-alert {
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .bbg-alert-success { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; }
  .bbg-alert-warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
  .bbg-alert-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }

  .bbg-dropdown {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 60;
    background: #ffffff;
    border: 1px solid #d5d9df;
    border-radius: 6px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    padding: 8px;
  }
  .bbg-list-scroll {
    max-height: 190px;
    overflow-y: auto;
    margin-top: 6px;
  }
  .bbg-list-item {
    width: 100%;
    text-align: left;
    border: 0;
    background: transparent;
    padding: 6px 8px;
    border-radius: 4px;
    font-size: 12px;
    color: #1d1f25;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .bbg-list-item:hover { background: #f5f6f8; }
  .bbg-list-item.active { background: #eef5ff; color: #166ee1; font-weight: 600; }

  .bbg-progress-track {
    height: 6px;
    border-radius: 999px;
    background: #e2e5ea;
    overflow: hidden;
  }
  .bbg-progress-fill {
    height: 100%;
    background: #166ee1;
    transition: width 150ms ease;
  }

  .bbg-label-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 8px;
  }
  .bbg-label-card {
    border: 1px dashed #d5d9df;
    border-radius: 6px;
    padding: 8px;
    background: #ffffff;
    text-align: center;
  }
  .bbg-label-card img { max-width: 100%; height: auto; display: block; margin: 0 auto 6px; }

  @media print {
    .bbg-no-print { display: none !important; }
    body, .bbg-shell { background: #ffffff !important; }
  }
`;
