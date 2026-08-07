// Constants
const LOCAL_STORAGE_KEY_KEY = 'aether_gemini_api_key';
const LOCAL_STORAGE_LOGS_KEY = 'aether_anomaly_logs';

// App State
let state = {
  apiKey: localStorage.getItem(LOCAL_STORAGE_KEY_KEY) || '',
  logs: JSON.parse(localStorage.getItem(LOCAL_STORAGE_LOGS_KEY)) || [],
  chartInstance: null
};

// Quick Samples Database
const SAMPLE_LOGS = [
  "I usually study Semiconductor physics and data structures for 6 hours, but today I only studied 1 hour and spent 4 hours scrolling on my phone.",
  "I usually sleep 7 hours but slept 3 hours last night because I stayed up playing video games.",
  "Today was standard. I slept for 8 hours, did my daily 4 hours of coding practice, went to the gym for 1 hour, and felt quite productive.",
  "Normally I only drink 1 cup of coffee in the morning, but today I had 5 cups of espresso because I was tired, and now I feel super jittery and anxious."
];

// SVG Icon Assets
const ICONS = {
  check: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="diff-positive"><polyline points="20 6 9 17 4 12"/></svg>`,
  alert: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="diff-negative"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2-2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`
};

// DOM Elements Cache
const elements = {
  apiKeyInput: document.getElementById('api-key-input'),
  apiStatus: document.getElementById('api-status'),
  apiStatusText: document.getElementById('api-status-text'),
  logInput: document.getElementById('log-input'),
  logForm: document.getElementById('log-form'),
  btnDetect: document.getElementById('btn-detect'),
  btnSettings: document.getElementById('btn-settings'),
  settingsModal: document.getElementById('settings-modal'),
  settingsForm: document.getElementById('settings-form'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelSettings: document.getElementById('btn-cancel-settings'),
  btnSaveSettings: document.getElementById('btn-save-settings'),
  btnRunDiagnostics: document.getElementById('btn-run-diagnostics'),
  diagnosticsResults: document.getElementById('diagnostics-results'),
  resultsPanel: document.getElementById('results-panel'),
  resultContentWrapper: document.getElementById('result-content-wrapper'),
  historyWrapper: document.getElementById('history-wrapper'),
  chartCanvas: document.getElementById('anomaly-chart')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  updateApiStatusUI();
  renderHistory();
  initChart();
});

// Event Listeners Configuration
function setupEventListeners() {
  elements.btnSettings.addEventListener('click', openSettingsModal);
  elements.btnCloseModal.addEventListener('click', closeSettingsModal);
  elements.btnCancelSettings.addEventListener('click', closeSettingsModal);
  
  elements.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings();
  });
  
  elements.settingsModal.addEventListener('click', (e) => {
    if (e.target === elements.settingsModal) closeSettingsModal();
  });

  elements.logForm.addEventListener('submit', handleLogSubmit);
  
  // Escape key close support
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.settingsModal.classList.contains('active')) {
      closeSettingsModal();
    }
  });

  // Modal Focus Trap
  elements.settingsModal.addEventListener('keydown', handleFocusTrap);

  // Diagnostics Trigger
  elements.btnRunDiagnostics.addEventListener('click', runVisualDiagnostics);
}

// Focus Trap handler for Modal (A11y)
function handleFocusTrap(e) {
  if (e.key !== 'Tab') return;

  const focusableSelectors = 'input, button, [tabindex="0"]';
  const focusableElements = Array.from(elements.settingsModal.querySelectorAll(focusableSelectors))
    .filter(el => !el.disabled && el.tabIndex !== -1);
    
  if (focusableElements.length === 0) return;

  const firstEl = focusableElements[0];
  const lastEl = focusableElements[focusableElements.length - 1];

  if (e.shiftKey) {
    if (document.activeElement === firstEl) {
      lastEl.focus();
      e.preventDefault();
    }
  } else {
    if (document.activeElement === lastEl) {
      firstEl.focus();
      e.preventDefault();
    }
  }
}

// Sample Injection helper
window.fillSample = function(index) {
  if (SAMPLE_LOGS[index] !== undefined) {
    elements.logInput.value = SAMPLE_LOGS[index];
    elements.logInput.focus();
  }
}

// Settings modal controls
function openSettingsModal() {
  elements.apiKeyInput.value = state.apiKey;
  elements.settingsModal.classList.add('active');
  elements.apiKeyInput.focus(); // Accessibility: shift focus
}

function closeSettingsModal() {
  elements.settingsModal.classList.remove('active');
  elements.btnSettings.focus(); // Accessibility: return focus
}

function saveSettings() {
  const newKey = elements.apiKeyInput.value.trim();
  state.apiKey = newKey;
  localStorage.setItem(LOCAL_STORAGE_KEY_KEY, newKey);
  updateApiStatusUI();
  closeSettingsModal();
}

function updateApiStatusUI() {
  if (state.apiKey) {
    elements.apiStatus.className = 'api-badge configured';
    elements.apiStatusText.textContent = 'API Key Configured';
  } else {
    elements.apiStatus.className = 'api-badge missing';
    elements.apiStatusText.textContent = 'API Key Required';
  }
}

// Security: Strict HTML Escaping for XSS prevention
function escapeHtml(unsafe) {
  if (typeof unsafe !== 'string') return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// API Connection (Gemini 1.5 Flash REST client)
async function queryGemini(logText) {
  if (!state.apiKey) {
    openSettingsModal();
    throw new Error("Gemini API key is missing. Please configure it in Settings.");
  }

  // Input Validation (Efficiency & Security)
  if (logText.length > 2000) {
    throw new Error("Log entry is too long. Please keep it under 2000 characters.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${state.apiKey}`;
  
  // Refined System Instruction for Problem Statement Alignment
  const systemInstruction = 
    `You are an expert personal health and habit tracking Anomaly Detector. ` +
    `Your goal is to parse unstructured daily logs, compare them with normal/typical routines described in the text, ` +
    `and structure the response to identify deviations or anomalies in areas like health, sleep, expenses, or study hours.\n\n` +
    `You MUST return a strict JSON object that conforms EXACTLY to the following schema:\n` +
    `{\n` +
    `  "anomaly_detected": boolean,\n` +
    `  "deviation_level": "High" | "Medium" | "Low" | "None",\n` +
    `  "explanation": "A concise single-sentence summary of the detected deviation.",\n` +
    `  "metrics": [\n` +
    `    {\n` +
    `      "metric_name": "Name of habit or activity (e.g., Sleep, Studying, Scrolling, Coffee)",\n` +
    `      "usual_value": "Usual habit value from the text (e.g., 6 hours, 1 cup)",\n` +
    `      "today_value": "Today's value from the text (e.g., 1 hour, 5 cups)",\n` +
    `      "deviation_type": "positive_deviation" | "negative_deviation" | "none"\n` +
    `    }\n` +
    `  ]\n` +
    `}`;

  const payload = {
    contents: [{ parts: [{ text: `Analyze the following personal daily log:\n\n"${logText}"` }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
    systemInstruction: { parts: [{ text: systemInstruction }] }
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
  }

  const data = await response.json();
  
  try {
    const parsed = JSON.parse(data.candidates[0].content.parts[0].text);
    
    // Normalize anomaly_detected mapping to support string representation "True"/"False" from python instructions
    if (typeof parsed.anomaly_detected === 'string') {
      parsed.anomaly_detected = parsed.anomaly_detected.toLowerCase() === 'true';
    }
    
    return parsed;
  } catch (parseError) {
    throw new Error("Received malformed JSON from Gemini. Please try again.");
  }
}

// Handle submit
async function handleLogSubmit(e) {
  e.preventDefault();
  const logText = elements.logInput.value.trim();
  if (!logText) return;

  setLoadingState(true);

  try {
    const result = await queryGemini(logText);
    
    const logEntry = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      raw_log: logText,
      analysis: result
    };
    
    state.logs.unshift(logEntry);
    localStorage.setItem(LOCAL_STORAGE_LOGS_KEY, JSON.stringify(state.logs));
    
    renderReport(result);
    renderHistory();
    updateChart();
    
    elements.logInput.value = '';
    
  } catch (error) {
    showError(error.message);
  } finally {
    setLoadingState(false);
  }
}

// Accessibility: Manage ARIA states during loading
function setLoadingState(isLoading) {
  if (isLoading) {
    elements.btnDetect.disabled = true;
    elements.btnDetect.querySelector('span').textContent = 'Analyzing...';
    elements.resultContentWrapper.setAttribute('aria-busy', 'true');
    elements.resultContentWrapper.innerHTML = `
      <div class="result-placeholder">
        <div class="loading-spinner"></div>
        <p style="margin-top: 1.5rem;">Gemini is analyzing your data...</p>
      </div>
    `;
  } else {
    elements.btnDetect.disabled = false;
    elements.btnDetect.querySelector('span').textContent = 'Analyze for Anomalies';
    elements.resultContentWrapper.setAttribute('aria-busy', 'false');
  }
}

function showError(errorMessage) {
  elements.resultContentWrapper.innerHTML = `
    <div class="result-placeholder" style="color: #fca5a5;">
      <div class="placeholder-icon" style="background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.2); color: #ef4444;">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <p><strong>Analysis Failed</strong></p>
      <p class="help-text" style="color: #fca5a5; margin-top: 0.5rem; max-width: 320px;">${escapeHtml(errorMessage)}</p>
    </div>
  `;
}

// Render Results Report Card
function renderReport(analysis) {
  const isAnomaly = analysis.anomaly_detected;
  const devLevel = analysis.deviation_level || 'None';
  
  const statusClass = isAnomaly ? 'status-indicator anomaly' : 'status-indicator normal';
  const statusText = isAnomaly ? 'Anomaly Detected' : 'Normal Habits';
  
  const devBadge = isAnomaly 
    ? `<span class="deviation-badge ${escapeHtml(devLevel.toLowerCase())}">${escapeHtml(devLevel)} Deviation</span>` 
    : '';

  let metricsHtml = '';
  if (analysis.metrics && analysis.metrics.length > 0) {
    metricsHtml = `
      <div>
        <div class="explanation-title" style="margin-bottom: 0.75rem;">Parsed Dimensions</div>
        <div class="metrics-grid">
          ${analysis.metrics.map(m => {
            const devClass = m.deviation_type === 'negative_deviation' ? 'diff-negative' 
                           : m.deviation_type === 'positive_deviation' ? 'diff-positive' : '';
            const devSymbol = m.deviation_type === 'negative_deviation' ? '↓' 
                            : m.deviation_type === 'positive_deviation' ? '↑' : '•';
            return `
              <div class="metric-item">
                <span class="metric-name">${escapeHtml(m.metric_name)}</span>
                <div class="metric-values">
                  <span class="value-current">${escapeHtml(m.today_value)}</span>
                  <span class="value-usual">(${escapeHtml(m.usual_value)} usual)</span>
                </div>
                ${devSymbol !== '•' ? `<span class="metric-diff ${devClass}">${devSymbol} Deviation</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  elements.resultContentWrapper.innerHTML = `
    <div class="result-card-content">
      <div class="result-header">
        <div class="anomaly-status-wrapper">
          <div class="placeholder-icon" style="width: 36px; height: 36px; margin: 0; background: none; border: none;">
            ${isAnomaly ? ICONS.alert : ICONS.check}
          </div>
          <span class="${statusClass}">${statusText}</span>
        </div>
        ${devBadge}
      </div>
      <div class="explanation-box">
        <div class="explanation-title">Explanation</div>
        <div class="explanation-text">${escapeHtml(analysis.explanation)}</div>
      </div>
      ${metricsHtml}
    </div>
  `;
}

// Render database history log list
function renderHistory() {
  if (state.logs.length === 0) {
    elements.historyWrapper.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
        </svg>
        <p>No historical logs found.</p>
        <p class="help-text">Logs analyzed successfully are persisted locally here.</p>
      </div>
    `;
    return;
  }

  elements.historyWrapper.innerHTML = state.logs.map(entry => {
    const isAnomaly = entry.analysis.anomaly_detected;
    const badgeClass = isAnomaly ? 'timeline-badge anomaly' : 'timeline-badge normal';
    const badgeText = isAnomaly ? `${escapeHtml(entry.analysis.deviation_level)} Anomaly` : 'Normal';
    const dateStr = formatDate(entry.timestamp);

    return `
      <div class="timeline-item">
        <span class="timeline-time">${dateStr}</span>
        <span class="timeline-log" title="${escapeHtml(entry.raw_log)}">${escapeHtml(entry.raw_log)}</span>
        <div class="timeline-meta">
          <span class="${badgeClass}">${badgeText}</span>
          <button class="btn-delete-log" onclick="deleteLog(${entry.id})" title="Delete entry" aria-label="Delete entry">
            ${ICONS.trash}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// Delete Log helper
window.deleteLog = function(id) {
  state.logs = state.logs.filter(log => log.id !== id);
  localStorage.setItem(LOCAL_STORAGE_LOGS_KEY, JSON.stringify(state.logs));
  renderHistory();
  updateChart();
};

// Chart Setup & Rendering
function initChart() {
  if (typeof Chart === 'undefined') {
    console.warn("Chart.js is not loaded yet. Skipping chart initialization.");
    return;
  }
  const chartData = getChartData();
  
  state.chartInstance = new Chart(elements.chartCanvas, {
    type: 'bar',
    data: {
      labels: chartData.labels,
      datasets: [{
        label: 'Deviation Severity',
        data: chartData.data,
        backgroundColor: chartData.colors,
        borderRadius: 6,
        borderWidth: 0,
        barThickness: 20
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(context) {
              const severityNames = ['Normal', 'Low Deviation', 'Medium Deviation', 'High Deviation'];
              return `Status: ${severityNames[context.raw]}`;
            }
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 3,
          ticks: {
            stepSize: 1,
            color: '#64748b',
            callback: function(value) { return ['Normal', 'Low', 'Medium', 'High'][value]; }
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)' }
        },
        x: { ticks: { color: '#64748b' }, grid: { display: false } }
      }
    }
  });
}

function updateChart() {
  if (!state.chartInstance) return;
  const chartData = getChartData();
  state.chartInstance.data.labels = chartData.labels;
  state.chartInstance.data.datasets[0].data = chartData.data;
  state.chartInstance.data.datasets[0].backgroundColor = chartData.colors;
  state.chartInstance.update();
}

// Chart Data formatting
function getChartData() {
  const recentLogs = [...state.logs].slice(0, 10).reverse();
  const labels = [];
  const data = [];
  const colors = [];
  
  if (recentLogs.length === 0) {
    return { labels: ['No Data'], data: [0], colors: ['rgba(99, 102, 241, 0.2)'] };
  }

  recentLogs.forEach(log => {
    const date = new Date(log.timestamp);
    labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }));
    
    const isAnomaly = log.analysis.anomaly_detected;
    const severity = log.analysis.deviation_level;
    
    let value = 0, color = '#10b981'; // Default Normal
    
    if (isAnomaly) {
      if (severity === 'High') { value = 3; color = '#ef4444'; }
      else if (severity === 'Medium') { value = 2; color = '#f59e0b'; }
      else { value = 1; color = '#06b6d4'; }
    }
    
    data.push(value);
    colors.push(color);
  });
  
  return { labels, data, colors };
}

// Format Utilities
function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Code Testing Visual Diagnostics Runner
function runVisualDiagnostics() {
  elements.diagnosticsResults.innerHTML = `
    <div class="result-placeholder" style="padding: 1.5rem 0;">
      <div class="loading-spinner"></div>
      <p style="margin-top: 0.5rem; font-size: 0.85rem;">Running system tests...</p>
    </div>
  `;
  
  setTimeout(() => {
    const results = [];
    
    // Test 1: Local Storage
    try {
      localStorage.setItem('__aether_test__', '1');
      localStorage.removeItem('__aether_test__');
      results.push({ name: 'LocalStorage Access', status: 'pass', msg: 'Read/Write operations successful.' });
    } catch(e) {
      results.push({ name: 'LocalStorage Access', status: 'fail', msg: 'Blocked or Storage is full.' });
    }

    // Test 2: API Key Configuration
    if (!state.apiKey) {
      results.push({ name: 'API Key Config', status: 'warn', msg: 'No key configured. Anomaly detection will fail.' });
    } else if (state.apiKey.startsWith('AIza')) {
      results.push({ name: 'API Key Format', status: 'pass', msg: 'API Key has valid prefix formatting.' });
    } else {
      results.push({ name: 'API Key Format', status: 'warn', msg: 'Non-standard key format (should start with AIza).' });
    }

    // Test 3: Chart.js loading
    if (typeof Chart !== 'undefined') {
      results.push({ name: 'Chart.js Engine', status: 'pass', msg: `ChartJS v${Chart.version} active.` });
    } else {
      results.push({ name: 'Chart.js Engine', status: 'fail', msg: 'Deferred script loading timed out or failed.' });
    }

    // Test 4: Critical DOM Nodes Integrity
    const criticalNodes = ['logInput', 'logForm', 'btnDetect', 'resultContentWrapper', 'historyWrapper', 'settingsForm'];
    const missingNodes = criticalNodes.filter(node => !elements[node]);
    
    if (missingNodes.length === 0) {
      results.push({ name: 'DOM Node Bindings', status: 'pass', msg: 'All interface hooks are successfully mapped.' });
    } else {
      results.push({ name: 'DOM Node Bindings', status: 'fail', msg: `Missing elements: ${missingNodes.join(', ')}` });
    }

    elements.diagnosticsResults.innerHTML = results.map(r => `
      <div class="diagnostic-item">
        <div>
          <span class="diagnostic-test-name" style="font-weight: 500;">${escapeHtml(r.name)}</span>
          <div class="help-text" style="margin: 0; font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(r.msg)}</div>
        </div>
        <span class="diagnostic-badge ${r.status}">${r.status}</span>
      </div>
    `).join('');
  }, 400);
}

// Testing Unit: Diagnostics Runner for console
window.runSelfDiagnostics = function() {
  console.group('Aether Diagnostics Test Suite');
  
  try {
    localStorage.setItem('__test__', '1');
    localStorage.removeItem('__test__');
    console.log('✅ LocalStorage Access: OK');
  } catch(e) {
    console.error('❌ LocalStorage Access: FAILED', e);
  }

  if (!state.apiKey) {
    console.warn('⚠️ API Key Status: MISSING (Setup required)');
  } else if (state.apiKey.startsWith('AIza')) {
    console.log('✅ API Key Status: CONFIGURED & FORMAT VALID');
  } else {
    console.warn('⚠️ API Key Status: FORMAT UNEXPECTED (Should start with AIza)');
  }

  let domIntact = true;
  for (const [key, el] of Object.entries(elements)) {
    if (!el) {
      console.error(`❌ DOM Integrity: Missing Element - ${key}`);
      domIntact = false;
    }
  }
  if(domIntact) console.log('✅ DOM Elements: ALL PRESENT');

  console.groupEnd();
  return "Console Diagnostics Complete.";
};