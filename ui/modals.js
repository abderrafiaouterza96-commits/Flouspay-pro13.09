// FlousPay v12.0 — ui/modals.js
// Toast notifications, confetti celebration, image viewer, fallback copy dialog, Quick-Add editor, and New Category dialog.
import { addCustomCategory, saveQuickButtons, allCategories, todayStr, daysInMonth } from "../finance.js";
import { BUDGET_GROUPS } from "../constants.js";
import {
  t, catName, esc, formatMonthYear, formatShortDate,
  monthNamesList, weekdayShort, isRtl,
} from "./i18n.js";
import { icon } from "./icons.js";

const $ = (id) => document.getElementById(id);

let vpHelperWired = false;
let restViewportHeight = 0;
let lastLandscape = false;

function isTextEditableElement(el) {
  if (!el || el.disabled || el.readOnly) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const ty = String(el.type || "text").toLowerCase();
    return !["checkbox", "radio", "button", "submit", "reset", "file", "range", "color", "hidden"].includes(ty);
  }
  return !!el.isContentEditable;
}

export function syncViewportMetrics() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const vv = window.visualViewport;
  const curH = Math.round(vv?.height || window.innerHeight || 0);
  const curW = Math.round(vv?.width || window.innerWidth || 0);
  const landscape = curW > curH;
  const active = document.activeElement;
  const editableFocused = isTextEditableElement(active);

  if (landscape !== lastLandscape) {
    lastLandscape = landscape;
    restViewportHeight = curH;
  }
  if (!editableFocused && curH > 0) {
    restViewportHeight = curH;
  } else if (curH > restViewportHeight) {
    restViewportHeight = curH;
  }

  if (curH > 0) {
    document.documentElement.style.setProperty("--vvh", `${curH}px`);
  }
  if (vv) {
    document.documentElement.style.setProperty("--vv-top", `${Math.round(vv.offsetTop || 0)}px`);
  }

  const shrink = restViewportHeight - curH;
  const vvDiff = window.innerHeight - curH;
  const kbOpen = editableFocused && (shrink > 110 || vvDiff > 110);
  document.documentElement.classList.toggle("kb-open", kbOpen);
}

function ensureActiveFieldInView() {
  if (typeof document === "undefined") return;
  const active = document.activeElement;
  if (!isTextEditableElement(active)) return;
  try {
    active.scrollIntoView({ block: "nearest", inline: "nearest" });
  } catch { /* ignore */ }
}

export function initViewportKeyboardHelper() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  syncViewportMetrics();
  if (vpHelperWired) return;
  vpHelperWired = true;

  const onViewportChange = () => {
    syncViewportMetrics();
    if (document.documentElement.classList.contains("kb-open")) {
      requestAnimationFrame(ensureActiveFieldInView);
    }
  };

  window.visualViewport?.addEventListener("resize", onViewportChange);
  window.visualViewport?.addEventListener("scroll", onViewportChange);
  window.addEventListener("resize", onViewportChange);
  document.addEventListener("focusin", () => {
    syncViewportMetrics();
    requestAnimationFrame(ensureActiveFieldInView);
    setTimeout(onViewportChange, 160);
  });
  document.addEventListener("focusout", () => {
    setTimeout(syncViewportMetrics, 60);
  });
}

export function openDialogModal(dlg, { focusEl = null, select = false } = {}) {
  if (!dlg) return false;
  initViewportKeyboardHelper();
  syncViewportMetrics();
  if (!dlg.open && typeof dlg.showModal === "function") {
    dlg.showModal();
  }
  const target = typeof focusEl === "string" ? $(focusEl) : focusEl;
  if (target && typeof target.focus === "function") {
    try {
      target.focus({ preventScroll: true });
      if (select && typeof target.select === "function") target.select();
    } catch { /* ignore */ }
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        try {
          if (document.activeElement !== target) {
            target.focus({ preventScroll: true });
            if (select && typeof target.select === "function") target.select();
          }
          target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        } catch { /* ignore */ }
      });
    }
  }
  return true;
}

export function hapticTap(ms = 12) {
  try {
    if (typeof window !== "undefined" && window.__fpHapticsEnabled === false) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(ms);
    }
  } catch { /* ignore */ }
}

let toastHandle = null;
let toastCloseWired = false;
function getToastHost() {
  const openDialogs = document.querySelectorAll("dialog[open]");
  return openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
}
function ensureToastHostSync() {
  if (toastCloseWired || typeof document === "undefined") return;
  toastCloseWired = true;
  document.addEventListener("close", () => {
    const el = $("toast");
    if (!el || el.hidden) return;
    const host = getToastHost();
    if (el.parentElement !== host) host.appendChild(el);
  }, true);
}

export function toast(msg, { actionLabel, onAction, ms = 6000, iconName = null } = {}) {
  const el = $("toast");
  if (!el) return;
  ensureToastHostSync();
  const host = getToastHost();
  if (el.parentElement !== host) host.appendChild(el);
  let raw = String(msg ?? "");
  let resolvedIcon = iconName;
  if (!resolvedIcon && (raw === "✅" || raw.startsWith("✅ ") || raw.endsWith(" ✅"))) {
    resolvedIcon = "checkCircle";
    raw = raw === "✅" ? t("savedOk") : raw.replace(/^✅\s*/, "").replace(/\s*✅$/, "");
  }
  const iconHtml = resolvedIcon ? `<span class="toast-ic">${icon(resolvedIcon, "svg-ic", 17)}</span>` : "";
  el.innerHTML = `<span class="toast-msg">${iconHtml}<span>${esc(raw)}</span></span>`;
  if (actionLabel && typeof onAction === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = actionLabel;
    btn.onclick = async () => {
      el.hidden = true;
      if (el.parentElement !== document.body) document.body.appendChild(el);
      await onAction();
    };
    el.appendChild(btn);
  }
  el.hidden = false;
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => {
    el.hidden = true;
    if (el.parentElement !== document.body) document.body.appendChild(el);
  }, ms);
}

export function uiAlert(msg, { isError = true, ms = 5500 } = {}) {
  const txt = String(msg ?? "").trim() || t("errGeneric");
  toast(txt, { iconName: isError ? "alert" : "info", ms });
}

let confirmChain = Promise.resolve(false);
export function uiConfirm(msg, { okLabel, cancelLabel, danger = false } = {}) {
  const run = () => new Promise((resolve) => {
    const dlg = $("dConfirm");
    const msgEl = $("confirmMsg");
    const okBtn = $("confirmOk");
    const cancelBtn = $("confirmCancel");
    if (!dlg || !msgEl || !okBtn || !cancelBtn) {
      resolve(typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm(String(msg ?? "")) : false);
      return;
    }
    msgEl.textContent = String(msg ?? "");
    okBtn.textContent = okLabel || t("confirmBtn");
    cancelBtn.textContent = cancelLabel || t("cancel");
    okBtn.classList.toggle("rb", !!danger);
    okBtn.style.width = danger ? "auto" : "";
    okBtn.style.marginTop = danger ? "0" : "";

    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("close", onClose);
      if (dlg.open) dlg.close();
      resolve(val);
    };
    const onOk = () => finish(true);
    const onCancel = () => finish(false);
    const onClose = () => finish(false);

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("close", onClose);
    try {
      openDialogModal(dlg, { focusEl: cancelBtn });
    } catch {
      finish(false);
    }
  });
  const p = confirmChain.then(run, run);
  confirmChain = p.catch(() => false);
  return p;
}

export function celebrate(msg) {
  hapticTap(18);
  toast(msg, { iconName: "award" });
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion:reduce)").matches) return;
  const c = document.createElement("canvas");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40";
  c.width = innerWidth;
  c.height = innerHeight;
  document.body.appendChild(c);
  const g = c.getContext("2d");
  const cols = ["#10b981", "#f5c542", "#d4a017", "#34d399", "#ef4444", "#3b82f6", "#a855f7"];
  const Q = Array.from({ length: 140 }, () => ({
    x: Math.random() * c.width,
    y: -20 - Math.random() * c.height * 0.4,
    vx: (Math.random() - 0.5) * 4,
    vy: 2 + Math.random() * 4,
    r: 4 + Math.random() * 5,
    a: Math.random() * 6,
    c: cols[(Math.random() * cols.length) | 0],
  }));
  let n = 0;
  (function frame() {
    g.clearRect(0, 0, c.width, c.height);
    for (const p of Q) {
      p.x += p.vx;
      p.y += p.vy;
      p.a += 0.15;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.a);
      g.fillStyle = p.c;
      g.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
      g.restore();
    }
    if (++n < 150) requestAnimationFrame(frame);
    else c.remove();
  })();
}

export function downloadOrCopy(filename, text, mime) {
  try {
    if (typeof window !== "undefined" && window.FlousPayAndroid && typeof window.FlousPayAndroid.saveFile === "function") {
      window.FlousPayAndroid.saveFile(filename, mime || "application/octet-stream", text);
      return true;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  } catch {
    if ($("dlgMsg")) $("dlgMsg").textContent = `${t("copy")} ${filename}`;
    if ($("ta")) $("ta").value = text;
    openDialogModal($("dlg"), { focusEl: $("dc") });
    return false;
  }
}

export function showImagePreview(dataUrl) {
  if (!dataUrl || !$("dI") || !$("dIm")) return;
  $("dIm").src = dataUrl;
  openDialogModal($("dI"), { focusEl: $("dIc") });
}

export function fillCategorySelects(L, selectIds) {
  const cats = allCategories(L);
  const byKey = new Map(cats.map((c) => [c.key, c]));
  const ordered = [];
  for (const c of cats) {
    if (c.parentCat && byKey.has(c.parentCat)) continue;
    ordered.push(c);
    for (const ch of cats) {
      if (ch.parentCat === c.key) ordered.push(ch);
    }
  }
  for (const id of selectIds) {
    const s = $(id);
    if (!s) continue;
    const prev = s.value;
    s.innerHTML = ordered.map((c) => {
      const label = c.parentCat && byKey.has(c.parentCat)
        ? `↳ ${catName(c.key)} (${catName(c.parentCat)})`
        : catName(c.key);
      return `<option value="${esc(c.key)}">${esc(c.icon || "")} ${esc(label)}</option>`;
    }).join("");
    if (prev && cats.some((c) => c.key === prev)) s.value = prev;
  }
}

let pickerUid = 0;
let activePicker = null;
const inputValueDesc = typeof HTMLInputElement !== "undefined"
  ? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
  : null;

function syncPickerButton(el) {
  if (!el || typeof document === "undefined") return;
  const btn = el.dataset.fpBtnId ? document.getElementById(el.dataset.fpBtnId) : null;
  if (!btn) return;
  const isMonth = el.dataset.fpPickerKind === "month";
  const val = String(el.value || "").trim();
  const txt = val
    ? (isMonth ? formatMonthYear(val) : formatShortDate(val))
    : t(isMonth ? "pickMonth" : "pickDate");
  btn.classList.toggle("is-empty", !val);
  btn.disabled = !!el.disabled;
  const lbl = btn.querySelector(".fp-picker-lbl");
  if (lbl) lbl.textContent = txt;
  else btn.textContent = txt;
  const origLabel = el.getAttribute("aria-label") || t(isMonth ? "pickMonth" : "pickDate");
  btn.setAttribute("aria-label", val ? `${origLabel}: ${txt}` : origLabel);
}

export function syncLocalizedPickers(root = typeof document !== "undefined" ? document : null) {
  if (!root) return;
  root.querySelectorAll("input[data-fp-btn-id]").forEach((el) => syncPickerButton(el));
}

function renderPickerModal() {
  if (!activePicker) return;
  const dlg = $("dPicker");
  if (!dlg) return;
  const { input, kind, viewMode, viewYear, viewMonth } = activePicker;
  const rtl = isRtl();
  const td = todayStr();
  const tdY = +td.slice(0, 4), tdM = +td.slice(5, 7);
  const curVal = String(input.value || "").trim();

  if ($("pickerTitle")) {
    $("pickerTitle").textContent = t(kind === "month" ? "pickMonth" : "pickDate");
  }
  const prevBtn = $("pickerPrev");
  const nextBtn = $("pickerNext");
  const isMonthGrid = kind === "month" || viewMode === "months";
  if (prevBtn) {
    prevBtn.innerHTML = icon(rtl ? "chevronRight" : "chevronLeft", "svg-ic", 18);
    prevBtn.setAttribute("aria-label", t(isMonthGrid ? "prevYearLbl" : "prevLbl"));
  }
  if (nextBtn) {
    nextBtn.innerHTML = icon(rtl ? "chevronLeft" : "chevronRight", "svg-ic", 18);
    nextBtn.setAttribute("aria-label", t(isMonthGrid ? "nextYearLbl" : "nextLbl"));
  }

  const ymBtn = $("pickerYmBtn");
  if (ymBtn) {
    const monStr = `${viewYear}-${String(viewMonth).padStart(2, "0")}`;
    ymBtn.textContent = isMonthGrid ? String(viewYear) : formatMonthYear(monStr);
    ymBtn.disabled = kind === "month";
  }

  const wdEl = $("pickerWd");
  const gridEl = $("pickerGrid");
  if (!gridEl) return;

  if (isMonthGrid) {
    if (wdEl) wdEl.hidden = true;
    gridEl.className = "picker-grid is-months";
    const names = monthNamesList(false);
    const selYm = curVal.slice(0, 7);
    const tdYm = td.slice(0, 7);
    gridEl.innerHTML = names.map((nm, i) => {
      const ym = `${viewYear}-${String(i + 1).padStart(2, "0")}`;
      const cls = `picker-cell${ym === selYm ? " on" : ""}${ym === tdYm ? " td" : ""}`;
      return `<button type="button" class="${cls}" data-pk-month="${i + 1}">${esc(nm)}</button>`;
    }).join("");
  } else {
    if (wdEl) {
      wdEl.hidden = false;
      wdEl.innerHTML = Array.from({ length: 7 }, (_, i) => `<span>${esc(weekdayShort(i))}</span>`).join("");
    }
    gridEl.className = "picker-grid is-days";
    const monStr = `${viewYear}-${String(viewMonth).padStart(2, "0")}`;
    const dim = daysInMonth(monStr);
    const offset = (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7;
    let html = "";
    for (let i = 0; i < offset; i++) html += "<div></div>";
    for (let d = 1; d <= dim; d++) {
      const iso = `${monStr}-${String(d).padStart(2, "0")}`;
      const cls = `picker-cell${iso === curVal ? " on" : ""}${iso === td ? " td" : ""}`;
      html += `<button type="button" class="${cls}" data-pk-day="${d}">${d}</button>`;
    }
    gridEl.innerHTML = html;
  }

  const todayBtn = $("pickerTodayBtn");
  if (todayBtn) todayBtn.textContent = t(kind === "month" ? "pickerThisMonth" : "dToday");
  const clearBtn = $("pickerClearBtn");
  if (clearBtn) {
    const isReq = input.dataset.fpReq === "1" || input.id === "mon" || input.id === "cldReportMon";
    clearBtn.hidden = isReq;
    clearBtn.textContent = t("pickerClear");
  }
  const cancelBtn = $("pickerCancelBtn");
  if (cancelBtn) cancelBtn.textContent = t("cancel");
  if ($("pickerX")) $("pickerX").setAttribute("aria-label", t("closeB"));

  // Update active nav state labels
  void tdY;
  void tdM;
}

function commitPickerValue(val) {
  if (!activePicker) return;
  const input = activePicker.input;
  const prev = input.value;
  input.value = val;
  if (prev !== val) {
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  $("dPicker")?.close();
}

export function openLocalizedPickerFor(input) {
  if (!input) return;
  const dlg = $("dPicker");
  if (!dlg) return;
  const kind = (input.dataset.fpPickerKind || input.getAttribute("type") || "date") === "month" ? "month" : "date";
  const td = todayStr();
  const val = String(input.value || "").trim();
  const ref = /^\d{4}-\d{2}/.test(val) ? val : td;
  const viewYear = +ref.slice(0, 4) || +td.slice(0, 4);
  const viewMonth = +ref.slice(5, 7) || +td.slice(5, 7);
  activePicker = {
    input,
    kind,
    viewMode: kind === "month" ? "months" : "days",
    viewYear,
    viewMonth,
  };
  renderPickerModal();
  openDialogModal(dlg, { focusEl: "pickerYmBtn" });
}

export function enhanceLocalizedPickers(root = typeof document !== "undefined" ? document : null) {
  if (!root || typeof document === "undefined") return;
  const inputs = root.querySelectorAll('input[type="month"], input[type="date"]');
  inputs.forEach((el) => {
    if (el.dataset.fpBtnId) {
      syncPickerButton(el);
      return;
    }
    const kind = el.getAttribute("type") === "month" ? "month" : "date";
    if (!el.id) el.id = `fpPick_${++pickerUid}`;
    const btnId = `${el.id}Btn`;
    el.dataset.fpPickerKind = kind;
    el.dataset.fpBtnId = btnId;
    if (el.required) {
      el.dataset.fpReq = "1";
      el.required = false;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = btnId;
    btn.className = "fp-picker-btn";
    if (el.closest(".mi") || el.id === "cldReportMon" || (el.style.width && el.style.width === "auto")) {
      btn.classList.add("fp-picker-inline");
    }
    btn.dataset.fpPickerFor = el.id;
    btn.dataset.fpPickerKind = kind;
    const inHero = !!el.closest(".mon-nav");
    btn.innerHTML = inHero
      ? `<span class="fp-picker-lbl"></span>`
      : `<span class="fp-picker-lbl"></span><span class="fp-picker-ic" aria-hidden="true">${icon("calendar", "svg-ic", 15)}</span>`;
    btn.addEventListener("click", () => openLocalizedPickerFor(el));

    el.hidden = true;
    el.insertAdjacentElement("afterend", btn);

    if (inputValueDesc && inputValueDesc.get && inputValueDesc.set) {
      Object.defineProperty(el, "value", {
        configurable: true,
        get() { return inputValueDesc.get.call(this); },
        set(v) {
          inputValueDesc.set.call(this, v == null ? "" : String(v));
          syncPickerButton(this);
        },
      });
    }

    const form = el.form;
    if (form && !form.dataset.fpPickerFormWired) {
      form.dataset.fpPickerFormWired = "1";
      form.addEventListener("reset", () => {
        setTimeout(() => syncLocalizedPickers(form), 0);
      });
      form.addEventListener("submit", (ev) => {
        const missing = [...form.querySelectorAll('input[data-fp-req="1"]')].find((inp) => !String(inp.value || "").trim());
        if (missing) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          openLocalizedPickerFor(missing);
        }
      }, true);
    }

    syncPickerButton(el);
  });
}

export function wireCommonDialogs({ getLedger, onRefresh }) {
  $("dIc")?.addEventListener("click", () => $("dI").close());
  $("dc")?.addEventListener("click", () => $("dlg").close());
  $("ncX")?.addEventListener("click", () => $("dNC").close());

  enhanceLocalizedPickers(document);
  [$("pickerX"), $("pickerCancelBtn")].forEach((b) => b?.addEventListener("click", () => $("dPicker")?.close()));
  $("dPicker")?.addEventListener("close", () => {
    const returnFocusId = activePicker?.input?.dataset?.fpBtnId;
    activePicker = null;
    if (returnFocusId) {
      try { $(returnFocusId)?.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
  });
  $("pickerPrev")?.addEventListener("click", () => {
    if (!activePicker) return;
    if (activePicker.kind === "month" || activePicker.viewMode === "months") {
      activePicker.viewYear -= 1;
    } else {
      activePicker.viewMonth -= 1;
      if (activePicker.viewMonth < 1) { activePicker.viewMonth = 12; activePicker.viewYear -= 1; }
    }
    renderPickerModal();
  });
  $("pickerNext")?.addEventListener("click", () => {
    if (!activePicker) return;
    if (activePicker.kind === "month" || activePicker.viewMode === "months") {
      activePicker.viewYear += 1;
    } else {
      activePicker.viewMonth += 1;
      if (activePicker.viewMonth > 12) { activePicker.viewMonth = 1; activePicker.viewYear += 1; }
    }
    renderPickerModal();
  });
  $("pickerYmBtn")?.addEventListener("click", () => {
    if (!activePicker || activePicker.kind === "month") return;
    activePicker.viewMode = activePicker.viewMode === "days" ? "months" : "days";
    renderPickerModal();
  });
  $("pickerGrid")?.addEventListener("click", (e) => {
    if (!activePicker) return;
    const mBtn = e.target.closest("[data-pk-month]");
    if (mBtn) {
      const m = +mBtn.dataset.pkMonth;
      if (activePicker.kind === "month") {
        commitPickerValue(`${activePicker.viewYear}-${String(m).padStart(2, "0")}`);
      } else {
        activePicker.viewMonth = m;
        activePicker.viewMode = "days";
        renderPickerModal();
      }
      return;
    }
    const dBtn = e.target.closest("[data-pk-day]");
    if (dBtn) {
      const d = +dBtn.dataset.pkDay;
      commitPickerValue(`${activePicker.viewYear}-${String(activePicker.viewMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
  });
  $("pickerTodayBtn")?.addEventListener("click", () => {
    if (!activePicker) return;
    const td = todayStr();
    commitPickerValue(activePicker.kind === "month" ? td.slice(0, 7) : td);
  });
  $("pickerClearBtn")?.addEventListener("click", () => commitPickerValue(""));

  let targetSelectId = "eC";
  document.body.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-nc]");
    if (!btn) return;
    targetSelectId = btn.dataset.nc || "eC";
    $("fNC")?.reset();
    const sel = $("ncG");
    if (sel) {
      const L = getLedger();
      const sp = L.settings.split || [50, 20, 30];
      sel.innerHTML = BUDGET_GROUPS.map(
        (g, i) => `<option value="${g.id}">${esc(t("g_" + g.legacy))} ${sp[i]}%</option>`
      ).join("");
    }
    openDialogModal($("dNC"), { focusEl: "ncAr" });
  });

  $("fNC")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ar = $("ncAr")?.value.trim() || "";
    const fr = $("ncFr")?.value.trim() || "";
    const group = $("ncG")?.value || "personal";
    try {
      const created = await addCustomCategory({ ar, fr, group });
      $("dNC").close();
      await onRefresh();
      const s = $(targetSelectId);
      if (s) {
        s.value = created.key;
        s.dispatchEvent(new Event("change"));
      }
    } catch (err) {
      if (err?.code === "DUPLICATE_CATEGORY") uiAlert(t("dup"));
      else uiAlert(err?.message || t("errGeneric"));
    }
  });

  // Quick-add button editor dialog
  let qw = [];
  const renderQuickRows = () => {
    const cats = allCategories(getLedger());
    const box = $("qL");
    if (!box) return;
    box.innerHTML = qw.map((q, i) => `
      <div class="qr">
        <input class="qn" value="${esc(q.name != null ? q.name : t(q.nk))}" aria-label="${esc(t("qName"))}">
        <input class="qa" type="number" min="0.01" step="0.01" inputmode="decimal" value="${q.amt || ""}" aria-label="${esc(t("amtS"))}">
        <select class="qc">${cats.map((c) => `<option value="${esc(c.key)}"${c.key === q.cat ? " selected" : ""}>${esc(catName(c.key))}</option>`).join("")}</select>
        <button type="button" class="btn d" data-qd="${i}" aria-label="${esc(t("del"))}">${icon("x", "svg-ic", 15)}</button>
      </div>
    `).join("");
  };
  const syncQuickInputs = () => {
    document.querySelectorAll("#qL .qr").forEach((r, i) => {
      if (!qw[i]) return;
      qw[i].name = r.querySelector(".qn")?.value.trim() || "";
      delete qw[i].nk;
      qw[i].amt = +(r.querySelector(".qa")?.value) || 0;
      qw[i].cat = r.querySelector(".qc")?.value || qw[i].cat;
    });
  };
  $("bQE")?.addEventListener("click", () => {
    const L = getLedger();
    // Read from current quick buttons loaded into ui cache or kv
    qw = (L._quick || []).map((q) => ({ ...q }));
    renderQuickRows();
    openDialogModal($("dQ"), { focusEl: document.querySelector("#qL .qn") || "qAdd" });
  });
  $("qL")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-qd]");
    if (!btn) return;
    const idx = btn.dataset.qd;
    syncQuickInputs();
    qw.splice(+idx, 1);
    renderQuickRows();
  });
  $("qAdd")?.addEventListener("click", () => {
    syncQuickInputs();
    qw.push({ id: "q_" + Date.now(), name: t("qDef"), amt: 10, cat: "التقدية" });
    renderQuickRows();
  });
  $("qX")?.addEventListener("click", () => $("dQ").close());
  $("fQ")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    syncQuickInputs();
    await saveQuickButtons(qw);
    $("dQ").close();
    await onRefresh();
  });
}
