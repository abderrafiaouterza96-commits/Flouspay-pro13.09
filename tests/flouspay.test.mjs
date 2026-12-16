import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

import {
  buildLedger,
  overview,
  netWorth,
  accountsView,
  safeDailyBudget,
  auditLedger,
  forecast,
  monthTotals,
  monthIncome,
  smartSplit,
  fixedVsFlexible,
  monthlyPaceSeries,
  financialHealthMetrics,
  annualSummary,
  verifyBalanceEquation,
  computeMinimumLivingStandard,
  getDebtFreeDate,
  analyzeGoalsPlan,
  getCycleSurplusCandidate,
  computeSalaryDistributionPlan,
  addMonths,
  r2,
  roundCurrency,
} from "../finance.js";
import { currencyDecimals } from "../db.js";
import {
  setLocaleDictionary, setLangCode, syncI18nContext, t, catName, dayTxt, monthTxt, pluralCount,
  formatMonthYear, formatShortDate, formatLongDate, formatDateTime,
  weekdayName, weekdayShort, monthNamesList, txNoteDisplay, fmt,
} from "../ui/i18n.js";
import {
  analyzeFinancialTips, formatRunwayLabel, simulateShockPlan,
} from "../ui/tips.js";
import {
  computeScientificAdvisory, evaluatePurchaseDecision, evaluatePurchaseComparison,
  simulateWhatIfPlan, analyzeDebtMath,
} from "../ui/advisorEngine.js";
import {
  renderHealthStrip, renderPieChart, renderFixedFlexibleBar, renderSankeyChart,
  renderCategoryDeltaChart, renderPaceChart, renderYearlyChart,
  renderNetWorthChart, renderCashFlowChart, renderWeekdayChart, renderDebtPayoffCurve,
} from "../ui/charts.js";
import { buildReportHtml } from "../ui/report.js";

const localesJson = JSON.parse(fs.readFileSync(path.join(ROOT, "locales.json"), "utf8"));
setLocaleDictionary(localesJson);

test("PWA asset integrity: every LOCAL_ASSETS file in sw.js exists and woff2 fonts are valid", () => {
  const swSrc = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const match = swSrc.match(/const LOCAL_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(match, "LOCAL_ASSETS array found in sw.js");
  const entries = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(entries.length >= 40, `Expected >=40 local assets, got ${entries.length}`);

  for (const rel of entries) {
    if (rel === "./") continue;
    const clean = rel.replace(/^\.\//, "");
    const abs = path.join(ROOT, clean);
    assert.ok(fs.existsSync(abs), `Missing asset listed in sw.js: ${clean}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 0, `Empty asset: ${clean}`);
    if (clean.endsWith(".woff2")) {
      const hdr = fs.readFileSync(abs).subarray(0, 4).toString("ascii");
      assert.equal(hdr, "wOF2", `Invalid wOF2 header in ${clean}`);
    }
  }
});

test("Localization integrity: all 6 languages present with key parity in locales.json", () => {
  const expectedLangs = ["ar", "ma", "fr", "en", "es", "zh"];
  assert.deepEqual(
    localesJson.langs.map((l) => l.code),
    expectedLangs,
    "langs list matches 6 expected languages"
  );

  assert.ok(localesJson.cats && typeof localesJson.cats === "object");
  for (const [key, entry] of Object.entries(localesJson.cats)) {
    for (const lang of expectedLangs) {
      assert.ok(
        typeof entry[lang] === "string" && entry[lang].length > 0,
        `Missing ${lang} translation for cats.${key}`
      );
    }
  }

  assert.ok(localesJson.strings && typeof localesJson.strings === "object");
  const arKeys = Object.keys(localesJson.strings.ar || {});
  assert.ok(arKeys.length > 500, "Expected >=500 UI string keys");
  for (const lang of expectedLangs) {
    const langObj = localesJson.strings[lang];
    assert.ok(langObj && typeof langObj === "object", `Missing strings.${lang}`);
    for (const k of arKeys) {
      assert.ok(
        typeof langObj[k] === "string" && langObj[k].length > 0,
        `Missing ${lang} translation for strings.${k}`
      );
    }
    for (const k of Object.keys(langObj)) {
      assert.ok(Object.prototype.hasOwnProperty.call(localesJson.strings.ar, k), `Extra key ${k} in ${lang}`);
    }
  }
});

test("Baseline ledger: 400 MAD cash reconciliation yields netWorth=400, 0 income, 13.33 survivalDaily", () => {
  const now = "2026-12-14";
  const month = "2026-12";
  const L = buildLedger({
    accounts: [
      { id: "cash", name: "Cash", type: "cash", currency: "MAD", openingBalance: 0, order: 0 },
      { id: "bank", name: "Bank", type: "bank", currency: "MAD", openingBalance: 0, order: 1 },
    ],
    tx: [
      {
        id: "tx-rec-1",
        type: "income",
        nonOperating: true,
        amount: 400,
        cat: "reconcile",
        kind: "reconciliation",
        account: "cash",
        date: now,
        note: "تسوية رصيد",
      },
    ],
  });

  const ov = overview(L, month, now);
  assert.equal(ov.netWorth.netWorth, 400);
  assert.equal(ov.income, 0);
  assert.equal(ov.totals.expense, 0);
  assert.equal(ov.totals.reconciliationNet, 400);
  assert.equal(ov.daily.days, 18);
  assert.equal(ov.daily.perDay, 0);

  const tips = analyzeFinancialTips(L, month, now);
  assert.equal(tips.liquidAssets, 400);
  assert.equal(tips.survivalDaily, 13.33);
  assert.equal(auditLedger(L, { now }).ok, true);
});

test("Modal & keyboard hardening: viewport, --vvh CSS, sheet-foot bars, and synchronous focus", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");

  assert.match(html, /interactive-widget=resizes-content/, "viewport enables interactive-widget=resizes-content");
  for (const dlgId of ["dNC", "dSubEnv", "dMoveEnv", "dEX", "dQ", "dCsvImport", "dAE", "dEE"]) {
    const idx = html.indexOf(`id="${dlgId}"`);
    assert.ok(idx !== -1, `Dialog ${dlgId} exists`);
    const slice = html.slice(idx, html.indexOf("</dialog>", idx));
    assert.ok(slice.includes("sheet-foot"), `Dialog ${dlgId} has sheet-foot action bar`);
  }

  assert.match(css, /var\(--vvh/, "styles.css uses dynamic --vvh height");
  assert.match(css, /html\.kb-open dialog\.modal-center/, "styles.css repositions centered dialogs when keyboard opens");
  assert.match(css, /html\.kb-open \.tabs\.bnav/, "styles.css hides bottom nav while keyboard is open");
  assert.doesNotMatch(css, /max-height:\s*85vh/, "removed hardcoded 85vh clipping height");

  const jsFiles = [
    "app.js",
    "lock.js",
    "ui/accounts.js",
    "ui/conflicts.js",
    "ui/dashboard.js",
    "ui/fixed.js",
    "ui/onboarding.js",
    "ui/settings.js",
  ];
  for (const rel of jsFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.doesNotMatch(src, /\.showModal\s*\(/, `${rel} uses openDialogModal instead of raw showModal()`);
    assert.doesNotMatch(src, /setTimeout\s*\([^)]*\.focus\s*\(/, `${rel} does not defer .focus() inside setTimeout`);
  }
});

test("Net Budget (all months cumulative) vs Safe Daily Allowance (selected month only)", () => {
  const now = "2026-12-14";
  const month = "2026-12";
  const L = buildLedger({
    settings: { cur: "MAD", paySelfPct: 10 },
    accounts: [
      { id: "cash", name: "Cash", type: "cash", currency: "MAD", openingBalance: 0, order: 0 },
      { id: "bank", name: "Bank", type: "bank", currency: "MAD", openingBalance: 0, order: 1 },
      { id: "sav_goal", name: "Goal Jar", type: "savings", savingsKind: "goal", currency: "MAD", openingBalance: 0, order: 2 },
    ],
    fixed: [
      { id: "fx-rent", name: "Rent", amount: 1000, cat: "السكن/الكراء", account: "bank", freq: "monthly", day: 1, last: "2026-12" },
      { id: "fx-phone", name: "Phone", amount: 500, cat: "الأنترنيت/الهاتف", account: "bank", freq: "monthly", day: 20, last: "2026-11" },
    ],
    debts: [
      { id: "d-1", name: "Loan", total: 2000, paid: 0, minPay: 400, currency: "MAD" },
    ],
    tx: [
      // Prior month (November) carryover surplus = 600 in cash
      { id: "tx-nov-inc", type: "income", amount: 1600, account: "cash", date: "2026-11-05" },
      { id: "tx-nov-exp", type: "expense", amount: 1000, cat: "التقدية", account: "cash", date: "2026-11-12" },
      // Current month (December) salary + paid rent + paid savings transfer + groceries
      { id: "tx-dec-sal", type: "income", amount: 5000, account: "bank", date: "2026-12-01" },
      { id: "tx-dec-rent", type: "expense", kind: "recurring", recurringId: "fx-rent", fx: true, amount: 1000, cat: "السكن/الكراء", account: "bank", date: "2026-12-01" },
      { id: "tx-dec-sav", type: "transfer", kind: "goal_contribution", amount: 200, account: "bank", toAccount: "sav_goal", date: "2026-12-03" },
      { id: "tx-dec-food", type: "expense", amount: 300, cat: "التقدية", account: "cash", date: "2026-12-10" },
    ],
  });

  const d = safeDailyBudget(L, month, now);
  assert.equal(d.hasIncome, true);
  assert.equal(d.operatingLiquidity, 4100);
  assert.equal(d.unpaidFixedBills, 500);
  assert.equal(d.unpaidDebtCommit, 400);
  assert.equal(d.remainingSavingsReserve, 300);
  assert.equal(d.unpaidCommitmentsTotal, 1200);
  assert.equal(d.paidCommitmentsTotal, 1200);
  // All-months General Net Budget = 600 (Nov carryover) + 5000 - 1500 - 400 - 500 - 300 = 2900
  assert.equal(d.generalNetBudget, 2900);
  // Same-month Remaining = 5000 - 1500 - 400 - 500 - 300 = 2300
  assert.equal(d.remaining, 2300);
  assert.equal(d.days, 18);
  assert.equal(d.perDay, Math.round((2300 / 18) * 100) / 100);

  // Also verify 400 cash / 0 income edge case keeps generalNetBudget=400 and perDay=0
  const L0 = buildLedger({
    accounts: [
      { id: "cash", name: "Cash", type: "cash", currency: "MAD", openingBalance: 0, order: 0 },
    ],
    tx: [
      { id: "rec", type: "income", nonOperating: true, kind: "reconciliation", cat: "reconcile", amount: 400, account: "cash", date: now },
    ],
  });
  const d0 = safeDailyBudget(L0, month, now);
  assert.equal(d0.hasIncome, false);
  assert.equal(d0.generalNetBudget, 400);
  assert.equal(d0.remaining, 0);
  assert.equal(d0.perDay, 0);
});

test("Every UI t() and HTML data-i key exists across all 6 languages and cache version is updated", () => {
  const expectedLangs = ["ar", "ma", "fr", "en", "es", "zh"];
  const jsFiles = [
    "app.js", "finance.js", "lock.js", "sync.js", "voice.js",
    "ui/accounts.js", "ui/calendar.js", "ui/charts.js", "ui/conflicts.js",
    "ui/dashboard.js", "ui/debts.js", "ui/fixed.js", "ui/goals.js",
    "ui/i18n.js", "ui/modals.js", "ui/onboarding.js", "ui/report.js",
    "ui/settings.js", "ui/tips.js",
  ];

  const referencedKeys = new Set();
  for (const rel of jsFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const m of src.matchAll(/\bt\(\s*"([a-zA-Z0-9_]+)"\s*\)/g)) {
      referencedKeys.add(m[1]);
    }
  }
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  for (const m of html.matchAll(/data-i(?:p|t|a)?="([^"]+)"/g)) {
    referencedKeys.add(m[1]);
  }

  for (const key of [
    "netBudgetTitle", "netBudgetScopeAll", "netBudgetCashLbl", "netBudgetUnpaidLbl",
    "netBudgetNoUnpaid", "netBudgetPaidLbl", "leftMonth", "dailyNoIncomeHint",
    "noIncMsg", "noIncWithSpend", "advRunwayFormula", "advLiquidFormula", "advSurvivalFormula",
    "advRunwayUnderDay", "advRunwayUnderWeek", "advRunwayOneWeek", "advRunwayTwoWeeks",
    "advRunwayWeeks", "advAdequacyNoInc", "advAdequacyFormula",
  ]) {
    assert.ok(referencedKeys.has(key), `Expected new key ${key} to be referenced in UI`);
  }

  for (const lang of expectedLangs) {
    const dict = localesJson.strings[lang];
    for (const key of referencedKeys) {
      assert.ok(
        typeof dict[key] === "string" && dict[key].trim().length > 0,
        `Missing ${lang} translation for referenced UI key "${key}"`
      );
    }
  }

  assert.match(html, /id="heroNetBudget"/, "index.html includes #heroNetBudget block");
  assert.match(html, /FlousPay v13\.4/, "index.html displays FlousPay v13.4");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.match(sw, /const VERSION = "flouspay-v13\.4-r5";/, "sw.js cache version bumped");
});

test("Human-friendly runway label replaces confusing sub-month decimals with days/weeks", () => {
  setLangCode("ar");
  assert.equal(formatRunwayLabel(6), "6 أيام (أقل من أسبوع)");
  assert.equal(formatRunwayLabel(14), "14 يوماً (~أسبوعين)");
  assert.equal(formatRunwayLabel(21), "21 يوماً (~3 أسابيع)");
  assert.equal(formatRunwayLabel(45), "45 يوماً (~1.5 شهر)");
  assert.equal(formatRunwayLabel(90), "90 يوماً (~3 أشهر)");
  assert.equal(formatRunwayLabel(0), "أقل من يوم");
});

test("Arabic & multilingual numeric pluralization grammar covers days, months, weeks, transactions, and obligations", () => {
  setLangCode("ar");
  // Days (nom & acc)
  assert.equal(dayTxt(0), "0 يوم");
  assert.equal(dayTxt(1), "يوم واحد");
  assert.equal(dayTxt(2), "يومان");
  assert.equal(dayTxt(2, { form: "acc" }), "يومين");
  assert.equal(dayTxt(6), "6 أيام");
  assert.equal(dayTxt(10), "10 أيام");
  assert.equal(dayTxt(11), "11 يوماً");
  assert.equal(dayTxt(18), "18 يوماً");
  assert.equal(dayTxt(100), "100 يوم");
  assert.equal(dayTxt(105), "105 أيام");

  // Months (integers & decimals)
  assert.equal(monthTxt(0), "0 شهر");
  assert.equal(monthTxt(1), "شهر واحد");
  assert.equal(monthTxt(2), "شهرين");
  assert.equal(monthTxt(2, { form: "nom" }), "شهران");
  assert.equal(monthTxt(3), "3 أشهر");
  assert.equal(monthTxt(10), "10 أشهر");
  assert.equal(monthTxt(11), "11 شهراً");
  assert.equal(monthTxt(1.5), "1.5 شهر");

  // Transactions, goals, weeks, fixed obligations, audit notes, diffs, rows, times
  assert.equal(pluralCount(1, "tx"), "عملية واحدة");
  assert.equal(pluralCount(2, "tx"), "عمليتان");
  assert.equal(pluralCount(2, "txAcc"), "عمليتين");
  assert.equal(pluralCount(6, "tx"), "6 عمليات");
  assert.equal(pluralCount(14, "tx"), "14 عملية");
  assert.equal(pluralCount(3, "week"), "3 أسابيع");
  assert.equal(pluralCount(1, "goal"), "هدف واحد");
  assert.equal(pluralCount(4, "goal"), "4 أهداف");
  assert.equal(pluralCount(1, "fixed"), "التزام ثابت واحد");
  assert.equal(pluralCount(6, "fixed"), "6 التزامات ثابتة");
  assert.equal(pluralCount(1, "issue"), "ملاحظة واحدة");
  assert.equal(pluralCount(5, "issue"), "5 ملاحظات");
  assert.equal(pluralCount(2, "diff"), "اختلافان");
  assert.equal(pluralCount(6, "row", { form: "acc" }), "6 أسطر");
  assert.equal(pluralCount(11, "row", { form: "acc" }), "11 سطراً");
  assert.equal(pluralCount(2, "time"), "مرتين");
  assert.equal(pluralCount(5, "time"), "5 مرّات");

  // Templates never double-print units in ar
  assert.equal(t("dIn").replace("#", dayTxt(6, { form: "acc" })), "يستحق بعد 6 أيام");
  assert.equal(t("dLate").replace("#", dayTxt(1, { form: "acc" })), "متأخر يوم واحد");
  assert.equal(t("dfIn").replace("#", monthTxt(3)), "بعد حوالي 3 أشهر");
  assert.equal(t("afN").replace("#", pluralCount(4, "fixed")), "✅ تم خصم 4 التزامات ثابتة تلقائياً:");
  assert.equal(t("applied").replace("#", pluralCount(1, "fixed")), "تمت إضافة التزام ثابت واحد ✅");

  // English & French spot checks
  setLangCode("en");
  assert.equal(dayTxt(1), "1 day");
  assert.equal(dayTxt(6), "6 days");
  assert.equal(monthTxt(1), "1 month");
  assert.equal(monthTxt(3), "3 months");
  assert.equal(pluralCount(1, "tx"), "1 transaction");
  assert.equal(pluralCount(6, "tx"), "6 transactions");
  assert.equal(t("dIn").replace("#", dayTxt(1)), "Due in 1 day");
  assert.equal(t("applied").replace("#", pluralCount(1, "fixed")), "Added 1 fixed cost ✅");

  setLangCode("fr");
  assert.equal(dayTxt(1), "1 jour");
  assert.equal(dayTxt(6), "6 jours");
  assert.equal(pluralCount(1, "tx"), "1 opération");
  assert.equal(pluralCount(6, "tx"), "6 opérations");
  assert.equal(t("dIn").replace("#", dayTxt(6)), "Échéance dans 6 jours");

  setLangCode("ar");
});

test("Dates, months, weekdays, timestamps, and system notes strictly follow active UI language", () => {
  setLangCode("ar");
  assert.equal(formatMonthYear("2026-12"), "ديسمبر 2026");
  assert.equal(formatShortDate("2026-12-14"), "14 ديسمبر 2026");
  assert.equal(formatLongDate("2026-12-14"), "14 ديسمبر 2026");
  assert.match(formatDateTime("2026-12-14T11:05:00"), /14 ديسمبر 2026/);
  assert.equal(weekdayName(0), "الأحد");
  assert.equal(weekdayShort(0), "الإثنين");
  assert.equal(monthNamesList().length, 12);
  assert.ok(/[\u0600-\u06FF]/.test(monthNamesList()[11]));
  assert.doesNotMatch(formatMonthYear("2026-12"), /décembre|december/i);

  setLangCode("ma");
  assert.equal(formatMonthYear("2026-12"), "دجنبر 2026");
  assert.equal(formatShortDate("2026-12-14"), "14 دجنبر 2026");
  assert.equal(txNoteDisplay({ kind: "reconciliation", cat: "reconcile", note: "تسوية رصيد" }), "تعديل الرصيد");

  setLangCode("fr");
  assert.match(formatMonthYear("2026-12"), /décembre 2026/i);
  assert.equal(txNoteDisplay({ kind: "reconciliation", cat: "reconcile", note: "تسوية رصيد" }), "Ajustement de solde");
  assert.equal(txNoteDisplay({ type: "income", note: "راتب شهري" }), "Revenu");
  assert.equal(txNoteDisplay({ type: "expense", note: "Café" }), "Café");

  setLangCode("en");
  assert.match(formatMonthYear("2026-12"), /December 2026/i);
  assert.equal(txNoteDisplay({ kind: "reconciliation", cat: "reconcile", note: "تسوية رصيد" }), "Balance adjustment");

  setLangCode("zh");
  assert.equal(formatMonthYear("2026-12"), "2026年12月");
  assert.equal(formatShortDate("2026-12-14"), "2026年12月14日");

  setLangCode("ar");

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /id="dPicker"/, "index.html includes #dPicker localized date/month modal");

  const modalsSrc = fs.readFileSync(path.join(ROOT, "ui/modals.js"), "utf8");
  assert.match(modalsSrc, /enhanceLocalizedPickers/, "ui/modals.js provides localized picker replacement");

  for (const rel of ["ui/accounts.js", "ui/settings.js", "ui/dashboard.js", "ui/calendar.js", "ui/goals.js", "ui/charts.js", "ui/tips.js", "ui/report.js"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.doesNotMatch(src, /\.toLocaleString\s*\(\s*\)/, `${rel} does not call locale-less .toLocaleString()`);
    assert.doesNotMatch(src, /\.toLocaleDateString\s*\(\s*\)/, `${rel} does not call locale-less .toLocaleDateString()`);
  }
});

function makeMockContainer() {
  return { innerHTML: "", dataset: {}, querySelectorAll: () => [], querySelector: () => null };
}

function assertPersonaCrossSurfaceInvariants(L, month, now, label, { lang = "ar" } = {}) {
  setLangCode(lang);
  syncI18nContext({ currency: L.main, custom: L.custom || [] });

  const dec = currencyDecimals(L.main);
  const tol = Math.max(0.05, 10 ** (-dec) + 1e-4);

  const audit = auditLedger(L, { now });
  assert.equal(audit.ok, true, `[${label}] auditLedger issues: ${JSON.stringify(audit.issues)}`);

  const eq = verifyBalanceEquation(L, month, { now });
  assert.equal(eq.balanced, true, `[${label}] balance equation discrepancy=${eq.discrepancy}`);

  const ov = overview(L, month, now);
  const daily = ov.daily;
  const hl = financialHealthMetrics(L, month, now);
  const fc = forecast(L, month, now);
  const fx = fixedVsFlexible(L, month, now);
  const tot = monthTotals(L, month);
  const sp = smartSplit(L, month);
  const pace = monthlyPaceSeries(L, month, now);
  const sci = computeScientificAdvisory(L, month, now);
  const rep = analyzeFinancialTips(L, month, now);

  // Dashboard <-> Totals <-> Charts exact reconciliation
  assert.ok(Math.abs(fx.totalSpent - tot.expense) <= tol, `[${label}] fixedVsFlexible.totalSpent (${fx.totalSpent}) === monthTotals.expense (${tot.expense})`);
  const sumSplit = sp.groups.reduce((s, g) => s + g.spent, 0);
  const expectedSplitTotal = roundCurrency(tot.expense + tot.savingsTransfers + tot.debtPrincipal, L.main);
  assert.ok(Math.abs(sumSplit - expectedSplitTotal) <= tol, `[${label}] smartSplit sum (${sumSplit}) === expense+savTransfers+debtPrincipal (${expectedSplitTotal})`);

  if (month === now.slice(0, 7) && daily.days > 0) {
    const expPerDay = roundCurrency(Math.max(daily.remaining, 0) / daily.days, L.main);
    assert.ok(Math.abs((daily.perDay ?? 0) - expPerDay) <= tol, `[${label}] perDay (${daily.perDay}) matches remaining/days (${expPerDay})`);
  }

  // Forecast <-> safeDailyBudget alignment when pd === 1
  if (!daily.isCycle && fc.applicable) {
    assert.ok(Math.abs(fc.pendingBills - daily.unpaidFixedBills) <= tol, `[${label}] forecast.pendingBills === daily.unpaidFixedBills`);
    assert.ok(Math.abs(fx.pendingFixed - fc.pendingBills) <= tol, `[${label}] fixedVsFlexible.pendingFixed === forecast.pendingBills`);
  }

  // Health strip <-> Advisor Engine <-> Tips parity
  assert.equal(sci.hl.debtDtiRatio, hl.debtDtiRatio, `[${label}] sci.hl.debtDtiRatio matches hl.debtDtiRatio`);
  assert.equal(sci.ratios.debtDtiPct, hl.debtDtiRatio, `[${label}] sci.ratios.debtDtiPct matches hl.debtDtiRatio`);
  assert.equal(rep.sci.hl.savingsRate, hl.savingsRate, `[${label}] rep.sci.hl.savingsRate matches hl.savingsRate`);
  assert.equal(rep.liquidAssets, hl.liquidAssets, `[${label}] rep.liquidAssets matches hl.liquidAssets`);

  // Debt Math feasibility parity with Debts tab (getDebtFreeDate)
  if ((L.debts || []).some((d) => (+d.total || 0) - (+d.paid || 0) > 0.01)) {
    assert.ok(rep.debtRescue != null, `[${label}] debtRescue populated when active debts exist`);
    assert.equal(Boolean(sci.debtMath?.feasible), Boolean(rep.debtRescue.feasible), `[${label}] sci.debtMath.feasible === rep.debtRescue.feasible`);
    const curPay = sci.debtMath.monthlyPayment;
    const directSnow = getDebtFreeDate(L, { monthlyPayment: curPay, strategy: "snowball", now });
    assert.equal(directSnow.months, sci.debtMath.snowballMonths, `[${label}] snowball months match getDebtFreeDate`);
  }

  // Zero-delta What-If reproduces exact score
  const wif0 = simulateWhatIfPlan(rep, L, month, { incomeDelta: 0, fixedCut: 0, extraDebtPay: 0 }, now);
  assert.equal(wif0.projectedScore, rep.score, `[${label}] zero-delta What-If keeps score=${rep.score}`);

  // UI Charts (all 10) & Monthly Report rendering invariants (no NaN, no undefined, no sub-month 0.x decimal runway)
  const cHealth = makeMockContainer();
  const cPie = makeMockContainer();
  const cFx = makeMockContainer();
  const cSankey = makeMockContainer();
  const cDelta = makeMockContainer();
  const cPace = makeMockContainer();
  const cYearly = makeMockContainer();
  const cNw = makeMockContainer();
  const cCf = makeMockContainer();
  const cWk = makeMockContainer();
  const cDebt = makeMockContainer();
  renderHealthStrip(cHealth, L, month, now);
  renderPieChart(cPie, L, month);
  renderFixedFlexibleBar(cFx, L, month, now);
  renderSankeyChart(cSankey, L, month);
  renderCategoryDeltaChart(cDelta, L, month);
  renderPaceChart(cPace, L, month, now);
  renderYearlyChart(cYearly, L, month);
  renderNetWorthChart(cNw, L, month, cCf, now);
  renderCashFlowChart(cCf, L, month);
  renderWeekdayChart(cWk, L, month);
  renderDebtPayoffCurve(cDebt, L, now);
  const reportHtml = buildReportHtml(L, month, { now });

  for (const [name, html] of [
    ["healthStrip", cHealth.innerHTML],
    ["pie", cPie.innerHTML],
    ["fixedFlexible", cFx.innerHTML],
    ["sankey", cSankey.innerHTML],
    ["delta", cDelta.innerHTML],
    ["pace", cPace.innerHTML],
    ["yearly", cYearly.innerHTML],
    ["netWorth", cNw.innerHTML],
    ["cashFlow", cCf.innerHTML],
    ["weekday", cWk.innerHTML],
    ["report", reportHtml],
  ]) {
    assert.ok(html.length > 20, `[${label}] ${name} rendered non-empty HTML`);
    assert.doesNotMatch(html, /\bNaN\b|\bundefined\b/, `[${label}] ${name} contains no NaN/undefined`);
  }
  assert.doesNotMatch(cDebt.innerHTML, /\bNaN\b|\bundefined\b/, `[${label}] debtCurve contains no NaN/undefined`);

  if (hl.emergencyMonths != null && hl.emergencyMonths < 1) {
    assert.doesNotMatch(
      cHealth.innerHTML,
      /\b0\.\d+\s*(شهر|شهور|أشهر|month|months|mois|mes|meses|个月|月)/i,
      `[${label}] health strip avoids confusing 0.x sub-month decimal: ${cHealth.innerHTML}`
    );
    assert.doesNotMatch(
      reportHtml,
      /\b0\.\d+\s*(شهر|شهور|أشهر|month|months|mois|mes|meses|个月|月)/i,
      `[${label}] report avoids confusing 0.x sub-month decimal`
    );
  }

  // Sankey vs smartSplit category group reconciliation when spending exists
  if (tot.debtPrincipal > 0) {
    assert.ok(cSankey.innerHTML.includes(t("rpDebtPrinPaid")), `[${label}] Sankey displays debt principal slice`);
  }

  return { ov, daily, hl, fc, fx, tot, sp, pace, sci, rep, cHealth, cSankey, cFx, cDebt, reportHtml };
}

test("Persona 1 — Moroccan family (ar, MAD, payday=25, multi-child, bills, APR debts, goal, split expense)", () => {
  const now = "2026-12-10";
  const month = "2026-12";
  const L = buildLedger({
    settings: {
      cur: "MAD", pd: 25, paySelfPct: 10, snow: true, pay: 900,
      livingProfile: { countryCode: "MA", adults: 2, children: 2, ramadanBoost: true, configured: true },
    },
    accounts: [
      { id: "bank", name: "Banque", type: "bank", currency: "MAD", openingBalance: 1500, order: 0 },
      { id: "cash", name: "Espèces", type: "cash", currency: "MAD", openingBalance: 600, order: 1 },
      { id: "emg", name: "طوارئ", type: "savings", savingsKind: "emergency", currency: "MAD", openingBalance: 1000, order: 2 },
      { id: "goal_eid", name: "هدف العيد", type: "savings", savingsKind: "goal", currency: "MAD", openingBalance: 500, order: 3 },
      { id: "sea", name: "مواسم", type: "savings", savingsKind: "seasonal", currency: "MAD", openingBalance: 300, order: 4 },
    ],
    fixed: [
      { id: "fx-rent", name: "الكراء", amount: 3000, cat: "السكن/الكراء", account: "bank", freq: "monthly", day: 15, last: "2026-11" },
      { id: "fx-net", name: "الإنترنت", amount: 300, cat: "الأنترنيت/الهاتف", account: "bank", freq: "monthly", day: 1, last: "2026-12" },
    ],
    debts: [
      { id: "d1", name: "قرض سيارة", total: 12000, paid: 2000, minPay: 600, apr: 9, due: "2026-12-20", currency: "MAD" },
      { id: "d2", name: "بطاقة تقسيط", total: 2400, paid: 400, minPay: 300, apr: 18, due: "2026-12-18", currency: "MAD" },
    ],
    goals: [
      { id: "g1", name: "مصاريف العيد", target: 4000, saved: 500, priority: "high", targetDate: "2027-05-01", account: "goal_eid" },
    ],
    lent: [
      { id: "lent-split-1", name: "كريم", total: 200, paid: 0, date: "2026-12-04" },
    ],
    tx: [
      // Active cycle Nov 25 .. Dec 24 salary paid on Nov 25; Dec calendar has 0 income yet
      { id: "t-sal-nov25", type: "income", amount: 9000, account: "bank", date: "2026-11-25" },
      { id: "t-net-dec1", type: "expense", kind: "recurring", recurringId: "fx-net", fx: true, amount: 300, cat: "الأنترنيت/الهاتف", account: "bank", date: "2026-12-01" },
      { id: "t-food-dec2", type: "expense", amount: 850, cat: "التقدية", account: "cash", date: "2026-12-02" },
      // Real FlousPay split expense format: myShare=200 + friend split=200 -> cash drops 400, budget expense = 200
      { id: "t-split-exp", type: "expense", amount: 200, split: 200, splitLentId: "lent-split-1", cat: "المقاهي/المطاعم", account: "cash", date: "2026-12-04", note: "عشاء مشترك" },
      { id: "t-debt-dec5", type: "expense", kind: "debt_payment", nonOperating: true, debtId: "d2", amount: 300, principalApplied: 270, interestAmount: 30, cat: "تسديد ديون", account: "bank", date: "2026-12-05" },
      { id: "t-sav-dec6", type: "transfer", kind: "goal_contribution", amount: 400, account: "bank", toAccount: "goal_eid", date: "2026-12-06" },
    ],
  });

  const res = assertPersonaCrossSurfaceInvariants(L, month, now, "Persona1-MA-Payday25", { lang: "ar" });

  // Payday=25: cycle Nov 25 .. Dec 24 (30 days), remaining days Dec 10..Dec 24 = 15 days
  assert.equal(res.daily.isCycle, true);
  assert.equal(res.daily.actualCycleIncome, 9000);
  assert.equal(res.daily.days, 15);
  assert.equal(res.daily.unpaidFixedBills, 3000); // Rent on day 15 unpaid
  assert.equal(res.hl.cycleIncome, 9000);
  assert.equal(res.sci.ratios.applicable, true);
  assert.ok(res.rep.score !== null && res.rep.score >= 0 && res.rep.score <= 100);
  assert.equal(res.rep.income, 9000);
  assert.ok(!res.rep.allTips.some((x) => x.id === "no_income"), "Payday=25 active cycle should not emit false no_income warning");

  // Projected end in pace chart includes unpaid 3000 rent bill
  assert.ok(res.pace.projectedEnd >= res.pace.spentToDate + 3000, "Payday=25 projectedEnd includes unpaid cycle rent");

  // Sub-month emergency runway (~6 days) never prints "0.2 شهر"
  assert.ok(res.hl.emergencyMonths > 0 && res.hl.emergencyMonths < 1, `Expected sub-month runway, got ${res.hl.emergencyMonths}`);
  assert.doesNotMatch(res.cHealth.innerHTML, /0\.\d+\s*شهر/);

  // 10-day delay shock uses actual cycle cash liquidity & localized dates
  const shock = simulateShockPlan(L, month, "delay10", now);
  assert.ok(shock.avail > 0 && shock.safeDailyEssentials > 0);
  assert.doesNotMatch(res.reportHtml, /décembre|December/i, "Arabic report contains no French/English month names");
});

test("Persona 2 — French family (fr, EUR, Envelope Mode, Credit Card trap, Multi-Currency USD account, Purchase Decision)", () => {
  const now = "2026-12-15";
  const month = "2026-12";
  const L0 = buildLedger({
    settings: { cur: "EUR", paySelfPct: 10, livingProfile: { countryCode: "FR", adults: 2, children: 1, configured: true } },
    cfg: { mode: "envelope", rates: { USD: 0.92 } },
    accounts: [
      { id: "chk", name: "Compte Courant", type: "bank", currency: "EUR", openingBalance: 1200, order: 0 },
      { id: "cc", name: "Carte Visa", type: "credit_card", currency: "EUR", openingBalance: -450, order: 1 },
      { id: "usd_acc", name: "Compte USD", type: "bank", currency: "USD", openingBalance: 500, order: 2 },
      { id: "emg", name: "Livret A", type: "savings", savingsKind: "emergency", currency: "EUR", openingBalance: 4500, order: 3 },
    ],
    fixed: [
      { id: "fx-loyer", name: "Loyer", amount: 1100, cat: "السكن/الكراء", account: "chk", freq: "monthly", day: 20, last: "2026-11" },
    ],
    tx: [
      { id: "t1", type: "income", amount: 3400, account: "chk", date: "2026-12-01" },
      { id: "t2", type: "expense", amount: 280, cat: "التقدية", account: "chk", date: "2026-12-03" },
      { id: "t3", type: "expense", amount: 120, cat: "المقاهي/المطاعم", account: "cc", date: "2026-12-06" },
    ],
  });

  // Step A: Immediately after switching to envelope mode with 0 assigned, perDay should fall back cleanly to cycleRemaining / days (never 0)
  const dEmpty = safeDailyBudget(L0, month, now);
  assert.ok(dEmpty.remaining > 0 && dEmpty.perDay > 0, `Unassigned envelope mode should not collapse perDay to 0 (got ${dEmpty.perDay})`);

  // Step B: Assign envelopes including extra Savings lock above recommended target
  const L = buildLedger({
    ...L0,
    envelopes: {
      "2026-12": {
        "السكن/الكراء": 1100,
        "التقدية": 600,
        "المقاهي/المطاعم": 250,
        "ادخار": 600,
      },
    },
  });

  const res = assertPersonaCrossSurfaceInvariants(L, month, now, "Persona2-FR-Envelope", { lang: "fr" });

  // Extra locked Savings envelope (600 > ~340 recommended target) tightens remaining accordingly
  assert.ok(res.daily.remaining < dEmpty.remaining, "Extra Savings envelope reservation reduces spendable same-month remaining");
  assert.ok(res.sci.creditAndDebt.hasCreditCardTrap, "Credit card negative balance flagged as trap");
  assert.ok(res.rep.allTips.some((x) => x.id === "credit_card_trap"));

  // French dates & localized categories
  assert.match(formatShortDate("2026-12-15"), /déc\.|décembre/i);
  assert.equal(catName("التقدية"), "Courses / Alimentation");

  // Purchase Decision comparison: Cash vs 0% vs 18% APR installment
  const cmp = evaluatePurchaseComparison({ amount: 900, months: 6, apr: 18, rep: res.rep, L, hl: res.hl, sci: res.sci, daily: res.daily, now });
  assert.equal(cmp.length, 3);
  const optCash = cmp.find((x) => x.key === "cash");
  const optZero = cmp.find((x) => x.key === "zero");
  const optApr = cmp.find((x) => x.key === "apr");
  assert.equal(optCash.interestCost, 0);
  assert.equal(optZero.interestCost, 0);
  assert.ok(optApr.interestCost > 0 && optApr.totalInstallmentCost > optCash.totalInstallmentCost);
});

test("Persona 3 — US freelancer (en, USD, irregular volatile income, 0-income month, reserve_spend)", () => {
  const now = "2026-12-15";
  const month = "2026-12";
  const L = buildLedger({
    settings: { cur: "USD", paySelfPct: 15, livingProfile: { countryCode: "US", adults: 1, children: 0, incomeStability: "irregular", configured: true } },
    accounts: [
      { id: "chk", name: "Checking", type: "bank", currency: "USD", openingBalance: 2000, order: 0 },
      { id: "emg", name: "High-Yield Emergency", type: "savings", savingsKind: "emergency", currency: "USD", openingBalance: 12000, order: 1 },
    ],
    fixed: [
      { id: "fx-rent", name: "Apartment Rent", amount: 1500, cat: "السكن/الكراء", account: "chk", freq: "monthly", day: 25, last: "2026-11" },
    ],
    tx: [
      // Volatile 6-month history: Jul=4800, Aug=2600, Sep=5200, Oct=0 (zero income month), Nov=3100, Dec=3600
      { id: "t-inc-7", type: "income", amount: 4800, account: "chk", date: "2026-07-10" },
      { id: "t-exp-7", type: "expense", amount: 2200, cat: "السكن/الكراء", account: "chk", date: "2026-07-15" },
      { id: "t-inc-8", type: "income", amount: 2600, account: "chk", date: "2026-08-10" },
      { id: "t-exp-8", type: "expense", amount: 2100, cat: "التقدية", account: "chk", date: "2026-08-15" },
      { id: "t-inc-9", type: "income", amount: 5200, account: "chk", date: "2026-09-10" },
      { id: "t-exp-9", type: "expense", amount: 2400, cat: "التقدية", account: "chk", date: "2026-09-15" },
      // Oct has 0 income, 1600 expense -> annualSummary & yearlyChart must preserve 0-income point
      { id: "t-exp-10", type: "expense", amount: 1600, cat: "السكن/الكراء", account: "chk", date: "2026-10-05" },
      { id: "t-inc-11", type: "income", amount: 3100, account: "chk", date: "2026-11-10" },
      { id: "t-exp-11", type: "expense", amount: 1900, cat: "التقدية", account: "chk", date: "2026-11-15" },
      { id: "t-inc-12", type: "income", amount: 3600, account: "chk", date: "2026-12-03" },
      { id: "t-exp-12", type: "expense", amount: 650, cat: "التقدية", account: "chk", date: "2026-12-06" },
      // Reserve spend from Emergency fund ($900 car repair) should NOT count as operating expense
      { id: "t-res-12", type: "expense", kind: "reserve_spend", nonOperating: true, amount: 900, cat: "الطوارئ/السيارة", account: "emg", date: "2026-12-08" },
    ],
  });

  const res = assertPersonaCrossSurfaceInvariants(L, month, now, "Persona3-US-Irregular", { lang: "en" });

  assert.equal(res.tot.expense, 650, "reserve_spend excluded from operating expense");
  assert.equal(res.tot.reserveSpend, 900);
  assert.equal(res.hl.incomeStability, "irregular");
  assert.ok(res.hl.emergencyTargetMonths >= 6, `Irregular earner requires >=6m emergency target (got ${res.hl.emergencyTargetMonths})`);
  assert.ok(res.daily.planningIncome > 0 && res.daily.planningIncome < 3600, "Irregular earner plans conservatively on weakest months");

  // Annual summary preserves month 10 (0 income, 1600 expense) & SVG renders 0-income data point
  const ann = annualSummary(L, 2026);
  assert.equal(ann[10].income, 0);
  assert.equal(ann[10].spent, 1600);
  const cYr = makeMockContainer();
  renderYearlyChart(cYr, L, month);
  assert.equal((cYr.innerHTML.match(/fill="#0ea5e9"/g) || []).length, 6, "Yearly chart plots income point for all 6 active months including 0-income Oct");
});

test("Persona 4 — Saudi expat (ma, SAR -> EGP FX transfer, overdue receivable, write-off recovery, What-If)", () => {
  const now = "2026-12-14";
  const month = "2026-12";
  const L = buildLedger({
    settings: { cur: "SAR", paySelfPct: 12, livingProfile: { countryCode: "SA", adults: 2, children: 2, configured: true } },
    cfg: { rates: { EGP: 0.08 } },
    accounts: [
      { id: "sar_bank", name: "AlRajhi SAR", type: "bank", currency: "SAR", openingBalance: 8000, order: 0 },
      { id: "egp_bank", name: "CIB EGP", type: "bank", currency: "EGP", openingBalance: 10000, order: 1 },
      { id: "emg", name: "طوارئ", type: "savings", savingsKind: "emergency", currency: "SAR", openingBalance: 6000, order: 2 },
    ],
    fixed: [
      { id: "fx-rent", name: "إيجار الشقة", amount: 2800, cat: "السكن/الكراء", account: "sar_bank", freq: "monthly", day: 1, last: "2026-12" },
    ],
    debts: [
      { id: "d1", name: "تمويل شخصي", total: 15000, paid: 5000, minPay: 900, apr: 6, due: "2026-12-22", currency: "SAR" },
    ],
    lent: [
      // Overdue receivable (>90 days old -> stale)
      { id: "ln1", name: "سلف كريم", total: 3000, paid: 500, writtenOff: 0, date: "2026-07-01", due: "2026-10-01", currency: "SAR" },
    ],
    tx: [
      { id: "t-sal", type: "income", amount: 11000, account: "sar_bank", date: "2026-12-01" },
      { id: "t-rent", type: "expense", kind: "recurring", recurringId: "fx-rent", fx: true, amount: 2800, cat: "السكن/الكراء", account: "sar_bank", date: "2026-12-01" },
      // Remittance FX transfer: 1000 SAR -> 12500 EGP
      { id: "t-tr-fx", type: "transfer", amount: 1000, toAmount: 12500, account: "sar_bank", toAccount: "egp_bank", date: "2026-12-05" },
      { id: "t-food", type: "expense", amount: 1400, cat: "التقدية", account: "sar_bank", date: "2026-12-07" },
    ],
  });

  const res = assertPersonaCrossSurfaceInvariants(L, month, now, "Persona4-SA-FX-Expat", { lang: "ma" });

  // Stale lent receivable (>90d) surfaced accurately in Goals&Lent health and Advisor recovery
  assert.equal(res.sci.goalsAndLent.staleTotal, 2500);
  assert.equal(res.rep.recoverableTotal, 2500);

  // What-If plan with +1500 SAR income & +500 debt payment improves score & shortens debt payoff
  const wif = simulateWhatIfPlan(res.rep, L, month, { incomeDelta: 1500, fixedCut: 0, extraDebtPay: 500 }, now);
  assert.ok(wif.projectedScore >= wif.baseScore, "Higher income & extra debt payment should not lower score");
  assert.ok(wif.monthsSaved > 0, `Extra debt payment saves months (got ${wif.monthsSaved})`);
  assert.equal(pluralCount(3, "tx"), "3 عمليات");
});

test("Persona 5 — Zero-decimal (JPY/XOF) and Three-decimal (TND) currencies maintain strict rounding invariants", () => {
  const now = "2026-12-12";
  const month = "2026-12";

  // Case A: Japan (en, JPY, 0 decimals)
  const Ljp = buildLedger({
    settings: { cur: "JPY", paySelfPct: 15, livingProfile: { countryCode: "JP", adults: 1, children: 0, configured: true } },
    accounts: [
      { id: "mufg", name: "MUFG", type: "bank", currency: "JPY", openingBalance: 150000, order: 0 },
      { id: "emg", name: "Emergency", type: "savings", savingsKind: "emergency", currency: "JPY", openingBalance: 600000, order: 1 },
    ],
    fixed: [
      { id: "fx-rent", name: "Rent", amount: 85000, cat: "السكن/الكراء", account: "mufg", freq: "monthly", day: 25, last: "2026-11" },
    ],
    debts: [
      { id: "d1", name: "Card Loan", total: 240000, paid: 40000, minPay: 20000, apr: 8, due: "2026-12-20", currency: "JPY" },
    ],
    tx: [
      { id: "t1", type: "income", amount: 320000, account: "mufg", date: "2026-12-01" },
      { id: "t2", type: "expense", amount: 28500, cat: "التقدية", account: "mufg", date: "2026-12-05" },
      { id: "t3", type: "expense", kind: "debt_payment", nonOperating: true, debtId: "d1", amount: 20000, principalApplied: 18667, interestAmount: 1333, cat: "تسديد ديون", account: "mufg", date: "2026-12-08" },
    ],
  });
  const resJp = assertPersonaCrossSurfaceInvariants(Ljp, month, now, "Persona5A-JP-JPY-0dec", { lang: "en" });
  assert.equal(currencyDecimals("JPY"), 0);
  assert.equal(resJp.daily.perDay % 1, 0, `JPY perDay must be integer (got ${resJp.daily.perDay})`);
  assert.equal(resJp.tot.debtInterest % 1, 0, "JPY debtInterest must be integer");

  // Case B: Tunisia (ar, TND, 3 decimals)
  const Ltn = buildLedger({
    settings: { cur: "TND", paySelfPct: 10, livingProfile: { countryCode: "TN", adults: 2, children: 1, configured: true } },
    accounts: [
      { id: "biat", name: "BIAT", type: "bank", currency: "TND", openingBalance: 1200.500, order: 0 },
      { id: "emg", name: "طوارئ", type: "savings", savingsKind: "emergency", currency: "TND", openingBalance: 3000.000, order: 1 },
    ],
    fixed: [
      { id: "fx-rent", name: "كراء", amount: 750.250, cat: "السكن/الكراء", account: "biat", freq: "monthly", day: 20, last: "2026-11" },
    ],
    tx: [
      { id: "t1", type: "income", amount: 2450.750, account: "biat", date: "2026-12-01" },
      { id: "t2", type: "expense", amount: 185.125, cat: "التقدية", account: "biat", date: "2026-12-04" },
    ],
  });
  const resTn = assertPersonaCrossSurfaceInvariants(Ltn, month, now, "Persona5B-TN-TND-3dec", { lang: "ar" });
  assert.equal(currencyDecimals("TND"), 3);
  assert.ok(fmt(185.125, "TND").includes("185.125"), "3-decimal TND formats all millimes");
  assert.equal(resTn.tot.expense, 185.125);

  // Case C: Senegal (es/zh UI spot check + XOF 0-decimal)
  const Lsn = buildLedger({
    settings: { cur: "XOF", paySelfPct: 10, livingProfile: { countryCode: "SN", adults: 2, children: 2, configured: true } },
    accounts: [
      { id: "orange", name: "Orange Money", type: "bank", currency: "XOF", openingBalance: 120000, order: 0 },
      { id: "emg", name: "Réserve", type: "savings", savingsKind: "emergency", currency: "XOF", openingBalance: 350000, order: 1 },
    ],
    fixed: [
      { id: "fx-rent", name: "Loyer", amount: 150000, cat: "السكن/الكراء", account: "orange", freq: "monthly", day: 20, last: "2026-11" },
    ],
    tx: [
      { id: "t1", type: "income", amount: 420000, account: "orange", date: "2026-12-01" },
      { id: "t2", type: "expense", amount: 65000, cat: "التقدية", account: "orange", date: "2026-12-04" },
    ],
  });
  const resSnEs = assertPersonaCrossSurfaceInvariants(Lsn, month, now, "Persona5C-SN-XOF-ES", { lang: "es" });
  assert.equal(currencyDecimals("XOF"), 0);
  assert.equal(resSnEs.daily.perDay % 1, 0, "XOF perDay must be integer");
  assertPersonaCrossSurfaceInvariants(Lsn, month, now, "Persona5C-SN-XOF-ZH", { lang: "zh" });
});

test("Persona 6 — Structural deficit low-income household enforces INSUFFICIENT_INCOME & consistent defer decisions across all surfaces", () => {
  const now = "2026-12-14";
  const month = "2026-12";
  const L = buildLedger({
    settings: { cur: "MAD", paySelfPct: 10, snow: true, pay: 800, livingProfile: { countryCode: "MA", adults: 2, children: 2, configured: true } },
    accounts: [
      { id: "bank", name: "Banque", type: "bank", currency: "MAD", openingBalance: 400, order: 0 },
      { id: "cash", name: "Espèces", type: "cash", currency: "MAD", openingBalance: 100, order: 1 },
    ],
    fixed: [
      { id: "fx-rent", name: "الكراء", amount: 1800, cat: "السكن/الكراء", account: "bank", freq: "monthly", day: 20, last: "2026-11" },
    ],
    debts: [
      { id: "d1", name: "دين صغير", total: 3000, paid: 0, minPay: 400, apr: 5, due: "2026-12-20", currency: "MAD" },
      { id: "d2", name: "دين بفائدة عالية", total: 6000, paid: 0, minPay: 400, apr: 22, due: "2026-12-22", currency: "MAD" },
    ],
    goals: [
      { id: "g1", name: "هدف مؤجل", target: 2000, saved: 0, priority: "medium", targetDate: "2027-06-01", account: "bank" },
    ],
    tx: [
      { id: "t-sal", type: "income", amount: 3000, account: "bank", date: "2026-12-01" },
      { id: "t-food", type: "expense", amount: 650, cat: "التقدية", account: "cash", date: "2026-12-05" },
    ],
  });

  const res = assertPersonaCrossSurfaceInvariants(L, month, now, "Persona6-StructuralDeficit", { lang: "ar" });

  assert.equal(res.daily.isStructuralDeficit, true);
  assert.ok(res.daily.shortfallMonthly > 0);
  assert.equal(res.daily.recommendedSavingsTarget, 0);
  assert.ok(res.rep.score <= 44, `Structural deficit score must be capped <=44 (got ${res.rep.score})`);
  assert.ok(res.rep.allTips.some((x) => x.id === "living_deficit"));
  assert.equal(res.sci.debtMath.feasible, false);
  assert.equal(res.sci.debtMath.reason, "INSUFFICIENT_INCOME");
  assert.equal(res.rep.debtRescue.feasible, false);
  assert.equal(res.sci.creditAndDebt.canSwitchToAvalanche, false, "Must not recommend avalanche switch when payoff is unfeasible");

  // Goals waterfall allocates 0 during structural deficit
  const goalsPlan = analyzeGoalsPlan(L, now);
  assert.equal(goalsPlan[0].allocatedMonthly, 0);

  // Salary distribution plan detects structural deficit
  const salPlan = computeSalaryDistributionPlan(L, 3000);
  assert.equal(salPlan.isStructuralDeficit, true);
  assert.equal(salPlan.totalSave, 0);

  // Purchase simulator refuses discretionary purchase
  const buy = evaluatePurchaseDecision({ amount: 500, months: 1, apr: 0, rep: res.rep, L, hl: res.hl, sci: res.sci, daily: res.daily, now });
  assert.equal(buy.verdict, "defer");
  assert.equal(getCycleSurplusCandidate(L, month, now), null, "Structural deficit must never emit cycle surplus sweep");
});






