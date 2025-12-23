/**
 * Al-Raid CORTEX AI Widget - Enhanced Version
 * Embeddable AI Assistant with Live Chart Preview
 * 
 * Usage:
 *   <script src="ai-widget.js"></script>
 *   <script>
 *     AIWidget.setDataSource(13);  // SPL-DuckDB
 *     AIWidget.setDashboardId(3);  // Dashboard to add charts to
 *   </script>
 */
(function() {
  'use strict';
  
  // Load ECharts dynamically
  const echartsScript = document.createElement('script');
  echartsScript.src = 'https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js';
  document.head.appendChild(echartsScript);
  
  // Configuration
  const CONFIG = {
    backendUrl: 'http://127.0.0.1:5000',
    dataSourceId: 13,  // SPL-DuckDB default
    aiDashboardId: null,
    theme: 'dark'
  };
  
  // Chart types for switcher
  const CHART_TYPES = [
    { id: 'bar', label: 'Bar', icon: '📊' },
    { id: 'pie', label: 'Pie', icon: '🥧' },
    { id: 'line', label: 'Line', icon: '📈' },
    { id: 'donut', label: 'Donut', icon: '🍩' },
    { id: 'area', label: 'Area', icon: '📉' }
  ];
  
  // Inject styles
  const style = document.createElement('style');
  style.textContent = `
    /* AI Widget Styles - Enhanced */
    .aiw-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 99998;
      opacity: 0;
      visibility: hidden;
      transition: all 0.25s ease;
    }
    .aiw-backdrop.open {
      opacity: 1;
      visibility: visible;
    }
    
    .aiw-panel {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 480px;
      max-width: 100vw;
      background: #0a0a0a;
      border-left: 1px solid rgba(255, 255, 255, 0.08);
      z-index: 99999;
      display: flex;
      flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', sans-serif;
      color: #f5f5f7;
      transform: translateX(100%);
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      -webkit-font-smoothing: antialiased;
    }
    .aiw-panel.open {
      transform: translateX(0);
    }
    
    .aiw-header {
      padding: 20px 24px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: linear-gradient(180deg, #141414 0%, #0a0a0a 100%);
    }
    
    .aiw-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    
    .aiw-logo {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #8b5cf6 0%, #0071e3 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
    
    .aiw-title {
      font-size: 17px;
      font-weight: 600;
      letter-spacing: -0.3px;
    }
    
    .aiw-close {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.06);
      border: none;
      color: #86868b;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s;
    }
    .aiw-close:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #f5f5f7;
    }
    .aiw-close svg {
      width: 16px;
      height: 16px;
    }
    
    .aiw-tabs {
      display: flex;
      gap: 6px;
      padding: 14px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: #0d0d0d;
    }
    
    .aiw-tab {
      flex: 1;
      padding: 12px 16px;
      border-radius: 10px;
      border: none;
      background: transparent;
      color: #6e6e73;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.2s;
      font-family: inherit;
    }
    .aiw-tab:hover {
      background: rgba(255, 255, 255, 0.04);
      color: #86868b;
    }
    .aiw-tab.active {
      background: rgba(0, 113, 227, 0.15);
      color: #0071e3;
    }
    .aiw-tab svg {
      width: 16px;
      height: 16px;
    }
    
    .aiw-body {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
    }
    
    .aiw-body::-webkit-scrollbar {
      width: 6px;
    }
    .aiw-body::-webkit-scrollbar-track {
      background: transparent;
    }
    .aiw-body::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
    }
    
    .aiw-messages {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    
    .aiw-msg {
      max-width: 90%;
      padding: 14px 18px;
      font-size: 14px;
      line-height: 1.6;
      animation: aiw-fadeIn 0.2s ease;
    }
    
    @keyframes aiw-fadeIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    .aiw-msg.user {
      align-self: flex-end;
      background: #0071e3;
      border-radius: 18px 18px 6px 18px;
      color: white;
    }
    
    .aiw-msg.assistant {
      align-self: flex-start;
      background: #1c1c1e;
      border-radius: 18px 18px 18px 6px;
      border: 1px solid rgba(255, 255, 255, 0.06);
      max-width: 100%;
    }
    
    .aiw-msg.error {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: #fca5a5;
    }
    
    /* Markdown formatted content */
    .aiw-msg.assistant h2, .aiw-msg.assistant h3 {
      color: #0071e3;
      margin: 14px 0 8px;
      font-size: 14px;
      font-weight: 600;
      border-bottom: 1px solid rgba(0, 113, 227, 0.2);
      padding-bottom: 4px;
    }
    .aiw-msg.assistant h2:first-child, .aiw-msg.assistant h3:first-child {
      margin-top: 0;
    }
    .aiw-msg.assistant ul, .aiw-msg.assistant ol {
      margin: 10px 0;
      padding-left: 20px;
    }
    .aiw-msg.assistant li {
      margin: 6px 0;
      line-height: 1.5;
    }
    .aiw-msg.assistant strong {
      color: #f5f5f7;
      font-weight: 600;
    }
    .aiw-msg.assistant p {
      margin: 10px 0;
    }
    .aiw-msg.assistant p:first-child {
      margin-top: 0;
    }
    .aiw-msg.assistant p:last-child {
      margin-bottom: 0;
    }
    
    .aiw-empty {
      text-align: center;
      padding: 48px 24px;
      color: #6e6e73;
    }
    
    .aiw-empty-icon {
      font-size: 56px;
      margin-bottom: 20px;
      opacity: 0.8;
    }
    
    .aiw-empty h4 {
      font-size: 16px;
      font-weight: 600;
      color: #f5f5f7;
      margin: 0 0 8px;
    }
    
    .aiw-empty p {
      font-size: 13px;
      margin: 0;
      line-height: 1.5;
    }
    
    .aiw-examples {
      margin-top: 24px;
      text-align: left;
      background: #1c1c1e;
      padding: 16px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.06);
    }
    
    .aiw-examples-title {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #86868b;
      margin-bottom: 12px;
    }
    
    .aiw-example-item {
      display: block;
      width: 100%;
      padding: 10px 12px;
      margin-bottom: 6px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid transparent;
      border-radius: 8px;
      font-size: 12px;
      color: #86868b;
      text-align: left;
      cursor: pointer;
      transition: all 0.15s;
      font-family: inherit;
    }
    .aiw-example-item:last-child {
      margin-bottom: 0;
    }
    .aiw-example-item:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.1);
      color: #f5f5f7;
    }
    
    /* Chart Result - Enhanced */
    .aiw-chart-result {
      background: #1c1c1e;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      overflow: hidden;
      animation: aiw-fadeIn 0.3s ease;
    }
    
    .aiw-chart-header {
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    
    .aiw-chart-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 4px;
    }
    
    .aiw-chart-desc {
      font-size: 12px;
      color: #86868b;
      margin: 0;
    }
    
    /* Chart Type Switcher */
    .aiw-chart-types {
      padding: 12px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      background: #141414;
    }
    
    .aiw-chart-types-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6e6e73;
      margin-bottom: 8px;
    }
    
    .aiw-chart-types-btns {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    
    .aiw-chart-type-btn {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: #86868b;
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s;
      font-family: inherit;
    }
    .aiw-chart-type-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #f5f5f7;
    }
    .aiw-chart-type-btn.active {
      background: rgba(0, 113, 227, 0.15);
      border-color: #0071e3;
      color: #0071e3;
    }
    
    /* Chart Preview */
    .aiw-chart-preview {
      padding: 16px 20px;
      background: #0d0d0d;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    
    .aiw-chart-preview-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6e6e73;
      margin-bottom: 12px;
    }
    
    .aiw-chart-canvas {
      height: 220px;
      width: 100%;
      border-radius: 8px;
      overflow: hidden;
    }
    
    .aiw-chart-sql {
      padding: 14px 20px;
      background: #0d0d0d;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    
    .aiw-chart-sql-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      padding: 4px 0;
    }
    
    .aiw-chart-sql-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6e6e73;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    .aiw-chart-sql-toggle {
      font-size: 10px;
      color: #6e6e73;
    }
    
    .aiw-copy-btn {
      background: none;
      border: none;
      color: #6e6e73;
      cursor: pointer;
      font-size: 11px;
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      border-radius: 4px;
      transition: all 0.15s;
      font-family: inherit;
    }
    .aiw-copy-btn:hover {
      background: rgba(255, 255, 255, 0.06);
      color: #f5f5f7;
    }
    
    .aiw-chart-sql pre {
      margin: 8px 0 0;
      font-size: 11px;
      font-family: 'SF Mono', Monaco, 'Cascadia Code', monospace;
      color: #a1a1aa;
      white-space: pre-wrap;
      word-break: break-word;
      line-height: 1.5;
      max-height: 100px;
      overflow: auto;
    }
    
    .aiw-chart-sql.collapsed pre {
      display: none;
    }
    
    .aiw-chart-meta {
      padding: 12px 20px;
      display: flex;
      gap: 16px;
      font-size: 12px;
      color: #6e6e73;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    
    .aiw-chart-meta span {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    /* Success banner */
    .aiw-success-banner {
      padding: 12px 20px;
      background: rgba(34, 197, 94, 0.1);
      border-bottom: 1px solid rgba(34, 197, 94, 0.2);
      display: flex;
      align-items: center;
      gap: 8px;
      color: #22c55e;
      font-size: 13px;
      font-weight: 500;
    }
    
    .aiw-chart-actions {
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    
    .aiw-btn {
      padding: 12px 20px;
      border-radius: 10px;
      border: none;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.2s;
      font-family: inherit;
    }
    
    .aiw-btn-primary {
      background: #0071e3;
      color: white;
    }
    .aiw-btn-primary:hover {
      background: #0077ed;
    }
    .aiw-btn-primary:disabled {
      background: #1c1c1e;
      color: #6e6e73;
      cursor: not-allowed;
    }
    
    .aiw-btn-row {
      display: flex;
      gap: 10px;
    }
    
    .aiw-btn-secondary {
      flex: 1;
      background: rgba(255, 255, 255, 0.06);
      color: #f5f5f7;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .aiw-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    
    .aiw-footer {
      padding: 16px 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      background: #0d0d0d;
    }
    
    .aiw-loading {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: #1c1c1e;
      border-radius: 10px;
      margin-bottom: 12px;
      font-size: 13px;
      color: #86868b;
      animation: aiw-fadeIn 0.2s ease;
    }
    
    .aiw-loading-dots {
      display: flex;
      gap: 4px;
    }
    
    .aiw-loading-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #0071e3;
      animation: aiw-bounce 1.4s ease-in-out infinite both;
    }
    .aiw-loading-dot:nth-child(1) { animation-delay: -0.32s; }
    .aiw-loading-dot:nth-child(2) { animation-delay: -0.16s; }
    
    @keyframes aiw-bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }
    
    .aiw-input-wrap {
      display: flex;
      gap: 10px;
      align-items: flex-end;
    }
    
    .aiw-input {
      flex: 1;
      padding: 14px 18px;
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: #1c1c1e;
      color: #f5f5f7;
      font-size: 14px;
      resize: none;
      font-family: inherit;
      transition: border-color 0.2s;
    }
    .aiw-input:focus {
      outline: none;
      border-color: rgba(0, 113, 227, 0.5);
    }
    .aiw-input::placeholder {
      color: #6e6e73;
    }
    
    .aiw-send {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      border: none;
      background: #0071e3;
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .aiw-send:hover:not(:disabled) {
      background: #0077ed;
      transform: scale(1.02);
    }
    .aiw-send:disabled {
      background: #1c1c1e;
      color: #6e6e73;
      cursor: not-allowed;
    }
    .aiw-send svg {
      width: 20px;
      height: 20px;
    }
    
    .aiw-clear {
      margin-top: 10px;
      width: 100%;
      padding: 8px;
      background: none;
      border: none;
      color: #6e6e73;
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: color 0.15s;
      font-family: inherit;
    }
    .aiw-clear:hover {
      color: #86868b;
    }
    
    .aiw-fab {
      position: fixed;
      bottom: 28px;
      right: 28px;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      border: none;
      background: linear-gradient(135deg, #8b5cf6 0%, #0071e3 100%);
      color: white;
      cursor: pointer;
      box-shadow: 0 8px 32px rgba(139, 92, 246, 0.4), 0 2px 8px rgba(0, 0, 0, 0.2);
      z-index: 99997;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .aiw-fab:hover {
      transform: scale(1.08);
      box-shadow: 0 12px 40px rgba(139, 92, 246, 0.5), 0 4px 12px rgba(0, 0, 0, 0.3);
    }
    .aiw-fab.open {
      transform: rotate(45deg);
    }
    .aiw-fab svg {
      width: 28px;
      height: 28px;
      transition: transform 0.25s;
    }
    
    .aiw-toast {
      position: fixed;
      bottom: 100px;
      right: 28px;
      padding: 14px 20px;
      background: #1c1c1e;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      color: #f5f5f7;
      font-size: 13px;
      font-weight: 500;
      z-index: 100000;
      display: flex;
      align-items: center;
      gap: 10px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      animation: aiw-slideUp 0.3s ease, aiw-slideDown 0.3s ease 2.7s forwards;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    
    .aiw-toast.success {
      border-color: rgba(52, 199, 89, 0.3);
    }
    .aiw-toast.error {
      border-color: rgba(239, 68, 68, 0.3);
    }
    
    @keyframes aiw-slideUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes aiw-slideDown {
      from { opacity: 1; transform: translateY(0); }
      to { opacity: 0; transform: translateY(20px); }
    }
  `;
  document.head.appendChild(style);
  
  // Icons
  const Icons = {
    sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><path d="M20 6L9 17l-5-5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>'
  };
  
  // Create widget DOM
  const container = document.createElement('div');
  container.id = 'aiw-container';
  container.innerHTML = `
    <div class="aiw-backdrop" id="aiw-backdrop"></div>
    <div class="aiw-panel" id="aiw-panel">
      <div class="aiw-header">
        <div class="aiw-brand">
          <div class="aiw-logo">${Icons.sparkle}</div>
          <span class="aiw-title">AI Assistant</span>
        </div>
        <button class="aiw-close" id="aiw-close">${Icons.close}</button>
      </div>
      
      <div class="aiw-tabs">
        <button class="aiw-tab active" data-mode="chat">
          ${Icons.chat}
          <span>Chat</span>
        </button>
        <button class="aiw-tab" data-mode="chart">
          ${Icons.chart}
          <span>Build Chart</span>
        </button>
      </div>
      
      <div class="aiw-body" id="aiw-body"></div>
      
      <div class="aiw-footer" id="aiw-footer">
        <div class="aiw-input-wrap">
          <textarea class="aiw-input" id="aiw-input" rows="2" placeholder="Ask about your data..."></textarea>
          <button class="aiw-send" id="aiw-send">${Icons.send}</button>
        </div>
      </div>
    </div>
    
    <button class="aiw-fab" id="aiw-fab">${Icons.sparkle}</button>
  `;
  document.body.appendChild(container);
  
  // State
  const state = {
    isOpen: false,
    mode: 'chat',
    messages: [],
    conversationId: null,
    isLoading: false,
    lastChart: null,
    selectedChartType: null,
    copiedSql: false,
    sqlCollapsed: true,
    addedSuccess: false,
    chartInstance: null
  };
  
  // DOM refs
  const els = {
    backdrop: document.getElementById('aiw-backdrop'),
    panel: document.getElementById('aiw-panel'),
    close: document.getElementById('aiw-close'),
    body: document.getElementById('aiw-body'),
    footer: document.getElementById('aiw-footer'),
    input: document.getElementById('aiw-input'),
    send: document.getElementById('aiw-send'),
    fab: document.getElementById('aiw-fab'),
    tabs: document.querySelectorAll('.aiw-tab')
  };
  
  // Toggle panel
  function toggle() {
    state.isOpen = !state.isOpen;
    els.panel.classList.toggle('open', state.isOpen);
    els.backdrop.classList.toggle('open', state.isOpen);
    els.fab.classList.toggle('open', state.isOpen);
    if (state.isOpen) {
      setTimeout(() => els.input.focus(), 100);
    }
  }
  
  // Show toast notification
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `aiw-toast ${type}`;
    toast.innerHTML = `${type === 'success' ? '✓' : '✕'} ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
  
  // Simple markdown to HTML converter
  function parseMarkdown(text) {
    if (!text) return '';
    
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h3>$1</h3>')
      .replace(/^# (.+)$/gm, '<h2>$1</h2>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^- (.+)$/gm, '<li>$1</li>')
      .replace(/^• (.+)$/gm, '<li>$1</li>')
      .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
      .replace(/^(?!<[hul]|<li)(.+)$/gm, '<p>$1</p>')
      .replace(/<\/ul>\n*<ul>/g, '')
      .replace(/<p><\/p>/g, '');
    
    return html;
  }
  
  // Build ECharts option from data
  function buildChartOption(data, chartType) {
    if (!data || !data.rows || data.rows.length === 0) return null;
    
    const columns = data.columns.map(c => c.name);
    const xCol = columns[0];
    const yCol = columns.length > 1 ? columns[1] : columns[0];
    
    const labels = data.rows.map(r => r[xCol]);
    const values = data.rows.map(r => parseFloat(r[yCol]) || 0);
    
    const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];
    
    if (chartType === 'pie' || chartType === 'donut') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
        legend: { bottom: 10, textStyle: { color: '#86868b', fontSize: 10 } },
        series: [{
          type: 'pie',
          radius: chartType === 'donut' ? ['45%', '70%'] : '70%',
          center: ['50%', '45%'],
          data: labels.map((label, i) => ({
            name: String(label).substring(0, 20),
            value: values[i],
            itemStyle: { color: colors[i % colors.length] }
          })),
          label: { show: true, color: '#f5f5f7', fontSize: 10 },
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } }
        }]
      };
    }
    
    if (chartType === 'line' || chartType === 'area') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis' },
        grid: { left: 50, right: 20, top: 20, bottom: 40 },
        xAxis: {
          type: 'category',
          data: labels.map(l => String(l).substring(0, 15)),
          axisLabel: { color: '#86868b', fontSize: 10, rotate: labels.length > 6 ? 30 : 0 },
          axisLine: { lineStyle: { color: '#333' } }
        },
        yAxis: {
          type: 'value',
          axisLabel: { color: '#86868b', fontSize: 10 },
          splitLine: { lineStyle: { color: '#222' } }
        },
        series: [{
          type: 'line',
          data: values,
          smooth: true,
          areaStyle: chartType === 'area' ? { opacity: 0.3 } : undefined,
          lineStyle: { width: 3 },
          itemStyle: { color: '#3b82f6' }
        }]
      };
    }
    
    // Default: bar chart
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      grid: { left: 60, right: 20, top: 20, bottom: 50 },
      xAxis: {
        type: 'category',
        data: labels.map(l => String(l).substring(0, 15)),
        axisLabel: { color: '#86868b', fontSize: 10, rotate: labels.length > 5 ? 35 : 0 },
        axisLine: { lineStyle: { color: '#333' } }
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: '#86868b', fontSize: 10 },
        splitLine: { lineStyle: { color: '#222' } }
      },
      series: [{
        type: 'bar',
        data: values.map((v, i) => ({ value: v, itemStyle: { color: colors[i % colors.length] } })),
        barMaxWidth: 50,
        itemStyle: { borderRadius: [4, 4, 0, 0] }
      }]
    };
  }
  
  // Render chart preview
  function renderChartPreview() {
    if (!state.lastChart?.data_sample || typeof echarts === 'undefined') return;
    
    const container = document.getElementById('aiw-chart-canvas');
    if (!container) return;
    
    const chartType = state.selectedChartType || state.lastChart.chart_type || 'bar';
    const option = buildChartOption(state.lastChart.data_sample, chartType);
    
    if (!option) return;
    
    if (state.chartInstance) {
      state.chartInstance.dispose();
    }
    
    state.chartInstance = echarts.init(container, 'dark');
    state.chartInstance.setOption(option);
  }
  
  // Render body content
  function render() {
    if (state.mode === 'chat') {
      renderChat();
    } else {
      renderChartBuilder();
    }
  }
  
  function renderChat() {
    if (state.messages.length === 0) {
      els.body.innerHTML = `
        <div class="aiw-empty">
          <div class="aiw-empty-icon">💬</div>
          <h4>Ask about your data</h4>
          <p>Get insights, trends, and answers from your dashboards.</p>
          <div class="aiw-examples">
            <div class="aiw-examples-title">Try asking</div>
            <button class="aiw-example-item">"What's our total revenue this year?"</button>
            <button class="aiw-example-item">"Show me fan engagement by region"</button>
            <button class="aiw-example-item">"What are the top product categories?"</button>
          </div>
        </div>
      `;
      els.body.querySelectorAll('.aiw-example-item').forEach(btn => {
        btn.onclick = () => {
          els.input.value = btn.textContent.replace(/"/g, '');
          els.input.focus();
        };
      });
    } else {
      els.body.innerHTML = '<div class="aiw-messages">' +
        state.messages.map(m => {
          if (m.role === 'user') {
            return `<div class="aiw-msg user">${escapeHtml(m.content)}</div>`;
          } else if (m.role === 'error') {
            return `<div class="aiw-msg error">${escapeHtml(m.content)}</div>`;
          } else {
            return `<div class="aiw-msg assistant">${parseMarkdown(m.content)}</div>`;
          }
        }).join('') +
        '</div>';
      els.body.scrollTop = els.body.scrollHeight;
    }
    
    updateFooter();
  }
  
  function renderChartBuilder() {
    if (!state.lastChart) {
      els.body.innerHTML = `
        <div class="aiw-empty">
          <div class="aiw-empty-icon">📊</div>
          <h4>Build a chart with AI</h4>
          <p>Describe what you want to visualize in plain English.</p>
          <div class="aiw-examples">
            <div class="aiw-examples-title">Try these</div>
            <button class="aiw-example-item">"Revenue by category as a pie chart"</button>
            <button class="aiw-example-item">"Monthly purchase trend"</button>
            <button class="aiw-example-item">"Top 10 fans by engagement score"</button>
          </div>
        </div>
      `;
      els.body.querySelectorAll('.aiw-example-item').forEach(btn => {
        btn.onclick = () => {
          els.input.value = btn.textContent.replace(/"/g, '');
          els.input.focus();
        };
      });
    } else {
      const chart = state.lastChart;
      const currentType = state.selectedChartType || chart.chart_type || 'bar';
      
      els.body.innerHTML = `
        <div class="aiw-chart-result">
          <div class="aiw-chart-header">
            <h3 class="aiw-chart-title">${escapeHtml(chart.visual_json?.title || 'Generated Chart')}</h3>
            <p class="aiw-chart-desc">${escapeHtml(chart.visual_json?.description || '')}</p>
          </div>
          
          <!-- Chart Type Switcher -->
          <div class="aiw-chart-types">
            <div class="aiw-chart-types-label">Chart Type</div>
            <div class="aiw-chart-types-btns">
              ${CHART_TYPES.map(t => `
                <button class="aiw-chart-type-btn ${currentType === t.id ? 'active' : ''}" data-type="${t.id}">
                  ${t.icon} ${t.label}
                </button>
              `).join('')}
            </div>
          </div>
          
          <!-- Chart Preview -->
          <div class="aiw-chart-preview">
            <div class="aiw-chart-preview-label">Chart Preview</div>
            <div class="aiw-chart-canvas" id="aiw-chart-canvas"></div>
          </div>
          
          <!-- SQL (Collapsible) -->
          <div class="aiw-chart-sql ${state.sqlCollapsed ? 'collapsed' : ''}">
            <div class="aiw-chart-sql-header" id="aiw-sql-toggle">
              <span class="aiw-chart-sql-label">
                <span class="aiw-chart-sql-toggle">${state.sqlCollapsed ? '▶' : '▼'}</span>
                Generated SQL
              </span>
              <button class="aiw-copy-btn" id="aiw-copy-sql">
                ${state.copiedSql ? Icons.check + ' Copied' : Icons.copy + ' Copy'}
              </button>
            </div>
            <pre>${escapeHtml(chart.sql)}</pre>
          </div>
          
          <div class="aiw-chart-meta">
            <span>📊 ${currentType}</span>
            <span>📋 ${chart.data_sample?.rows?.length || 0} rows</span>
          </div>
          
          ${state.addedSuccess ? `
            <div class="aiw-success-banner">
              ✓ Chart added to dashboard!
            </div>
          ` : ''}
          
          <div class="aiw-chart-actions">
            ${CONFIG.aiDashboardId ? `
              <button class="aiw-btn aiw-btn-primary" id="aiw-add-chart">
                ${Icons.plus} Add to Dashboard
              </button>
            ` : ''}
            <div class="aiw-btn-row">
              <button class="aiw-btn aiw-btn-secondary" id="aiw-new-chart">
                New Chart
              </button>
            </div>
          </div>
        </div>
      `;
      
      // Bind chart type buttons
      els.body.querySelectorAll('.aiw-chart-type-btn').forEach(btn => {
        btn.onclick = () => {
          state.selectedChartType = btn.dataset.type;
          render();
          setTimeout(renderChartPreview, 50);
        };
      });
      
      // SQL toggle
      const sqlToggle = document.getElementById('aiw-sql-toggle');
      if (sqlToggle) {
        sqlToggle.onclick = (e) => {
          if (e.target.closest('.aiw-copy-btn')) return;
          state.sqlCollapsed = !state.sqlCollapsed;
          render();
          setTimeout(renderChartPreview, 50);
        };
      }
      
      // Copy SQL
      const copyBtn = document.getElementById('aiw-copy-sql');
      if (copyBtn) {
        copyBtn.onclick = (e) => {
          e.stopPropagation();
          navigator.clipboard.writeText(chart.sql);
          state.copiedSql = true;
          render();
          setTimeout(() => { state.copiedSql = false; render(); setTimeout(renderChartPreview, 50); }, 2000);
          setTimeout(renderChartPreview, 50);
        };
      }
      
      // Add to dashboard
      const addBtn = document.getElementById('aiw-add-chart');
      if (addBtn) {
        addBtn.onclick = addChartToDashboard;
      }
      
      // New chart
      const newBtn = document.getElementById('aiw-new-chart');
      if (newBtn) {
        newBtn.onclick = () => {
          state.lastChart = null;
          state.selectedChartType = null;
          state.addedSuccess = false;
          render();
        };
      }
      
      // Render chart after DOM is ready
      setTimeout(renderChartPreview, 100);
    }
    
    updateFooter();
  }
  
  function updateFooter() {
    const hasContent = state.messages.length > 0 || state.lastChart;
    els.footer.innerHTML = `
      ${state.isLoading ? `
        <div class="aiw-loading">
          <div class="aiw-loading-dots">
            <div class="aiw-loading-dot"></div>
            <div class="aiw-loading-dot"></div>
            <div class="aiw-loading-dot"></div>
          </div>
          <span>${state.mode === 'chat' ? 'AI is thinking...' : 'Building your chart...'}</span>
        </div>
      ` : ''}
      <div class="aiw-input-wrap">
        <textarea class="aiw-input" id="aiw-input" rows="2" 
          placeholder="${state.mode === 'chat' ? 'Ask about your data...' : 'Describe the chart you want...'}"
          ${state.isLoading ? 'disabled' : ''}></textarea>
        <button class="aiw-send" id="aiw-send" ${state.isLoading ? 'disabled' : ''}>${Icons.send}</button>
      </div>
      ${hasContent ? `
        <button class="aiw-clear" id="aiw-clear">
          ${Icons.refresh} Clear conversation
        </button>
      ` : ''}
    `;
    
    els.input = document.getElementById('aiw-input');
    els.send = document.getElementById('aiw-send');
    
    els.input.onkeydown = handleKeyDown;
    els.send.onclick = send;
    
    const clearBtn = document.getElementById('aiw-clear');
    if (clearBtn) {
      clearBtn.onclick = () => {
        state.messages = [];
        state.conversationId = null;
        state.lastChart = null;
        state.selectedChartType = null;
        state.addedSuccess = false;
        render();
      };
    }
  }
  
  // Send message
  async function send() {
    const text = els.input.value.trim();
    if (!text || state.isLoading) return;
    
    els.input.value = '';
    state.isLoading = true;
    render();
    
    if (state.mode === 'chat') {
      state.messages.push({ role: 'user', content: text });
      render();
      
      try {
        const resp = await fetch(`${CONFIG.backendUrl}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversation_id: state.conversationId,
            data_source_id: CONFIG.dataSourceId,
            dashboard_id: CONFIG.aiDashboardId,
            messages: state.messages
          })
        });
        
        const data = await resp.json();
        
        if (!resp.ok) {
          throw new Error(data.error || 'Request failed');
        }
        
        state.conversationId = data.conversation_id;
        state.messages.push({
          role: 'assistant',
          content: data.message?.content || 'No response received'
        });
      } catch (err) {
        state.messages.push({
          role: 'error',
          content: 'Error: ' + err.message
        });
      }
    } else {
      try {
        const resp = await fetch(`${CONFIG.backendUrl}/api/ai/build-chart`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data_source_id: CONFIG.dataSourceId,
            question: text,
            retry_limit: 2
          })
        });
        
        const data = await resp.json();
        
        if (!data.success) {
          throw new Error(data.error || 'Failed to build chart');
        }
        
        state.lastChart = data;
        state.selectedChartType = data.chart_type;
        state.addedSuccess = false;
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    }
    
    state.isLoading = false;
    render();
    
    if (state.mode === 'chart' && state.lastChart) {
      setTimeout(renderChartPreview, 100);
    }
    
    els.input.focus();
  }
  
  // Add chart to dashboard
  async function addChartToDashboard() {
    if (!state.lastChart) return;
    
    if (!CONFIG.aiDashboardId) {
      showToast('Dashboard not configured. Use AIWidget.setDashboardId(id)', 'error');
      return;
    }
    
    try {
      const chartType = state.selectedChartType || state.lastChart.chart_type || 'bar';
      
      const resp = await fetch(`${CONFIG.backendUrl}/api/dashboards/${CONFIG.aiDashboardId}/widgets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: state.lastChart.visual_json?.title || 'AI Generated Chart',
          chart_type: chartType,
          sql_query: state.lastChart.sql,
          data_source_id: CONFIG.dataSourceId,
          visual_config: {
            ...state.lastChart.visual_json,
            chartType: chartType
          },
          width: 4,
          height: 3
        })
      });
      
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || 'Failed to save');
      }
      
      state.addedSuccess = true;
      render();
      setTimeout(renderChartPreview, 50);
      showToast('Chart added to dashboard!', 'success');
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  }
  
  // Handle keyboard
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }
  
  // Escape HTML
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  // Event bindings
  els.fab.onclick = toggle;
  els.backdrop.onclick = toggle;
  els.close.onclick = toggle;
  
  els.tabs.forEach(tab => {
    tab.onclick = () => {
      state.mode = tab.dataset.mode;
      els.tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      render();
      if (state.mode === 'chart' && state.lastChart) {
        setTimeout(renderChartPreview, 100);
      }
    };
  });
  
  els.input.onkeydown = handleKeyDown;
  els.send.onclick = send;
  
  // Keyboard shortcut (Ctrl/Cmd + K)
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      toggle();
    }
  });
  
  // Initial render
  render();
  
  // Public API
  window.AIWidget = {
    open: () => { if (!state.isOpen) toggle(); },
    close: () => { if (state.isOpen) toggle(); },
    toggle: toggle,
    setDataSource: (id) => { CONFIG.dataSourceId = id; },
    setDashboardId: (id) => { CONFIG.aiDashboardId = id; },
    setBackendUrl: (url) => { CONFIG.backendUrl = url; },
    getConfig: () => ({ ...CONFIG })
  };
  
  console.log('AI Widget loaded (Enhanced). Press Ctrl+K or click the floating button to open.');
  console.log('Configure: AIWidget.setDataSource(13), AIWidget.setDashboardId(3)');
  
})();
