// 3개 국어(한국어 · English · 日本語) UI 문자열 — 키는 한국어 원문, 미등록 키는 한국어로 폴백
// 최초 실행 시 OS 언어(navigator.languages[0] / navigator.language)로 자동 선택, 설정에서 변경하면 저장된다.
import DICT from './i18n_data.js';
import DICT_V030 from './i18n_v030.js';
import DICT_V031 from './i18n_v031.js';
import { pickJosa } from './util.js';

// v0.3.0 · v0.3.1 추가 번역 병합 (기존 키는 건드리지 않고 누락 키만 채운다)
for (const lang of ['en', 'ja']) {
  DICT[lang] = DICT[lang] || {};
  for (const add of [DICT_V030, DICT_V031]) {
    const src = (add && add[lang]) || {};
    for (const k in src) if (!(k in DICT[lang])) DICT[lang][k] = src[k];
  }
}

// '{name}을/를' · '{cls}으로/로' 처럼 자리표시자 뒤에 조사 선택 표기가 오면 값의 받침 유무로 맞는 조사를 고른다.
const JOSA_RE = /\{(\w+)\}(은\/는|이\/가|을\/를|과\/와|아\/야|으로\/로)/g;

export const LANGS = [
  { id: 'ko', label: '한국어', htmlLang: 'ko' },
  { id: 'en', label: 'English', htmlLang: 'en' },
  { id: 'ja', label: '日本語', htmlLang: 'ja' }
];

let current = 'ko';

export function detectOsLang() {
  let first = 'en';
  try {
    const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    first = String(list[0] || 'en').toLowerCase();
  } catch (e) { first = 'en'; }
  if (first.indexOf('ko') === 0) return 'ko';
  if (first.indexOf('ja') === 0) return 'ja';
  return 'en';
}

export function normalizeLang(l) {
  return (l === 'ko' || l === 'en' || l === 'ja') ? l : null;
}

export function getLang() { return current; }

export function setLang(l) {
  const n = normalizeLang(l);
  if (n) current = n;
  try { document.documentElement.lang = current; } catch (e) { /* ignore */ }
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
  return !!(DICT.en && DICT.en[key]) || !!(DICT.ja && DICT.ja[key]);
}
