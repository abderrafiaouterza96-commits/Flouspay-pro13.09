// FlousPay v13.0 — constants.js
// Static configuration shared by every module. No logic, no imports.
export const APP_VERSION = "13.3.0";
export const DATA_SCHEMA_VERSION = 4;
export const DEFAULT_MAIN_CURRENCY = "MAD";

/* ---------------- currencies ----------------
 * `rate` = value of ONE unit of the currency expressed in MAD (MAD = 1).
 * Rough starting values (consistent with SAR/AED dollar pegs), NOT live quotes:
 * the user can override them in the app (finance.js -> setRates) and each transaction freezes its own rate. */
export const CORE_CURRENCY_CODES = Object.freeze(["MAD", "EUR", "USD", "SAR", "AED", "GBP", "CNY"]);
export const ZERO_DECIMAL_CURRENCIES = new Set([
  "JPY", "KRW", "VND", "XOF", "XAF", "CLP", "PYG", "RWF", "UGX", "GNF", "BIF", "DJF", "KMF", "MGA", "ISK", "VUV", "XPF",
]);
export const THREE_DECIMAL_CURRENCIES = new Set([
  "KWD", "BHD", "OMR", "JOD", "TND", "LYD", "IQD",
]);

const cur = (code, symbol, rate, ar = "") => Object.freeze({
  code,
  symbol,
  decimals: ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : THREE_DECIMAL_CURRENCIES.has(code) ? 3 : 2,
  rate,
  ...(ar ? { ar } : {}),
});

// 155+ ISO-4217 world currencies. `rate` = rough offline value of 1 unit expressed in MAD (MAD = 1).
// Automatically refreshed in the background via live FX API when online.
export const CURRENCIES = Object.freeze([
  // Core pinned currencies
  cur("MAD", "DH", 1, "درهم مغربي"),
  cur("EUR", "€", 10.8, "يورو"),
  cur("USD", "$", 9.4, "دولار أمريكي"),
  cur("SAR", "ر.س", 2.5, "ريال سعودي"),
  cur("AED", "د.إ", 2.56, "درهم إماراتي"),
  cur("GBP", "£", 12.5, "جنيه إسترليني"),
  cur("CNY", "¥", 1.3, "يوان صيني"),
  // Arab World & MENA
  cur("DZD", "د.ج", 0.070),
  cur("TND", "د.ت", 3.05),
  cur("EGP", "ج.م", 0.195),
  cur("LYD", "د.ل", 1.94),
  cur("MRU", "UM", 0.238),
  cur("SDG", "ج.س", 0.0156),
  cur("QAR", "ر.ق", 2.58),
  cur("KWD", "د.ك", 30.6),
  cur("BHD", "د.ب", 24.9),
  cur("OMR", "ر.ع", 24.4),
  cur("JOD", "د.أ", 13.26),
  cur("LBP", "ل.ل", 0.000105),
  cur("IQD", "د.ع", 0.00718),
  cur("SYP", "ل.س", 0.00072),
  cur("YER", "ر.ي", 0.0376),
  cur("ILS", "₪", 2.58),
  cur("DJF", "Fdj", 0.0529),
  cur("SOS", "Sh", 0.0165),
  cur("KMF", "CF", 0.022),
  cur("TRY", "₺", 0.275),
  cur("IRR", "﷼", 0.00022),
  // Europe
  cur("CHF", "CHF", 10.75),
  cur("SEK", "kr", 0.89),
  cur("NOK", "kr", 0.87),
  cur("DKK", "kr", 1.45),
  cur("ISK", "kr", 0.068),
  cur("PLN", "zł", 2.42),
  cur("CZK", "Kč", 0.42),
  cur("HUF", "Ft", 0.026),
  cur("RON", "lei", 2.17),
  cur("BGN", "лв", 5.52),
  cur("RSD", "дин", 0.092),
  cur("BAM", "KM", 5.52),
  cur("MKD", "ден", 0.175),
  cur("ALL", "L", 0.105),
  cur("MDL", "L", 0.52),
  cur("UAH", "₴", 0.228),
  cur("BYN", "Br", 2.88),
  cur("RUB", "₽", 0.096),
  cur("GEL", "₾", 3.45),
  cur("AMD", "֏", 0.024),
  cur("AZN", "₼", 5.53),
  // Americas
  cur("CAD", "CA$", 6.85),
  cur("MXN", "MX$", 0.48),
  cur("BRL", "R$", 1.65),
  cur("ARS", "AR$", 0.0094),
  cur("CLP", "CL$", 0.0098),
  cur("COP", "CO$", 0.0022),
  cur("PEN", "S/", 2.52),
  cur("UYU", "$U", 0.225),
  cur("PYG", "₲", 0.00122),
  cur("BOB", "Bs", 1.36),
  cur("VES", "Bs.S", 0.21),
  cur("GTQ", "Q", 1.22),
  cur("HNL", "L", 0.378),
  cur("NIO", "C$", 0.256),
  cur("CRC", "₡", 0.0185),
  cur("PAB", "B/.", 9.4),
  cur("DOP", "RD$", 0.156),
  cur("CUP", "$", 0.39),
  cur("HTG", "G", 0.0715),
  cur("JMD", "J$", 0.060),
  cur("TTD", "TT$", 1.38),
  cur("BBD", "Bds$", 4.7),
  cur("BSD", "B$", 9.4),
  cur("BZD", "BZ$", 4.68),
  cur("GYD", "G$", 0.045),
  cur("SRD", "SRD", 0.27),
  cur("AWG", "ƒ", 5.25),
  cur("ANG", "ƒ", 5.25),
  cur("BMD", "BD$", 9.4),
  cur("KYD", "CI$", 11.28),
  cur("XCD", "EC$", 3.48),
  // Asia & Oceania
  cur("JPY", "¥", 0.062),
  cur("KRW", "₩", 0.0068),
  cur("HKD", "HK$", 1.21),
  cur("TWD", "NT$", 0.292),
  cur("MOP", "MOP$", 1.17),
  cur("SGD", "S$", 7.08),
  cur("MYR", "RM", 2.13),
  cur("THB", "฿", 0.275),
  cur("IDR", "Rp", 0.00059),
  cur("PHP", "₱", 0.163),
  cur("VND", "₫", 0.00037),
  cur("INR", "₹", 0.112),
  cur("PKR", "₨", 0.0338),
  cur("BDT", "৳", 0.079),
  cur("LKR", "Rs", 0.032),
  cur("NPR", "Rs", 0.070),
  cur("BTN", "Nu.", 0.112),
  cur("MVR", "Rf", 0.61),
  cur("AFN", "؋", 0.135),
  cur("MMK", "K", 0.0045),
  cur("KHR", "៛", 0.0023),
  cur("LAK", "₭", 0.00043),
  cur("BND", "B$", 7.08),
  cur("MNT", "₮", 0.00276),
  cur("KZT", "₸", 0.019),
  cur("UZS", "soʻm", 0.00074),
  cur("KGS", "с", 0.109),
  cur("TJS", "SM", 0.87),
  cur("TMT", "m", 2.68),
  cur("AUD", "A$", 6.18),
  cur("NZD", "NZ$", 5.62),
  cur("FJD", "FJ$", 4.18),
  cur("PGK", "K", 2.38),
  cur("SBD", "SI$", 1.12),
  cur("TOP", "T$", 3.98),
  cur("VUV", "VT", 0.079),
  cur("WST", "WS$", 3.42),
  cur("XPF", "₣", 0.090),
  // Sub-Saharan Africa
  cur("ZAR", "R", 0.525),
  cur("NGN", "₦", 0.0059),
  cur("KES", "KSh", 0.073),
  cur("GHS", "₵", 0.61),
  cur("XOF", "CFA", 0.0165),
  cur("XAF", "FCFA", 0.0165),
  cur("ETB", "Br", 0.078),
  cur("TZS", "TSh", 0.0035),
  cur("UGX", "USh", 0.00255),
  cur("RWF", "FRw", 0.0069),
  cur("BIF", "FBu", 0.0032),
  cur("CDF", "FC", 0.0033),
  cur("AOA", "Kz", 0.0103),
  cur("MZN", "MT", 0.147),
  cur("ZMW", "ZK", 0.35),
  cur("ZWL", "Z$", 0.029),
  cur("BWP", "P", 0.69),
  cur("NAD", "N$", 0.525),
  cur("SZL", "E", 0.525),
  cur("LSL", "L", 0.525),
  cur("MWK", "MK", 0.0054),
  cur("MGA", "Ar", 0.00205),
  cur("MUR", "Rs", 0.203),
  cur("SCR", "SR", 0.68),
  cur("CVE", "$", 0.098),
  cur("GMD", "D", 0.132),
  cur("GNF", "FG", 0.0011),
  cur("LRD", "L$", 0.049),
  cur("SLE", "Le", 0.415),
  cur("STN", "Db", 0.44),
  cur("SSP", "£", 0.0028),
  cur("ERN", "Nfk", 0.627),
]);
export const CURRENCY_BY_CODE = Object.freeze(Object.fromEntries(CURRENCIES.map((c) => [c.code, c])));

/* ---------------- accounts, savings kinds & transactions ---------------- */
// liability: a negative balance means money owed (counted in net worth as a liability, not as an asset).
export const ACCOUNT_TYPES = Object.freeze([
  { id: "bank", icon: "🏦", liability: false, color: "#0ea5e9" },
  { id: "cash", icon: "💵", liability: false, color: "#0f766e" },
  { id: "virtual", icon: "📱", liability: false, color: "#14b8a6" },
  { id: "credit_card", icon: "💳", liability: true, color: "#ef4444" },
  { id: "savings", icon: "🐖", liability: false, color: "#a855f7" },
]);
export const ACCOUNT_TYPE_IDS = Object.freeze(ACCOUNT_TYPES.map((a) => a.id));

// Ch. 5 / 10: Every savings account has an explicit purpose so emergency runway never mixes with goals/seasonal jars.
export const SAVINGS_KINDS = Object.freeze(["emergency", "seasonal", "goal", "general"]);
export const GOAL_PRIORITIES = Object.freeze(["high", "medium", "low"]);

export const TX_TYPES = Object.freeze({ expense: "expense", income: "income", transfer: "transfer" });
export const RECURRENCE = Object.freeze(["weekly", "monthly", "quarterly", "yearly"]);
export const BUDGET_MODES = Object.freeze({ split: "split", envelope: "envelope" });

// Centralized transaction classification matrix (Chapter 2 + Audit 4.1)
export const TX_KIND = Object.freeze({
  income_operating:     Object.freeze({ ledger: "income",          inBudget: true,  affectsNetWorth: true  }),
  auto_salary:          Object.freeze({ ledger: "income",          inBudget: true,  affectsNetWorth: true  }),
  income_extraordinary: Object.freeze({ ledger: "income_extra",    inBudget: false, affectsNetWorth: true  }),
  operating_expense:    Object.freeze({ ledger: "expense",         inBudget: true,  affectsNetWorth: true  }),
  recurring:            Object.freeze({ ledger: "expense",         inBudget: true,  affectsNetWorth: true  }),
  transfer:             Object.freeze({ ledger: "transfer",        inBudget: false, affectsNetWorth: false }),
  savings_transfer:     Object.freeze({ ledger: "savings",         inBudget: false, affectsNetWorth: false }),
  goal_contribution:    Object.freeze({ ledger: "savings",         inBudget: false, affectsNetWorth: false }),
  debt_received:        Object.freeze({ ledger: "financing",       inBudget: false, affectsNetWorth: false }),
  debt_payment:         Object.freeze({ ledger: "financing",       inBudget: true,  affectsNetWorth: false }),
  debt_interest:        Object.freeze({ ledger: "expense",         inBudget: true,  affectsNetWorth: true  }),
  lend:                 Object.freeze({ ledger: "asset",           inBudget: false, affectsNetWorth: false }),
  lent_repayment:       Object.freeze({ ledger: "asset",           inBudget: false, affectsNetWorth: false }),
  writeoff:             Object.freeze({ ledger: "loss",            inBudget: false, affectsNetWorth: true  }),
  writeoff_recovery:    Object.freeze({ ledger: "recovery",        inBudget: false, affectsNetWorth: true  }),
  reserve_spend:        Object.freeze({ ledger: "reserve_expense", inBudget: false, affectsNetWorth: true  }),
  reconciliation:       Object.freeze({ ledger: "adjust",          inBudget: false, affectsNetWorth: true  }),
  migration_correction: Object.freeze({ ledger: "adjust",          inBudget: false, affectsNetWorth: true  }),
});

// Accounts created automatically; they also receive v11.1 data (wallet "cash" -> acc_cash, "card" -> acc_bank).
export const DEFAULT_ACCOUNT_IDS = Object.freeze({ cash: "acc_cash", bank: "acc_bank" });
export const LEGACY_WALLET_TO_ACCOUNT = Object.freeze({ cash: "acc_cash", card: "acc_bank" });

/* ---------------- budget groups & categories ---------------- */
// `legacy` = the v11.1 short code (nec / sav / per); `pct` = unified Ch. 7 50/20/30 share.
export const BUDGET_GROUPS = Object.freeze([
  { id: "necessities", legacy: "nec", pct: 50, color: "#0ea5e9", icon: "🏠" },
  { id: "debts_savings", legacy: "sav", pct: 20, color: "#a855f7", icon: "🐖" },
  { id: "personal", legacy: "per", pct: 30, color: "#f59e0b", icon: "🎉" },
]);
export const DEFAULT_SPLIT = Object.freeze([50, 20, 30]);

// `key` is the v11.1 Arabic key — it stays the stored value so existing data keeps matching.
// `id` is a stable slug for locales.json (e.g. "cat.food"). Order = v11.1 order.
export const DEFAULT_CATEGORIES = Object.freeze([
  { key: "التقدية", id: "food", group: "necessities", color: "#0f766e", icon: "🛒" },
  { key: "الكراء", id: "rent", group: "necessities", color: "#6366f1", icon: "🏠" },
  { key: "السلف", id: "loans", group: "debts_savings", color: "#a855f7", icon: "🤝" },
  { key: "فواتير وتعبئة", id: "bills_topup", group: "necessities", color: "#f59e0b", icon: "🧾" },
  { key: "طرونسبور/مازوط", id: "transport_fuel", group: "necessities", color: "#0ea5e9", icon: "🚕" },
  { key: "صحة", id: "health", group: "necessities", color: "#ef4444", icon: "💊" },
  { key: "مناسبات", id: "events", group: "personal", color: "#ec4899", icon: "🎁" },
  { key: "مقهى وترفيه", id: "cafe_fun", group: "personal", color: "#8b5cf6", icon: "☕" },
  { key: "تسديد ديون", id: "debt_payment", group: "debts_savings", color: "#64748b", icon: "💸" },
  { key: "ادخار", id: "saving", group: "debts_savings", color: "#10b981", icon: "🐖" },
  { key: "الكراء/السلف", id: "rent_loans", group: "necessities", color: "#818cf8", icon: "🏘️" },
  { key: "إعانة عائلية", id: "family_support", group: "necessities", color: "#0d9488", icon: "🤲" },
]);
export const CATEGORY_BY_KEY = Object.freeze(Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.key, c])));
export const SPECIAL_CATEGORIES = Object.freeze({ debt: "تسديد ديون", savings: "ادخار", lend: "السلف" });
export const CAPS_EXCLUDED_CATEGORIES = Object.freeze(["الكراء/السلف", "ادخار"]);

export const DEFAULT_QUICK_BUTTONS = Object.freeze([
  Object.freeze({ id: "q1", nk: "n1", ic: "☕", amt: 12, cat: "مقهى وترفيه" }),
  Object.freeze({ id: "q2", nk: "n2", ic: "🚕", amt: 15, cat: "طرونسبور/مازوط" }),
  Object.freeze({ id: "q3", nk: "n3", ic: "📱", amt: 20, cat: "فواتير وتعبئة" }),
]);

/* ---------------- Moroccan Seasonal Fund defaults (Ch. 5 & 11) ---------------- */
// Sum = 4800 MAD / yr = 400 MAD / mo; user can edit or delete items freely.
export const SEASONAL_PRESETS = Object.freeze([
  Object.freeze({ id: "eid_adha", annual: 2500, nameKey: "seaEidAdha", icon: "🐑" }),
  Object.freeze({ id: "school", annual: 1000, nameKey: "seaSchool", icon: "🎒" }),
  Object.freeze({ id: "eid_fitr", annual: 600, nameKey: "seaEidFitr", icon: "🌙" }),
  Object.freeze({ id: "car_tax", annual: 700, nameKey: "seaCarTax", icon: "🚗" }),
]);

export const SEASONAL_PRESETS_GLOBAL = Object.freeze([
  Object.freeze({ id: "annual_tax", annual: 2000, nameKey: "seaAnnualTax", icon: "🏛️" }),
  Object.freeze({ id: "school", annual: 1000, nameKey: "seaSchool", icon: "🎒" }),
  Object.freeze({ id: "summer_holiday", annual: 1100, nameKey: "seaSummer", icon: "✈️" }),
  Object.freeze({ id: "year_end", annual: 700, nameKey: "seaYearEnd", icon: "🎁" }),
]);

// World Bank ICP Price Level Index baseline for Morocco (PA.NUS.PPPC.RF ≈ 0.41 vs US = 1.00)
export const WORLD_BANK_MA_PLI_REF = 0.41;

const cp = (code, cur, pppFactor, seasonal, flag) => Object.freeze({ code, cur, pppFactor, seasonal, flag });

// Scientific Country Cost-of-Living Profiles (World Bank ICP Price Level Ratio normalized to Morocco = 1.00).
export const COUNTRY_PROFILES = Object.freeze([
  // MENA & Arab World
  cp("MA", "MAD", 1.00, "islamic", "🇲🇦"),
  cp("DZ", "DZD", 0.78, "islamic", "🇩🇿"),
  cp("TN", "TND", 0.85, "islamic", "🇹🇳"),
  cp("EG", "EGP", 0.58, "islamic", "🇪🇬"),
  cp("LY", "LYD", 0.75, "islamic", "🇱🇾"),
  cp("MR", "MRU", 0.82, "islamic", "🇲🇷"),
  cp("SD", "SDG", 0.60, "islamic", "🇸🇩"),
  cp("SA", "SAR", 1.52, "islamic", "🇸🇦"),
  cp("AE", "AED", 1.85, "islamic", "🇦🇪"),
  cp("QA", "QAR", 1.80, "islamic", "🇶🇦"),
  cp("KW", "KWD", 1.65, "islamic", "🇰🇼"),
  cp("BH", "BHD", 1.48, "islamic", "🇧🇭"),
  cp("OM", "OMR", 1.38, "islamic", "🇴🇲"),
  cp("JO", "JOD", 1.18, "islamic", "🇯🇴"),
  cp("LB", "LBP", 1.10, "islamic", "🇱🇧"),
  cp("IQ", "IQD", 0.88, "islamic", "🇮🇶"),
  cp("YE", "YER", 0.68, "islamic", "🇾🇪"),
  cp("DJ", "DJF", 1.25, "islamic", "🇩🇯"),
  cp("KM", "KMF", 0.85, "islamic", "🇰🇲"),
  cp("TR", "TRY", 0.95, "islamic", "🇹🇷"),
  // Europe
  cp("FR", "EUR", 2.45, "global", "🇫🇷"),
  cp("DE", "EUR", 2.35, "global", "🇩🇪"),
  cp("ES", "EUR", 2.05, "global", "🇪🇸"),
  cp("IT", "EUR", 2.15, "global", "🇮🇹"),
  cp("BE", "EUR", 2.45, "global", "🇧🇪"),
  cp("NL", "EUR", 2.55, "global", "🇳🇱"),
  cp("PT", "EUR", 1.85, "global", "🇵🇹"),
  cp("AT", "EUR", 2.40, "global", "🇦🇹"),
  cp("IE", "EUR", 2.75, "global", "🇮🇪"),
  cp("FI", "EUR", 2.55, "global", "🇫🇮"),
  cp("GR", "EUR", 1.80, "global", "🇬🇷"),
  cp("LU", "EUR", 2.95, "global", "🇱🇺"),
  cp("GB", "GBP", 2.60, "global", "🇬🇧"),
  cp("CH", "CHF", 3.70, "global", "🇨🇭"),
  cp("SE", "SEK", 2.50, "global", "🇸🇪"),
  cp("NO", "NOK", 2.95, "global", "🇳🇴"),
  cp("DK", "DKK", 2.75, "global", "🇩🇰"),
  cp("IS", "ISK", 3.15, "global", "🇮🇸"),
  cp("PL", "PLN", 1.35, "global", "🇵🇱"),
  cp("CZ", "CZK", 1.55, "global", "🇨🇿"),
  cp("HU", "HUF", 1.35, "global", "🇭🇺"),
  cp("RO", "RON", 1.25, "global", "🇷🇴"),
  cp("BG", "BGN", 1.15, "global", "🇧🇬"),
  cp("RS", "RSD", 1.15, "global", "🇷🇸"),
  cp("UA", "UAH", 0.75, "global", "🇺🇦"),
  cp("RU", "RUB", 1.05, "global", "🇷🇺"),
  cp("GE", "GEL", 1.00, "global", "🇬🇪"),
  // Americas
  cp("US", "USD", 2.85, "global", "🇺🇸"),
  cp("CA", "CAD", 2.45, "global", "🇨🇦"),
  cp("MX", "MXN", 1.35, "global", "🇲🇽"),
  cp("BR", "BRL", 1.25, "global", "🇧🇷"),
  cp("AR", "ARS", 1.10, "global", "🇦🇷"),
  cp("CL", "CLP", 1.45, "global", "🇨🇱"),
  cp("CO", "COP", 0.95, "global", "🇨🇴"),
  cp("PE", "PEN", 1.10, "global", "🇵🇪"),
  cp("UY", "UYU", 1.65, "global", "🇺🇾"),
  cp("CR", "CRC", 1.55, "global", "🇨🇷"),
  cp("PA", "PAB", 1.45, "global", "🇵🇦"),
  cp("DO", "DOP", 1.10, "global", "🇩🇴"),
  // Asia & Oceania
  cp("JP", "JPY", 2.25, "global", "🇯🇵"),
  cp("KR", "KRW", 2.05, "global", "🇰🇷"),
  cp("CN", "CNY", 1.35, "global", "🇨🇳"),
  cp("HK", "HKD", 2.45, "global", "🇭🇰"),
  cp("TW", "TWD", 1.65, "global", "🇹🇼"),
  cp("SG", "SGD", 2.65, "global", "🇸🇬"),
  cp("IN", "INR", 0.62, "global", "🇮🇳"),
  cp("PK", "PKR", 0.58, "islamic", "🇵🇰"),
  cp("BD", "BDT", 0.65, "islamic", "🇧🇩"),
  cp("ID", "IDR", 0.78, "islamic", "🇮🇩"),
  cp("MY", "MYR", 1.05, "islamic", "🇲🇾"),
  cp("TH", "THB", 0.95, "global", "🇹🇭"),
  cp("VN", "VND", 0.72, "global", "🇻🇳"),
  cp("PH", "PHP", 0.85, "global", "🇵🇭"),
  cp("KZ", "KZT", 0.90, "islamic", "🇰🇿"),
  cp("UZ", "UZS", 0.72, "islamic", "🇺🇿"),
  cp("AU", "AUD", 2.65, "global", "🇦🇺"),
  cp("NZ", "NZD", 2.45, "global", "🇳🇿"),
  // Sub-Saharan Africa
  cp("ZA", "ZAR", 1.05, "global", "🇿🇦"),
  cp("NG", "NGN", 0.70, "global", "🇳🇬"),
  cp("KE", "KES", 0.82, "global", "🇰🇪"),
  cp("GH", "GHS", 0.80, "global", "🇬🇭"),
  cp("SN", "XOF", 0.92, "islamic", "🇸🇳"),
  cp("CI", "XOF", 0.95, "global", "🇨🇮"),
  cp("CM", "XAF", 0.90, "global", "🇨🇲"),
  cp("ET", "ETB", 0.75, "global", "🇪🇹"),
  cp("TZ", "TZS", 0.75, "global", "🇹🇿"),
  cp("UG", "UGX", 0.72, "global", "🇺🇬"),
  cp("RW", "RWF", 0.75, "global", "🇷🇼"),
  cp("MU", "MUR", 1.15, "global", "🇲🇺"),
  cp("OTHER", null, 1.00, "global", "🌍"),
]);
export const COUNTRY_BY_CODE = Object.freeze(Object.fromEntries(COUNTRY_PROFILES.map((x) => [x.code, x])));

/* ---------------- Unified Financial Health Thresholds (Ch. 7, editable in Settings) ---------------- */
export const HEALTH_LIMITS = Object.freeze({
  savingsGood: 20,
  savingsWarn: 10,
  needsGood: 50,
  needsWarn: 60,
  wantsGood: 30,
  wantsWarn: 40,
  debtDtiGood: 20,
  debtDtiWarn: 36,
  debtDtiCrisis: 43,
  commitGood: 50,
  commitWarn: 65,
  emergencyMinMonths: 1,
  emergencyOkMonths: 3,
  emergencyVolatileMonths: 6,
  paceWarnPct: 15,
  earlyCycleDays: 7,
});

/* ---------------- Documented Advisor Constants (Ch. 3, 5, 7, 9 & Audit 4.6) ---------------- */
export const ADVISOR_CONSTANTS = Object.freeze({
  defaultPaySelfPct: 15,
  essentialBurnFloorRatio: 0.72,
  volatilityModerateCv: 0.12,
  volatilityVolatileCv: 0.30,
  cvTargetMonthsStable: 3,
  cvTargetMonthsModerate: 4.5,
  cvTargetMonthsVolatile: 6,
  maxAdvisorMessages: 3,
  surplusPromptMin: 20,
  extraIncomeSaveShare: 0.70,
  extraIncomeFunShare: 0.30,
  raiseSaveShare: 0.50,
  raiseLifestyleShare: 0.50,
  largePurchaseIncomeShare: 0.35,
  dueBillHorizonDays: 7,
  anomalyMinZScore: 1.5,
  creepMinGrowthPct: 15,
});

/* ---------------- Living Profile & Minimum Living Standard Constants ---------------- */
export const CITY_TIERS = Object.freeze(["major", "medium", "small"]);
export const HOUSING_TYPES = Object.freeze(["rent", "own", "family"]);
export const TRANSPORT_TYPES = Object.freeze(["public", "car", "walk"]);
export const INCOME_STABILITY_TYPES = Object.freeze(["stable", "irregular"]);

export const CITY_COST_FACTORS = Object.freeze({
  major: 1.0,   // Default baseline: 50 MAD/day single adult food floor (Casablanca/Rabat/Tanger/Marrakech)
  medium: 0.9,  // 45 MAD/day
  small: 0.8,   // 40 MAD/day
});

export const TRANSPORT_DAILY_DEFAULTS = Object.freeze({
  public: 10, // 300 MAD/mo public transit
  car: 30,    // 900 MAD/mo fuel/maintenance
  walk: 0,    // Remote/walking
});

export const LIVING_STANDARD_DEFAULTS = Object.freeze({
  foodAdultBaseDaily: 50,
  extraAdultWeight: 0.75,
  childWeight: 0.5,
  healthDailyDefault: 5, // 150 MAD/mo basic pharmacy/hygiene
  ramadanFoodMultiplier: 1.2,
  maxSurplusSaveShare: 0.5, // Never suggest saving > 50% of surplus above bills + living floor
});

export const LIVING_PROFILE_DEFAULTS = Object.freeze({
  countryCode: "",
  customPppFactor: null,
  wbPppFactor: null,
  wbPppUpdatedAt: null,
  adults: 1,
  children: 0,
  cityTier: "major",
  housingType: "rent",
  transportType: "public",
  incomeStability: "stable",
  weakestIncomeFallback: 0,
  ramadanBoost: false,
  customDailyFood: null,
  customDailyTransport: null,
  customDailyHealth: null,
  configured: false,
});

export const ADEQUACY_BANDS = Object.freeze({
  tightMin: 1.0,
  moderateMin: 1.3,
  comfortableMin: 2.0,
});

/* ---------------- colour palettes ---------------- */
export const CUSTOM_CATEGORY_PALETTE = Object.freeze(["#14b8a6", "#f97316", "#84cc16", "#06b6d4", "#d946ef", "#a16207", "#e11d48", "#4f46e5"]);
export const CHART_PALETTE = Object.freeze(["#0f766e", "#6366f1", "#a855f7", "#f59e0b", "#0ea5e9", "#ef4444", "#ec4899", "#8b5cf6", "#64748b", "#10b981", "#818cf8", "#14b8a6", "#f97316", "#84cc16", "#06b6d4"]);
export const ACCOUNT_COLORS = Object.freeze(["#0ea5e9", "#0f766e", "#ef4444", "#a855f7", "#f59e0b", "#10b981", "#6366f1", "#ec4899"]);
export const BRAND = Object.freeze({ primary: "#047857", primaryDark: "#065f46", gold: "#d4a017", background: "#f4f6f5", ok: "#16a34a", warn: "#eab308", danger: "#dc2626" });

/* ---------------- limits ---------------- */
export const LIMITS = Object.freeze({ maxCatchUp: 12, maxDebtMonths: 1200, maxEnvelopeMonths: 120, rollbackToleranceDays: 1 });
