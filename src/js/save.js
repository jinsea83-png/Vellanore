// 저장소 어댑터 · 세이브/설정 스키마 — Capacitor Preferences + localStorage 폴백
import { detectOsLang, normalizeLang } from './i18n.js';

const K = {
  save: (i) => `vellanor.save.v1.slot${i}`,
  settings: 'vellanor.settings.v1',
  meta: 'vellanor.meta.v1',
  autosave: 'vellanor.autosave.v1'
};

const cache = {};
let nativePrefs = null;
let ready = false;

export const ALL_KEYS = [K.save(1), K.save(2), K.save(3), K.settings, K.meta, K.autosave];

export async function initStorage() {
  if (ready) return;
  try {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences) {
      nativePrefs = window.Capacitor.Plugins.Preferences;
    }
  } catch (e) { nativePrefs = null; }
  for (const key of ALL_KEYS) {
    try { cache[key] = window.localStorage.getItem(key); } catch (e) { cache[key] = null; }
    if (nativePrefs) {
      try {
        const r = await nativePrefs.get({ key });
        if (r && r.value !== null && r.value !== undefined && r.value !== '') cache[key] = r.value;
      } catch (e) { /* ignore */ }
    }
  }
  ready = true;
}

export function getItem(key) {
  if (key in cache) return cache[key];
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}

export function setItem(key, val) {
  cache[key] = val;
  try { window.localStorage.setItem(key, val); } catch (e) { /* 용량 초과 등 무시 */ }
  if (nativePrefs) { try { nativePrefs.set({ key, value: val }); } catch (e) { /* ignore */ } }
}

export function removeItem(key) {
  delete cache[key];
  try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  if (nativePrefs) { try { nativePrefs.remove({ key }); } catch (e) { /* ignore */ } }
}

// ---------------- 설정 ----------------
// textSize: 'small'(기존×1.17) / 'normal'(기존×1.5, 기본) / 'large'(기존×1.78)
export const TEXT_SIZE_MULT = { small: 1.17, normal: 1.5, large: 1.78 };

export const DEFAULT_SETTINGS = {
  bgm: 7, sfx: 8, master: 10,
  textSpeed: 1,      // 0 느림(~75ms/자) 1 보통(~35ms/자) 2 빠름(~12ms/자) 3 즉시(0ms)
  autoSpeed: 1,      // 0 느림 1 보통 2 빠름
  textSize: 'normal', // 'small' / 'normal' / 'large'
  lang: null,        // null 이면 최초 실행 시 OS 언어 자동 감지
  fxQuality: 1,      // 0 낮음 1 보통 2 높음
  showThreat: true,
  haptics: true,
  keepAwake: true
};

export function loadSettings() {
  const raw = getItem(K.settings);
  if (!raw) return { ...DEFAULT_SETTINGS, lang: detectOsLang() };
  try {
    const obj = JSON.parse(raw);
    return migrateSettings({ ...DEFAULT_SETTINGS, ...obj, lang: normalizeLang(obj.lang) || detectOsLang() });
  } catch (e) {
    return { ...DEFAULT_SETTINGS, lang: detectOsLang() };
  }
}

function migrateSettings(s) {
  // 구버전 숫자 글씨 크기(100/115/130) → 새 3단계(작게/보통/크게, 보통=기존 1.5배)
  if (typeof s.textSize === 'number') {
    s.textSize = s.textSize >= 130 ? 'large' : 'normal';
  }
  if (!TEXT_SIZE_MULT[s.textSize]) s.textSize = 'normal';
  if (![0, 1, 2, 3].includes(s.textSpeed)) s.textSpeed = 1;
  if (![0, 1, 2].includes(s.autoSpeed)) s.autoSpeed = 1;
  if (!normalizeLang(s.lang)) s.lang = detectOsLang();
  s._v = 2;
  return s;
}

export function saveSettings(s) {
  setItem(K.settings, JSON.stringify({ ...s, _v: 2 }));
}

// ---------------- 세이브 ----------------
export function migrate(data) {
  if (!data || typeof data !== 'object') return null;
  if (!data.version) data.version = 1;
  if (!Array.isArray(data.clearedStages)) data.clearedStages = [];
  if (!Array.isArray(data.unlockedStages)) data.unlockedStages = ['P'];
  if (!Array.isArray(data.recruited)) data.recruited = ['arren', 'riena'];
  if (!Array.isArray(data.order)) data.order = ['arren', 'riena'];
  if (!Array.isArray(data.sortie)) data.sortie = data.order.slice(0, 4);
  if (!data.party) data.party = {};
  if (!data.inventory) data.inventory = { gold: 0, items: {}, equip: {} };
  if (!data.inventory.items) data.inventory.items = {};
  if (!data.inventory.equip) data.inventory.equip = {};
  if (!data.flags) data.flags = {};
  if (!data.stars) data.stars = {};
  if (!data.playTimeSec) data.playTimeSec = 0;
  return data;
}

export function listSlots() {
  const out = [];
  for (let i = 1; i <= 3; i++) {
    const raw = getItem(K.save(i));
    let data = null, corrupt = false;
    if (raw) {
      try { data = migrate(JSON.parse(raw)); if (!data) corrupt = true; } catch (e) { corrupt = true; }
      if (corrupt && data === null) {
        const bak = getItem(K.save(i) + '.bak');
        if (bak) { try { data = migrate(JSON.parse(bak)); corrupt = false; } catch (e) { /* */ } }
      }
    }
    out.push({ index: i, data, corrupt });
  }
  return out;
}

export function loadSlot(i) {
  const raw = getItem(K.save(i));
  if (!raw) return null;
  try { return migrate(JSON.parse(raw)); } catch (e) { return null; }
}

export function writeSlot(i, data) {
  data.version = 1;
  data.savedAt = new Date().toISOString();
  const prev = getItem(K.save(i));
  if (prev) setItem(K.save(i) + '.bak', prev);
  setItem(K.save(i), JSON.stringify(data));
  return data;
}

export function deleteSlot(i) {
  removeItem(K.save(i));
  removeItem(K.save(i) + '.bak');
}

export function newSave(name, difficulty) {
  const nm = (name || '').trim().slice(0, 8) || '아렌';
  return migrate({
    version: 1, savedAt: new Date().toISOString(), playTimeSec: 0,
    name: nm, difficulty: difficulty || 'standard',
    chapter: 1, clearedStages: [], stars: {}, unlockedStages: ['P'],
    order: ['arren', 'riena'], recruited: ['arren', 'riena'],
    party: {
      arren: { id: 'arren', classId: 'squire', advancedId: null, level: 1, exp: 0, skills: ['slash', 'shield_bash'] },
      riena: { id: 'riena', classId: 'acolyte', advancedId: null, level: 1, exp: 0, skills: ['heal_prayer', 'light_bolt'] }
    },
    sortie: ['arren', 'riena'],
    inventory: {
      gold: 0, items: { potion_s: 3, ether_s: 1 },
      equip: {
        arren: { weapon: 'iron_sword', armor: 'leather_vest', accessory: null, crest: null },
        riena: { weapon: 'sun_rod', armor: 'priest_robe', accessory: null, crest: null }
      }
    },
    flags: { dawnSeal: false, classScroll: 0, prologueDone: false }
  });
}

export function makeMember(save, charId, data, level) {
  const ch = data.classes.characters[charId];
  const cls = data.classes.base[ch.classId];
  const lv = level || 1;
  const skills = [];
  (cls.skills || []).forEach((sid, idx) => {
    const need = (cls.skillLevels && cls.skillLevels[idx]) || 1;
    if (lv >= need) skills.push(sid);
  });
  return { id: charId, classId: ch.classId, advancedId: null, level: lv, exp: 0, skills };
}

export function saveMeta() {
  try { return JSON.parse(getItem(K.meta) || '{}'); } catch (e) { return {}; }
}
export function writeMeta(m) { setItem(K.meta, JSON.stringify(m)); }
