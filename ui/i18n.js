// FlousPay v12.0 — ui/i18n.js
// Multilingual localization (ar, ma, fr, en, es, zh), RTL/LTR mirroring, category names, and currency formatting.
import { DEFAULT_CATEGORIES, CURRENCIES, COUNTRY_BY_CODE } from "../constants.js";
import { currencyDecimals } from "../db.js";
import { kvGet, kvSet } from "../store.js";
import { icon } from "./icons.js";

let dict = null;
let currentLang = "ar";
let currentCur = "MAD";
let customCats = [];

export const SUPPORTED_LANGS = [
  { code: "ar", name: "العربية الفصحى", short: "AR", dir: "rtl", numLoc: "en-US", dateLoc: "ar-u-nu-latn", speechLoc: "ar-SA" },
  { code: "ma", name: "الدارجة المغربية", short: "MA", dir: "rtl", numLoc: "en-US", dateLoc: "ar-MA-u-nu-latn", speechLoc: "ar-MA" },
  { code: "fr", name: "Français", short: "FR", dir: "ltr", numLoc: "fr-FR", dateLoc: "fr-FR", speechLoc: "fr-FR" },
  { code: "en", name: "English", short: "EN", dir: "ltr", numLoc: "en-US", dateLoc: "en-US", speechLoc: "en-US" },
  { code: "es", name: "Español", short: "ES", dir: "ltr", numLoc: "es-ES", dateLoc: "es-ES", speechLoc: "es-ES" },
  { code: "zh", name: "中文", short: "ZH", dir: "ltr", numLoc: "zh-CN", dateLoc: "zh-CN", speechLoc: "zh-CN" },
];

export function setLocaleDictionary(json) {
  dict = json;
}

export function setLangCode(code) {
  if (SUPPORTED_LANGS.some((l) => l.code === code)) currentLang = code;
}

export async function loadLocales(url = "./locales.json") {
  if (dict) return dict;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load locales.json");
  dict = await res.json();
  return dict;
}

export async function initLangFromDb() {
  const ui = await kvGet("ui", {});
  const code = ui && typeof ui.lang === "string" && SUPPORTED_LANGS.some((l) => l.code === ui.lang) ? ui.lang : "ar";
  currentLang = code;
  return code;
}

export function getLang() {
  return currentLang;
}

export function getLangMeta(code = currentLang) {
  return SUPPORTED_LANGS.find((l) => l.code === code) || SUPPORTED_LANGS[0];
}

export const isRtl = (code = currentLang) => getLangMeta(code).dir === "rtl";

export async function setLang(code) {
  if (!SUPPORTED_LANGS.some((l) => l.code === code)) return;
  currentLang = code;
  const ui = (await kvGet("ui", {})) || {};
  await kvSet("ui", { ...ui, lang: code });
  applyDomI18n();
}

export function syncI18nContext({ currency, custom } = {}) {
  if (currency) currentCur = currency;
  if (Array.isArray(custom)) customCats = custom;
}

const dnCache = new Map();
function getDisplayNames(kind) {
  const loc = getLangMeta().dateLoc || "en";
  const key = `${loc}:${kind}`;
  if (dnCache.has(key)) return dnCache.get(key);
  let dn = null;
  try {
    if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      dn = new Intl.DisplayNames([loc], { type: kind });
    }
  } catch { dn = null; }
  dnCache.set(key, dn);
  return dn;
}

export function curLabel(cur = currentCur) {
  return cur === "MAD" && (currentLang === "ar" || currentLang === "ma") ? "درهم" : (cur || "MAD");
}

export function currencyName(code) {
  const c = String(code || "").toUpperCase();
  if (!c) return "";
  try {
    const res = getDisplayNames("currency")?.of(c);
    if (res && res !== c) return res;
  } catch { /* fallback */ }
  const entry = CURRENCIES.find((x) => x.code === c);
  return entry?.symbol && entry.symbol !== c ? `${c} (${entry.symbol})` : c;
}

export function currencyOptionLabel(code, symbol) {
  const c = String(code || "").toUpperCase();
  const sym = symbol ?? CURRENCIES.find((x) => x.code === c)?.symbol ?? c;
  const nm = currencyName(c);
  const symPart = sym && sym !== c ? ` (${sym})` : "";
  return nm && nm !== c && !nm.startsWith(`${c} (`) ? `${c}${symPart} — ${nm}` : `${c}${symPart}`;
}

export function countryName(code) {
  const c = String(code || "").toUpperCase();
  if (!c) return t("lpCountryAuto");
  if (c === "OTHER") return t("countryOther");
  try {
    const res = getDisplayNames("region")?.of(c);
    if (res) return res;
  } catch { /* fallback */ }
  return c;
}

export function countryLabel(code) {
  const c = String(code || "").toUpperCase();
  if (!c) return t("lpCountryAuto");
  const flag = COUNTRY_BY_CODE[c]?.flag || "";
  return `${flag ? flag + " " : ""}${countryName(c)}`;
}

export function t(key, vars = {}) {
  const strings = (dict && dict.strings) || {};
  const fb = currentLang === "ma" ? "ar" : "en";
  let val =
    (strings[currentLang] && strings[currentLang][key]) ??
    (strings[fb] && strings[fb][key]) ??
    (strings.en && strings.en[key]) ??
    (strings.ar && strings.ar[key]) ??
    key;
  val = String(val).replace(/\{c\}/g, curLabel(vars.c || currentCur));
  for (const [k, v] of Object.entries(vars)) {
    val = val.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
  }
  return val;
}

export function catName(catKey) {
  if (catKey === "أخرى") return t("otherCat");
  const cu = customCats.find((c) => c.key === catKey);
  if (cu) {
    if (currentLang === "ar" || currentLang === "ma") return cu.ar || cu.fr || cu.key;
    if (currentLang === "en" && cu.en) return cu.en;
    return cu.fr || cu.en || cu.ar || cu.key;
  }
  const catMap = (dict && dict.cats) || {};
  const entry = catMap[catKey];
  if (entry) {
    return entry[currentLang] || (currentLang === "ma" ? entry.ar : entry.en) || entry.fr || catKey;
  }
  const def = DEFAULT_CATEGORIES.find((c) => c.key === catKey);
  return def ? def.key : catKey;
}

export function accName(acc) {
  if (!acc) return "";
  if (typeof acc === "string") {
    if (acc === "Cash") return t("wCashName");
    if (acc === "Bank") return t("wBankName");
    return acc;
  }
  if (acc.id === "acc_cash" && acc.name === "Cash") return t("wCashName");
  if (acc.id === "acc_bank" && acc.name === "Bank") return t("wBankName");
  if (acc.name === "Cash") return t("wCashName");
  if (acc.name === "Bank") return t("wBankName");
  return acc.name || acc.id || "";
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function parseNum(val, fallback = 0) {
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  let s = String(val ?? "")
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/\u066B/g, ".")
    .replace(/\u066C/g, "")
    .replace(/\s+/g, "")
    .trim();
  if (!s) return fallback;
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    s = parts.length === 2 && (parts[1].length <= 2 || /^[-+]?0$/.test(parts[0])) ? `${parts[0]}.${parts[1]}` : s.replace(/,/g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

export function fmt(n, cur = currentCur, maxFrac = null) {
  const meta = getLangMeta();
  const frac = maxFrac == null ? currencyDecimals(cur) : maxFrac;
  return `${(+n || 0).toLocaleString(meta.numLoc, { maximumFractionDigits: frac })} ${curLabel(cur)}`;
}

export function fmtShort(n) {
  const meta = getLangMeta();
  return (+n || 0).toLocaleString(meta.numLoc, { maximumFractionDigits: 0 });
}

const MONTH_LONG_FB = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  ma: ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  zh: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
};

const MONTH_SHORT_FB = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  ma: ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  zh: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
};

const WEEKDAY_LONG_FB = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  ma: ["الأحد", "التنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"],
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  zh: ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"],
};

const WEEKDAY_SHORT_FB = {
  // Monday=0 .. Sunday=6
  ar: ["الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"],
  ma: ["التنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت", "الأحد"],
  fr: ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  es: ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
  zh: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
};

function toLatinDigits(s) {
  return String(s ?? "")
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 1776));
}

function hasExpectedScript(str, code = currentLang) {
  const s = String(str || "").trim();
  if (!s) return false;
  if (code === "ar" || code === "ma") return /[\u0600-\u06FF]/.test(s);
  if (code === "zh") return /[\u4E00-\u9FFF]/.test(s);
  return true;
}

function safeIntlDate(dateObj, opts, code = currentLang) {
  const meta = getLangMeta(code);
  try {
    const out = toLatinDigits(dateObj.toLocaleDateString(meta.dateLoc, opts));
    if (hasExpectedScript(out, code)) return out;
  } catch { /* fallback */ }
  return null;
}

function parseIsoDate(input) {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const m = String(input || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function monthNamesList(short = false, code = currentLang) {
  const fb = (short ? MONTH_SHORT_FB[code] : MONTH_LONG_FB[code]) || MONTH_LONG_FB.en;
  if (code === "ar" || code === "ma") return fb.slice();
  return fb.map((fallback, idx) => {
    const out = safeIntlDate(new Date(2024, idx, 1), { month: short ? "short" : "long" }, code);
    return out || fallback;
  });
}

export function weekdayName(idx) {
  if (idx < 0 || idx > 6) return "—";
  const fb = (WEEKDAY_LONG_FB[currentLang] || WEEKDAY_LONG_FB.en)[idx];
  return safeIntlDate(new Date(2024, 0, 7 + idx), { weekday: "long" }) || fb;
}

export function weekdayShort(monIndex0) {
  if (monIndex0 < 0 || monIndex0 > 6) return "—";
  const fb = (WEEKDAY_SHORT_FB[currentLang] || WEEKDAY_SHORT_FB.en)[monIndex0];
  if (currentLang === "ar" || currentLang === "ma") return fb;
  return safeIntlDate(new Date(2024, 0, 1 + monIndex0), { weekday: "short" }) || fb;
}

export function formatMonthYear(monthStr) {
  const [y, m] = String(monthStr || "").split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return String(monthStr || "");
  if (currentLang === "zh") return `${y}年${m}月`;
  const mon = (MONTH_LONG_FB[currentLang] || MONTH_LONG_FB.en)[m - 1];
  if (currentLang === "ar" || currentLang === "ma") return `${mon} ${y}`;
  return safeIntlDate(new Date(y, m - 1, 1), { month: "long", year: "numeric" }) || `${mon} ${y}`;
}

export function formatShortDate(dateInput) {
  if (!dateInput) return "";
  const d = parseIsoDate(dateInput);
  if (!d) return String(dateInput);
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  if (currentLang === "zh") return `${y}年${m}月${day}日`;
  if (currentLang === "ar" || currentLang === "ma") {
    const mon = (MONTH_SHORT_FB[currentLang] || MONTH_SHORT_FB.ar)[m - 1];
    return `${day} ${mon} ${y}`;
  }
  const intl = safeIntlDate(d, { day: "numeric", month: "short", year: "numeric" });
  if (intl) return intl;
  const mon = (MONTH_SHORT_FB[currentLang] || MONTH_SHORT_FB.en)[m - 1];
  return `${day} ${mon} ${y}`;
}

export function formatLongDate(dateInput) {
  const d = parseIsoDate(dateInput);
  if (!d) return String(dateInput || "");
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  if (currentLang === "zh") return `${y}年${m}月${day}日`;
  if (currentLang === "ar" || currentLang === "ma") {
    const mon = (MONTH_LONG_FB[currentLang] || MONTH_LONG_FB.ar)[m - 1];
    return `${day} ${mon} ${y}`;
  }
  const intl = safeIntlDate(d, { day: "numeric", month: "long", year: "numeric" });
  if (intl) return intl;
  const mon = (MONTH_LONG_FB[currentLang] || MONTH_LONG_FB.en)[m - 1];
  return `${day} ${mon} ${y}`;
}

export function formatDateTime(ts) {
  if (ts == null || ts === "") return "";
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  if (currentLang === "ar" || currentLang === "ma") {
    return `${formatShortDate(d)} · ${hh}:${mm}`;
  }
  const meta = getLangMeta();
  try {
    const out = toLatinDigits(d.toLocaleString(meta.dateLoc, { dateStyle: "medium", timeStyle: "short" }));
    if (hasExpectedScript(out, currentLang)) return out;
  } catch { /* fallback */ }
  return `${formatShortDate(d)} · ${hh}:${mm}`;
}

export function txNoteDisplay(tx) {
  const raw = String(tx?.note || "").trim();
  if (!raw) return "";
  if (raw === "تسوية رصيد" && (tx?.kind === "reconciliation" || tx?.cat === "reconcile")) {
    return t("reconcileDefaultNote");
  }
  if (raw === "راتب شهري" && tx?.type === "income") {
    return t("txIncome");
  }
  return raw;
}

function arNoun(n, { zero, one, two, few, many, rest, dec }) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n ?? "");
  if (!Number.isInteger(num)) return `${num} ${dec || rest}`;
  const abs = Math.abs(num);
  if (abs === 0) return zero || `0 ${rest}`;
  if (abs === 1) return one;
  if (abs === 2) return two;
  const mod100 = abs % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${num} ${few}`;
  if (mod100 >= 11 && mod100 <= 99) return `${num} ${many}`;
  return `${num} ${rest}`;
}

export function dayTxt(n, { form = "nom" } = {}) {
  const num = Math.round(Number(n) || 0);
  if (currentLang === "fr") return num + (num > 1 ? " jours" : " jour");
  if (currentLang === "en") return num === 1 ? "1 day" : `${num} days`;
  if (currentLang === "es") return num === 1 ? "1 día" : `${num} días`;
  if (currentLang === "zh") return `${num} 天`;
  if (currentLang === "ma") {
    if (num === 0) return "0 يوم";
    if (num === 1) return "يوم واحد";
    if (num === 2) return "يومين";
    const m = Math.abs(num) % 100;
    return m >= 3 && m <= 10 ? `${num} أيام` : `${num} يوم`;
  }
  return arNoun(num, {
    zero: "0 يوم",
    one: "يوم واحد",
    two: form === "nom" ? "يومان" : "يومين",
    few: "أيام",
    many: "يوماً",
    rest: "يوم",
    dec: "يوم",
  });
}

export function monthTxt(n, { short = false, form = "acc" } = {}) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n ?? "");
  if (currentLang === "fr") return `${num} mois`;
  if (currentLang === "en") {
    if (short) return `${num} mo`;
    return num === 1 ? "1 month" : `${num} months`;
  }
  if (currentLang === "es") {
    if (short) return `${num} m`;
    return num === 1 ? "1 mes" : `${num} meses`;
  }
  if (currentLang === "zh") return short ? `${num} 月` : `${num} 个月`;
  if (currentLang === "ma") {
    if (!Number.isInteger(num)) return `${num} شهر`;
    if (num === 0) return "0 شهر";
    if (num === 1) return "شهر واحد";
    if (num === 2) return "شهرين";
    const m = Math.abs(num) % 100;
    return m >= 3 && m <= 10 ? `${num} أشهر` : `${num} شهر`;
  }
  return arNoun(num, {
    zero: "0 شهر",
    one: "شهر واحد",
    two: form === "nom" ? "شهران" : "شهرين",
    few: "أشهر",
    many: "شهراً",
    rest: "شهر",
    dec: "شهر",
  });
}

export function pluralCount(n, kind = "item", opts = {}) {
  const num = Math.max(0, Math.round(+n || 0));
  if (kind === "day") return dayTxt(num, opts);
  if (kind === "month") return monthTxt(n, opts);

  if (kind === "week") {
    if (currentLang === "fr") return num <= 1 ? `${num} semaine` : `${num} semaines`;
    if (currentLang === "en") return num === 1 ? "1 week" : `${num} weeks`;
    if (currentLang === "es") return num === 1 ? "1 semana" : `${num} semanas`;
    if (currentLang === "zh") return `${num} 周`;
    if (currentLang === "ma") {
      if (num === 0) return "0 سيمانة";
      if (num === 1) return "سيمانة وحدة";
      if (num === 2) return "سيمانتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} سيمانات` : `${num} سيمانة`;
    }
    return arNoun(num, {
      zero: "0 أسبوع",
      one: "أسبوع واحد",
      two: opts.form === "nom" ? "أسبوعان" : "أسبوعين",
      few: "أسابيع",
      many: "أسبوعاً",
      rest: "أسبوع",
    });
  }

  if (kind === "tx" || kind === "txAcc") {
    if (currentLang === "fr") return num <= 1 ? `${num} opération` : `${num} opérations`;
    if (currentLang === "en") return num === 1 ? "1 transaction" : `${num} transactions`;
    if (currentLang === "es") return num === 1 ? "1 operación" : `${num} operaciones`;
    if (currentLang === "zh") return `${num} 笔记录`;
    if (currentLang === "ma") {
      if (num === 0) return "0 عملية";
      if (num === 1) return "عملية واحدة";
      if (num === 2) return "عمليتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} عمليات` : `${num} عملية`;
    }
    return arNoun(num, {
      zero: "0 عملية",
      one: "عملية واحدة",
      two: kind === "txAcc" ? "عمليتين" : "عمليتان",
      few: "عمليات",
      many: "عملية",
      rest: "عملية",
    });
  }

  if (kind === "goal") {
    if (currentLang === "fr") return num <= 1 ? `${num} objectif` : `${num} objectifs`;
    if (currentLang === "en") return num === 1 ? "1 goal" : `${num} goals`;
    if (currentLang === "es") return num === 1 ? "1 meta" : `${num} metas`;
    if (currentLang === "zh") return `${num} 个目标`;
    if (currentLang === "ma") {
      if (num === 0) return "0 هدف";
      if (num === 1) return "هدف واحد";
      if (num === 2) return "هدفين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} أهداف` : `${num} هدف`;
    }
    return arNoun(num, {
      zero: "0 هدف",
      one: "هدف واحد",
      two: opts.form === "acc" ? "هدفين" : "هدفان",
      few: "أهداف",
      many: "هدفاً",
      rest: "هدف",
    });
  }

  if (kind === "diag") {
    if (currentLang === "fr") return num <= 1 ? `${num} diagnostic supplémentaire` : `${num} diagnostics supplémentaires`;
    if (currentLang === "en") return num === 1 ? "1 additional diagnostic" : `${num} additional diagnostics`;
    if (currentLang === "es") return num === 1 ? "1 diagnóstico adicional" : `${num} diagnósticos adicionales`;
    if (currentLang === "zh") return `${num} 项附加诊断`;
    if (currentLang === "ma") {
      if (num === 0) return "0 تحليل إضافي";
      if (num === 1) return "تحليل إضافي واحد";
      if (num === 2) return "تحليلين إضافيين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} تحليلات إضافية` : `${num} تحليل إضافي`;
    }
    return arNoun(num, {
      zero: "0 تشخيص",
      one: "تشخيص إضافي واحد",
      two: "تشخيصان إضافيان",
      few: "تشخيصات إضافية",
      many: "تشخيصاً إضافياً",
      rest: "تشخيص إضافي",
    });
  }

  if (kind === "row") {
    if (currentLang === "fr") return num <= 1 ? `${num} ligne` : `${num} lignes`;
    if (currentLang === "en") return num === 1 ? "1 row" : `${num} rows`;
    if (currentLang === "es") return num === 1 ? "1 fila" : `${num} filas`;
    if (currentLang === "zh") return `${num} 行`;
    if (currentLang === "ma") {
      if (num === 0) return "0 سطر";
      if (num === 1) return "سطر واحد";
      if (num === 2) return "سطرين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} سطور` : `${num} سطر`;
    }
    return arNoun(num, {
      zero: "0 سطر",
      one: "سطر واحد",
      two: opts.form === "acc" ? "سطرين" : "سطران",
      few: "أسطر",
      many: "سطراً",
      rest: "سطر",
    });
  }

  if (kind === "time") {
    if (currentLang === "fr") return `${num} fois`;
    if (currentLang === "en") return num === 1 ? "1 time" : `${num} times`;
    if (currentLang === "es") return num === 1 ? "1 vez" : `${num} veces`;
    if (currentLang === "zh") return `${num} 次`;
    if (currentLang === "ma") {
      if (num === 0) return "0 مرة";
      if (num === 1) return "مرة واحدة";
      if (num === 2) return "مرتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} مرات` : `${num} مرة`;
    }
    return arNoun(num, {
      zero: "0 مرة",
      one: "مرة واحدة",
      two: "مرتين",
      few: "مرّات",
      many: "مرة",
      rest: "مرة",
    });
  }

  if (kind === "fixed") {
    if (currentLang === "fr") return num <= 1 ? `${num} charge fixe` : `${num} charges fixes`;
    if (currentLang === "en") return num === 1 ? "1 fixed cost" : `${num} fixed costs`;
    if (currentLang === "es") return num === 1 ? "1 gasto fijo" : `${num} gastos fijos`;
    if (currentLang === "zh") return `${num} 项固定支出`;
    if (currentLang === "ma") {
      if (num === 0) return "0 التزام ثابت";
      if (num === 1) return "التزام ثابت واحد";
      if (num === 2) return "التزامين ثابتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} التزامات ثابتة` : `${num} التزام ثابت`;
    }
    return arNoun(num, {
      zero: "0 التزام ثابت",
      one: "التزام ثابت واحد",
      two: "التزامان ثابتان",
      few: "التزامات ثابتة",
      many: "التزاماً ثابتاً",
      rest: "التزام ثابت",
    });
  }

  if (kind === "issue") {
    if (currentLang === "fr") return num <= 1 ? `${num} anomalie détectée` : `${num} anomalies détectées`;
    if (currentLang === "en") return num === 1 ? "1 issue" : `${num} issues`;
    if (currentLang === "es") return num === 1 ? "1 problema detectado" : `${num} problemas detectados`;
    if (currentLang === "zh") return `${num} 项问题`;
    if (currentLang === "ma") {
      if (num === 0) return "0 ملاحظة";
      if (num === 1) return "ملاحظة وحدة";
      if (num === 2) return "ملاحظتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} ملاحظات` : `${num} ملاحظة`;
    }
    return arNoun(num, {
      zero: "0 ملاحظة",
      one: "ملاحظة واحدة",
      two: "ملاحظتان",
      few: "ملاحظات",
      many: "ملاحظة",
      rest: "ملاحظة",
    });
  }

  if (kind === "diff") {
    if (currentLang === "fr") return num <= 1 ? `${num} écart détecté` : `${num} écarts détectés`;
    if (currentLang === "en") return num === 1 ? "1 balance discrepancy" : `${num} balance discrepancies`;
    if (currentLang === "es") return num === 1 ? "1 discrepancia de equilibrio" : `${num} discrepancias de equilibrio`;
    if (currentLang === "zh") return `${num} 项平衡公式差异`;
    if (currentLang === "ma") {
      if (num === 0) return "0 مشكل";
      if (num === 1) return "مشكل واحد";
      if (num === 2) return "مشكلين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} مشاكل` : `${num} مشكل`;
    }
    return arNoun(num, {
      zero: "0 اختلاف",
      one: "اختلاف واحد",
      two: "اختلافان",
      few: "اختلافات",
      many: "اختلافاً",
      rest: "اختلاف",
    });
  }

  if (currentLang === "fr") return num + (num <= 1 ? " créance" : " créances");
  if (currentLang === "en") return kind === "loan" ? (num === 1 ? "1 loan" : `${num} loans`) : (num === 1 ? "1 item" : `${num} items`);
  if (currentLang === "es") return kind === "loan" ? (num === 1 ? "1 préstamo" : `${num} préstamos`) : (num === 1 ? "1 registro" : `${num} registros`);
  if (currentLang === "zh") return `${num} 笔`;
  if (currentLang === "ma") {
    if (kind === "loan") {
      if (num === 1) return "سلفة واحدة";
      if (num === 2) return "سلفتين";
      const m = num % 100;
      return m >= 3 && m <= 10 ? `${num} تساليف` : `${num} سلفة`;
    }
    if (num === 1) return "بند واحد";
    if (num === 2) return "بندين";
    const m = num % 100;
    return m >= 3 && m <= 10 ? `${num} بنود` : `${num} بند`;
  }
  if (kind === "loan") {
    return arNoun(num, { zero: "0 سلفة", one: "سلفة واحدة", two: "سلفتان", few: "سلفات", many: "سلفة", rest: "سلفة" });
  }
  return arNoun(num, { zero: "0 بند", one: "بند واحد", two: "بندان", few: "بنود", many: "بنداً", rest: "بند" });
}

export function dailyTitle(n) {
  if (currentLang === "fr") return `${t("daily")} (pour ${dayTxt(n)} ${n > 1 ? "restants" : "restant"} dans le mois)`;
  if (currentLang === "en") return `${t("daily")} (for ${dayTxt(n)} left in the month)`;
  if (currentLang === "es") return `${t("daily")} (para ${dayTxt(n)} que ${n > 1 ? "quedan" : "queda"} del mes)`;
  if (currentLang === "zh") return `${t("daily")}（本月还剩 ${dayTxt(n)}）`;
  if (currentLang === "ma") return `${t("daily")} (لـ ${dayTxt(n, { form: "acc" })} باقيين فالشهر)`;
  return `${t("daily")} (لـ ${dayTxt(n, { form: "acc" })} ${n === 1 ? "متبقٍّ" : n === 2 ? "متبقيين" : "متبقية"} في الشهر)`;
}

export function applyDomI18n() {
  if (typeof document === "undefined") return;
  const h = document.documentElement;
  const meta = getLangMeta();
  h.lang = meta.code;
  h.dir = meta.dir;

  document.querySelectorAll("[data-i]").forEach((el) => {
    el.textContent = t(el.dataset.i);
  });
  document.querySelectorAll("[data-p]").forEach((el) => {
    el.placeholder = t(el.dataset.p);
  });
  document.querySelectorAll("[data-icon]").forEach((el) => {
    const sz = +(el.dataset.iconSize || 20) || 20;
    el.innerHTML = icon(el.dataset.icon, "svg-ic", sz);
  });

  const backChev = meta.dir === "rtl" ? "chevronRight" : "chevronLeft";
  const prevChev = meta.dir === "rtl" ? "chevronRight" : "chevronLeft";
  const nextChev = meta.dir === "rtl" ? "chevronLeft" : "chevronRight";

  const detVoiceLoc = document.getElementById("detVoiceLoc");
  if (detVoiceLoc) {
    detVoiceLoc.textContent = meta.speechLoc;
  }

  const setLangSel = document.getElementById("setLangSel");
  if (setLangSel) {
    setLangSel.innerHTML = SUPPORTED_LANGS.map((l) => `<option value="${l.code}">${esc(l.name)}</option>`).join("");
    setLangSel.value = meta.code;
  }

  ["bSetBack", "bAdvBack"].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.innerHTML = `${icon(backChev, "svg-ic", 16)}<span>${esc(t("mBack"))}</span>`;
  });

  const bMonPrev = document.getElementById("bMonPrev");
  if (bMonPrev) {
    bMonPrev.innerHTML = icon(prevChev, "svg-ic", 18);
    bMonPrev.setAttribute("aria-label", t("prevLbl"));
  }
  const bMonNext = document.getElementById("bMonNext");
  if (bMonNext) {
    bMonNext.innerHTML = icon(nextChev, "svg-ic", 18);
    bMonNext.setAttribute("aria-label", t("nextLbl"));
  }

  const mic = document.getElementById("bMic");
  if (mic) {
    mic.title = t("vMic");
    mic.setAttribute("aria-label", t("vMic"));
  }
  const bMenu = document.getElementById("bMenu");
  if (bMenu) bMenu.setAttribute("aria-label", t("menuLbl"));
  const bFabAdd = document.getElementById("bFabAdd");
  if (bFabAdd) bFabAdd.setAttribute("aria-label", t("addE"));
  const bAdvisor = document.getElementById("bAdvisor");
  if (bAdvisor) {
    bAdvisor.title = t("advTitle");
    bAdvisor.setAttribute("aria-label", t("advTitle"));
  }
  const bQE = document.getElementById("bQE");
  if (bQE) bQE.setAttribute("aria-label", t("editBtn"));
  const bEditSingleInc = document.getElementById("bEditSingleInc");
  if (bEditSingleInc) bEditSingleInc.setAttribute("aria-label", t("editBtn"));
  const bClearTxFilter = document.getElementById("bClearTxFilter");
  if (bClearTxFilter) bClearTxFilter.setAttribute("aria-label", t("clearFilter"));
  [
    "csX", "budEnvX", "dBudgetX", "dTxLogX", "aeX", "eEX", "accX",
    "subEnvX", "moveEnvX", "dPrivacyX", "dHelpX", "dCopyrightX",
    "csvImpX", "migSummaryX", "confX", "dIc", "dc", "ncX", "qX", "pickerX",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("aria-label", t("closeB"));
  });

  document.querySelectorAll("[data-fp-picker-for]").forEach((btn) => {
    const inp = document.getElementById(btn.dataset.fpPickerFor);
    if (!inp) return;
    const isMonth = btn.dataset.fpPickerKind === "month";
    const val = String(inp.value || "").trim();
    btn.classList.toggle("is-empty", !val);
    const lblEl = btn.querySelector(".fp-picker-lbl");
    const txt = val ? (isMonth ? formatMonthYear(val) : formatShortDate(val)) : t(isMonth ? "pickMonth" : "pickDate");
    if (lblEl) lblEl.textContent = txt;
    else btn.textContent = txt;
    const origLabel = inp.getAttribute("aria-label") || t(isMonth ? "pickMonth" : "pickDate");
    btn.setAttribute("aria-label", val ? `${origLabel}: ${txt}` : origLabel);
  });
}
