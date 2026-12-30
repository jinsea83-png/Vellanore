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
  // ---- v0.3.0 NG+ 기본값 (기존 v0.2.9 세이브에는 추가만 하고 기존 값은 건드리지 않는다) ----
  if (typeof data.ngPlus !== 'boolean') data.ngPlus = false;
  if (!Number.isInteger(data.ngPlusCount)) data.ngPlusCount = 0;
  if (!('ngPlusConfig' in data)) data.ngPlusConfig = null;
  if (!data.ngPlusState || typeof data.ngPlusState !== 'object') data.ngPlusState = {};
  const nps = data.ngPlusState;
  if (!Number.isInteger(nps.medalCount)) nps.medalCount = 0;
  if (!nps.mastery || typeof nps.mastery !== 'object') nps.mastery = {};
  if (!nps.hiddenStages || typeof nps.hiddenStages !== 'object') nps.hiddenStages = { unlocked: false, cleared: [], seals: [] };
  if (typeof nps.hiddenStages.unlocked !== 'boolean') nps.hiddenStages.unlocked = false;
  if (!Array.isArray(nps.hiddenStages.cleared)) nps.hiddenStages.cleared = [];
  if (!Array.isArray(nps.hiddenStages.seals)) nps.hiddenStages.seals = [];
  if (!Array.isArray(nps.endings)) nps.endings = [];
  if (!nps.companionBonds || typeof nps.companionBonds !== 'object') nps.companionBonds = {};
  for (const c of ['karnon', 'leonard', 'ern', 'ciel']) if (typeof nps.companionBonds[c] !== 'number') nps.companionBonds[c] = 0;
  if (!data.codex || typeof data.codex !== 'object') data.codex = {};
  if (!data.openedChests || typeof data.openedChests !== 'object') data.openedChests = {};
  if (!Array.isArray(data.flags.seals)) data.flags.seals = [];
  for (const f of ['ch1_3_karnon_saved', 'ch3_3_ern_saved', 'ch3_5_leonard_rescued', 'ch4_4_valdren_exposed']) {
    if (typeof data.flags[f] !== 'boolean') data.flags[f] = false;
  }
  if (!data.flags.keyItems || typeof data.flags.keyItems !== 'object') data.flags.keyItems = {};
  return data;
}

export function isClearedSave(data) {
  return !!(data && Array.isArray(data.clearedStages) && data.clearedStages.includes('4-5'));
}

// 스킬 숙련 기록 (ngPlusState.mastery) — 사용 횟수 누적, 10/30/60회에 랭크 1/2/3
const MASTERY_RANKS = [0, 10, 30, 60];
export function recordMastery(save, charId, skillId) {
  if (!save || !charId || !skillId) return;
  if (!save.ngPlusState) return;
  if (!save.ngPlusState.mastery) save.ngPlusState.mastery = {};
  const m = save.ngPlusState.mastery;
  if (!m[charId]) m[charId] = {};
  const rec = m[charId][skillId] || { uses: 0, rank: 0 };
  rec.uses = (rec.uses || 0) + 1;
  let rank = 0;
  for (let i = 1; i < MASTERY_RANKS.length; i++) if (rec.uses >= MASTERY_RANKS[i]) rank = i;
  rec.rank = rank;
  m[charId][skillId] = rec;
}

// 도감 등록 (적 id → 처치 횟수)
export function recordCodex(save, enemyId) {
  if (!save || !enemyId) return;
  if (!save.codex) save.codex = {};
  save.codex[enemyId] = (save.codex[enemyId] || 0) + 1;
}

// 별의 서약 메달 지급
export function grantMedal(save, n = 1) {
  if (!save) return;
  if (!save.ngPlusState) save.ngPlusState = {};
  save.ngPlusState.medalCount = (save.ngPlusState.medalCount || 0) + n;
}

// 1회차 클리어 슬롯으로부터 2회차(NG+) 세이브 생성 — 승계 표(8.2.3) 구현
export function createNgPlusSave(source, opts = {}) {
  const levelMode = opts.levelMode === 'reset' ? 'reset' : 'keep';
  const src = migrate(JSON.parse(JSON.stringify(source)));
  const base = newSave(src.name, src.difficulty);
  // 골드 · 장비(장착·인벤토리) · 소모품 승계
  base.inventory.gold = src.inventory.gold || 0;
  base.inventory.items = { ...(src.inventory.items || {}) };
  const carryEquip = JSON.parse(JSON.stringify(src.inventory.equip || {}));
  // 아렌·리에나 장착 장비는 그대로 승계, 그 외 동료 장비는 인벤토리로 회수
  for (const cid of Object.keys(carryEquip)) {
    if (cid === 'arren' || cid === 'riena') continue;
    const eq = carryEquip[cid] || {};
    for (const slot of Object.keys(eq)) {
      const id = eq[slot];
      if (id) base.inventory.items[id] = (base.inventory.items[id] || 0) + 1;
    }
    delete carryEquip[cid];
  }
  base.inventory.equip = carryEquip;
  for (const id of ['arren', 'riena']) {
    if (!base.inventory.equip[id]) base.inventory.equip[id] = { weapon: null, armor: null, accessory: null, crest: null };
  }
  // 레벨 유지 / 초기화
  for (const id of ['arren', 'riena']) {
    const sm = src.party && src.party[id];
    const bm = base.party[id];
    if (!sm || !bm) continue;
    if (levelMode === 'keep') {
      bm.level = sm.level || 1;
      bm.exp = sm.exp || 0;
      bm.advancedId = sm.advancedId || null;
      bm.skills = Array.isArray(sm.skills) ? sm.skills.slice() : bm.skills.slice();
    } else {
      bm.level = 1; bm.exp = 0; bm.advancedId = null;
    }
  }
  base.ngPlus = true;
  base.ngPlusCount = (src.ngPlusCount || 0) + 1;
  base.ngPlusConfig = { levelMode, sourceSlot: opts.sourceSlot ?? null, carriedAt: new Date().toISOString() };
  const medalBefore = Math.max(1, src.ngPlusState.medalCount || 0);
  const metaE = (migrateMeta().endings || []);
  const endSet = new Set([...(src.ngPlusState.endings || []), ...metaE, 'dawn']);
  base.ngPlusState = {
    medalCount: medalBefore + 1,
    mastery: JSON.parse(JSON.stringify(src.ngPlusState.mastery || {})),
    hiddenStages: { unlocked: false, cleared: [], seals: [] },
    endings: Array.from(endSet),
    companionBonds: { karnon: 0, leonard: 0, ern: 0, ciel: 0 }
  };
  base.codex = { ...(src.codex || {}) };
  base.flags.classScroll = src.flags.classScroll || 0;
  base.openedChests = {};
  base.seenScenes = {};
  base.savedAt = new Date().toISOString();
  return base;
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

export function migrateMeta(m) {
  const o = (m && typeof m === 'object') ? m : {};
  if (typeof o.cleared !== 'boolean') o.cleared = false;
  if (!Number.isInteger(o.clearCount)) o.clearCount = 0;
  if (typeof o.ngPlusUnlocked !== 'boolean') o.ngPlusUnlocked = false;
  if (!Array.isArray(o.endings)) o.endings = [];
  if (!Array.isArray(o.unlocks)) o.unlocks = [];
  if (!o.codex || typeof o.codex !== 'object') o.codex = {};
  if (!o.mastery || typeof o.mastery !== 'object') o.mastery = {};
  if (!Array.isArray(o.ngPlusHistory)) o.ngPlusHistory = [];
  return o;
}
export function saveMeta() {
  try { return migrateMeta(JSON.parse(getItem(K.meta) || '{}')); } catch (e) { return migrateMeta({}); }
}
export function writeMeta(m) { setItem(K.meta, JSON.stringify(migrateMeta(m))); }
export function updateMeta(fn) {
  const m = saveMeta();
  fn(m);
  writeMeta(m);
  return m;
}

// v0.3.0: 스테이지 해금 계산 — 본편 순차 해금 + 숨은 별(H1~H5) 조건 해금
export function refreshUnlocks(save, data) {
  if (!save || !data) return save;
  if (!Array.isArray(save.unlockedStages)) save.unlockedStages = ['P'];
  if (!Array.isArray(save.clearedStages)) save.clearedStages = [];
  const chapters = (data.chapters && data.chapters.chapters) || [];
  const main = [];
  for (const ch of chapters) if (ch.id !== 'hidden' && Array.isArray(ch.stages)) main.push(...ch.stages);
  for (let i = 0; i < main.length - 1; i++) {
    if (save.clearedStages.includes(main[i]) && !save.unlockedStages.includes(main[i + 1])) save.unlockedStages.push(main[i + 1]);
  }
  const nps = save.ngPlusState || {};
  const seals = save.flags.seals || [];
  const canHidden = !!(save.ngPlus && (nps.medalCount || 0) >= 1 && save.flags.ch4_4_valdren_exposed && save.clearedStages.includes('4-5'));
  if (canHidden && nps.hiddenStages) nps.hiddenStages.unlocked = true;
  if (nps.hiddenStages && nps.hiddenStages.unlocked) {
    const hs = ['H1', 'H2', 'H3', 'H4', 'H5'];
    if (!save.unlockedStages.includes('H1')) save.unlockedStages.push('H1');
    for (let i = 0; i < hs.length - 1; i++) {
      if (save.clearedStages.includes(hs[i]) && !save.unlockedStages.includes(hs[i + 1])) {
        if (hs[i + 1] === 'H5' && seals.length < 7) continue;
        save.unlockedStages.push(hs[i + 1]);
      }
    }
  }
  return save;
}

export function endingFor(save) {
  if (!save) return 'dawn';
  if ((save.clearedStages || []).includes('H5')) return 'oath';
  if (save.ngPlus) return 'dusk';
  return 'dawn';
}
