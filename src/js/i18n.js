// 4개 국어(한국어 · English · 日本語 · 繁體中文 zh-TW) UI 문자열 — 키는 한국어 원문, 미등록 키는 한국어로 폴백
// 최초 실행 시 OS 언어(navigator.languages[0] / navigator.language)로 자동 선택, 설정에서 변경하면 저장된다.
// v0.3.2: 중국어 번체(대만·홍콩·싱가포르 Google Play 대상, 台灣正體) 추가.
//   OS 언어 매핑: zh-Hant* · zh-TW* · zh-HK* · zh-MO* → zh-TW
//   일반 'zh' / 'zh-CN' / 'zh-Hans*'(간체)는 zh-TW로 매핑하지 않는다(다음 선호 언어로 넘어가고, 없으면 en 폴백).
import DICT from './i18n_data.js';
import DICT_V030 from './i18n_v030.js';
import DICT_V031 from './i18n_v031.js';
import DICT_V033 from './i18n_v033.js';
import ZH_TW, { DIALOGUE_ZH_TW } from './i18n_zh_tw.js';
import { pickJosa, setPlayTimeLang } from './util.js';

// v0.3.0 · v0.3.1 추가 번역 병합 (기존 키는 건드리지 않고 누락 키만 채운다)
for (const lang of ['en', 'ja']) {
  DICT[lang] = DICT[lang] || {};
  for (const add of [DICT_V030, DICT_V031, DICT_V033]) {
    const src = (add && add[lang]) || {};
    for (const k in src) if (!(k in DICT[lang])) DICT[lang][k] = src[k];
  }
}
// v0.3.2: 繁體中文(zh-TW) UI 사전 — 925키 전수 번역
DICT['zh-TW'] = ZH_TW;

// '{name}을/를' · '{cls}으로/로' 처럼 자리표시자 뒤에 조사 선택 표기가 오면 값의 받침 유무로 맞는 조사를 고른다.
const JOSA_RE = /\{(\w+)\}(은\/는|이\/가|을\/를|과\/와|아\/야|으로\/로)/g;

export const LANGS = [
  { id: 'ko', label: '한국어', htmlLang: 'ko' },
  { id: 'en', label: 'English', htmlLang: 'en' },
  { id: 'ja', label: '日本語', htmlLang: 'ja' },
  { id: 'zh-TW', label: '繁體中文', htmlLang: 'zh-Hant' }
];

let current = 'ko';

// BCP 47 태그 → 지원 언어. 번체 중국어 계열(Hant/TW/HK/MO)만 zh-TW로 매핑한다.
function classifyTag(tag) {
  const t = String(tag || '').toLowerCase().replace(/_/g, '-').trim();
  if (!t) return null;
  if (t === 'ko' || t.indexOf('ko-') === 0) return 'ko';
  if (t === 'ja' || t.indexOf('ja-') === 0) return 'ja';
  if (t === 'zh-hant' || t.indexOf('zh-hant-') === 0) return 'zh-TW';
  if (t.indexOf('zh-tw') === 0 || t.indexOf('zh-hk') === 0 || t.indexOf('zh-mo') === 0) return 'zh-TW';
  if (t === 'en' || t.indexOf('en-') === 0) return 'en';
  return null; // 일반 'zh' · 'zh-CN' · 'zh-Hans' 등은 지원 대상이 아니므로 다음 선호 언어로 넘긴다
}

export function detectOsLang() {
  let list = [];
  try {
    list = (navigator.languages && navigator.languages.length) ? Array.from(navigator.languages) : [navigator.language || 'en'];
  } catch (e) { list = ['en']; }
  for (const tag of list) {
    const m = classifyTag(tag);
    if (m) return m;
  }
  return 'en';
}

export function normalizeLang(l) {
  if (l === 'ko' || l === 'en' || l === 'ja' || l === 'zh-TW') return l;
  // 저장된 별칭(zh-Hant, zh-HK, zh-MO, zh-Hant-TW 등)은 zh-TW로 정규화한다.
  if (classifyTag(l) === 'zh-TW') return 'zh-TW';
  return null;
}

export function getLang() { return current; }

export function setLang(l) {
  const n = normalizeLang(l);
  if (n) current = n;
  try { document.documentElement.lang = (LANGS.find(x => x.id === current) || LANGS[0]).htmlLang; } catch (e) { /* ignore */ }
  try { setPlayTimeLang(current); } catch (e) { /* ignore */ }
  return current;
}

export function t(key, vars) {
  if (key === null || key === undefined) return '';
  let s = key;
  if (current !== 'ko') {
    const row = DICT[current] && DICT[current][key];
    if (typeof row === 'string') s = row;
  }
  if (vars) {
    s = s.replace(JOSA_RE, (m, k, pair) => {
      const v = vars[k];
      if (v === undefined || v === null) return m;
      return String(v) + pickJosa(v, pair);
    });
    s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null) ? String(vars[k]) : m);
  }
  return s;
}

// v0.3.2: 스토리 대화·선택지 번역(zh-TW 전용). 기존 ko·en·ja는 원문(한국어) 그대로 유지한다.
export function tDialogue(text) {
  if (text === null || text === undefined) return '';
  const s = String(text);
  if (current === 'zh-TW') {
    const row = DIALOGUE_ZH_TW[s];
    if (typeof row === 'string') return row;
  }
  return s;
}

// data-i18n(텍스트) · data-i18n-title(title/aria-label) · data-i18n-ph(placeholder) 정적 DOM 번역
export function applyI18n(root) {
  const scope = root || document;
  const nodes = scope.querySelectorAll('[data-i18n]');
  for (const el of nodes) el.textContent = t(el.getAttribute('data-i18n'));
  const titles = scope.querySelectorAll('[data-i18n-title]');
  for (const el of titles) {
    const v = t(el.getAttribute('data-i18n-title'));
    el.setAttribute('title', v); el.setAttribute('aria-label', v);
  }
  const phs = scope.querySelectorAll('[data-i18n-ph]');
  for (const el of phs) el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  return scope;
}

export function hasTranslation(key) {
  return !!(DICT.en && DICT.en[key]) || !!(DICT.ja && DICT.ja[key]) || !!(DICT['zh-TW'] && DICT['zh-TW'][key]);
}
