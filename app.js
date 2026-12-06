const STORAGE_KEY = 'buugga_cuntada_pro_v2';
const SESSION_KEY = 'buugga_unlocked';

let state = {
  settings: {
    hotelName: 'Buuga Daynta A',
    hotelPhone: '',
    currency: 'SLSH',
    password: '9636'
  },
  customers: [
    { id: 'c1', name: 'Cabdi Maxamed', phone: '0634112233' },
    { id: 'c2', name: 'Axmed Cali', phone: '0634223344' }
  ],
  entries: {},
  payments: {}
};

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state = {
        ...state,
        ...parsed,
        settings: { ...state.settings, ...(parsed.settings || {}) }
      };
    } catch (e) {
      console.error('Khalad akhrinta xogta:', e);
    }
  } else {
    const ym = getCurrentYearMonth();
    state.entries[ym] = {
      c1: { 1: '16000+19000', 2: '62000+15000' },
      c2: { 1: '16000+15000' }
    };
    saveData(false);
  }
}

function saveData(showNotification = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  updateStats();
  if (showNotification) showToast('Xogta waa la kaydiyay!');
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

function evalMath(expr) {
  if (!expr) return 0;
  const cleaned = String(expr).replace(/,/g, '').replace(/\s+/g, '');
  if (!cleaned || !/^[0-9.+\-*/()]+$/.test(cleaned)) return 0;

  let position = 0;
  function parseExpression() {
    let value = parseTerm();
    while (cleaned[position] === '+' || cleaned[position] === '-') {
      const operator = cleaned[position++];
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm() {
    let value = parseFactor();
    while (cleaned[position] === '*' || cleaned[position] === '/') {
      const operator = cleaned[position++];
      const right = parseFactor();
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  }

  function parseFactor() {
    if (cleaned[position] === '+' || cleaned[position] === '-') {
      const sign = cleaned[position++] === '-' ? -1 : 1;
      return sign * parseFactor();
    }
    if (cleaned[position] === '(') {
      position++;
      const value = parseExpression();
      if (cleaned[position++] !== ')') throw new Error('Parenthesis mismatch');
      return value;
    }
    const match = cleaned.slice(position).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) throw new Error('Invalid number');
    position += match[0].length;
    return Number(match[0]);
  }

  try {
    const result = parseExpression();
    return position === cleaned.length && Number.isFinite(result) ? Math.round(result) : 0;
  } catch {
    return 0;
  }
}

function formatMoney(num) {
  const formatted = Number(num || 0).toLocaleString('en-US');
  return `${formatted} ${state.settings.currency}`;
}

function formatNumber(num) {
  return Number(num || 0).toLocaleString('en-US');
}

function getCurrentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getDaysInMonth(ym) {
  const [year, month] = ym.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

function getSelectedMonth() {
  return document.getElementById('monthSelect').value || getCurrentYearMonth();
}

function getSelectedDay() {
  return Number(document.getElementById('bulkDay').value) || 1;
}

function getCustomerMonthTotal(ym, customerId) {
  const custDays = state.entries[ym]?.[customerId] || {};
  let sum = 0;
  for (const day in custDays) {
    sum += evalMath(custDays[day]);
  }
  return sum;
}

function getCustomerPaidAmount(ym, customerId) {
  return Number(state.payments[ym]?.[customerId] || 0);
}

function checkAuth() {
  document.getElementById('loginHotelTitle').textContent = state.settings.hotelName;
  const isUnlocked = sessionStorage.getItem(SESSION_KEY) === 'true';
  if (isUnlocked) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'block';
  } else {
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('mainApp').style.display = 'none';
  }
}

function applyHotelBranding() {
  document.getElementById('headerHotelName').textContent = state.settings.hotelName;
  document.getElementById('sheetHotelHeader').textContent = state.settings.hotelName;
  document.getElementById('setHotelName').value = state.settings.hotelName;
  document.getElementById('setHotelPhone').value = state.settings.hotelPhone || '';
  document.getElementById('setCurrency').value = state.settings.currency || 'SLSH';
  document.getElementById('setPassword').value = state.settings.password || '1234';
}

function init() {
  loadData();
  applyHotelBranding();
  checkAuth();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // Login form
  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = document.getElementById('loginPasswordInput').value;
    if (entered === state.settings.password) {
      sessionStorage.setItem(SESSION_KEY, 'true');
      document.getElementById('loginError').style.display = 'none';
      document.getElementById('loginPasswordInput').value = '';
      checkAuth();
    } else {
      document.getElementById('loginError').style.display = 'block';
    }
  });

  document.getElementById('lockAppBtn').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    checkAuth();
  });

  const monthInput = document.getElementById('monthSelect');
  monthInput.value = getCurrentYearMonth();

  populateDayDropdown();
  renderAll();

  monthInput.addEventListener('change', () => {
    populateDayDropdown();
    renderAll();
  });

  document.getElementById('bulkDay').addEventListener('change', () => {
    renderBulkTable();
    updateStats();
  });

  document.getElementById('bulkSearch').addEventListener('input', renderBulkTable);

  document.getElementById('quickAddCustomerBtn').addEventListener('click', () => {
    const nameEl = document.getElementById('quickCustomerName');
    const phoneEl = document.getElementById('quickCustomerPhone');
    if (!nameEl.value.trim()) return;
    addCustomer(nameEl.value.trim(), phoneEl.value.trim());
    nameEl.value = '';
    phoneEl.value = '';
  });

  document.getElementById('saveAllBulkBtn').addEventListener('click', () => saveData(true));
  document.getElementById('ledgerCustomerSelect').addEventListener('change', () => {
    renderLedgerSheet();
    renderCustomerLedgerHistory();
  });

  document.getElementById('recordPaymentBtn').addEventListener('click', () => {
    const ym = getSelectedMonth();
    const custId = document.getElementById('ledgerCustomerSelect').value;
    const amtInput = document.getElementById('paymentAmountInput');
    const amt = Number(amtInput.value);
    if (!custId || !amt || amt <= 0) return;

    if (!state.payments[ym]) state.payments[ym] = {};
    state.payments[ym][custId] = (state.payments[ym][custId] || 0) + amt;
    amtInput.value = '';
    saveData(true);
    renderAll();
  });

  document.getElementById('resetPaymentBtn').addEventListener('click', () => {
    const ym = getSelectedMonth();
    const custId = document.getElementById('ledgerCustomerSelect').value;
    if (!custId) return;
    if (!confirm('Ma hubtaa inaad eber ka dhigto lacagta la bixiyay bishan?')) return;
    if (state.payments[ym]) delete state.payments[ym][custId];
    saveData(true);
    renderAll();
  });

  document.getElementById('whatsappShareBtn').addEventListener('click', sendWhatsAppBill);
  document.getElementById('printLedgerBtn').addEventListener('click', () => window.print());
  document.getElementById('printCustomerHistoryBtn').addEventListener('click', printCustomerHistoryReport);
  document.getElementById('exportCustomerExcelBtn').addEventListener('click', () => {
    exportCustomersCsv(document.getElementById('ledgerCustomerSelect').value);
  });

  document.getElementById('addCustomerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('newCustomerName');
    const phoneEl = document.getElementById('newCustomerPhone');
    if (!nameEl.value.trim()) return;
    addCustomer(nameEl.value.trim(), phoneEl.value.trim());
    nameEl.value = '';
    phoneEl.value = '';
  });

  document.getElementById('printCustomersBtn').addEventListener('click', printAllCustomerHistoryReport);
  document.getElementById('exportExcelBtn').addEventListener('click', exportCustomersCsv);
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('print-customer-report');
    document.getElementById('customerPrintReport').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('print-debt-slip');
    document.getElementById('debtSlip').setAttribute('aria-hidden', 'true');
  });

  document.getElementById('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.settings.hotelName = document.getElementById('setHotelName').value.trim() || 'Buuga Daynta A';
    state.settings.hotelPhone = document.getElementById('setHotelPhone').value.trim();
    state.settings.currency = document.getElementById('setCurrency').value;
    state.settings.password = document.getElementById('setPassword').value.trim() || '1234';
    applyHotelBranding();
    saveData(true);
    renderAll();
  });

  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importBtn').addEventListener('click', importData);
  document.getElementById('printDebtSlipBtn').addEventListener('click', printCustomerDebtSlip);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });
}

function renderAll() {
  renderBulkTable();
  renderLedgerCustomerDropdown();
  renderLedgerSheet();
  renderCustomerLedgerHistory();
  renderCustomersTable();
  renderAllCustomersHistory();
  renderBackupCustomerDropdown();
  updateStats();
}

function populateDayDropdown() {
  const ym = getSelectedMonth();
  const days = getDaysInMonth(ym);
  const select = document.getElementById('bulkDay');
  const currentVal = Number(select.value) || new Date().getDate();

  select.innerHTML = '';
  for (let d = 1; d <= days; d++) {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = `Maalinta ${d}aad (${String(d).padStart(2, '0')}/${ym.split('-')[1]})`;
    select.appendChild(opt);
  }
  select.value = currentVal <= days ? currentVal : 1;
}

function addCustomer(name, phone) {
  state.customers.push({
    id: 'c_' + Date.now(),
    name,
    phone
  });
  saveData(true);
  renderAll();
}

function deleteCustomer(id) {
  if (!confirm('Ma hubtaa inaad tirtirto macmiilkan?')) return;
  state.customers = state.customers.filter(c => c.id !== id);
  Object.values(state.entries).forEach(month => { if (month) delete month[id]; });
  Object.values(state.payments).forEach(month => { if (month) delete month[id]; });
  saveData(true);
  renderAll();
}

function renderBulkTable() {
  const ym = getSelectedMonth();
  const day = getSelectedDay();
  const search = document.getElementById('bulkSearch').value.toLowerCase();
  document.getElementById('selectedDayText').textContent = day;

  const tbody = document.getElementById('bulkTableBody');
  tbody.innerHTML = '';

  const filtered = state.customers.filter(c => c.name.toLowerCase().includes(search));

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#64748b;">Macmiil lama helin.</td></tr>`;
    return;
  }

  filtered.forEach((cust, index) => {
    const expr = state.entries[ym]?.[cust.id]?.[day] || '';
    const daySum = evalMath(expr);
    const monthSum = getCustomerMonthTotal(ym, cust.id);
    const paidSum = getCustomerPaidAmount(ym, cust.id);
    const balance = Math.max(0, monthSum - paidSum);

    const tr = document.createElement('tr');
    const numberCell = document.createElement('td');
    numberCell.textContent = index + 1;
    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.textContent = cust.name;
    nameCell.appendChild(name);
    const entryCell = document.createElement('td');
    const entryInput = document.createElement('input');
    entryInput.type = 'text';
    entryInput.className = 'expr-input';
    entryInput.dataset.cust = cust.id;
    entryInput.value = expr;
    entryInput.placeholder = 'Tusaale: 16000+15000';

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.textContent = '+';
    plusBtn.style.marginLeft = '4px';
    plusBtn.style.padding = '4px 10px';
    plusBtn.style.cursor = 'pointer';
    plusBtn.addEventListener('click', () => {
      const start = entryInput.selectionStart ?? entryInput.value.length;
      const end = entryInput.selectionEnd ?? entryInput.value.length;
      entryInput.value = entryInput.value.slice(0, start) + '+' + entryInput.value.slice(end);
      entryInput.focus();
      entryInput.setSelectionRange(start + 1, start + 1);
      entryInput.dispatchEvent(new Event('input'));
    });

    entryCell.append(entryInput, plusBtn);
    const dayCell = document.createElement('td');
    dayCell.className = 'amount-badge';
    dayCell.id = `day-sum-${cust.id}`;
    dayCell.textContent = formatNumber(daySum);
    const balanceCell = document.createElement('td');
    balanceCell.id = `bal-sum-${cust.id}`;
    balanceCell.textContent = formatNumber(balance);
    tr.append(numberCell, nameCell, entryCell, dayCell, balanceCell);
    tbody.appendChild(tr);
  });

  document.querySelectorAll('.expr-input').forEach(input => {
    input.addEventListener('input', (e) => {
      const custId = e.target.dataset.cust;
      const val = e.target.value;

      if (!state.entries[ym]) state.entries[ym] = {};
      if (!state.entries[ym][custId]) state.entries[ym][custId] = {};

      if (val.trim() === '') {
        delete state.entries[ym][custId][day];
      } else {
        state.entries[ym][custId][day] = val;
      }

      const mTotal = getCustomerMonthTotal(ym, custId);
      const pTotal = getCustomerPaidAmount(ym, custId);
      document.getElementById(`day-sum-${custId}`).textContent = formatNumber(evalMath(val));
      document.getElementById(`bal-sum-${custId}`).textContent = formatNumber(Math.max(0, mTotal - pTotal));

      saveData(false);
      renderLedgerSheet();
      renderCustomerLedgerHistory();
      renderCustomersTable();
      renderAllCustomersHistory();
    });
  });
}

function renderLedgerCustomerDropdown() {
  const select = document.getElementById('ledgerCustomerSelect');
  const prev = select.value;
  select.innerHTML = '';

  state.customers.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    select.appendChild(opt);
  });

  if (prev && state.customers.some(c => c.id === prev)) {
    select.value = prev;
  }
}

function renderLedgerSheet() {
  const ym = getSelectedMonth();
  const custId = document.getElementById('ledgerCustomerSelect').value;
  const cust = state.customers.find(c => c.id === custId);
  const tbody = document.getElementById('ledgerTableBody');

  if (!cust) {
    document.getElementById('sheetCustomerName').textContent = 'Macmiil lama dooran';
    tbody.innerHTML = '';
    return;
  }

  document.getElementById('sheetCustomerName').textContent = cust.name;
  document.getElementById('sheetMonthTitle').textContent = `Diiwaanka Bisha: ${ym}`;

  const days = getDaysInMonth(ym);
  const [year, month] = ym.split('-');
  tbody.innerHTML = '';

  let grandTotal = 0;

  for (let d = 1; d <= days; d++) {
    const expr = state.entries[ym]?.[custId]?.[d] || '';
    const dayTotal = evalMath(expr);
    grandTotal += dayTotal;

    const dateStr = `${String(d).padStart(2, '0')}/${month}/${year.slice(2)}`;
    const tr = document.createElement('tr');
    const dateCell = document.createElement('td');
    const dateLabel = document.createElement('strong');
    dateLabel.textContent = dateStr;
    dateCell.appendChild(dateLabel);
    const expressionCell = document.createElement('td');
    expressionCell.textContent = expr || '—';
    const totalCell = document.createElement('td');
    const totalLabel = document.createElement('strong');
    totalLabel.textContent = dayTotal > 0 ? formatNumber(dayTotal) : '';
    totalCell.appendChild(totalLabel);
    tr.append(dateCell, expressionCell, totalCell);
    tbody.appendChild(tr);
  }

  const paid = getCustomerPaidAmount(ym, custId);
  const balance = Math.max(0, grandTotal - paid);

  document.getElementById('payTotalFood').textContent = formatMoney(grandTotal);
  document.getElementById('payTotalPaid').textContent = formatMoney(paid);
  document.getElementById('payTotalBalance').textContent = formatMoney(balance);

  document.getElementById('ledgerGrandTotal').textContent = formatMoney(grandTotal);
  document.getElementById('ledgerPaidAmount').textContent = formatMoney(paid);
  document.getElementById('ledgerBalanceAmount').textContent = formatMoney(balance);

  const badge = document.getElementById('sheetStatusBadge');
  if (grandTotal > 0 && balance === 0) {
    badge.textContent = '✔ WAA LA BIXIYAY';
    badge.className = 'sheet-badge paid';
  } else {
    badge.textContent = 'Deyn Furan';
    badge.className = 'sheet-badge';
  }
}

function sendWhatsAppBill() {
  const ym = getSelectedMonth();
  const custId = document.getElementById('ledgerCustomerSelect').value;
  const cust = state.customers.find(c => c.id === custId);
  if (!cust) return;

  const total = getCustomerMonthTotal(ym, custId);
  const paid = getCustomerPaidAmount(ym, custId);
  const balance = Math.max(0, total - paid);

  const msg = `*${state.settings.hotelName}*\n` +
    `Salaan *${cust.name}*,\n` +
    `Waa xisaabtaada cuntada ee bisha *${ym}*:\n\n` +
    `• Wadarta Cuntada: *${formatMoney(total)}*\n` +
    `• Lacagta La Bixiyay: *${formatMoney(paid)}*\n` +
    `• Baaqiga Hadhay: *${formatMoney(balance)}*\n\n` +
    `Mahadsanid!`;

  const cleanPhone = (cust.phone || '').replace(/[^0-9]/g, '');
  const phoneWithCode = cleanPhone.startsWith('0') ? '252' + cleanPhone.slice(1) : cleanPhone;
  const url = phoneWithCode
    ? `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  window.open(url, '_blank');
}

function renderCustomersTable() {
  const ym = getSelectedMonth();
  const tbody = document.getElementById('customersTableBody');
  tbody.innerHTML = '';

  state.customers.forEach((cust, idx) => {
    const total = getCustomerMonthTotal(ym, cust.id);
    const paid = getCustomerPaidAmount(ym, cust.id);
    const balance = Math.max(0, total - paid);

    const tr = document.createElement('tr');
    const cells = [idx + 1, cust.name, cust.phone || '-', formatNumber(total), formatNumber(paid), formatNumber(balance)];
    cells.forEach((value, cellIndex) => {
      const cell = document.createElement('td');
      cell.textContent = value;
      if (cellIndex === 1) {
        const name = document.createElement('strong');
        name.textContent = value;
        cell.textContent = '';
        cell.appendChild(name);
      }
      if (cellIndex === 4) cell.className = 'text-green';
      if (cellIndex === 5) {
        cell.className = 'text-red';
        const balanceLabel = document.createElement('strong');
        balanceLabel.textContent = value;
        cell.textContent = '';
        cell.appendChild(balanceLabel);
      }
      tr.appendChild(cell);
    });
    const actionCell = document.createElement('td');
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn-danger';
    deleteButton.textContent = 'Tirtir';
    deleteButton.addEventListener('click', () => deleteCustomer(cust.id));
    actionCell.appendChild(deleteButton);
    tr.appendChild(actionCell);
    tbody.appendChild(tr);
  });
}

function getRecordedMonths() {
  const months = new Set([
    ...Object.keys(state.entries || {}),
    ...Object.keys(state.payments || {})
  ]);
  if (months.size === 0) months.add(getCurrentYearMonth());
  return Array.from(months).sort();
}

function renderCustomerLedgerHistory() {
  const tbody = document.getElementById('customerLedgerHistoryBody');
  const customerId = document.getElementById('ledgerCustomerSelect').value;
  tbody.innerHTML = '';
  if (!customerId) return;

  getRecordedMonths().forEach(month => {
    const dailyEntries = state.entries[month]?.[customerId] || {};
    const days = Object.keys(dailyEntries).sort((a, b) => Number(a) - Number(b));
    const foodTotal = getCustomerMonthTotal(month, customerId);
    const paid = getCustomerPaidAmount(month, customerId);
    const balance = Math.max(0, foodTotal - paid);

    (days.length ? days : ['']).forEach(day => {
      const detail = day ? String(dailyEntries[day]) : '';
      const row = document.createElement('tr');
      [
        month,
        day || '-',
        detail || '-',
        formatMoney(day ? evalMath(detail) : 0),
        formatMoney(foodTotal),
        formatMoney(paid),
        formatMoney(balance)
      ].forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
  });
}

function renderAllCustomersHistory() {
  const tbody = document.getElementById('allCustomersHistoryBody');
  tbody.innerHTML = '';

  getRecordedMonths().forEach(month => {
    state.customers.forEach(customer => {
      const foodTotal = getCustomerMonthTotal(month, customer.id);
      const paid = getCustomerPaidAmount(month, customer.id);
      const balance = Math.max(0, foodTotal - paid);
      const row = document.createElement('tr');
      [
        month,
        customer.name,
        customer.phone || '-',
        formatMoney(foodTotal),
        formatMoney(paid),
        formatMoney(balance)
      ].forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
  });
}

function renderBackupCustomerDropdown() {
  const select = document.getElementById('backupCustomerSelect');
  const previousCustomerId = select.value;
  select.innerHTML = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '— Dooro macmiil —';
  select.appendChild(placeholder);

  state.customers.forEach(customer => {
    const option = document.createElement('option');
    option.value = customer.id;
    option.textContent = customer.name;
    select.appendChild(option);
  });

  if (state.customers.some(customer => customer.id === previousCustomerId)) {
    select.value = previousCustomerId;
  }
}

function printCustomerDebtSlip() {
  const customerId = document.getElementById('backupCustomerSelect').value;
  const customer = state.customers.find(item => item.id === customerId);
  if (!customer) {
    alert('Fadlan marka hore dooro macmiilka warqadda loo samaynayo.');
    return;
  }

  const month = getSelectedMonth();
  const balance = Math.max(
    0,
    getCustomerMonthTotal(month, customer.id) - getCustomerPaidAmount(month, customer.id)
  );
  document.getElementById('debtSlipHotelName').textContent = state.settings.hotelName;
  document.getElementById('debtSlipHotelPhone').textContent = state.settings.hotelPhone
    ? `Telefoon: ${state.settings.hotelPhone}`
    : '';
  document.getElementById('debtSlipDate').textContent = `Taariikh: ${getLocalDateString()}`;
  document.getElementById('debtSlipCustomerName').textContent = customer.name;
  document.getElementById('debtSlipCustomerPhone').textContent = customer.phone || '-';
  document.getElementById('debtSlipMonth').textContent = month;
  document.getElementById('debtSlipBalance').textContent = formatMoney(balance);

  document.getElementById('debtSlip').setAttribute('aria-hidden', 'false');
  document.body.classList.add('print-debt-slip');
  window.print();
}

function getLocalDateString(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function renderCustomerPrintReport(customerId = null) {
  const months = getRecordedMonths();
  const tbody = document.getElementById('customerPrintTableBody');
  tbody.innerHTML = '';

  document.getElementById('printHotelName').textContent = state.settings.hotelName;
  document.getElementById('customerPrintMonth').textContent =
    `Dhammaan bilaha la diiwaangeliyey: ${months.join(', ')}`;
  const customer = customerId ? state.customers.find(item => item.id === customerId) : null;
  document.getElementById('customerPrintPhone').textContent = customer
    ? `Macmiilka: ${customer.name} | Telefoon: ${customer.phone || '-'}`
    : state.settings.hotelPhone ? `Telefoonka hudheelka: ${state.settings.hotelPhone}` : '';
  document.getElementById('customerPrintDate').textContent = `Taariikhda daabacaadda: ${getLocalDateString()}`;

  const customers = customerId ? [customer].filter(Boolean) : state.customers;
  months.forEach(month => {
    customers.forEach(item => {
      const dailyEntries = state.entries[month]?.[item.id] || {};
      const days = Object.keys(dailyEntries).sort((a, b) => Number(a) - Number(b));
      const foodTotal = getCustomerMonthTotal(month, item.id);
      const paid = getCustomerPaidAmount(month, item.id);
      const balance = Math.max(0, foodTotal - paid);

      (days.length ? days : ['']).forEach(day => {
        const detail = day ? String(dailyEntries[day]) : '';
        const row = document.createElement('tr');
        [
          month,
          item.name,
          item.phone || '-',
          day || '-',
          detail || '-',
          formatMoney(day ? evalMath(detail) : 0),
          formatMoney(foodTotal),
          formatMoney(paid),
          formatMoney(balance)
        ].forEach(value => {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.appendChild(cell);
        });
        tbody.appendChild(row);
      });
    });
  });
}

function printHistoryReport(customerId = null) {
  renderCustomerPrintReport(customerId);
  const report = document.getElementById('customerPrintReport');
  report.setAttribute('aria-hidden', 'false');
  document.body.classList.add('print-customer-report');
  window.print();
}

function printCustomerHistoryReport() {
  const customerId = document.getElementById('ledgerCustomerSelect').value;
  if (!customerId) {
    alert('Fadlan marka hore dooro macmiil.');
    return;
  }
  printHistoryReport(customerId);
}

function printAllCustomerHistoryReport() {
  printHistoryReport();
}

function exportCustomersCsv(customerId = null) {
  const months = getRecordedMonths();
  const customers = customerId
    ? state.customers.filter(customer => customer.id === customerId)
    : state.customers;
  if (customerId && customers.length === 0) {
    alert('Macmiilka la doortay lama helin.');
    return;
  }

  const rows = [[
    'Bisha',
    'Magaca Macmiilka',
    'Telefoonka',
    'Maalinta',
    'Faahfaahinta Xisaabta',
    'Wadarta Maalinta',
    'Wadarta Cuntada Bisha',
    'Lacagta La Bixiyay',
    'Baaqiga'
  ]];

  months.forEach(month => {
    customers.forEach(customer => {
      const dailyEntries = state.entries[month]?.[customer.id] || {};
      const days = Object.keys(dailyEntries).sort((a, b) => Number(a) - Number(b));
      const paid = getCustomerPaidAmount(month, customer.id);
      const foodTotal = getCustomerMonthTotal(month, customer.id);
      const balance = Math.max(0, foodTotal - paid);

      (days.length ? days : ['']).forEach(day => {
        const detail = day ? String(dailyEntries[day]) : '';
        rows.push([
          month,
          customer.name,
          customer.phone || '',
          day,
          detail,
          day ? evalMath(detail) : '',
          foodTotal,
          paid,
          balance
        ]);
      });
    });
  });

  const csvEscape = value => {
    const text = value == null ? '' : String(value);
    const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  };
  const csv = `\uFEFF${rows.map(row => row.map(csvEscape).join(',')).join('\r\n')}`;
  const dataUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = dataUrl;
  const customerName = customers.length === 1
    ? `_${customers[0].name.replace(/[^\w-]+/g, '_')}`
    : '';
  link.download = `BISMILA_PRO1${customerName}_Xogta_${getLocalDateString()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(dataUrl), 0);
}

function updateStats() {
  const ym = getSelectedMonth();
  const day = getSelectedDay();
  document.getElementById('todayLabel').textContent = `Maalinta ${day}aad`;

  let monthTotal = 0;
  let paidTotal = 0;
  let dayTotal = 0;

  state.customers.forEach(c => {
    monthTotal += getCustomerMonthTotal(ym, c.id);
    paidTotal += getCustomerPaidAmount(ym, c.id);
    const expr = state.entries[ym]?.[c.id]?.[day] || '';
    dayTotal += evalMath(expr);
  });

  const balanceTotal = Math.max(0, monthTotal - paidTotal);

  document.getElementById('statMonthTotal').textContent = formatMoney(monthTotal);
  document.getElementById('statPaidTotal').textContent = formatMoney(paidTotal);
  document.getElementById('statBalanceTotal').textContent = formatMoney(balanceTotal);
  document.getElementById('statTodayTotal').textContent = formatMoney(dayTotal);
}

function exportData() {
  const storedData = Object.create(null);
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    storedData[key] = localStorage.getItem(key);
  }

  const now = new Date();
  const backup = new Blob([JSON.stringify({
    format: 'bismila-pro1-backup',
    version: 1,
    exportedAt: now.toISOString(),
    data: storedData
  }, null, 2)], { type: 'application/json' });
  const dataStr = URL.createObjectURL(backup);
  const dlAnchor = document.createElement('a');
  dlAnchor.href = dataStr;
  dlAnchor.download = `BISMILA_PRO1_backup_${getLocalDateString(now)}.json`;
  document.body.appendChild(dlAnchor);
  dlAnchor.click();
  dlAnchor.remove();
  setTimeout(() => URL.revokeObjectURL(dataStr), 0);
}

function importData() {
  const fileInput = document.getElementById('importFileInput');
  const file = fileInput.files[0];
  if (!file) {
    alert('Fadlan marka hore dooro faylka kaydka (.json)');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    let imported;
    try {
      imported = JSON.parse(e.target.result);
    } catch {
      alert('Khalad ayaa ka dhacay akhrinta faylka!');
      return;
    }

    let restoredData;
    if (imported && imported.format === 'bismila-pro1-backup' &&
        imported.version === 1 && imported.data &&
        typeof imported.data === 'object' && !Array.isArray(imported.data) &&
        Object.values(imported.data).every(value => typeof value === 'string') &&
        typeof imported.data[STORAGE_KEY] === 'string') {
      let savedState;
      try {
        savedState = JSON.parse(imported.data[STORAGE_KEY]);
      } catch {
        alert('Faylkani ma aha nuqul sax ah!');
        return;
      }
      if (!savedState || !Array.isArray(savedState.customers) ||
          !savedState.settings || !savedState.entries || !savedState.payments) {
        alert('Faylkani ma aha nuqul sax ah!');
        return;
      }
      restoredData = imported.data;
    } else if (imported && Array.isArray(imported.customers) &&
               imported.settings && imported.entries && imported.payments) {
      restoredData = { [STORAGE_KEY]: JSON.stringify(imported) };
    } else {
      alert('Faylkani ma aha nuqul sax ah!');
      return;
    }

    if (!confirm('Soo celintu waxay beddeli doontaa xogta hadda ku jirta qalabkan. Ma sii wadaysaa?')) {
      return;
    }

    const previousData = {};
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      previousData[key] = localStorage.getItem(key);
    }

    try {
      localStorage.clear();
      Object.entries(restoredData).forEach(([key, value]) => localStorage.setItem(key, value));
    } catch (error) {
      console.error('Khalad ayaa ka dhacay soo celinta xogta:', error);
      try {
        localStorage.clear();
        Object.entries(previousData).forEach(([key, value]) => localStorage.setItem(key, value));
      } catch (restoreError) {
        console.error('Xogtii hore dib looma soo celin karin:', restoreError);
      }
      alert('Xogta lama soo celin karin. Hubi booska kaydinta browser-ka.');
      return;
    }

    location.reload();
  };
  reader.onerror = () => alert('Faylka kaydka lama akhrin karin.');
  reader.readAsText(file);
}

document.addEventListener('DOMContentLoaded', init);