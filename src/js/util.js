// 공용 유틸리티 — 《벨라노어 연대기 (VELLANOR)》
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const k in attrs) {
    if (k === 'class') el.className = attrs[k];
    else if (k === 'html') el.innerHTML = attrs[k];
    else if (k === 'text') el.textContent = attrs[k];
    else if (k === 'style' && typeof attrs[k] === 'object') Object.assign(el.style, attrs[k]);
    else if (k.startsWith('on') && typeof attrs[k] === 'function') el.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) el.setAttribute(k, attrs[k]);
  }
  for (const c of [].concat(children)) {
    if (c === null || c === undefined) continue;
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export function tween(ms, fn, easing = easeOut) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    function step(now) {
      const p = clamp((now - t0) / ms, 0, 1);
      fn(easing(p), p);
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    }
    requestAnimationFrame(step);
  });
}

// 시드 기반 난수 (재현 가능)
export function makeRng(seed = 12345) {
  let s = seed >>> 0;
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// v0.3.2: zh-TW에서는 플레이 시간 단위를 번체 중국어로 표시한다. ko·en·ja는 기존 표기(한국어 단위) 그대로 유지.
let PLAY_TIME_LANG = 'ko';
export function setPlayTimeLang(lang) { PLAY_TIME_LANG = lang || 'ko'; }

export function formatPlayTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60);
  if (PLAY_TIME_LANG === 'zh-TW') {
    if (hh > 0) return `${hh}小時 ${mm}分`;
    return `${mm}分`;
  }
  if (hh > 0) return `${hh}시간 ${mm}분`;
  return `${mm}분`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// 에셋 URL 해석 (단독 HTML에서는 __VELLANOR_ASSET_MAP의 data URI 사용)
export function assetUrl(path) {
  const map = window.__VELLANOR_ASSET_MAP__;
  if (map && map[path]) return map[path];
  return './' + path.replace(/^\.\//, '');
}

export function uuid() { return 'u' + Math.random().toString(36).slice(2, 9); }

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function hexToCss(hex) { return hex; }

// 색 밝기 조절
export function shadeHex(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = clamp(Math.round(r + 255 * amt), 0, 255);
  g = clamp(Math.round(g + 255 * amt), 0, 255);
  b = clamp(Math.round(b + 255 * amt), 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// 속성 정의 (색·표시명)
export const ELEMENTS = {
  none: { id: 'none', name: '무', color: '#9AA3B2', core: '#5A6478', glow: '#D7DEEA', glyph: '·' },
  fire: { id: 'fire', name: '불', color: '#FF6B2C', core: '#C2301A', glow: '#FFB15C', glyph: '火' },
  water: { id: 'water', name: '물', color: '#2E9BE6', core: '#0F4C9A', glow: '#7FD3FF', glyph: '水' },
  wind: { id: 'wind', name: '바람', color: '#4FCF8E', core: '#1E8A5C', glow: '#B7F0C8', glyph: '風' },
  earth: { id: 'earth', name: '땅', color: '#C98F4E', core: '#7A5326', glow: '#E9C48A', glyph: '土' },
  light: { id: 'light', name: '빛', color: '#FFD45C', core: '#E0A020', glow: '#FFEFA6', glyph: '光' },
  dark: { id: 'dark', name: '어둠', color: '#8A4FD8', core: '#3B1E6E', glow: '#C79BFF', glyph: '闇' }
};

// 한국어 조사 자동 선택 — 이름·직업명 끝 글자의 받침 유무로 '은/는' 같은 표기에서 맞는 조사를 고른다.
// pair 표기: '받침 있을 때/없을 때' (예: '은/는', '이/가', '을/를', '과/와', '아/야', '으로/로')

export function hasBatchim(word) {
  const s = String(word === null || word === undefined ? '' : word).trim();
  if (!s) return false;
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) !== 0; // 한글 음절: 종성 유무
  if (code >= 0x3131 && code <= 0x314E) return true;  // 낱자 자음
  if (code >= 0x314F && code <= 0x3163) return false; // 낱자 모음
  return /[bcdkgfhjlmnpqrstvwxz]$/i.test(s); // 영문 이름: 받침 소리로 끝나는 자음을 받침으로 취급
}

export function pickJosa(word, pair) {
  const parts = String(pair || '').split('/');
  if (parts.length !== 2) return parts[0] || '';
  const s = String(word === null || word === undefined ? '' : word).trim();
  // '으로/로' 는 ㄹ 받침 뒤에서도 '로' 를 쓴다 (예: 시엘로 · 서울로)
  if (parts[0] === '으로' && s) {
    const code = s.charCodeAt(s.length - 1);
    if (code >= 0xAC00 && code <= 0xD7A3 && ((code - 0xAC00) % 28) === 8) return parts[1];
  }
  return hasBatchim(word) ? parts[0] : parts[1];
}

// 화면(client) 좌표 → 논리(1280×720) 좌표. 강제 가로 회전(90°) 상태에서는 축을 보정한다(dx=dy, dy=-dx).
export function clientToLogical(clientX, clientY) {
  const stage = document.getElementById('stage');
  if (!stage) return { x: 0, y: 0 };
  const rect = stage.getBoundingClientRect();
  const rot = stage.dataset.rot === '1';
  if (!rot) {
    return { x: (clientX - rect.left) / rect.width * 1280, y: (clientY - rect.top) / rect.height * 720 };
  }
  const S = parseFloat(stage.dataset.scale) || 1;
  const cx0 = rect.left + rect.width / 2, cy0 = rect.top + rect.height / 2;
  const dx = clientX - cx0, dy = clientY - cy0;
  // rotate(90deg) 시계 방향: 화면 dx = -localY*S, dy = localX*S  → localX = 640 + dy/S, localY = 360 - dx/S
  return { x: 640 + dy / S, y: 360 - dx / S };
}
