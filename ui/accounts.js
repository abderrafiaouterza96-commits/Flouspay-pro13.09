// FlousPay v13.0 — ui/accounts.js
// Horizontal account carousel with savings sub-types (emergency/seasonal/goal/general), net worth breakdown,
// quick transfer shortcut, modal reconciliation, and multi-currency rates.
import {
  ACCOUNT_TYPES, CORE_CURRENCY_CODES, CURRENCIES, CURRENCY_BY_CODE,
  COUNTRY_BY_CODE, DEFAULT_MAIN_CURRENCY, SAVINGS_KINDS, WORLD_BANK_MA_PLI_REF,
} from "../constants.js";
import {
  accountsView, netWorth, addAccount, updateAccount, reconcileAccount, archiveAccount,
  setRates, updateSettings, getLivingProfile, r2, todayStr,
} from "../finance.js";
import { t, esc, fmt, parseNum, accName, currencyOptionLabel, formatDateTime } from "./i18n.js";
import { icon, accountIconSvg, savKindIconSvg } from "./icons.js";
import { toast, uiAlert, hapticTap, openDialogModal } from "./modals.js";

const $ = (id) => document.getElementById(id);

export function accountIcon(type) {
  return (ACCOUNT_TYPES.find((a) => a.id === type) || ACCOUNT_TYPES[0]).icon;
}

function savKindLabel(kind) {
  if (!kind) return "";
  return t("savKind_" + kind);
}

export function renderAccountsStrip(container, L) {
  if (!container) return;
  const active = accountsView(L, { asOf: todayStr() }).filter((a) => !a.archived);
  const nw = netWorth(L);

  container.innerHTML = `
    <div class="row wl-head" style="border:0;padding:0 0 8px">
      <div class="wl-head-meta">
        <h2 style="margin:0">${esc(t("wH"))}</h2>
        <div class="wl-nw-line nm">
          <span class="mu">${esc(t("accNetWorth"))}:</span>
          <b style="color:${nw.netWorth < 0 ? "var(--er)" : "var(--pr)"}">${esc(fmt(nw.netWorth))}</b>
        </div>
      </div>
      ${active.length >= 2 ? `<button type="button" class="btn g" id="bQuickTransferSheet" style="display:inline-flex;align-items:center;gap:5px">${icon("transfer", "svg-ic", 15)}<span>${esc(t("quickTr"))}</span></button>` : ""}
    </div>
    <div class="acc-carousel">
      ${active.map((a) => `
        <div class="acc-card" data-accfilter="${esc(a.id)}" role="button" tabindex="0" style="border-inline-start-color:${esc(a.color || "#047857")}">
          <div class="row" style="border:0;padding:0">
            <span class="mu" style="display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1">${accountIconSvg(a.type, 15)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(accName(a))}</span></span>
            <button type="button" class="ic btn-icon-sm acc-rec-btn" data-reconcile="${esc(a.id)}" title="${esc(t("accReconcile"))}" aria-label="${esc(t("accReconcile"))}">${icon("scale", "svg-ic", 15)}</button>
          </div>
          <b class="nm" style="color:${a.balance < 0 ? "var(--er)" : "inherit"}"><bdi>${esc(fmt(a.balance, a.currency))}</bdi></b>
          ${a.type === "savings" && a.savingsKind ? `<div class="mu" style="font-size:.7rem;display:inline-flex;align-items:center;gap:4px">${savKindIconSvg(a.savingsKind, 12)}<span>${esc(savKindLabel(a.savingsKind))}</span></div>` : ""}
          ${a.currency !== L.main ? `<div class="mu nm">≈ ${esc(fmt(a.balanceMain, L.main))}</div>` : ""}
        </div>
      `).join("")}
    </div>
    <div class="mu nm" style="font-size:.76rem">${esc(t("accAssets"))}: ${esc(fmt(nw.assets + nw.lent))} · ${esc(t("accLiabilities"))}: ${esc(fmt(nw.debts + nw.cardDebt))}</div>
  `;
}

export function wireAccountsHandlers({ getLedger, onRefresh }) {
  let reconcilingAccountId = null;

  $("wl")?.addEventListener("click", async (e) => {
    const recBtn = e.target.closest("[data-reconcile]");
    if (recBtn) {
      const id = recBtn.dataset.reconcile;
      const L = getLedger();
      const acc = L.accById.get(id);
      if (!acc) return;
      const cur = accountsView(L).find((a) => a.id === id)?.balance ?? 0;
      reconcilingAccountId = id;
      if ($("recAccTitle")) $("recAccTitle").textContent = `${t("accReconcile")} — ${accName(acc)} (${acc.currency})`;
      if ($("recBalIn")) $("recBalIn").value = String(cur);
      openDialogModal($("dReconcile"), { focusEl: "recBalIn", select: true });
      return;
    }

    if (e.target.closest("#bQuickTransferSheet")) {
      window.dispatchEvent(new CustomEvent("flouspay:open-add-tx", { detail: { type: "transfer" } }));
      return;
    }

    if (e.target.closest("#bManageAccs")) {
      openAccountDialog(getLedger, onRefresh);
      return;
    }

    const accCard = e.target.closest("[data-accfilter]");
    if (accCard) {
      window.dispatchEvent(new CustomEvent("flouspay:open-tx-log", { detail: { account: accCard.dataset.accfilter } }));
    }
  });

  $("wl")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target.closest("[data-reconcile]")) return;
    const accCard = e.target.closest("[data-accfilter]");
    if (accCard) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("flouspay:open-tx-log", { detail: { account: accCard.dataset.accfilter } }));
    }
  });

  $("bSetManageAccs")?.addEventListener("click", () => openAccountDialog(getLedger, onRefresh));
  $("recBalX")?.addEventListener("click", () => $("dReconcile")?.close());
  $("fReconcile")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!reconcilingAccountId) return;
    const raw = String($("recBalIn")?.value ?? "").trim();
    if (!raw) return;
    const val = parseNum(raw, NaN);
    if (!Number.isFinite(val)) return;
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await reconcileAccount(reconcilingAccountId, val, { note: t("reconcileDefaultNote") });
      $("dReconcile")?.close();
      hapticTap(12);
      toast("✅");
      await onRefresh();
    } catch (err) {
      uiAlert(err?.message || t("errGeneric"));
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

function openAccountDialog(getLedger, onRefresh) {
  const d = $("dAcc");
  if (!d) return;
  const L = getLedger();
  const typeSel = $("accType");
  if (typeSel) {
    typeSel.innerHTML = ACCOUNT_TYPES.map(
      (a) => `<option value="${a.id}">${esc(t("acc_" + a.id))}</option>`
    ).join("");
  }
  const savKindSel = $("accSavKind");
  if (savKindSel) {
    savKindSel.innerHTML = SAVINGS_KINDS.map((k) => `<option value="${k}">${esc(savKindLabel(k))}</option>`).join("");
  }
  const syncSavKindVisibility = () => {
    if ($("accSavKindWrap")) $("accSavKindWrap").hidden = ($("accType")?.value || "bank") !== "savings";
  };
  syncSavKindVisibility();
  if (typeSel && !typeSel.dataset.savWired) {
    typeSel.dataset.savWired = "1";
    typeSel.addEventListener("change", syncSavKindVisibility);
  }

  const curSel = $("accCur");
  if (curSel) {
    const codes = [...new Set([L.main, ...CORE_CURRENCY_CODES, ...CURRENCIES.map((c) => c.code)])];
    curSel.innerHTML = codes.map((c) => `<option value="${esc(c)}">${esc(currencyOptionLabel(c))}</option>`).join("");
    curSel.value = L.main;
  }
  renderAccountListModal(L);
  openDialogModal(d, { focusEl: "accName" });

  const form = $("fAcc");
  if (form && !form.dataset.wired) {
    form.dataset.wired = "1";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const type = $("accType")?.value || "bank";
        await addAccount({
          name: $("accName")?.value.trim(),
          type,
          ...(type === "savings" ? { savingsKind: $("accSavKind")?.value || "general" } : {}),
          currency: $("accCur")?.value || "MAD",
          openingBalance: parseNum($("accBal")?.value),
        });
        hapticTap(12);
        form.reset();
        syncSavKindVisibility();
        await onRefresh();
        renderAccountListModal(getLedger());
      } catch (err) {
        uiAlert(err?.message || t("errGeneric"));
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
  [$("accClose"), $("accX")].forEach((btn) => {
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => d.close());
    }
  });
  const listEl = $("accList");
  if (listEl && !listEl.dataset.wired) {
    listEl.dataset.wired = "1";
    listEl.addEventListener("click", async (e) => {
      const kindBtn = e.target.closest("[data-setsavkind]");
      if (kindBtn) {
        await updateAccount(kindBtn.dataset.accid, { savingsKind: kindBtn.dataset.setsavkind });
        toast("✅");
        await onRefresh();
        renderAccountListModal(getLedger());
        return;
      }
      const arc = e.target.closest("[data-arcacc]");
      if (!arc) return;
      const id = arc.dataset.arcacc;
      const archived = arc.dataset.next === "1";
      await archiveAccount(id, archived);
      await onRefresh();
      renderAccountListModal(getLedger());
    });
  }
}

function renderAccountListModal(L) {
  const listEl = $("accList");
  if (!listEl) return;
  const views = accountsView(L);
  listEl.innerHTML = views.map((a) => `
    <div class="row" style="flex-wrap:wrap">
      <div class="row-main">
        <b style="display:inline-flex;align-items:center;gap:5px">${accountIconSvg(a.type, 15)}<span>${esc(accName(a))}</span></b>
        ${a.type === "savings" ? `<span class="pill-badge" style="display:inline-flex;align-items:center;gap:4px">${savKindIconSvg(a.savingsKind || "general", 12)}<span>${esc(savKindLabel(a.savingsKind || "general"))}</span></span>` : ""}
        <div class="mu"><bdi dir="ltr">${esc(a.currency)}</bdi> · <bdi>${esc(fmt(a.balance, a.currency))}</bdi>${a.archived ? ` (${esc(t("accArchivedBadge"))})` : ""}</div>
        ${a.type === "savings" && (!a.savingsKind || a.savingsKind === "general") ? `
          <div class="bar" style="margin:4px 0 0">
            <button type="button" class="btn g" data-accid="${esc(a.id)}" data-setsavkind="emergency" style="font-size:.74rem;padding:4px 8px;display:inline-flex;align-items:center;gap:4px">${icon("shield", "svg-ic", 12)}<span>${esc(t("savKind_emergency"))}</span></button>
            <button type="button" class="btn g" data-accid="${esc(a.id)}" data-setsavkind="seasonal" style="font-size:.74rem;padding:4px 8px;display:inline-flex;align-items:center;gap:4px">${icon("moon", "svg-ic", 12)}<span>${esc(t("savKind_seasonal"))}</span></button>
          </div>
        ` : ""}
      </div>
      <button type="button" class="btn g btn-icon-sm" data-arcacc="${esc(a.id)}" data-next="${a.archived ? "0" : "1"}" aria-label="${esc(t(a.archived ? "resumeBtn" : "arch"))}">${a.archived ? icon("rotateCcw", "svg-ic", 15) : icon("archive", "svg-ic", 15)}</button>
    </div>
  `).join("");
}

const pinnedRateCodes = new Set();
let inFlightGlobalSync = null;

export function pinRateCurrency(code) {
  const c = String(code || "").toUpperCase().trim();
  if (c) pinnedRateCodes.add(c);
}

function roundRate(v) {
  const n = +v;
  if (!(n > 0) || !Number.isFinite(n)) return 1;
  if (n >= 100) return r2(n, 2);
  if (n >= 1) return r2(n, 4);
  return Number(n.toPrecision(5));
}

export function renderRatesSettings(container, L) {
  if (!container) return;
  const mainCode = String(L.main || DEFAULT_MAIN_CURRENCY).toUpperCase();
  const inUseCodes = new Set([
    ...(L.accounts || []).map((a) => String(a.currency || "").toUpperCase()),
    ...(L.debts || []).map((d) => String(d.currency || "").toUpperCase()),
    ...(L.lent || []).map((l) => String(l.currency || "").toUpperCase()),
    ...pinnedRateCodes,
  ]);
  if (mainCode !== DEFAULT_MAIN_CURRENCY) inUseCodes.add(DEFAULT_MAIN_CURRENCY);
  const shownCodes = [...new Set([...CORE_CURRENCY_CODES, ...inUseCodes])].filter((c) => c && c !== mainCode);
  const foreign = shownCodes.map((code) => CURRENCY_BY_CODE[code] || { code, symbol: code, rate: L.rates?.[code] || 1 });
  const addable = CURRENCIES.filter((c) => c.code !== mainCode && !shownCodes.includes(c.code));

  const updated = L.cfg?.ratesUpdatedAt
    ? `<div class="mu" style="margin-bottom:6px;font-size:.76rem">${esc(t("ratesUpdated"))} ${esc(formatDateTime(L.cfg.ratesUpdatedAt))}</div>`
    : "";
  container.innerHTML = `
    <div class="mu" style="margin-bottom:4px">${esc(t("ratesH"))} (${esc(mainCode)})</div>
    ${updated}
    ${foreign.map((c) => {
      const rel = roundRate((L.rates[c.code] || c.rate || 1) / (L.rates[mainCode] || 1));
      return `
        <div class="row">
          <span class="row-main"><bdi dir="ltr"><b>${esc(c.code)}</b>${c.symbol && c.symbol !== c.code ? ` (${esc(c.symbol)})` : ""}</bdi></span>
          <input type="number" min="0" step="any" data-rate="${esc(c.code)}" value="${rel}" style="width:120px;flex:none" dir="ltr">
        </div>
      `;
    }).join("")}
    ${addable.length ? `
      <div style="margin-top:6px">
        <select id="ratesAddCurSel" style="width:100%">
          <option value="">${esc(t("ratesAddCur"))}</option>
          ${addable.map((c) => `<option value="${esc(c.code)}">${esc(currencyOptionLabel(c.code, c.symbol))}</option>`).join("")}
        </select>
      </div>
    ` : ""}
    <div class="bar" style="margin:8px 0 0">
      <button type="button" class="btn g" id="bSaveRates" style="flex:1">${esc(t("ratesSave"))}</button>
      <button type="button" class="btn" id="bFetchRates" style="flex:1">${esc(t("ratesLiveBtn"))}</button>
    </div>
  `;
}

export async function saveRatesFromInputs(L) {
  const mainBase = L.rates[L.main] || 1;
  const patch = {};
  document.querySelectorAll("[data-rate]").forEach((inp) => {
    const v = +inp.value;
    if (v > 0) patch[inp.dataset.rate] = v * mainBase;
  });
  await setRates(patch);
  toast("✅");
}

async function fetchJsonWithTimeout(url, ms = 5000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveRates(L, { silent = false } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("OFFLINE");
  }
  let usdMap = null;
  try {
    const d1 = await fetchJsonWithTimeout("https://open.er-api.com/v6/latest/USD", 5000);
    if (d1 && d1.rates && typeof d1.rates === "object") usdMap = d1.rates;
  } catch {
    const d2 = await fetchJsonWithTimeout("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json", 5000);
    if (d2 && d2.usd && typeof d2.usd === "object") {
      usdMap = Object.fromEntries(Object.entries(d2.usd).map(([k, v]) => [k.toUpperCase(), v]));
    }
  }
  const mainCode = String(L?.main || DEFAULT_MAIN_CURRENCY).toUpperCase();
  const mainPerUsd = +(usdMap && usdMap[mainCode]);
  if (!(mainPerUsd > 0)) throw new Error("UNSUPPORTED_MAIN");

  const mainBase = L?.rates?.[mainCode] || CURRENCY_BY_CODE[mainCode]?.rate || 1;
  const allCodes = new Set([
    DEFAULT_MAIN_CURRENCY,
    mainCode,
    ...CURRENCIES.map((c) => c.code),
    ...Object.keys(L?.rates || {}),
    ...(L?.accounts || []).map((a) => String(a.currency || "").toUpperCase()),
    ...(L?.debts || []).map((d) => String(d.currency || "").toUpperCase()),
    ...(L?.lent || []).map((l) => String(l.currency || "").toUpperCase()),
  ]);

  const patch = { [mainCode]: mainBase };
  let count = 0;
  for (const code of allCodes) {
    if (!code || code === mainCode) continue;
    const foreignPerUsd = +(usdMap && usdMap[code]);
    if (foreignPerUsd > 0) {
      const rel = roundRate(mainPerUsd / foreignPerUsd);
      if (rel > 0) {
        patch[code] = rel * mainBase;
        if (typeof document !== "undefined") {
          const inp = document.querySelector(`[data-rate="${code}"]`);
          if (inp) inp.value = String(rel);
        }
        count++;
      }
    }
  }
  if (!count) throw new Error("NO_RATES");
  await setRates(patch);
  if (!silent) toast(t("ratesLiveOk"));
  return { updated: count, patch };
}

export async function fetchLiveCountryPpp(countryCode, L) {
  const cc = String(countryCode || "").toUpperCase();
  if (!cc || cc === "OTHER" || !COUNTRY_BY_CODE[cc]) return { updated: false };
  if (cc === "MA") {
    const curLp = getLivingProfile(L);
    if (curLp.countryCode === "MA") {
      await updateSettings({ livingProfile: { ...curLp, wbPppFactor: 1.0, wbPppUpdatedAt: Date.now() } });
    }
    return { updated: true, pppFactor: 1.0 };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { updated: false };
  }
  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(cc)};MA/indicator/PA.NUS.PPPC.RF?format=json&mrv=3`;
  const data = await fetchJsonWithTimeout(url, 6000);
  const rows = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : null;
  if (!rows || !rows.length) return { updated: false };

  const byYear = new Map();
  let targetVal = null;
  let maVal = null;
  for (const row of rows) {
    const val = Number(row?.value);
    if (!(val > 0)) continue;
    const iso2 = String(row?.country?.id || "").toUpperCase();
    const yr = String(row?.date || "");
    if (yr) {
      const slot = byYear.get(yr) || {};
      slot[iso2] = val;
      byYear.set(yr, slot);
    }
    if (iso2 === cc && targetVal == null) targetVal = val;
    if (iso2 === "MA" && maVal == null) maVal = val;
  }
  const commonYears = [...byYear.keys()].sort().reverse();
  for (const yr of commonYears) {
    const slot = byYear.get(yr);
    if (slot[cc] > 0 && slot.MA > 0) {
      targetVal = slot[cc];
      maVal = slot.MA;
      break;
    }
  }
  if (!(targetVal > 0)) return { updated: false };
  const refMa = maVal > 0 ? maVal : WORLD_BANK_MA_PLI_REF;
  const pppFactor = r2(Math.max(0.2, Math.min(8.0, targetVal / refMa)));
  const curLp = getLivingProfile(L);
  if (curLp.countryCode && curLp.countryCode !== cc) return { updated: false };
  await updateSettings({
    livingProfile: { ...curLp, countryCode: cc, wbPppFactor: pppFactor, wbPppUpdatedAt: Date.now() },
  });
  return { updated: true, pppFactor };
}

export async function maybeAutoSyncGlobalIndicators(L, { fxMaxAgeMs = 12 * 3600 * 1000, pppMaxAgeMs = 30 * 24 * 3600 * 1000 } = {}) {
  if (!L) return { ratesUpdated: false, pppUpdated: false };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ratesUpdated: false, pppUpdated: false };
  }
  if (inFlightGlobalSync) return inFlightGlobalSync;

  inFlightGlobalSync = (async () => {
    let ratesUpdated = false;
    let pppUpdated = false;
    const now = Date.now();
    const lastRates = +(L.cfg?.ratesUpdatedAt || 0);
    if (now - lastRates > fxMaxAgeMs) {
      try {
        const res = await fetchLiveRates(L, { silent: true });
        if (res?.updated > 0) ratesUpdated = true;
      } catch { /* silent background fallback */ }
    }
    const lp = getLivingProfile(L);
    const lastPpp = +(lp.wbPppUpdatedAt || 0);
    if (lp.countryCode && lp.countryCode !== "OTHER" && now - lastPpp > pppMaxAgeMs) {
      try {
        const res = await fetchLiveCountryPpp(lp.countryCode, L);
        if (res?.updated) pppUpdated = true;
      } catch { /* silent background fallback */ }
    }
    return { ratesUpdated, pppUpdated };
  })().finally(() => {
    inFlightGlobalSync = null;
  });

  return inFlightGlobalSync;
}
