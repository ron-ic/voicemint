import {
  formatRupees,
  renderCategoryPieChart,
  renderDailyBarChart,
  renderPaymentSplit,
} from './charts.js';

const DEFAULT_CATEGORIES = [
  'Food & Drinks',
  'Groceries',
  'Transport',
  'Bills & Recharge',
  'Shopping',
  'Health',
  'Entertainment',
  'Other',
];

const state = {
  lang: 'en-IN',
  categories: DEFAULT_CATEGORIES,
  today: new Date().toISOString().slice(0, 10),
  aiConfigured: false,
  listening: false,
  recognition: null,
  rawText: '',
  pendingDeleteId: null,
};

const el = {
  aiNote: document.getElementById('ai-status-note'),
  navBtns: document.querySelectorAll('.nav-btn'),
  views: {
    home: document.getElementById('view-home'),
    expenses: document.getElementById('view-expenses'),
    dashboard: document.getElementById('view-dashboard'),
  },
  langBtns: document.querySelectorAll('.lang-btn'),
  micBtn: document.getElementById('mic-btn'),
  micBtnLabel: document.getElementById('mic-btn-label'),
  speechBanner: document.getElementById('speech-banner'),
  textInput: document.getElementById('expense-text-input'),
  parseTextBtn: document.getElementById('parse-text-btn'),

  confirmCard: document.getElementById('confirm-card'),
  confirmModeBadge: document.getElementById('confirm-mode-badge'),
  confirmRawText: document.getElementById('confirm-raw-text'),
  confirmAlert: document.getElementById('confirm-alert'),
  confirmForm: document.getElementById('confirm-form'),
  confirmAmount: document.getElementById('confirm-amount'),
  confirmPayment: document.getElementById('confirm-payment'),
  confirmPaymentPills: document.querySelectorAll('#confirm-form .pay-pill'),
  confirmCategory: document.getElementById('confirm-category'),
  categoryHint: document.getElementById('category-hint'),
  confirmDescription: document.getElementById('confirm-description'),
  confirmDate: document.getElementById('confirm-date'),
  confirmSaveBtn: document.getElementById('confirm-save-btn'),
  confirmEditBtn: document.getElementById('confirm-edit-btn'),
  confirmCancelBtn: document.getElementById('confirm-cancel-btn'),

  homeToast: document.getElementById('home-toast'),
  expensesCount: document.getElementById('expenses-count'),
  expensesList: document.getElementById('expenses-list'),

  kpiToday: document.getElementById('kpi-today'),
  kpiTodayCount: document.getElementById('kpi-today-count'),
  kpiMonth: document.getElementById('kpi-month'),
  kpiMonthCount: document.getElementById('kpi-month-count'),
  dashboardMonthLabel: document.getElementById('dashboard-month-label'),
  paymentSplit: document.getElementById('payment-split-container'),
  categoryChart: document.getElementById('category-chart-container'),
  dailyChart: document.getElementById('daily-chart-container'),

  editModal: document.getElementById('edit-modal'),
  editForm: document.getElementById('edit-form'),
  editId: document.getElementById('edit-id'),
  editAmount: document.getElementById('edit-amount'),
  editPayment: document.getElementById('edit-payment'),
  editPaymentPills: document.querySelectorAll('#edit-payment-pills .pay-pill'),
  editCategory: document.getElementById('edit-category'),
  editDescription: document.getElementById('edit-description'),
  editDate: document.getElementById('edit-date'),
  editError: document.getElementById('edit-error'),
  editCancelBtn: document.getElementById('edit-cancel-btn'),
};

function getClientToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function showToast(message) {
  el.homeToast.textContent = message;
  el.homeToast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    el.homeToast.classList.add('hidden');
  }, 2800);
}

function showSpeechBanner(message, type = 'warn') {
  el.speechBanner.textContent = message;
  el.speechBanner.className = `banner banner-${type}`;
}

function hideSpeechBanner() {
  el.speechBanner.className = 'banner hidden';
  el.speechBanner.textContent = '';
}

function populateCategorySelect(selectEl) {
  selectEl.innerHTML = state.categories
    .map((cat) => `<option value="${cat}">${cat}</option>`)
    .join('');
}

function setPaymentPills(pills, hiddenInput, method) {
  hiddenInput.value = method;
  pills.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.method === method);
  });
}

function switchView(viewName) {
  el.navBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  Object.entries(el.views).forEach(([key, section]) => {
    section.classList.toggle('active', key === viewName);
  });

  if (viewName === 'expenses') {
    loadExpenses();
  } else if (viewName === 'dashboard') {
    loadDashboard();
  }
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function updateAiBanner(aiConfigured) {
  state.aiConfigured = Boolean(aiConfigured);
  if (state.aiConfigured) {
    el.aiNote.classList.add('hidden');
  } else {
    el.aiNote.textContent = 'AI key not set, using basic parsing.';
    el.aiNote.classList.remove('hidden');
  }
}

async function initConfig() {
  try {
    const cfg = await fetchJson('/api/config');
    if (Array.isArray(cfg.categories) && cfg.categories.length > 0) {
      state.categories = cfg.categories;
    }
    state.today = getClientToday() || cfg.today;
    updateAiBanner(cfg.aiConfigured);
  } catch {
    updateAiBanner(false);
  }
  populateCategorySelect(el.confirmCategory);
  populateCategorySelect(el.editCategory);
}

function validateConfirmAmount() {
  const val = Number(el.confirmAmount.value);
  const valid = Number.isFinite(val) && val > 0;
  el.confirmSaveBtn.disabled = !valid;
  if (valid) {
    el.confirmAmount.classList.remove('input-error');
  }
  return valid;
}

function showConfirmationCard(parsed) {
  state.rawText = parsed.raw_text || '';
  el.confirmRawText.textContent = state.rawText ? `Heard: "${state.rawText}"` : '';
  el.confirmModeBadge.textContent = parsed.mode === 'ai' ? 'AI parsed' : 'Basic parser';

  if (parsed.amountUnclear || parsed.amount === null || parsed.amount === undefined) {
    el.confirmAmount.value = '';
    el.confirmAmount.classList.add('input-error');
    el.confirmAlert.textContent =
      'Amount is missing or unclear. Please say it again or type the exact amount below.';
    el.confirmAlert.classList.remove('hidden');
    el.confirmSaveBtn.disabled = true;
  } else {
    el.confirmAmount.value = parsed.amount;
    el.confirmAmount.classList.remove('input-error');
    el.confirmAlert.classList.add('hidden');
    el.confirmSaveBtn.disabled = false;
  }

  setPaymentPills(el.confirmPaymentPills, el.confirmPayment, parsed.payment_method || 'cash');

  const category = state.categories.includes(parsed.category) ? parsed.category : 'Other';
  el.confirmCategory.value = category;
  el.categoryHint.classList.toggle('hidden', category !== 'Other');

  el.confirmDescription.value = parsed.description || '';
  el.confirmDate.value = parsed.date || getClientToday();

  el.confirmCard.classList.remove('hidden', 'is-editing');
  el.confirmCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  if (parsed.amountUnclear || !parsed.amount) {
    el.confirmAmount.focus();
  }
}

function hideConfirmationCard() {
  el.confirmCard.classList.add('hidden');
  el.confirmCard.classList.remove('is-editing');
  el.confirmAlert.classList.add('hidden');
  el.categoryHint.classList.add('hidden');
  state.rawText = '';
}

async function parseText(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    showSpeechBanner('Please speak or type an expense first.', 'warn');
    el.textInput.focus();
    return;
  }

  hideSpeechBanner();
  el.parseTextBtn.disabled = true;
  el.parseTextBtn.textContent = 'Checking...';

  try {
    const parsed = await fetchJson('/api/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: trimmed,
        clientDate: getClientToday(),
      }),
    });
    updateAiBanner(parsed.aiConfigured);
    showConfirmationCard(parsed);
  } catch (err) {
    showSpeechBanner(err.message || 'Could not check expense. Please try again.', 'warn');
  } finally {
    el.parseTextBtn.disabled = false;
    el.parseTextBtn.textContent = 'Check Expense';
  }
}

function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    el.micBtn.addEventListener('click', () => {
      showSpeechBanner(
        'Voice input is not supported in this browser (Chrome works best). Please type your expense below.',
        'warn'
      );
      el.textInput.focus();
    });
    return;
  }

  el.micBtn.addEventListener('click', () => {
    if (state.listening && state.recognition) {
      state.recognition.stop();
      return;
    }

    hideSpeechBanner();
    const recognition = new SpeechRecognition();
    recognition.lang = state.lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    state.recognition = recognition;

    recognition.onstart = () => {
      state.listening = true;
      el.micBtn.classList.add('listening');
      el.micBtnLabel.textContent = 'Listening...';
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        el.textInput.value = transcript.trim();
        parseText(transcript.trim());
      } else {
        showSpeechBanner('Did not catch that. Please tap the mic again or type below.', 'warn');
      }
    };

    recognition.onerror = (event) => {
      const code = event.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        showSpeechBanner(
          'Microphone access is blocked. Please allow mic permission in your browser, or type your expense below.',
          'warn'
        );
        el.textInput.focus();
      } else if (code === 'no-speech') {
        showSpeechBanner('No speech detected. Tap the mic and speak clearly, or type below.', 'warn');
      } else if (code !== 'aborted') {
        showSpeechBanner(
          `Voice input had a problem (${code}). You can type your expense below.`,
          'warn'
        );
      }
    };

    recognition.onend = () => {
      state.listening = false;
      state.recognition = null;
      el.micBtn.classList.remove('listening');
      el.micBtnLabel.textContent = 'Tap to Speak';
    };

    try {
      recognition.start();
    } catch {
      state.listening = false;
      showSpeechBanner('Could not start microphone. Please type your expense below.', 'warn');
      el.textInput.focus();
    }
  });
}

async function saveConfirmedExpense(event) {
  event.preventDefault();
  if (!validateConfirmAmount()) {
    el.confirmAlert.textContent = 'Please enter a valid amount greater than 0.';
    el.confirmAlert.classList.remove('hidden');
    el.confirmAmount.classList.add('input-error');
    el.confirmAmount.focus();
    return;
  }

  el.confirmSaveBtn.disabled = true;
  el.confirmSaveBtn.textContent = 'Saving...';

  try {
    await fetchJson('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(el.confirmAmount.value),
        payment_method: el.confirmPayment.value,
        category: el.confirmCategory.value,
        description: el.confirmDescription.value.trim(),
        date: el.confirmDate.value || getClientToday(),
        raw_text: state.rawText,
      }),
    });

    hideConfirmationCard();
    el.textInput.value = '';
    showToast('Expense saved!');
  } catch (err) {
    el.confirmAlert.textContent = err.message;
    el.confirmAlert.classList.remove('hidden');
  } finally {
    el.confirmSaveBtn.disabled = false;
    el.confirmSaveBtn.textContent = 'Save';
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderExpensesList(expenses) {
  el.expensesCount.textContent = `${expenses.length} ${expenses.length === 1 ? 'item' : 'items'}`;

  if (expenses.length === 0) {
    el.expensesList.innerHTML = `
      <div class="card empty-state">
        <p><strong>No expenses saved yet.</strong></p>
        <p>Tap "Speak" below to add your first expense.</p>
      </div>
    `;
    return;
  }

  el.expensesList.innerHTML = expenses
    .map((item) => {
      const payLabel = item.payment_method === 'cash' ? 'Cash' : item.payment_method === 'card' ? 'Card' : 'UPI';
      const isConfirmingDelete = state.pendingDeleteId === item.id;
      return `
        <article class="expense-item" data-id="${item.id}">
          <div class="expense-top">
            <h3 class="expense-desc">${escapeHtml(item.description || item.category)}</h3>
            <span class="expense-amount">${escapeHtml(formatRupees(item.amount))}</span>
          </div>
          <div class="expense-meta">
            <span class="pill pill-pay">${escapeHtml(payLabel)}</span>
            <span class="pill pill-muted">${escapeHtml(item.category)}</span>
            <span>${escapeHtml(item.date)}</span>
          </div>
          <div class="expense-actions">
            <button type="button" class="btn btn-outline btn-sm btn-edit" data-id="${item.id}">Edit</button>
            ${
              isConfirmingDelete
                ? `<button type="button" class="btn btn-danger btn-sm btn-confirm-delete" data-id="${item.id}">Yes, Delete</button>
                   <button type="button" class="btn btn-outline btn-sm btn-cancel-delete" data-id="${item.id}">Keep</button>`
                : `<button type="button" class="btn btn-danger-soft btn-sm btn-delete" data-id="${item.id}">Delete</button>`
            }
          </div>
        </article>
      `;
    })
    .join('');

  el.expensesList.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const expense = expenses.find((e) => e.id === id);
      if (expense) openEditModal(expense);
    });
  });

  el.expensesList.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pendingDeleteId = Number(btn.dataset.id);
      renderExpensesList(expenses);
    });
  });

  el.expensesList.querySelectorAll('.btn-cancel-delete').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pendingDeleteId = null;
      renderExpensesList(expenses);
    });
  });

  el.expensesList.querySelectorAll('.btn-confirm-delete').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      await deleteExpense(id);
    });
  });
}

async function loadExpenses() {
  try {
    const data = await fetchJson('/api/expenses');
    renderExpensesList(data.expenses || []);
  } catch (err) {
    el.expensesList.innerHTML = `<div class="banner banner-warn">${escapeHtml(err.message)}</div>`;
  }
}

async function deleteExpense(id) {
  try {
    await fetchJson(`/api/expenses/${id}`, { method: 'DELETE' });
    state.pendingDeleteId = null;
    await loadExpenses();
    showToast('Expense deleted');
  } catch (err) {
    showToast(err.message || 'Could not delete expense');
  }
}

function openEditModal(expense) {
  el.editId.value = expense.id;
  el.editAmount.value = expense.amount;
  setPaymentPills(el.editPaymentPills, el.editPayment, expense.payment_method || 'cash');
  el.editCategory.value = state.categories.includes(expense.category) ? expense.category : 'Other';
  el.editDescription.value = expense.description || '';
  el.editDate.value = expense.date || getClientToday();
  el.editError.classList.add('hidden');
  el.editModal.classList.remove('hidden');
  el.editAmount.focus();
}

function closeEditModal() {
  el.editModal.classList.add('hidden');
}

async function saveEditedExpense(event) {
  event.preventDefault();
  const id = Number(el.editId.value);
  const amount = Number(el.editAmount.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    el.editError.textContent = 'Please enter a valid amount greater than 0.';
    el.editError.classList.remove('hidden');
    return;
  }

  try {
    await fetchJson(`/api/expenses/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        payment_method: el.editPayment.value,
        category: el.editCategory.value,
        description: el.editDescription.value.trim(),
        date: el.editDate.value || getClientToday(),
      }),
    });
    closeEditModal();
    await loadExpenses();
    showToast('Expense updated');
  } catch (err) {
    el.editError.textContent = err.message;
    el.editError.classList.remove('hidden');
  }
}

async function loadDashboard() {
  const today = getClientToday();
  try {
    const summary = await fetchJson(`/api/summary?today=${encodeURIComponent(today)}&days=7`);
    updateAiBanner(summary.aiConfigured);

    el.kpiToday.textContent = formatRupees(summary.todayTotal);
    el.kpiTodayCount.textContent = `${summary.todayCount} ${summary.todayCount === 1 ? 'expense' : 'expenses'}`;
    el.kpiMonth.textContent = formatRupees(summary.monthTotal);
    el.kpiMonthCount.textContent = `${summary.monthCount} ${summary.monthCount === 1 ? 'expense' : 'expenses'}`;
    el.dashboardMonthLabel.textContent = summary.month || 'This Month';

    renderPaymentSplit(el.paymentSplit, summary.byPaymentMethod);
    renderCategoryPieChart(el.categoryChart, summary.byCategory);
    renderDailyBarChart(el.dailyChart, summary.byDay);
  } catch (err) {
    el.paymentSplit.innerHTML = `<div class="banner banner-warn">${escapeHtml(err.message)}</div>`;
  }
}

function bindEvents() {
  el.navBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  el.langBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      el.langBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  el.parseTextBtn.addEventListener('click', () => parseText(el.textInput.value));
  el.textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      parseText(el.textInput.value);
    }
  });

  el.confirmPaymentPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      setPaymentPills(el.confirmPaymentPills, el.confirmPayment, btn.dataset.method);
    });
  });

  el.editPaymentPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      setPaymentPills(el.editPaymentPills, el.editPayment, btn.dataset.method);
    });
  });

  el.confirmAmount.addEventListener('input', validateConfirmAmount);
  el.confirmCategory.addEventListener('change', () => {
    el.categoryHint.classList.toggle('hidden', el.confirmCategory.value !== 'Other');
  });

  el.confirmEditBtn.addEventListener('click', () => {
    el.confirmCard.classList.add('is-editing');
    el.confirmAmount.focus();
    el.confirmAmount.select();
  });

  el.confirmCancelBtn.addEventListener('click', hideConfirmationCard);
  el.confirmForm.addEventListener('submit', saveConfirmedExpense);

  el.editCancelBtn.addEventListener('click', closeEditModal);
  el.editModal.addEventListener('click', (e) => {
    if (e.target === el.editModal) closeEditModal();
  });
  el.editForm.addEventListener('submit', saveEditedExpense);
}

async function boot() {
  bindEvents();
  setupSpeechRecognition();
  await initConfig();
}

boot();
