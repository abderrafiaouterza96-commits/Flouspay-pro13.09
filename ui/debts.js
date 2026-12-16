// FlousPay v13.0 — ui/debts.js
// Debts ("I owe") & Receivables ("Owed to me") with opening vs new debt (`receivedInto`), APR & minPay,
// Principal/Interest split payments, Write-off & Recovery actions, SVG progress rings, and Debt-Free simulator.
import { CORE_CURRENCY_CODES, CURRENCIES } from "../constants.js";
import {
  getDebtFreeDate, addDebt, updateDebt, recordDebtPayment, lendMoney, recordLentRepayment,
  writeOffLent, recoverWriteOff, removeRecord, updateSettings, toMain, estimateMonthlyInterest,
  newOpId, r2,
} from "../finance.js";
import { t, esc, fmt, parseNum, formatLongDate, accName, currencyOptionLabel, monthTxt } from "./i18n.js";
import { renderDebtPayoffCurve } from "./charts.js";
import { celebrate, toast, uiAlert, uiConfirm, hapticTap, enhanceLocalizedPickers } from "./modals.js";
import { icon, emptyIllustration } from "./icons.js";

const $ = (id) => document.getElementById(id);
let debtMode = "owe";
const RING_R = 21;
const RING_C = 2 * Math.PI * RING_R;

function progressRing(pct, color) {
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = RING_C * (1 - clamped / 100);
  return `
    <div class="ring-wrap">
      <svg class="ring-svg" viewBox="0 0 52 52" aria-hidden="true">
        <circle class="ring-bg" cx="26" cy="26" r="${RING_R}"/>
        <circle class="ring-arc" cx="26" cy="26" r="${RING_R}" stroke="${color}" stroke-dasharray="${RING_C.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
      </svg>
      <span class="ring-pct nm">${Math.round(clamped)}%</span>
    </div>
  `;
}

export function renderDebtsTab(L) {
  const lent = debtMode === "lent";
  const list = lent ? L.lent : L.debts;
  const rem = (d) => Math.max((+d.total || 0) - (+d.paid || 0) - (+d.writtenOff || 0), 0);
  const pm = +L.settings.pay || 0;

  document.querySelectorAll("#dm button").forEach((b) => b.classList.toggle("on", b.dataset.dm === debtMode));
  if ($("hD")) $("hD").textContent = t(lent ? "addL" : "addD");
  if ($("lT")) $("lT").textContent = t(lent ? "lT" : "dT");
  if ($("lP")) $("lP").textContent = t(lent ? "lP" : "dP");
  if ($("bAd")) $("bAd").textContent = t(lent ? "addLb" : "addDb");
  if ($("dDuW")) $("dDuW").hidden = lent;
  if ($("dPW")) $("dPW").hidden = lent;
  if ($("dCurWrap")) $("dCurWrap").hidden = lent;
  if ($("dAprWrap")) $("dAprWrap").hidden = lent;
  if ($("dMinPayWrap")) $("dMinPayWrap").hidden = lent;
  if ($("dModeRecBox")) $("dModeRecBox").hidden = lent;
  if ($("dRecAccWrap")) $("dRecAccWrap").hidden = lent || !$("dModeRec")?.checked;

  // Populate debt currency & deposit-into account selects
  if ($("dCur")) {
    const prevCur = $("dCur").value;
    const codes = [...new Set([L.main, ...CORE_CURRENCY_CODES, ...CURRENCIES.map((c) => c.code)])];
    $("dCur").innerHTML = codes.map((c) => `<option value="${esc(c)}">${esc(currencyOptionLabel(c))}</option>`).join("");
    $("dCur").value = prevCur && codes.includes(prevCur) ? prevCur : L.main;
  }
  if ($("dRecAcc")) {
    const prevAcc = $("dRecAcc").value;
    const activeAccs = (L.accounts || []).filter((a) => !a.archived);
    $("dRecAcc").innerHTML = activeAccs.map((a) => `<option value="${esc(a.id)}">${esc(accName(a))} (${esc(a.currency)})</option>`).join("");
    if (prevAcc && activeAccs.some((a) => a.id === prevAcc)) $("dRecAcc").value = prevAcc;
  }

  const totalRem = list.reduce((a, d) => a + toMain(L, rem(d), d.currency), 0);
  const df = getDebtFreeDate(L);
  const schedMap = new Map((df.schedule || []).map((s) => [s.id, s]));

  if ($("dtop")) {
    $("dtop").innerHTML = lent
      ? `<div class="card"><h2><span class="dm-dot is-lent" aria-hidden="true"></span> ${esc(t("lTot"))}</h2><b class="nm" style="font-size:1.45rem">${esc(fmt(totalRem))}</b></div>`
      : `<div class="card df">
          <h2>${icon("award", "svg-ic", 18)} ${esc(t("dfH"))}</h2>
          ${!L.debts.length
            ? `<div class="pill-badge" style="display:inline-block;margin-bottom:6px">${esc(t("noDebt"))}</div>`
            : totalRem <= 0.005
              ? `<div class="big">${esc(t("dfDone"))}</div>`
              : df.feasible && df.date
                ? `<div class="big nm">${esc(formatLongDate(new Date(df.date + "T00:00:00")))}</div>
                   <div class="mu">${esc(t("dfIn").replace("#", monthTxt(df.months)))} · ${esc(t("remain"))}: <span class="nm">${esc(fmt(df.totalRemaining))}</span>${df.totalInterest > 0 ? ` · ${esc(t("dTotalInterest"))}: <span class="nm">${esc(fmt(df.totalInterest))}</span>` : ""}</div>`
                : df.reason === "INSUFFICIENT_INCOME"
                  ? `<div class="mu" style="color:var(--er)">${icon("alert", "svg-ic", 15)} ${esc(t("dfInsufficient").replace("#", fmt(df.affordableMonthly || 0)).replace("$", fmt(df.requiredMinimum || 0)))}</div>`
                  : `<div class="mu">${esc(t("dfNeed"))}</div>`
          }
          <div class="mi">
            <span class="mu">${esc(t("dfPayL"))}</span>
            <input id="dfP" type="number" min="0" step="1" inputmode="decimal" style="width:110px;flex:none" value="${pm || ""}">
          </div>
          <label class="sw"><input type="checkbox" id="snow" ${L.settings.snow ? "checked" : ""}> ${esc(t("snow"))}</label>
          ${df.feasible && df.months > 0 ? `<div id="dfCurveWrap" class="df-curve-wrap"></div>` : ""}
        </div>`;
    if (!lent && df.feasible && df.months > 0 && $("dfCurveWrap")) {
      renderDebtPayoffCurve($("dfCurveWrap"), L);
    }
  }

  const ordered = list.slice();
  if (!lent && L.settings.snow) {
    ordered.sort((a, b) => (rem(a) <= 0) - (rem(b) <= 0) || toMain(L, rem(a), a.currency) - toMain(L, rem(b), b.currency));
  }

  let firstSnow = true;
  if ($("dl")) {
    $("dl").innerHTML = ordered.length ? ordered.map((d) => {
      const r = rem(d);
      const q = d.total ? Math.min((((+d.paid || 0) + (+d.writtenOff || 0)) / d.total) * 100, 100) : 0;
      const ringCol = q >= 100 ? "var(--ok)" : lent ? "var(--ok)" : "var(--pr)";
      const sch = schedMap.get(d.id);
      const dCur = d.currency || L.main;
      const estInt = !lent && (+d.apr || 0) > 0 && r > 0 ? r2(estimateMonthlyInterest(d)) : 0;
      let snowHint = "";
      if (!lent && L.settings.snow && r > 0) {
        snowHint = `<div class="mu">${firstSnow ? t("snowF") + " · " : ""}${sch && sch.payoffDate ? t("dfEnd") + " " + formatLongDate(new Date(sch.payoffDate + "T00:00:00")) : ""}</div>`;
        firstSnow = false;
      }
      const metaBadges = [];
      if (!lent && (+d.apr || 0) > 0) metaBadges.push(`${t("dAprLbl")}: ${d.apr}%`);
      if (!lent && (+d.minPay || 0) > 0) metaBadges.push(`${t("dMinPayLbl")}: ${fmt(d.minPay, dCur)}`);
      if (estInt > 0) metaBadges.push(`~${fmt(estInt, dCur)}/${t("month")}`);
      if (lent && (+d.writtenOff || 0) > 0.01) metaBadges.push(`${t("lWrittenOffTag")}: ${fmt(d.writtenOff, dCur)}`);

      return `
        <div class="card">
          <div class="ring-row">
            ${progressRing(q, ringCol)}
            <div class="row-main">
              <div class="row" style="border:0;padding:0;flex-wrap:wrap">
                <b class="row-main"><span class="dm-dot ${lent ? "is-lent" : "is-owe"}" aria-hidden="true"></span> ${esc(d.name)}</b>
                <button type="button" class="btn d" data-${lent ? "xl" : "xd"}="${esc(d.id)}">${esc(t("del"))}</button>
              </div>
              <div class="row" style="border:0;padding:2px 0 0;flex-wrap:wrap">
                <span>${esc(t(lent ? "lRem" : "remain"))}: <b class="nm"><bdi>${esc(fmt(r, dCur))}</bdi></b></span>
                <span class="mu nm"><bdi>${q.toFixed(0)}% ${esc(t("of"))} ${esc(fmt(d.total, dCur))}</bdi></span>
              </div>
            </div>
          </div>
          ${metaBadges.length ? `<div class="mu nm" style="margin-top:4px">${esc(metaBadges.join(" · "))}</div>` : ""}
          ${d.note ? `<div class="mu" style="margin-top:4px">${icon("calendar", "svg-ic", 13)} ${esc(d.note)}</div>` : ""}
          ${snowHint}
          ${r <= 0.005 ? `<div class="mu" style="margin-top:4px;color:var(--ok-tx)">${icon("checkCircle", "svg-ic", 14)} ${esc(t(lent ? ((+d.writtenOff || 0) > 0 ? "lWrittenOffDone" : "lDone") : "paid"))}</div>` : ""}
          <div class="mi">
            <input type="number" min="0.001" step="any" inputmode="decimal" placeholder="${esc(t(lent ? "lPh" : "payPh"))}" id="p${esc(d.id)}">
            ${!lent && (+d.apr || 0) > 0 ? `<input type="number" min="0" step="any" inputmode="decimal" placeholder="${esc(estInt > 0 ? `~${estInt}` : t("dIntPh"))}" value="" id="pi${esc(d.id)}" style="flex:1 1 82px;min-width:74px" title="${esc(t("dIntPh"))}">` : ""}
            <button type="button" class="btn" data-${lent ? "rcv" : "pay"}="${esc(d.id)}">${esc(t(lent ? "lRecv" : "pay"))}</button>
          </div>
          ${lent ? `
            <div class="bar" style="margin:6px 0 0">
              ${r > 0.01 ? `<button type="button" class="btn g" data-writeoff="${esc(d.id)}" style="font-size:.76rem;padding:5px 10px">${esc(t("lWriteOffBtn"))}</button>` : ""}
              ${(+d.writtenOff || 0) > 0.01 ? `<button type="button" class="btn g" data-recover="${esc(d.id)}" style="font-size:.76rem;padding:5px 10px">${esc(t("lRecoverBtn"))}</button>` : ""}
            </div>
          ` : `
            <div class="mi">
              <span class="mu">${esc(t("ifPay"))}</span>
              <input type="number" min="1" inputmode="decimal" data-calc="${esc(d.id)}" style="max-width:120px">
              <span class="mu" id="c${esc(d.id)}">→ ${esc(t("enter"))}</span>
            </div>
            <div class="mi">
              <span class="mu">${esc(t("dDue"))}</span>
              <input type="date" dir="ltr" style="width:auto;flex:1 1 150px" value="${esc(d.due || "")}" data-due="${esc(d.id)}">
            </div>
          `}
        </div>
      `;
    }).join("") : `
      <div class="card empty-card">
        ${emptyIllustration(lent ? "lent" : "debt")}
        <p class="empty-title">${esc(t(lent ? "emptyLentTitle" : "emptyDebtTitle"))}</p>
        <p class="empty-desc">${esc(t(lent ? "emptyLentDesc" : "emptyDebtDesc"))}</p>
        <button type="button" class="btn g empty-cta" data-focus-debt="1">${esc(t(lent ? "emptyLentCta" : "emptyDebtCta"))}</button>
      </div>
    `;
    enhanceLocalizedPickers(dl);
  }
}

export function wireDebtsHandlers({ getLedger, onRefresh }) {
  $("dModeRec")?.addEventListener("change", () => {
    if ($("dRecAccWrap")) $("dRecAccWrap").hidden = !$("dModeRec").checked || debtMode === "lent";
  });

  $("fd")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("dN")?.value.trim() || "";
    const total = parseNum($("dT")?.value);
    const paid = Math.max(0, Math.min(parseNum($("dP")?.value), total));
    const note = $("dO")?.value.trim() || "";
    const due = $("dDu")?.value || "";
    const currency = $("dCur")?.value || undefined;
    const apr = Math.max(0, parseNum($("dApr")?.value));
    const minPay = Math.max(0, parseNum($("dMinPay")?.value));
    const receivedInto = $("dModeRec")?.checked ? ($("dRecAcc")?.value || undefined) : undefined;
    if (!name || !(total > 0)) return;
    const btn = $("bAd");
    if (btn) btn.disabled = true;
    try {
      if (debtMode === "lent") {
        await lendMoney({ name, amount: total, note, due, opId: newOpId() });
      } else {
        await addDebt({ name, total, paid, note, due, currency, apr, minPay, receivedInto });
      }
      e.target.reset();
      if ($("dP")) $("dP").value = "0";
      if ($("dApr")) $("dApr").value = "0";
      if ($("dMinPay")) $("dMinPay").value = "0";
      if ($("dRecAccWrap")) $("dRecAccWrap").hidden = true;
      hapticTap(12);
      await onRefresh();
    } catch (err) {
      uiAlert(err?.message || err?.code || t("errGeneric"));
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  window.addEventListener("flouspay:open-lent", () => {
    debtMode = "lent";
    renderDebtsTab(getLedger());
  });

  $("s-d")?.addEventListener("click", async (e) => {
    const cta = e.target.closest("[data-focus-debt]");
    if (cta) { $("dN")?.focus(); return; }

    const dmBtn = e.target.closest("[data-dm]");
    if (dmBtn) { debtMode = dmBtn.dataset.dm; renderDebtsTab(getLedger()); return; }

    const xd = e.target.closest("[data-xd]");
    if (xd) {
      if (!(await uiConfirm(t("delD"), { danger: true }))) return;
      await removeRecord("debt", xd.dataset.xd);
      await onRefresh();
      return;
    }

    const xl = e.target.closest("[data-xl]");
    if (xl) {
      if (!(await uiConfirm(t("delL"), { danger: true }))) return;
      await removeRecord("lent", xl.dataset.xl);
      await onRefresh();
      return;
    }

    const woBtn = e.target.closest("[data-writeoff]");
    if (woBtn) {
      if (!(await uiConfirm(t("lWriteOffQ"), { danger: true }))) return;
      woBtn.disabled = true;
      try {
        await writeOffLent(woBtn.dataset.writeoff);
        toast("✅");
        await onRefresh();
      } catch (err) {
        uiAlert(err?.message || err?.code || t("errGeneric"));
      } finally {
        woBtn.disabled = false;
      }
      return;
    }

    const recBtn = e.target.closest("[data-recover]");
    if (recBtn) {
      const id = recBtn.dataset.recover;
      const item = getLedger()?.lent?.find((x) => x.id === id);
      const inp = $("p" + id);
      const v = parseNum(inp?.value, +(item?.writtenOff || 0));
      if (!(v > 0)) return;
      recBtn.disabled = true;
      try {
        await recoverWriteOff(id, v, { opId: newOpId() });
        hapticTap(12);
        toast("✅");
        await onRefresh();
      } catch (err) {
        uiAlert(err?.message || err?.code || t("errGeneric"));
      } finally {
        recBtn.disabled = false;
      }
      return;
    }

    const payBtn = e.target.closest("[data-pay]");
    if (payBtn) {
      const id = payBtn.dataset.pay;
      const inp = $("p" + id);
      const intInp = $("pi" + id);
      const v = parseNum(inp?.value);
      const interestRaw = intInp ? String(intInp.value).trim() : "";
      const interestAmount = interestRaw === "" ? undefined : Math.max(0, parseNum(interestRaw));
      if (!(v > 0)) { inp?.focus(); toast(t("enter")); return; }
      payBtn.disabled = true;
      try {
        const res = await recordDebtPayment(id, v, { interestAmount, opId: newOpId() });
        hapticTap(12);
        if (res.settled) celebrate(t("dCong").replace("#", res.debt.name));
        else toast("✅");
        await onRefresh();
      } catch (err) {
        uiAlert(err?.message || err?.code || t("errGeneric"));
      } finally {
        payBtn.disabled = false;
      }
      return;
    }

    const rcvBtn = e.target.closest("[data-rcv]");
    if (rcvBtn) {
      const id = rcvBtn.dataset.rcv;
      const inp = $("p" + id);
      const v = parseNum(inp?.value);
      if (!(v > 0)) { inp?.focus(); toast(t("enter")); return; }
      rcvBtn.disabled = true;
      try {
        const res = await recordLentRepayment(id, v, { opId: newOpId() });
        hapticTap(12);
        if ((res.lent.total - res.lent.paid - (+res.lent.writtenOff || 0)) <= 0.005) {
          celebrate(t("lCong").replace("#", res.lent.name));
        } else {
          toast("✅");
        }
        await onRefresh();
      } catch (err) {
        uiAlert(err?.message || err?.code || t("errGeneric"));
      } finally {
        rcvBtn.disabled = false;
      }
    }
  });

  $("s-d")?.addEventListener("input", (e) => {
    const id = e.target.dataset.calc;
    if (!id) return;
    const d = getLedger().debts.find((x) => x.id === id);
    if (!d) return;
    const r = Math.max(d.total - d.paid, 0);
    const v = +e.target.value;
    const out = $("c" + id);
    if (!out) return;
    if (r <= 0) { out.textContent = t("paid"); return; }
    if (!(v > 0)) { out.textContent = `→ ${t("enter")}`; return; }
    const apr = Math.max(0, +d.apr || 0);
    if (apr > 0) {
      const rm = (apr / 100) / 12;
      if (v <= r * rm) {
        out.textContent = `→ ∞ (${t("dAprLbl")}: ${apr}%)`;
        return;
      }
      const m = Math.ceil(-Math.log(1 - (r * rm) / v) / Math.log(1 + rm));
      out.textContent = m > 600 ? `→ >600 ${t("mths")}` : `→ ${m} ${t("mths")}`;
    } else {
      out.textContent = `→ ${Math.ceil(r / v)} ${t("mths")}`;
    }
  });

  $("s-d")?.addEventListener("change", async (e) => {
    if (e.target.id === "dfP") {
      await updateSettings({ pay: Math.max(0, +e.target.value || 0) });
      await onRefresh();
    } else if (e.target.id === "snow") {
      await updateSettings({ snow: !!e.target.checked });
      await onRefresh();
    } else if (e.target.dataset.due) {
      await updateDebt(e.target.dataset.due, { due: e.target.value || "" });
      await onRefresh();
    }
  });
}
