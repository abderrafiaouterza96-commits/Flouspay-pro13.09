// FlousPay v13.0 — ui/fixed.js
// Recurring fixed costs tab: create, edit, pause/resume, delete, and atomic applyRecurringBatch (F1/T20).
import { DEFAULT_CATEGORIES, RECURRENCE } from "../constants.js";
import { saveRecurring, removeRecord, applyRecurringBatch, toMain, todayStr, monthOf } from "../finance.js";
import { t, catName, esc, fmt, parseNum, accName, pluralCount } from "./i18n.js";
import { fillCategorySelects, toast, uiAlert, uiConfirm, hapticTap, openDialogModal } from "./modals.js";
import { icon, emptyIllustration } from "./icons.js";

const $ = (id) => document.getElementById(id);

export function renderFixedTab(L) {
  fillCategorySelects(L, ["xC", "eXC"]);
  const activeAccounts = L.accounts.filter((a) => !a.archived);
  if ($("xW")) {
    const prev = $("xW").value;
    $("xW").innerHTML = activeAccounts.map((a) => `<option value="${esc(a.id)}">${esc(accName(a))} (${esc(a.currency)})</option>`).join("");
    if (prev && activeAccounts.some((a) => a.id === prev)) $("xW").value = prev;
  }
  if ($("xFreq")) {
    const prevFreq = $("xFreq").value || "monthly";
    $("xFreq").innerHTML = RECURRENCE.map((f) => `<option value="${f}"${f === "monthly" ? " selected" : ""}>${esc(t("freq_" + f))}</option>`).join("");
    if (RECURRENCE.includes(prevFreq)) $("xFreq").value = prevFreq;
  }
  if ($("eXFreq")) {
    const prevEditFreq = $("eXFreq").value || "monthly";
    $("eXFreq").innerHTML = RECURRENCE.map((f) => `<option value="${f}"${f === "monthly" ? " selected" : ""}>${esc(t("freq_" + f))}</option>`).join("");
    if (RECURRENCE.includes(prevEditFreq)) $("eXFreq").value = prevEditFreq;
  }

  const xl = $("xl");
  if (xl) {
    xl.innerHTML = L.fixed.length ? L.fixed.map((r) => {
      const acc = L.accById.get(r.account);
      const cur = (acc && acc.currency) || L.main;
      return `
        <div class="row" style="${r.paused ? "opacity:.55" : ""}">
          <div class="row-main">
            <b>${esc(r.name)}</b>
            <div class="mu">${esc(catName(r.cat))} · ${esc(t("freq_" + (r.freq || "monthly")))}${r.day > 0 ? ` · ${icon("calendar", "svg-ic", 13)} ${esc(t("xDayT").replace("#", r.day))}` : ""}</div>
          </div>
          <div class="row-end" style="flex-wrap:wrap;justify-content:flex-end">
            <span class="nm"><bdi>${esc(fmt(r.amount, cur))}</bdi></span>
            <button type="button" class="btn d e btn-icon-sm" data-pf="${esc(r.id)}" title="${esc(t(r.paused ? "resumeBtn" : "advBillsPause"))}" aria-label="${esc(t(r.paused ? "resumeBtn" : "advBillsPause"))}">${icon(r.paused ? "play" : "pause", "svg-ic", 15)}</button>
            <button type="button" class="btn d e btn-icon-sm" data-ex="${esc(r.id)}" aria-label="${esc(t("editBtn"))}">${icon("edit", "svg-ic", 15)}</button>
            <button type="button" class="btn d btn-icon-sm" data-xf="${esc(r.id)}" aria-label="${esc(t("del"))}">${icon("x", "svg-ic", 15)}</button>
          </div>
        </div>
      `;
    }).join("") : `
      <div class="empty-card">
        ${emptyIllustration("fixed")}
        <p class="empty-title">${esc(t("emptyFixedTitle"))}</p>
        <p class="empty-desc">${esc(t("emptyFixedDesc"))}</p>
        <button type="button" class="btn g empty-cta" data-focus-fixed="1">${esc(t("emptyFixedCta"))}</button>
      </div>
    `;
  }
  if ($("xT")) $("xT").textContent = fmt(L.fixed.reduce((s, r) => s + toMain(L, +r.amount || 0, (L.accById.get(r.account) || {}).currency), 0));
}

export function wireFixedHandlers({ getLedger, getMonth, onRefresh }) {
  let editId = null;

  $("ff")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const day = Math.min(31, Math.max(0, Math.floor(parseNum($("xD")?.value))));
    const freq = $("xFreq")?.value || "monthly";
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await saveRecurring({
        name: $("xN")?.value.trim(),
        amount: parseNum($("xA")?.value),
        cat: $("xC")?.value || DEFAULT_CATEGORIES[0].key,
        account: $("xW")?.value,
        freq,
        ...(day > 0 ? { day } : {}),
      });
      e.target.reset();
      hapticTap(12);
      await onRefresh();
    } catch (err) {
      uiAlert(err?.message || err?.code || t("errGeneric"));
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $("eXX")?.addEventListener("click", () => $("dEX")?.close());
  $("fEX")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = getLedger().fixed.find((x) => x.id === editId);
    if (!r) return;
    const day = Math.min(31, Math.max(0, Math.floor(parseNum($("eXD")?.value))));
    const next = {
      ...r,
      name: $("eXN")?.value.trim(),
      amount: parseNum($("eXA")?.value),
      cat: $("eXC")?.value,
      freq: $("eXFreq")?.value || r.freq || "monthly",
    };
    if (day > 0) next.day = day;
    else delete next.day;
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await saveRecurring(next);
      $("dEX")?.close();
      await onRefresh();
    } catch (err) {
      uiAlert(err?.message || err?.code || t("errGeneric"));
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $("s-x")?.addEventListener("click", async (e) => {
    if (e.target.closest("[data-focus-fixed]")) {
      $("xN")?.focus();
      return;
    }

    const ex = e.target.closest("[data-ex]");
    if (ex) {
      const r = getLedger().fixed.find((x) => x.id === ex.dataset.ex);
      if (!r) return;
      editId = r.id;
      fillCategorySelects(getLedger(), ["eXC"]);
      if ($("eXN")) $("eXN").value = r.name;
      if ($("eXA")) $("eXA").value = r.amount;
      if ($("eXC")) $("eXC").value = r.cat;
      if ($("eXFreq")) $("eXFreq").value = r.freq || "monthly";
      if ($("eXD")) $("eXD").value = r.day || "";
      openDialogModal($("dEX"), { focusEl: "eXN" });
      return;
    }

    const pf = e.target.closest("[data-pf]");
    if (pf) {
      const r = getLedger().fixed.find((x) => x.id === pf.dataset.pf);
      if (!r) return;
      await saveRecurring({ ...r, paused: !r.paused });
      await onRefresh();
      return;
    }

    const xf = e.target.closest("[data-xf]");
    if (xf) {
      await removeRecord("recurring", xf.dataset.xf);
      await onRefresh();
    }
  });

  $("bApply")?.addEventListener("click", async () => {
    const L = getLedger();
    if (!L.fixed.length) { toast(t("addFirst")); return; }
    const m = getMonth();
    const active = L.fixed.filter((r) => !r.paused);
    const todo = active.filter((r) => r.last !== m);
    if (!todo.length && !(await uiConfirm(t("again")))) return;
    const arr = todo.length ? todo : active;
    const now = m === monthOf(todayStr()) ? todayStr() : `${m}-28`;
    try {
      const res = await applyRecurringBatch(arr.map((r) => r.id), { month: m, now, force: todo.length === 0 });
      hapticTap(12);
      toast(t("applied").replace("#", pluralCount(res.appliedCount || res.created?.length || arr.length, "fixed")));
      await onRefresh();
    } catch (err) {
      uiAlert(err?.message || err?.code || t("errGeneric"));
    }
  });
}
