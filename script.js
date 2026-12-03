
const $ = id => document.getElementById(id);

const money = n =>
  Number.isFinite(n)
    ? '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '—';

const pct = n =>
  Number.isFinite(n) ? n.toFixed(2) + '%' : '—';

let mixChart;
let cashChart;

let latest = {
  capital: null,
  budget: null,
  working: null
};

function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.classList.add('show');

  setTimeout(() => {
    t.classList.remove('show');
  }, 2600);
}

function val(id) {
  return Number($(id).value);
}

function set(id, value) {
  $(id).value = value;
}

function validate(ids, rules = {}) {
  let valid = true;

  ids.forEach(id => {
    const el = $(id);
    const value = Number(el.value);
    const rule = rules[id] || {};

    const invalid =
      el.value.trim() === '' ||
      !Number.isFinite(value) ||
      (rule.min !== undefined && value < rule.min) ||
      (rule.max !== undefined && value > rule.max);

    el.classList.toggle('invalid', invalid);

    if (invalid) valid = false;
  });

  if (!valid) {
    toast('Please correct the highlighted inputs.');
  }

  return valid;
}

function row(label, value, highlight = false) {
  return `
    <div class="result-row ${highlight ? 'highlight' : ''}">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;
}

function decision(message, warning = false) {
  return `
    <div class="decision ${warning ? 'warn' : ''}">
      ${message}
    </div>
  `;
}

/* ==========================================
   NAVIGATION
========================================== */

function showPage(id) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === id);
  });

  document.querySelectorAll('.nav-link').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.page === id
    );
  });

  const titles = {
    dashboard: 'Business Dashboard',
    capital: 'Cost of Capital',
    budgeting: 'Capital Budgeting',
    working: 'Working Capital',
    sustainability: 'Sustainability & Responsibility'
  };

  $('page-title').textContent = titles[id];
}

document.querySelectorAll('.nav-link').forEach(button => {
  button.addEventListener('click', () => {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll('[data-go]').forEach(button => {
  button.addEventListener('click', () => {
    showPage(button.dataset.go);
  });
});


/* ==========================================
   1. COST OF CAPITAL
========================================== */

function calcCapital() {
  const ids = [
    'equity-amount',
    'share-price',
    'dividend',
    'growth',
    'pref-amount',
    'pref-dividend',
    'pref-price',
    'debt-amount',
    'interest',
    'debt-proceeds',
    'redemption',
    'debt-years',
    'tax-rate'
  ];

  const valid = validate(ids, {
    'equity-amount': { min: 0 },
    'share-price': { min: 0.01 },
    'dividend': { min: 0 },
    'growth': { min: -99.99 },
    'pref-amount': { min: 0 },
    'pref-dividend': { min: 0 },
    'pref-price': { min: 0.01 },
    'debt-amount': { min: 0 },
    'interest': { min: 0 },
    'debt-proceeds': { min: 0.01 },
    'redemption': { min: 0 },
    'debt-years': { min: 0 },
    'tax-rate': { min: 0, max: 100 }
  });

  if (!valid) return;

  const E = val('equity-amount');
  const P = val('pref-amount');
  const D = val('debt-amount');

  const V = E + P + D;

  if (V <= 0) {
    toast('At least one capital amount must be greater than zero.');
    return;
  }

  // Cost of equity using Gordon Growth Model
  const ke =
    (val('dividend') / val('share-price') * 100) +
    val('growth');

  if (ke < 0) {
    toast('Cost of equity is negative. Check the inputs.');
    return;
  }

  // Cost of preference capital
  const kp =
    (val('pref-dividend') / val('pref-price')) * 100;

  // Cost of debt
  const years = val('debt-years');
  const interest = val('interest');
  const proceeds = val('debt-proceeds');
  const redemption = val('redemption');

  let kdBefore;

  if (years === 0) {
    // Irredeemable debt
    kdBefore = (interest / proceeds) * 100;
  } else {
    // Approximate cost of redeemable debt
    kdBefore =
      (
        interest + (redemption - proceeds) / years
      ) /
      ((redemption + proceeds) / 2) * 100;
  }

  const tax = val('tax-rate');

  const kdAfter =
    kdBefore * (1 - tax / 100);

  // Weighted Average Cost of Capital
  const wacc =
    (E / V * ke) +
    (P / V * kp) +
    (D / V * kdAfter);

  latest.capital = {
    E,
    P,
    D,
    V,
    ke,
    kp,
    kdBefore,
    kdAfter,
    wacc,
    tax,
    years
  };

  $('capital-results').className = 'result-list';

  $('capital-results').innerHTML =
    row('Cost of equity (Ke)', pct(ke)) +
    row('Cost of preference capital (Kp)', pct(kp)) +
    row('Debt cost before tax', pct(kdBefore)) +
    row('Debt cost after tax', pct(kdAfter)) +
    row('Total capital', money(V)) +
    row('Weighted average cost of capital', pct(wacc), true) +
    decision(
      'WACC is the estimated average return required by the providers of capital.'
    );

  $('dash-wacc').textContent = pct(wacc);
  $('last-updated').textContent = 'Updated just now';

  if (mixChart) {
    mixChart.destroy();
  }

  mixChart = new Chart($('mix-chart'), {
    type: 'doughnut',

    data: {
      labels: ['Equity', 'Preference', 'Debt'],

      datasets: [{
        data: [E, P, D],

        backgroundColor: [
          '#6857d9',
          '#3978dc',
          '#18a17a'
        ],

        borderWidth: 0
      }]
    },

    options: {
      maintainAspectRatio: false,

      plugins: {
        legend: {
          position: 'bottom',

          labels: {
            boxWidth: 10,
            font: { size: 10 }
          }
        }
      }
    }
  });

  updateReportButton();
}

$('calculate-capital').addEventListener('click', calcCapital);

$('capital-sample').addEventListener('click', () => {
  const sample = [
    ['equity-amount', 500000],
    ['share-price', 100],
    ['dividend', 8],
    ['growth', 4],
    ['pref-amount', 200000],
    ['pref-dividend', 10],
    ['pref-price', 100],
    ['debt-amount', 300000],
    ['interest', 9],
    ['debt-proceeds', 98],
    ['redemption', 100],
    ['debt-years', 5],
    ['tax-rate', 25]
  ];

  sample.forEach(([id, value]) => set(id, value));

  calcCapital();
});



/* ==========================================
   2. CAPITAL BUDGETING - DYNAMIC YEARS
========================================== */

function getProjectLife() {
  return Math.floor(val('project-life'));
}


// Generate annual cash flow and profit inputs
function buildYearInputs() {
  const life = getProjectLife();

  if (!Number.isInteger(life) || life < 1 || life > 10) {
    toast('Project life must be between 1 and 10 years.');
    return;
  }

  ['cashflow-inputs', 'profit-inputs'].forEach((container, index) => {
    const oldValues = Array.from(
      $(container).querySelectorAll('input')
    ).map(input => input.value);

    $(container).innerHTML = '';

    for (let i = 1; i <= life; i++) {
      const wrap = document.createElement('label');

      wrap.className = 'year-input';

      const prefix = index === 0 ? 'flow' : 'profit';
      const defaultValue = index === 0 ? 100000 : 0;

      wrap.innerHTML = `
        Year ${i}
        <input
          type="number"
          min="0"
          step="0.01"
          id="${prefix}-${i}"
          value="${oldValues[i - 1] ?? defaultValue}"
        >
      `;

      $(container).appendChild(wrap);
    }
  });
}


// Update inputs whenever project duration changes
$('project-life').addEventListener('change', buildYearInputs);

buildYearInputs();


// Net Present Value
function npv(rate, flows) {
  return flows.reduce((sum, cashFlow, index) => {
    return sum + cashFlow / Math.pow(1 + rate, index + 1);
  }, 0);
}


// Internal Rate of Return using bisection
function irrBisection(flows, investment) {
  const calculate = rate => -investment + npv(rate, flows);

  let low = -0.999;
  let high = 10;

  let fLow = calculate(low);
  let fHigh = calculate(high);

  if (
    !Number.isFinite(fLow) ||
    !Number.isFinite(fHigh) ||
    fLow * fHigh > 0
  ) {
    return NaN;
  }

  for (let i = 0; i < 250; i++) {
    const middle = (low + high) / 2;
    const fMiddle = calculate(middle);

    if (Math.abs(fMiddle) < 0.0000001) {
      return middle * 100;
    }

    if (fLow * fMiddle <= 0) {
      high = middle;
      fHigh = fMiddle;
    } else {
      low = middle;
      fLow = fMiddle;
    }
  }

  return ((low + high) / 2) * 100;
}


// Generate dynamic year-wise output table
function displayBudgetTable(investment, flows, salvage, rate) {
  const tbody = $('budget-year-table');

  let cumulativeCashFlow = -investment;

  let tableHTML = `
    <tr>
      <td><strong>Year 0</strong></td>
      <td>—</td>
      <td>—</td>
      <td>${money(-investment)}</td>
      <td>1.0000</td>
      <td>${money(-investment)}</td>
      <td>${money(cumulativeCashFlow)}</td>
    </tr>
  `;

  const life = flows.length;

  for (let i = 0; i < life; i++) {
    const year = i + 1;

    const cashInflow = flows[i];

    const salvageValue = year === life ? salvage : 0;

    const totalCashFlow = cashInflow + salvageValue;

    const discountFactor =
      1 / Math.pow(1 + rate / 100, year);

    const presentValue =
      totalCashFlow * discountFactor;

    cumulativeCashFlow += totalCashFlow;

    tableHTML += `
      <tr>
        <td><strong>Year ${year}</strong></td>
        <td>${money(cashInflow)}</td>
        <td>${money(salvageValue)}</td>
        <td>${money(totalCashFlow)}</td>
        <td>${discountFactor.toFixed(4)}</td>
        <td>${money(presentValue)}</td>
        <td>${money(cumulativeCashFlow)}</td>
      </tr>
    `;
  }

  tbody.innerHTML = tableHTML;
}


// Main Capital Budgeting calculation
function calcBudget() {
  const life = getProjectLife();

  const investment = val('investment');
  const rate = val('discount-rate');
  const salvage = val('salvage');

  const valid = validate(
    ['investment', 'discount-rate', 'salvage', 'project-life'],
    {
      'investment': { min: 0.01 },
      'discount-rate': { min: 0, max: 100 },
      'salvage': { min: 0 },
      'project-life': { min: 1, max: 10 }
    }
  );

  if (!valid) return;

  if (!Number.isInteger(life)) {
    toast('Enter a whole number of project years.');
    return;
  }

  const flows = [];
  const profits = [];

  for (let i = 1; i <= life; i++) {
    const cashInput = $('flow-' + i);
    const profitInput = $('profit-' + i);

    if (
      !cashInput ||
      !profitInput ||
      cashInput.value.trim() === '' ||
      profitInput.value.trim() === '' ||
      !Number.isFinite(Number(cashInput.value)) ||
      !Number.isFinite(Number(profitInput.value)) ||
      Number(cashInput.value) < 0 ||
      Number(profitInput.value) < 0
    ) {
      toast('Enter valid cash flows and accounting profits for every year.');
      return;
    }

    flows.push(Number(cashInput.value));
    profits.push(Number(profitInput.value));
  }

  if (salvage > investment * 10) {
    toast('Please check the salvage value.');
    return;
  }

  // Add salvage value to final year
  const terminalFlows = [...flows];
  terminalFlows[life - 1] += salvage;


  // 1. Payback Period
  let cumulative = 0;
  let payback = null;

  for (let i = 0; i < life; i++) {
    if (cumulative + flows[i] >= investment) {
      if (flows[i] > 0) {
        payback = i + (investment - cumulative) / flows[i];
      }
      break;
    }

    cumulative += flows[i];
  }


  // 2. Discounted Payback
  let discountedCumulative = 0;
  let discountedPayback = null;

  for (let i = 0; i < life; i++) {
    const pv =
      terminalFlows[i] / Math.pow(1 + rate / 100, i + 1);

    if (discountedCumulative + pv >= investment) {
      if (pv > 0) {
        discountedPayback =
          i + (investment - discountedCumulative) / pv;
      }
      break;
    }

    discountedCumulative += pv;
  }


  // 3. NPV
  const pvInflows = npv(rate / 100, terminalFlows);
  const NPV = pvInflows - investment;


  // 4. Profitability Index
  const PI = pvInflows / investment;


  // 5. IRR
  const IRR = irrBisection(terminalFlows, investment);


  // 6. ARR
  const averageProfit =
    profits.reduce((sum, value) => sum + value, 0) / life;

  const averageInvestment =
    (investment + salvage) / 2;

  const ARR =
    averageInvestment > 0
      ? averageProfit / averageInvestment * 100
      : NaN;


  // Save results
  latest.budget = {
    investment,
    rate,
    salvage,
    life,
    flows,
    profits,
    terminalFlows,
    NPV,
    PI,
    IRR,
    ARR,
    payback,
    discountedPayback,
    pvInflows
  };


  // Decision
  const feasible =
    NPV > 0 &&
    PI > 1 &&
    Number.isFinite(IRR) &&
    IRR > rate;


  // Display results
  $('budget-results').className = 'result-list';

  $('budget-results').innerHTML =
    row(
      'Payback period',
      payback === null ? 'Not recovered' : payback.toFixed(2) + ' years'
    ) +
    row('Accounting rate of return (ARR)', pct(ARR)) +
    row(
      'Discounted payback',
      discountedPayback === null
        ? 'Not recovered'
        : discountedPayback.toFixed(2) + ' years'
    ) +
    row('Net present value (NPV)', money(NPV), true) +
    row('Internal rate of return (IRR)', pct(IRR)) +
    row('Profitability index (PI)', PI.toFixed(3)) +
    decision(
      feasible
        ? 'Project appears financially acceptable based on NPV, PI and IRR.'
        : 'Project needs review: one or more appraisal indicators do not meet the usual acceptance rule.',
      !feasible
    );


  // Display dynamic year-wise table
  displayBudgetTable(investment, flows, salvage, rate);


  // Dashboard
  $('dash-npv').textContent = money(NPV);
  $('last-updated').textContent = 'Updated just now';


  // Chart
  if (cashChart) {
    cashChart.destroy();
  }

  cashChart = new Chart($('cash-chart'), {
    type: 'bar',

    data: {
      labels: [
        'Initial',
        ...terminalFlows.map((_, i) => 'Year ' + (i + 1))
      ],

      datasets: [{
        label: 'Cash flow',
        data: [-investment, ...terminalFlows],
        backgroundColor: [
          '#e69b3c',
          ...terminalFlows.map(() => '#3978dc')
        ],
        borderRadius: 5
      }]
    },

    options: {
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          ticks: { font: { size: 9 } }
        },
        x: {
          ticks: { font: { size: 9 } }
        }
      }
    }
  });

  updateReportButton();
}


// Calculate button
$('calculate-budget').addEventListener('click', calcBudget);


// Sample data
$('budget-sample').addEventListener('click', () => {
  set('investment', 500000);
  set('discount-rate', 12);
  set('salvage', 50000);
  set('project-life', 5);

  buildYearInputs();

  [100000, 130000, 150000, 160000, 170000]
    .forEach((value, index) => {
      set('flow-' + (index + 1), value);
    });

  [20000, 35000, 50000, 60000, 70000]
    .forEach((value, index) => {
      set('profit-' + (index + 1), value);
    });

  calcBudget();
});


/* ==========================================
   3. WORKING CAPITAL
========================================== */

function calcWorking() {
  const ids = [
    'raw-consumed',
    'raw-stock',
    'production-cost',
    'wip-stock',
    'cogs',
    'finished-stock',
    'credit-sales',
    'debtors',
    'credit-purchases',
    'creditors',
    'cash',
    'other-assets',
    'other-liabilities'
  ];

  const valid = validate(ids, {
    'raw-consumed': { min: 0 },
    'raw-stock': { min: 0 },
    'production-cost': { min: 0 },
    'wip-stock': { min: 0 },
    'cogs': { min: 0.01 },
    'finished-stock': { min: 0 },
    'credit-sales': { min: 0.01 },
    'debtors': { min: 0 },
    'credit-purchases': { min: 0.01 },
    'creditors': { min: 0 },
    'cash': { min: 0 },
    'other-assets': { min: 0 },
    'other-liabilities': { min: 0 }
  });

  if (!valid) return;

  const rawDays =
    val('raw-stock') / Math.max(val('raw-consumed'), 0.000001) * 365;

  const wipDays =
    val('wip-stock') / Math.max(val('production-cost'), 0.000001) * 365;

  const finishedDays =
    val('finished-stock') / val('cogs') * 365;

  const inventoryDays =
    rawDays + wipDays + finishedDays;

  const debtorDays =
    val('debtors') / val('credit-sales') * 365;

  const creditorDays =
    val('creditors') / val('credit-purchases') * 365;

  const operatingCycle =
    inventoryDays + debtorDays;

  const cashConversionCycle =
    operatingCycle - creditorDays;

  const currentAssets =
    val('raw-stock') +
    val('wip-stock') +
    val('finished-stock') +
    val('debtors') +
    val('cash') +
    val('other-assets');

  const currentLiabilities =
    val('creditors') +
    val('other-liabilities');

  const netWorkingCapital =
    currentAssets - currentLiabilities;

  latest.working = {
    rawDays,
    wipDays,
    finishedDays,
    inventoryDays,
    debtorDays,
    creditorDays,
    operatingCycle,
    cashConversionCycle,
    currentAssets,
    currentLiabilities,
    netWorkingCapital
  };

  $('working-results').className = 'result-list';

  $('working-results').innerHTML =
    row('Raw material holding period', rawDays.toFixed(2) + ' days') +
    row('Work-in-progress period', wipDays.toFixed(2) + ' days') +
    row('Finished goods period', finishedDays.toFixed(2) + ' days') +
    row('Total inventory days', inventoryDays.toFixed(2) + ' days', true) +
    row('Debtor collection period', debtorDays.toFixed(2) + ' days') +
    row('Creditor payment period', creditorDays.toFixed(2) + ' days') +
    row('Operating cycle', operatingCycle.toFixed(2) + ' days') +
    row('Cash conversion cycle', cashConversionCycle.toFixed(2) + ' days', true) +
    row('Total current assets', money(currentAssets)) +
    row('Total current liabilities', money(currentLiabilities)) +
    row('Net working capital', money(netWorkingCapital), true) +
    decision(
      cashConversionCycle < 0
        ? 'Negative cash conversion cycle: supplier credit period is longer than the operating cycle. Review supplier terms and liquidity.'
        : cashConversionCycle > 90
          ? 'Long cash conversion cycle: consider improving inventory turnover and collections.'
          : 'Review inventory and collection practices to keep cash moving efficiently.',
      cashConversionCycle > 90 || netWorkingCapital < 0
    );

  $('dash-nwc').textContent = money(netWorkingCapital);
  $('dash-ccc').textContent = cashConversionCycle.toFixed(1) + ' days';
  $('last-updated').textContent = 'Updated just now';

  updateReportButton();
}

$('calculate-working').addEventListener('click', calcWorking);

$('working-sample').addEventListener('click', () => {
  const sample = [
    ['raw-consumed', 1200000],
    ['raw-stock', 100000],
    ['production-cost', 1800000],
    ['wip-stock', 150000],
    ['cogs', 2000000],
    ['finished-stock', 180000],
    ['credit-sales', 2600000],
    ['debtors', 240000],
    ['credit-purchases', 1250000],
    ['creditors', 150000],
    ['cash', 80000],
    ['other-assets', 30000],
    ['other-liabilities', 50000]
  ];

  sample.forEach(([id, value]) => set(id, value));

  calcWorking();
});


/* ==========================================
   LOAD ALL SAMPLE DATA
========================================== */

function loadSample() {
  $('capital-sample').click();
  $('budget-sample').click();
  $('working-sample').click();

  toast('Sample business data loaded and all modules calculated.');

  showPage('dashboard');
}

$('load-sample').addEventListener('click', loadSample);


/* ==========================================
   PDF REPORT
========================================== */

function updateReportButton() {
  $('download-report').disabled = !(
    latest.capital ||
    latest.budget ||
    latest.working
  );
}


function exportPDF() {
  if (!window.jspdf) {
    toast('PDF library unavailable. Check your internet connection and retry.');
    return;
  }

  const { jsPDF } = window.jspdf;

  const doc = new jsPDF();

  const left = 16;
  let y = 18;

  function line(text) {
    if (y > 278) {
      doc.addPage();
      y = 18;
    }

    doc.text(String(text), left, y);
    y += 7;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);

  line('FinEdge - Business Finance Report');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  line('FEDP Assignment 2 | Generated: ' + new Date().toLocaleString('en-IN'));
  line('Educational estimate. Verify input assumptions and faculty conventions.');


  // COST OF CAPITAL
  if (latest.capital) {
    y += 4;

    doc.setFont('helvetica', 'bold');
    line('1. COST OF CAPITAL');

    doc.setFont('helvetica', 'normal');

    const c = latest.capital;

    line('Equity cost: ' + pct(c.ke));
    line('Preference cost: ' + pct(c.kp));
    line('Debt cost before tax: ' + pct(c.kdBefore));
    line('Debt cost after tax: ' + pct(c.kdAfter));
    line('WACC: ' + pct(c.wacc));
  }


  // CAPITAL BUDGETING WITH FIVE-YEAR ANALYSIS
  if (latest.budget) {
    y += 4;

    doc.setFont('helvetica', 'bold');
    line('2. CAPITAL BUDGETING');

    doc.setFont('helvetica', 'normal');

    const b = latest.budget;

    line('Initial investment: ' + money(b.investment));
    line('Discount rate: ' + pct(b.rate));
    line('Salvage value: ' + money(b.salvage));
    line('NPV: ' + money(b.NPV));
    line('IRR: ' + pct(b.IRR));
    line('ARR: ' + pct(b.ARR));
    line('PI: ' + b.PI.toFixed(3));

    line(
      'Payback: ' +
      (b.payback === null
        ? 'Not recovered'
        : b.payback.toFixed(2) + ' years')
    );

    line(
      'Discounted payback: ' +
      (b.discountedPayback === null
        ? 'Not recovered'
        : b.discountedPayback.toFixed(2) + ' years')
    );

    y += 3;

    doc.setFont('helvetica', 'bold');
    line('FIVE-YEAR CASH FLOW ANALYSIS');

    doc.setFont('helvetica', 'normal');

    let cumulativeCashFlow = -b.investment;

    line('Year 0 | Initial Investment: ' + money(-b.investment));

    for (let i = 0; i < PROJECT_YEARS; i++) {
      const year = i + 1;

      const cashInflow = b.flows[i];

      const salvageValue =
        year === PROJECT_YEARS ? b.salvage : 0;

      const totalCashFlow =
        cashInflow + salvageValue;

      const discountFactor =
        1 / Math.pow(1 + b.rate / 100, year);

      const presentValue =
        totalCashFlow * discountFactor;

      cumulativeCashFlow += totalCashFlow;

      line(
        'Year ' + year +
        ' | Inflow: ' + money(cashInflow) +
        ' | Salvage: ' + money(salvageValue)
      );

      line(
        'Total: ' + money(totalCashFlow) +
        ' | DF: ' + discountFactor.toFixed(4) +
        ' | PV: ' + money(presentValue)
      );

      line('Cumulative cash flow: ' + money(cumulativeCashFlow));
    }
  }


  // WORKING CAPITAL
  if (latest.working) {
    y += 4;

    doc.setFont('helvetica', 'bold');
    line('3. WORKING CAPITAL');

    doc.setFont('helvetica', 'normal');

    const w = latest.working;

    line('Inventory days: ' + w.inventoryDays.toFixed(2));
    line('Debtor collection days: ' + w.debtorDays.toFixed(2));
    line('Creditor payment days: ' + w.creditorDays.toFixed(2));
    line('Operating cycle: ' + w.operatingCycle.toFixed(2) + ' days');
    line('Cash conversion cycle: ' + w.cashConversionCycle.toFixed(2) + ' days');
    line('Current assets: ' + money(w.currentAssets));
    line('Current liabilities: ' + money(w.currentLiabilities));
    line('Net working capital: ' + money(w.netWorkingCapital));
  }


  // SUSTAINABILITY
  y += 4;

  doc.setFont('helvetica', 'bold');
  line('4. SUSTAINABILITY & RESPONSIBLE BUSINESS');

  doc.setFont('helvetica', 'normal');

  [
    'Energy efficiency: monitor kWh per unit produced.',
    'Waste reduction: track waste generated and recycled.',
    'Ethical suppliers: monitor on-time supplier payments.',
    'Water conservation: monitor litres used per unit.',
    'Employee safety: track training and incident rate.',
    'Responsible packaging: track recyclable packaging share.'
  ].forEach(line);

  line('');

  line(
    'Limitations: Results depend on the quality of user inputs. ' +
    'Debt cost is an approximation; IRR assumes a conventional cash-flow pattern.'
  );

  line('This tool is an educational aid, not professional financial advice.');

  doc.save('FinEdge_Financial_Report.pdf');

  toast('PDF report generated.');
}

$('download-report').addEventListener('click', exportPDF);

updateReportButton();
