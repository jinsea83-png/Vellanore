// 《벨라노어 연대기 (VELLANOR)》 — 진입점
import DATA from './data_bundle.js';
import { $, $$, h, assetUrl, clamp, sleep, formatPlayTime, formatDate, ELEMENTS, escapeHtml, clientToLogical, pickJosa } from './util.js';
import { initStorage, loadSettings, saveSettings, listSlots, loadSlot, writeSlot, deleteSlot, newSave, getItem, setItem, TEXT_SIZE_MULT, isClearedSave, createNgPlusSave, saveMeta, writeMeta, endingFor } from './save.js';
import { t, setLang, applyI18n } from './i18n.js';
import { audio } from './audio.js';
import { openModal, closeModal, closeTopModal, closeAllModals, modalCount, toast } from './ui/modal.js';
import { openSettings } from './ui/settings.js';
import { playDialogue, getDialogueController } from './ui/dialogue.js';
import { renderWorldmap, bindWorldmap } from './ui/worldmap.js';
import { renderParty, bindParty } from './ui/party.js';
import { BattleUI, applyJoin } from './ui/battle_ui.js';
import { initNative, exitApp, setScreenAwake } from './native/bridge.js';
import { SKILL_FX, playSkillFx, playSkillHitFx, SKILL_FX_IDS } from './skillfx.js';

const app = {
  data: DATA,
  settings: null,
  save: null,
  slotIndex: null,
  screen: 'loading',
  dialogueLog: [],
  currentBattleUI: null,
  currentScene: null,
  playTimeBase: 0,
  sessionStart: performance.now(),
  soundOn: true
};
window.__VELLANOR = app;

// ---------- 화면 전환 ----------
app.showScreen = function (name) {
  for (const sec of $$('.screen')) sec.classList.toggle('active', sec.dataset.screen === name);
  app.screen = name;
};
app.toast = (msg, kind) => toast(msg, kind);
app.audio = audio;
// v0.2.7: 스킬별 고유 VFX/SFX 레시피와 러너 공개(QA·디버그용)
app.SKILL_FX = SKILL_FX; app.SKILL_FX_IDS = SKILL_FX_IDS;
app.playSkillFx = (skillId, caster, target, info, scene, opts) => playSkillFx(scene || app.currentScene, skillId, caster, target, info, opts);
app.playSkillHitFx = (skillId, def, res, scene) => playSkillHitFx(scene || app.currentScene, skillId, def, res);
app.playDialogue = (sceneId) => playDialogue(app, sceneId); // QA·디버그용 공개
app.clientToLogical = clientToLogical;
app.t = t; app.pickJosa = pickJosa; app.setLang = setLang;

app.applyTextSizeVar = function () {
  document.documentElement.style.setProperty('--text-size', String(TEXT_SIZE_MULT[app.settings.textSize] || TEXT_SIZE_MULT.normal));
};

// 설정에서 언어를 바꾼 직후 — 현재 화면을 즉시 다시 그린다 (팝업 자체는 settings.js가 재생성)
app.onLanguageChanged = function () {
  applyI18n();
  app.applyTextSizeVar();
  if (app.screen === 'title') { refreshTitle(); }
  else if (app.screen === 'worldmap') { renderWorldmap(app); }
  else if (app.screen === 'party') { renderParty(app); }
  else if (app.screen === 'ending') { renderEnding(); }
  else if (app.screen === 'battle' && app.currentBattleUI) { app.currentBattleUI.refreshLanguage(); }
  else if (app.screen === 'dialogue') { applyI18n($('#screen-dialogue')); }
};

app.saveAuto = function () {
  if (!app.save || !app.slotIndex) return;
  app.flushPlayTime();
  writeSlot(app.slotIndex, app.save);
};
// 플레이 시간 누적(간단히 세션 시간을 더해 저장)
app.flushPlayTime = function () {
  if (!app.save) return;
  const now = performance.now();
  const el = (now - app.sessionStart) / 1000;
  app.sessionStart = now;
  if (el > 0 && el < 86400) app.save.playTimeSec = Math.round((app.save.playTimeSec || 0) + el);
};

// ---------- 레이아웃 스케일 · 첫 프레임 강제 가로 (회전 안내 오버레이 없음) ----------
// 세로 상태(h > w)에서는 #stage를 rotate(90deg) + scale(min(h/1280, w/720))로 강제 가로 렌더링.
// 실제 가로(w >= h)가 되면 자동으로 회전 해제. visualViewport·screen.orientation·resize·orientationchange 다중 감지 + 지연 재계산.
const RELAYOUT_DELAYS = [50, 150, 350, 700];

function viewportSize() {
  const vv = window.visualViewport;
  let w = window.innerWidth || document.documentElement.clientWidth || 0;
  let h = window.innerHeight || document.documentElement.clientHeight || 0;
  if (vv && vv.width && vv.height) {
    w = Math.max(w, Math.round(vv.width));
    h = Math.max(h, Math.round(vv.height));
  }
  if (!w || !h) { w = w || 1280; h = h || 720; }
  return { w, h };
}

function layout() {
  const { w: vw, h: vh } = viewportSize();
  const stage = $('#stage');
  const portrait = vh > vw * 1.0; // 세로(또는 정사각형보다 긴 경우) → 강제 가로 회전
  let S, rot;
  if (portrait) {
    // 90° 회전 후: 1280(가로)이 화면 세로(vh)에, 720(세로)이 화면 가로(vw)에 맞도록
    S = Math.min(vh / 1280, vw / 720);
    rot = 90;
  } else {
    S = Math.min(vw / 1280, vh / 720);
    rot = 0;
  }
  stage.dataset.rot = portrait ? '1' : '0';
  stage.dataset.scale = S.toFixed(4);
  stage.style.setProperty('--stage-scale', String(S));
  stage.style.setProperty('--stage-rot', rot + 'deg');
  if (stage.dataset.shaking !== '1') {
    stage.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(${S})`;
  }
  document.body.classList.toggle('phone', S < 0.65);
  document.body.classList.toggle('force-landscape', portrait);
}

function scheduleRelayout() {
  layout();
  for (const ms of RELAYOUT_DELAYS) setTimeout(layout, ms);
}

window.addEventListener('resize', scheduleRelayout);
window.addEventListener('orientationchange', scheduleRelayout);
try {
  if (window.screen && screen.orientation && screen.orientation.addEventListener) {
    screen.orientation.addEventListener('change', scheduleRelayout);
  }
} catch (e) { /* ignore */ }
try {
  if (window.visualViewport && window.visualViewport.addEventListener) {
    window.visualViewport.addEventListener('resize', scheduleRelayout);
  }
} catch (e) { /* ignore */ }

// ---------- 로딩 ----------
function assetList() {
  const list = ['assets/title.webp', 'assets/loading.webp', 'assets/map.webp'];
  for (const b of ['bg_village_morning', 'bg_wheatfield', 'bg_meadow', 'bg_forest_path', 'bg_village_gate', 'bg_village_fire', 'bg_shrine', 'bg_hall']) list.push(`assets/bg/${b}.webp`);
  for (const ch of ['arren', 'riena', 'nia', 'sera', 'ael', 'elder', 'karnon', 'leonard', 'ern', 'ciel']) {
    for (const em of ['normal', 'happy', 'surprised', 'angry', 'sad', 'resolve', 'flustered']) list.push(`assets/portraits/${ch}_${em}.webp`);
  }
  for (const u of ['u_arren', 'u_riena', 'u_sera', 'u_nia', 'u_ael', 'u_goblin', 'u_scout', 'u_archer_enemy', 'u_bandit', 'u_wolf', 'u_bandit_boss', 'u_darkknight', 'u_shaman', 'u_karnon', 'u_harpy', 'u_leonard', 'u_ern', 'u_ciel']) list.push(`assets/units/${u}.webp`);
  for (const p of ['prop_tree', 'prop_tree2', 'prop_house', 'prop_warehouse', 'prop_cart', 'prop_bush', 'prop_rock', 'prop_chest_closed', 'prop_chest_open']) list.push(`assets/props/${p}.webp`);
  for (const b of ['bg_dawn_altar']) list.push(`assets/bg/${b}.webp`);
  for (const tx of ['tex_grass', 'tex_dirt', 'tex_wheat', 'tex_stone', 'tex_water', 'tex_bridge', 'tex_stonewall', 'tex_cliff_side', 'tex_grass_dark']) list.push(`assets/tex/${tx}.webp`);
  return list;
}

async function preload(onProgress) {
  const list = assetList();
  let done = 0;
  const total = list.length;
  onProgress(0.04);
  await Promise.all(list.map((p) => new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => { done++; onProgress(0.04 + 0.9 * (done / total)); resolve(); };
    img.src = assetUrl(p);
  })));
  try { await Promise.race([document.fonts.ready, sleep(2500)]); } catch (e) { /* ignore */ }
  onProgress(1);
}

function setLoadingProgress(p) {
  const fill = $('#loading-bar-fill');
  if (fill) fill.style.width = Math.round(clamp(p, 0, 1) * 100) + '%';
}

// ---------- 타이틀 ----------
function refreshTitle() {
  const slots = listSlots();
  const any = slots.some(s => s.data);
  const cont = $('#btn-title-continue');
  cont.classList.toggle('disabled', !any);
  cont.disabled = !any;
}

function bindTitle() {
  $('#btn-title-new').addEventListener('click', () => { audio.unlock(); audio.sfx('ui_ok'); openSlotsModal('new'); });
  $('#btn-title-continue').addEventListener('click', () => { audio.unlock(); audio.sfx('ui_ok'); openSlotsModal('load'); });
  $('#btn-title-settings').addEventListener('click', () => { audio.unlock(); audio.sfx('ui_ok'); openSettings(app); });
  refreshTitle();
}

// ---------- 슬롯 선택 ----------
function slotSummary(s) {
  if (!s.data) return null;
  const d = s.data;
  const stageCode = d.clearedStages.length ? (d.stageNext || '1-1') : 'P';
  const st = DATA.stages[stageCode];
  const main = d.party[d.order[0]];
  const difKey = d.difficulty || 'standard';
  const dif = t(DATA.balance.difficulty[difKey]?.name || '표준');
  const stageLabel = st ? `${st.code === '프롤로그' ? t('프롤로그') : st.code} · ${t(st.title)}` : t('하늘언덕');
  return {
    name: d.name, difficulty: dif, stage: stageLabel,
    cleared: d.clearedStages.length,
    level: main ? main.level : 1,
    playTime: formatPlayTime(d.playTimeSec),
    savedAt: formatDate(d.savedAt)
  };
}

function openSlotsModal(mode) {
  const panel = h('div', { class: 'panel slots-panel', 'data-ui': 'slots-panel', 'data-anchor': 'C' }, [
    h('div', { class: 'panel-header' }, [h('span', { text: mode === 'new' ? t('새 게임 — 슬롯 선택') : t('이어하기 — 슬롯 선택') }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'slots-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body' }, [])
  ]);
  const body = panel.querySelector('.modal-body');
  const grid = h('div', { class: 'slots-grid' });
  const slots = listSlots();
  for (const s of slots) {
    const sum = slotSummary(s);
    const cleared = !!(s.data && isClearedSave(s.data));
    const ngp = !!(s.data && s.data.ngPlus);
    const badges = [];
    if (cleared) badges.push(h('span', { class: 'slot-cleared', 'data-ui': 'slot-cleared-' + s.index, text: t('1회차 클리어') }));
    if (ngp) badges.push(h('span', { class: 'slot-ngp', 'data-ui': 'slot-ngp-' + s.index, text: `${t('2회차')}${s.data.ngPlusCount > 1 ? ' ×' + s.data.ngPlusCount : ''}` }));
    if (cleared && s.data.ngPlusState && s.data.ngPlusState.medalCount) badges.push(h('span', { class: 'slot-ngp', 'data-ui': 'slot-medal-' + s.index, text: t('메달 ×{n}', { n: s.data.ngPlusState.medalCount }) }));
    const card = h('div', { class: 'slot-card' + (app.slotIndex === s.index ? ' selected' : ''), 'data-ui': 'slot-' + s.index, 'data-anchor': 'C' }, [
      h('div', { class: 'slot-no', text: t('슬롯 {n}', { n: s.index }) }),
      h('div', { class: 'slot-info', html: sum ? `
        <div><b>${escapeHtml(sum.name)}</b> · ${escapeHtml(sum.difficulty)}</div>
        <div>${escapeHtml(sum.stage)}</div>
        <div>${t('주인공 Lv {lv} · 클리어 {c}/{total}', { lv: sum.level, c: sum.cleared, total: 25 })}</div>
        <div class="muted">${t('플레이 {time}', { time: sum.playTime })}</div>
        <div class="muted">${sum.savedAt}</div>
      ` : (s.corrupt ? `<div class="muted">${t('손상된 세이브')}</div>` : `<div class="muted">${t('빈 슬롯')}</div><div class="muted">${t('새 게임을 시작할 수 있어요.')}</div>`) })
    ]);
    if (badges.length) card.insertBefore(h('div', { class: 'slot-badges' }, badges), card.querySelector('.slot-info'));
    const acts = h('div', { class: 'slot-actions' });
    if (mode === 'new') {
      const b = h('button', { class: 'btn btn-gold slot-btn', 'data-ui': 'slot-pick-' + s.index, 'data-interactive': '1', text: sum ? t('덮어쓰기') : t('새 게임') });
      b.addEventListener('click', () => {
        audio.sfx('ui_ok');
        if (sum) {
          openConfirm(t('이 슬롯을 덮어쓸까요?'), t('{name} · {stage} 진행이 사라집니다.', { name: sum.name, stage: sum.stage }), () => { pickSlotForNew(s.index); });
        } else pickSlotForNew(s.index);
      });
      acts.appendChild(b);
    } else {
      const load = h('button', { class: 'btn btn-gold slot-btn' + (sum ? '' : ' disabled'), 'data-ui': 'slot-load-' + s.index, 'data-interactive': '1', text: t('불러오기') });
      load.addEventListener('click', () => { if (sum) { audio.sfx('ui_ok'); closeModal(); continueGame(s.index); } });
      const del = h('button', { class: 'btn btn-navy slot-btn' + (sum ? '' : ' disabled'), 'data-ui': 'slot-del-' + s.index, 'data-interactive': '1', text: t('삭제') });
      del.addEventListener('click', () => {
        if (!sum) return;
        openConfirm(t('세이브를 삭제할까요?'), t('슬롯 {n}의 기록이 삭제됩니다. 되돌릴 수 없어요.', { n: s.index }), () => {
          openConfirm(t('정말 삭제할까요?'), t('두 번째 확인입니다.'), () => { deleteSlot(s.index); audio.sfx('ui_cancel'); toast(t('세이브를 삭제했습니다.')); closeModal(); refreshTitle(); openSlotsModal('load'); });
        });
      });
      acts.appendChild(load); acts.appendChild(del);
      if (cleared) {
        const ng = h('button', { class: 'btn btn-gold slot-btn slot-ngplus-btn', 'data-ui': 'slot-ngplus-' + s.index, 'data-interactive': '1', text: t('2회차 시작') });
        ng.addEventListener('click', () => { audio.sfx('ui_ok'); openNgPlusModal(s.index, s.data); });
        acts.appendChild(ng);
      }
    }
    card.appendChild(acts);
    grid.appendChild(card);
  }
  body.appendChild(grid);
  body.appendChild(h('div', { class: 'slots-note', text: mode === 'new' ? t('슬롯을 고르면 주인공 이름과 난이도를 정한 뒤 새 이야기가 시작됩니다.') : t('오프라인 저장(localStorage / Android Preferences) · 자동 저장: 스테이지 클리어 · 대화 종료 시') }));
  openModal(panel);
}

function openConfirm(title, desc, onOk) {
  const panel = h('div', { class: 'panel', 'data-ui': 'confirm-panel', 'data-anchor': 'C', style: { width: '560px', height: '260px', left: '50%', top: '50%', transform: 'translate(-50%,-50%)' } }, [
    h('div', { class: 'panel-header' }, [h('span', { text: title })]),
    h('div', { class: 'modal-body', style: { bottom: '84px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' } }, [h('div', { class: 'cm-info', text: desc })]),
    h('div', { class: 'settings-foot' }, [
      h('button', { class: 'btn btn-navy', style: { width: '170px' }, text: t('취소'), onclick: () => closeModal() }),
      h('button', { class: 'btn btn-gold', style: { width: '170px' }, 'data-ui': 'confirm-ok', 'data-interactive': '1', text: t('확인'), onclick: () => { closeModal(); onOk(); } })
    ])
  ]);
  openModal(panel);
}

// ---------- 새 게임: 이름 + 난이도 ----------
let pendingName = '';
let pendingDiff = 'standard', pendingSlot = 1;

function pickSlotForNew(slotIndex) {
  pendingSlot = slotIndex;
  pendingName = pendingName || t('아렌');
  pendingDiff = 'standard';
  openNameDifficultyModal();
}

function openNameDifficultyModal() {
  const nameInput = h('input', { class: 'name-input', type: 'text', maxlength: '8', value: pendingName, placeholder: t('아렌'), 'data-ui': 'name-input', 'data-interactive': '1' });
  nameInput.addEventListener('input', () => { pendingName = nameInput.value; });
  const diffWrap = h('div', { class: 'diff-cards' });
  function renderDiff() {
    diffWrap.innerHTML = '';
    for (const key of ['story', 'standard']) {
      const d = DATA.balance.difficulty[key];
      const card = h('button', { class: 'diff-card' + (pendingDiff === key ? ' on' : ''), 'data-ui': 'diff-' + key, 'data-interactive': '1' }, [
        h('div', { class: 'diff-name', text: t(d.name) }),
        h('div', { class: 'diff-desc', text: t(d.desc) }),
        h('div', { class: 'cm-skill', text: key === 'story' ? t('적 HP·공격력 85%') : t('기본 설계 수치') })
      ]);
      card.addEventListener('click', () => { pendingDiff = key; audio.sfx('select'); renderDiff(); });
      diffWrap.appendChild(card);
    }
  }
  renderDiff();
  const startBtn = h('button', { class: 'btn btn-gold', style: { width: '260px' }, 'data-ui': 'new-start', 'data-interactive': '1', text: t('모험 시작') });
  startBtn.addEventListener('click', () => {
    const nm = (nameInput.value || '').trim().slice(0, 8) || t('아렌');
    audio.sfx('ui_ok');
    closeAllModals();
    startNewGame(pendingSlot, nm, pendingDiff);
  });
  const panel = h('div', { class: 'panel diff-panel', 'data-ui': 'diff-panel', 'data-anchor': 'C', style: { height: '560px' } }, [
    h('div', { class: 'panel-header' }, [h('span', { text: t('새 게임 — 슬롯 {n}', { n: pendingSlot }) }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'diff-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body', style: { bottom: '78px' } }, [
      h('div', { class: 'cm-info', text: t('주인공의 이름을 정해 주세요. 비워 두면 기본 이름 「아렌」으로 시작합니다.') }),
      h('div', { class: 'name-row' }, [h('span', { class: 'set-label', text: t('주인공 이름') }), nameInput]),
      h('div', { class: 'name-hint', text: t('이 이름은 대화 9씬 · 전투 HUD · 상태카드 · 세이브에 그대로 표시됩니다. (최대 8자)') }),
      h('div', { class: 'cm-info', style: { marginTop: '12px' }, text: t('난이도를 선택하세요') }),
      diffWrap
    ]),
    h('div', { class: 'settings-foot' }, [
      h('button', { class: 'btn btn-navy', style: { width: '170px' }, text: t('뒤로'), onclick: () => closeModal() }),
      startBtn
    ])
  ]);
  openModal(panel);
}

function startNewGame(slotIndex, name, difficulty) {
  app.slotIndex = slotIndex;
  app.save = newSave(name, difficulty);
  app.dialogueLog = [];
  app.playTimeBase = 0;
  app.sessionStart = performance.now();
  writeSlot(slotIndex, app.save);
  $('#loading-tip').textContent = t('새로운 이야기를 준비하고 있어요…');
  app.showScreen('loading'); setLoadingProgress(0);
  let p = 0;
  const iv = setInterval(() => { p = Math.min(1, p + 0.08); setLoadingProgress(p); }, 46);
  setTimeout(async () => {
    clearInterval(iv); setLoadingProgress(1);
    await sleep(120);
    app.showScreen('title'); // 대화 화면 전환 전 기준 화면
    app.runStage('P', { fromNew: true });
  }, 620);
}

// ---------- v0.3.0: 2회차(NG+) 시작 — 승계 모달 ----------
function openNgPlusModal(sourceSlot, srcData) {
  let levelMode = 'keep';
  let targetSlot = null;
  const slots = listSlots();
  // 빈 슬롯 우선 선택
  const empty = slots.find(sl => !sl.data);
  targetSlot = empty ? empty.index : 1;
  const meta = saveMeta();
  const nps = srcData.ngPlusState || { medalCount: 0, mastery: {} };
  const masteryCount = Object.values(nps.mastery || {}).reduce((a, c) => a + Object.keys(c).length, 0);
  const codexCount = Object.keys(srcData.codex || {}).length;
  const equipCount = Object.values(srcData.inventory.equip || {}).reduce((a, eq) => a + Object.values(eq || {}).filter(Boolean).length, 0);
  const invCount = Object.values(srcData.inventory.items || {}).reduce((a, n) => a + n, 0);
  const endingNames = { dawn: t('해가 머무는 언덕'), dusk: t('남은 네 별'), oath: t('일곱 별의 서약') };
  const endings = (meta.endings || []).filter(e => endingNames[e]).map(e => endingNames[e]).join(' · ') || t('없음');

  const summary = h('div', { class: 'carry-grid' }, [
    h('div', { class: 'carry-box' }, [h('h4', { text: t('승계 항목') }),
      h('div', { class: 'carry-line', html: `${escapeHtml(t('금화'))}: <b>${(srcData.inventory.gold || 0).toLocaleString('ko-KR')}</b><br>${escapeHtml(t('장비'))}: <b>${equipCount}</b> · ${escapeHtml(t('인벤토리'))}: <b>${invCount}</b><br>${escapeHtml(t('도감'))}: <b>${codexCount}</b> · ${escapeHtml(t('스킬 숙련'))}: <b>${masteryCount}</b><br>${escapeHtml(t('엔딩'))}: ${escapeHtml(endings)}` })
    ]),
    h('div', { class: 'carry-box' }, [h('h4', { text: t('초기화 항목 · 별의 서약 메달') }),
      h('div', { class: 'carry-line', html: `${escapeHtml(t('인장 · 스테이지 진행 · 스토리 플래그 · 동료 합류 초기화'))}<br>${escapeHtml(t('전직의 서'))}: <b>${srcData.flags.classScroll || 0}</b> ${escapeHtml(t('보존'))}<br>${escapeHtml(t('별의 서약 메달'))}: <b>×${Math.max(1, nps.medalCount || 0) + 1}</b> ${escapeHtml(t('(클리어 1 + 2회차 시작 1)'))}<br>${escapeHtml(t('전직 해금 Lv 10 → 8'))}` })
    ])
  ]);

  const modeWrap = h('div', { class: 'carry-modes' });
  function renderModes() {
    modeWrap.innerHTML = '';
    const defs = [
      { id: 'keep', name: t('레벨 유지'), desc: t('Lv·EXP·전직 상태를 그대로 이어받습니다. (1회차 Lv 30 유지, 상한 Lv 40 확장 · 1~4장 적 HP·공격 ×2.2→×1.3 상향)') },
      { id: 'reset', name: t('레벨 초기화'), desc: t('Lv 1 · 1단계 견습으로 복귀합니다. 해금 이력·전직의 서·장비는 보존됩니다.') }
    ];
    for (const d of defs) {
      const b = h('button', { class: 'carry-mode' + (levelMode === d.id ? ' on' : ''), 'data-ui': 'carry-mode-' + d.id, 'data-interactive': '1' }, [
        h('div', { class: 'cm-name', text: d.name }),
        h('div', { class: 'cm-desc', text: d.desc })
      ]);
      b.addEventListener('click', () => { levelMode = d.id; audio.sfx('select'); renderModes(); });
      modeWrap.appendChild(b);
    }
  }
  renderModes();

  const slotWrap = h('div', { class: 'slot-picks' });
  function renderSlots() {
    slotWrap.innerHTML = '';
    for (const sl of slots) {
      const sum = slotSummary(sl);
      const sub = sum ? `${sum.name} · Lv ${sum.level}` : t('빈 슬롯');
      const b = h('button', { class: 'slot-pick' + (targetSlot === sl.index ? ' on' : ''), 'data-ui': 'carry-slot-' + sl.index, 'data-interactive': '1' }, [
        h('span', { text: t('슬롯 {n}', { n: sl.index }) }),
        h('span', { class: 'sp-sub', text: sub })
      ]);
      b.addEventListener('click', () => { targetSlot = sl.index; audio.sfx('select'); renderSlots(); });
      slotWrap.appendChild(b);
    }
  }
  renderSlots();

  const startBtn = h('button', { class: 'btn btn-gold', style: { width: '240px' }, 'data-ui': 'carry-start', 'data-interactive': '1', text: t('2회차 시작') });
  startBtn.addEventListener('click', () => {
    const tgt = slots.find(sl => sl.index === targetSlot);
    const go = () => { audio.sfx('ui_ok'); closeAllModals(); startNgPlusGame(targetSlot, sourceSlot, srcData, levelMode); };
    if (tgt && tgt.data) {
      openConfirm(t('이 슬롯을 덮어쓸까요?'), t('슬롯 {n}의 기존 기록({name})은 .bak 으로 백업됩니다.', { n: targetSlot, name: slotSummary(tgt).name }), go);
    } else go();
  });

  const panel = h('div', { class: 'panel carry-panel', 'data-ui': 'carry-panel', 'data-anchor': 'C', style: { width: '860px', height: '600px' } }, [
    h('div', { class: 'panel-header' }, [h('span', { text: t('2회차 시작 — 승계 설정 (원본 슬롯 {n})', { n: sourceSlot }) }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'carry-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body', style: { bottom: '76px' } }, [
      h('div', { class: 'cm-info', text: t('1회차 클리어 데이터를 이어받아 2회차를 시작합니다. 레벨 처리 방식을 고르세요.') }),
      summary,
      h('div', { class: 'cm-info', style: { marginTop: '8px' }, text: t('레벨 처리') }),
      modeWrap,
      h('div', { class: 'cm-info', style: { marginTop: '8px' }, text: t('저장 슬롯 선택 — 1회차 클리어 슬롯은 덮어쓰지 않는 것을 권장합니다.') }),
      slotWrap
    ]),
    h('div', { class: 'settings-foot' }, [
      h('button', { class: 'btn btn-navy', style: { width: '170px' }, 'data-ui': 'carry-cancel', text: t('취소'), onclick: () => closeModal() }),
      startBtn
    ])
  ]);
  // v0.3.1(검수 피드백 1): 승계 설정 모달 — 중앙 정렬 + 진한 백드롭 레이어
  openModal(panel, { layerClass: 'carry-layer' });
}

function startNgPlusGame(targetSlot, sourceSlot, srcData, levelMode) {
  const ng = createNgPlusSave(srcData, { levelMode, sourceSlot });
  app.slotIndex = targetSlot;
  app.save = ng;
  app.dialogueLog = [];
  app.playTimeBase = 0;
  app.sessionStart = performance.now();
  writeSlot(targetSlot, ng);
  // 메타 기록
  const m = saveMeta();
  m.ngPlusUnlocked = true;
  m.ngPlusHistory = Array.isArray(m.ngPlusHistory) ? m.ngPlusHistory : [];
  m.ngPlusHistory.push({ at: new Date().toISOString(), sourceSlot, targetSlot, levelMode, count: ng.ngPlusCount });
  for (const e of ng.ngPlusState.endings) if (!m.endings.includes(e)) m.endings.push(e);
  writeMeta(m);
  $('#loading-tip').textContent = t('2회차 — 일곱 별의 서약을 준비하고 있어요…');
  app.showScreen('loading'); setLoadingProgress(0);
  let p = 0;
  const iv = setInterval(() => { p = Math.min(1, p + 0.08); setLoadingProgress(p); }, 46);
  setTimeout(async () => {
    clearInterval(iv); setLoadingProgress(1);
    await sleep(120);
    app.showScreen('title');
    app.runStage('P');
  }, 620);
}

function continueGame(slotIndex) {
  const data = loadSlot(slotIndex);
  if (!data) { toast(t('세이브를 불러올 수 없어요.'), 'warn'); return; }
  app.slotIndex = slotIndex;
  app.save = data;
  app.dialogueLog = [];
  app.sessionStart = performance.now();
  app.goWorldmap();
}

// ---------- 스테이지 진행 ----------
app.runStage = async function (stageId, opts = {}) {
  const stage = app.data.stages[stageId];
  if (!stage) return;
  const first = !(app.save.clearedStages || []).includes(stageId);
  let preScene = stage.pre;
  if (stage.preIf && app.save) {
    const f = stage.preIf.flag;
    const ok = f === 'recruited_ciel' ? (app.save.recruited || []).includes('ciel') : !!app.save.flags[f];
    if (ok && app.data.dialogues[stage.preIf.scene]) preScene = stage.preIf.scene;
  }
  if (first && preScene) {
    const end = await playDialogue(app, preScene);
    if (end && end.type === 'battle') { return app.startBattle(end.stage || stageId); }
    if (end && end.type === 'worldmap') return app.goWorldmap();
    if (end && end.type === 'ending') return app.showEnding();
    return app.goWorldmap();
  }
  return app.startBattle(stageId);
};

app.startBattle = async function (stageId) {
  if (app.currentBattleUI) { try { app.currentBattleUI.destroy(); } catch (e) { /* ignore */ } app.currentBattleUI = null; }
  const ui = new BattleUI(app, stageId);
  app.currentBattleUI = ui;
  try {
    await ui.start();
  } catch (e) {
    console.error('battle start failed', e);
    toast(t('전투를 시작하지 못했어요.'), 'warn');
    app.goWorldmap();
  }
};

app.goTitle = function () {
  if (app.save && app.slotIndex) { app.flushPlayTime(); writeSlot(app.slotIndex, app.save); }
  if (app.currentBattleUI) { try { app.currentBattleUI.destroy(); } catch (e) { /* ignore */ } app.currentBattleUI = null; }
  app.save = null; app.slotIndex = null;
  app.showScreen('title');
  audio.playBgm('title');
  applyI18n($('#screen-title'));
  refreshTitle();
};

app.goWorldmap = function () {
  if (app.currentBattleUI) { try { app.currentBattleUI.destroy(); } catch (e) { /* ignore */ } app.currentBattleUI = null; }
  if (!app.save) return app.goTitle();
  app.flushPlayTime();
  renderWorldmap(app);
};

app.goParty = function () {
  if (!app.save) return app.goTitle();
  renderParty(app);
};

// v0.3.0: 엔딩 분기 — dawn(1회차 4-5) / dusk(2회차 4-5 표준) / oath(2회차 H5 진 결승) / null(제1장 완료 예고)
app.showEnding = async function (code) {
  if (app.currentBattleUI) { try { app.currentBattleUI.destroy(); } catch (e) { /* ignore */ } app.currentBattleUI = null; }
  if (app.currentBattleUI) app.currentBattleUI = null;
  const endings = [];
  if (code === 'oath') endings.push('nv_ending_true_01', 'nv_ending_true_02', 'nv_ending_true_03', 'nv_ending_true_04', 'nv_ending_true_05', 'nv_ending_true_06', 'nv_ending_true_07', 'nv_ending_true_08');
  else if (code === 'dusk') endings.push('nv_ending_dusk');
  if (endings.length) {
    audio.playBgm('ending');
    app.endingsPlaying = true;
    for (const sid of endings) {
      if (!app.data.dialogues[sid]) continue;
      const end = await playDialogue(app, sid);
      if (end && end.type === 'ending') { /* noop */ }
    }
    app.endingsPlaying = false;
  }
  audio.playBgm('ending');
  app.showScreen('ending');
  app._endingCode = code;
  renderEnding();
};

function renderEnding() {
  const code = app._endingCode;
  const teaser = app.data.chapters.endingTeaser;
  const card = $('#ending-card');
  card.innerHTML = '';
  const meta = saveMeta();
  const save = app.save;
  if (code === 'oath') {
    card.classList.add('ending-true');
    card.appendChild(h('div', { class: 'ending-eyebrow', text: t('진 엔딩 「일곱 별의 서약」 — 2회차 완전 봉인') }));
    card.appendChild(h('div', { class: 'ending-title', text: t('일곱 별의 서약') }));
    const txt = h('div', { class: 'ending-text' });
    for (const line of [
      '일곱 인장이 별자리로 이어지며 황혼의 별 녹티스가 사라지고, 하늘언덕에 다시 새벽이 오른다.',
      '별의 왕 레오날드, 하늘언덕 기사단장 카르논, 설산의 봄 에른, 창공 기사단장 시엘.',
      '그리고 하늘언덕의 기사 아렌과 새 원장 리에나 — 모두가 해가 머무는 언덕으로 돌아왔다.'
    ]) txt.appendChild(h('p', { text: t(line) }));
    card.appendChild(txt);
  } else if (code === 'dusk') {
    card.appendChild(h('div', { class: 'ending-eyebrow', text: t('2회차 표준 엔딩 「남은 네 별」') }));
    card.appendChild(h('div', { class: 'ending-title', text: t('남은 네 별') }));
    const txt = h('div', { class: 'ending-text' });
    for (const line of [
      '황혼은 걷혔지만 하늘 한쪽에는 검은 별 한 점이 남아 있다.',
      '서리 별 · 바람 별 · 황금 별 · 하늘의 별 — 남은 네 별이 사도의 손에 있다.',
      '숨은 별이 열렸다. 일곱 인장을 모아 진 결전으로 향하라.'
    ]) txt.appendChild(h('p', { text: t(line) }));
    card.appendChild(txt);
  } else if (code === 'dawn') {
    card.appendChild(h('div', { class: 'ending-eyebrow', text: t('1회차 엔딩 「해가 머무는 언덕」') }));
    card.appendChild(h('div', { class: 'ending-title', text: t('해가 머무는 언덕') }));
    const txt = h('div', { class: 'ending-text' });
    for (const line of teaser.lines) txt.appendChild(h('p', { text: t(line) }));
    card.appendChild(txt);
  } else {
    card.appendChild(h('div', { class: 'ending-eyebrow', text: t('제1장 「햇살 드는 초원」 완료') }));
    card.appendChild(h('div', { class: 'ending-title', text: t('다음 이야기 — {ch} 「{title}」', { ch: t(teaser.chapter), title: t(teaser.title) }) }));
    const txt = h('div', { class: 'ending-text' });
    for (const line of teaser.lines) txt.appendChild(h('p', { text: t(line) }));
    card.appendChild(txt);
  }
  // 엔딩 갤러리 (dawn / dusk / oath)
  const unlocked = new Set(meta.endings || []);
  if (save && save.ngPlusState) for (const e of save.ngPlusState.endings || []) unlocked.add(e);
  const all4 = !!(save && ['karnon', 'leonard', 'ern', 'ciel'].every(c => (save.recruited || []).includes(c)));
  const gallery = h('div', { class: 'ending-gallery', 'data-ui': 'ending-gallery' });
  const defs = [
    { code: 'dawn', name: t('해가 머무는 언덕'), sub: t('1회차') },
    { code: 'dusk', name: t('남은 네 별'), sub: t('2회차 표준') },
    { code: 'oath', name: t('일곱 별의 서약'), sub: t('진 엔딩') }
  ];
  for (const d of defs) {
    const has = unlocked.has(d.code);
    const cardEl = h('div', { class: 'ending-badge-card' + (has ? '' : ' locked'), 'data-ui': 'ending-badge-' + d.code }, [
      h('div', { class: 'eb-code', text: d.code.toUpperCase() }),
      h('div', { class: 'eb-name', text: has ? d.name : t('???') }),
      h('div', { class: 'eb-tag', text: has ? d.sub : t('잠금') })
    ]);
    if (d.code === 'oath' && has && all4) cardEl.appendChild(h('div', { class: 'eb-tag', 'data-ui': 'ending-oath-full', text: t('4인 완전') }));
    gallery.appendChild(cardEl);
  }
  card.appendChild(gallery);

  const acts = h('div', { class: 'ending-actions' }, [
    h('button', { class: 'btn btn-gold', style: { width: '260px' }, 'data-ui': 'ending-worldmap', 'data-interactive': '1', text: t('월드맵으로'), onclick: () => { audio.sfx('ui_ok'); app.goWorldmap(); } })
  ]);
  card.appendChild(acts);
}

// ---------- 뒤로가기 ----------
app.handleBack = function () {
  if (modalCount() > 0) { closeTopModal(); return true; }
  const dc = getDialogueController();
  if (dc) { dc.back(); return true; }
  if (app.screen === 'battle' && app.currentBattleUI) {
    // v0.2.8: 뒤로가기·ESC — 대상 선택 닫기 → 이동 취소(행동 확정 전) → 그 외에는 기존대로 일시정지
    if (app.currentBattleUI.handleBack && app.currentBattleUI.handleBack()) return true;
    app.currentBattleUI.openPause();
    return true;
  }
  if (app.screen === 'party') { app.goWorldmap(); return true; }
  if (app.screen === 'worldmap') { app.goTitle(); return true; }
  if (app.screen === 'ending') { app.goWorldmap(); return true; }
  if (app.screen === 'title') {
    const panel = h('div', { class: 'panel', 'data-ui': 'exit-panel', 'data-anchor': 'C', style: { width: '520px', height: '250px', left: '50%', top: '50%', transform: 'translate(-50%,-50%)' } }, [
      h('div', { class: 'panel-header' }, [h('span', { text: t('게임 종료') })]),
      h('div', { class: 'modal-body', style: { bottom: '84px', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, [h('div', { class: 'cm-info', text: t('게임을 종료할까요?') })]),
      h('div', { class: 'settings-foot' }, [
        h('button', { class: 'btn btn-navy', style: { width: '160px' }, text: t('취소'), onclick: () => closeModal() }),
        h('button', { class: 'btn btn-gold', style: { width: '160px' }, 'data-ui': 'exit-ok', 'data-interactive': '1', text: t('종료'), onclick: () => { closeModal(); exitApp(); } })
      ])
    ]);
    openModal(panel);
    return true;
  }
  return false;
};

// ---------- v2.6: 전용 전체화면 스플래시 ----------
// 부팅 동안 #app-splash(키아트)를 최소 APP_SPLASH_MIN_MS 이상 보여 주고, 타이틀 준비가 끝나면
// 페이드 아웃한다. 로딩이 늦어도 APP_SPLASH_MAX_MS 안에 반드시 걷힌다(로딩 바 화면으로 자연 전환).
const APP_SPLASH_MIN_MS = 1150;
const APP_SPLASH_MAX_MS = 3400;
const appSplashT0 = performance.now();
let appSplashHidden = false;

function initAppSplash() {
  const el = $('#app-splash');
  const img = $('#app-splash-img');
  if (!el) return;
  if (img && !img.getAttribute('src')) img.src = assetUrl('assets/splash.webp');
  document.body.classList.add('splash-on');
  setTimeout(hideAppSplash, APP_SPLASH_MAX_MS);
}

function hideAppSplash() {
  if (appSplashHidden) return;
  appSplashHidden = true;
  const el = $('#app-splash');
  if (!el) return;
  const wait = Math.max(0, APP_SPLASH_MIN_MS - (performance.now() - appSplashT0));
  setTimeout(() => {
    el.classList.add('hiding');
    setTimeout(() => { el.classList.add('gone'); document.body.classList.remove('splash-on'); }, 480);
  }, wait);
}

// ---------- 부트 ----------
async function boot() {
  layout();
  initAppSplash();
  scheduleRelayout();
  await initStorage();
  app.settings = loadSettings();
  setLang(app.settings.lang);
  app.applyTextSizeVar();
  applyI18n();
  audio.setSettings({ bgm: app.settings.bgm, sfx: app.settings.sfx, master: app.settings.master });
  app.onSettingsChanged = (s) => {
    if (app.currentScene && app.currentScene.setQuality) app.currentScene.setQuality(s.fxQuality);
    setScreenAwake(s.keepAwake && app.screen === 'battle');
  };
  initNative(app);
  bindTitle();
  bindWorldmap(app);
  bindParty(app);

  // 첫 사용자 입력에서 AudioContext unlock
  const unlock = () => { audio.unlock(); };
  window.addEventListener('pointerdown', unlock, { once: false });
  window.addEventListener('keydown', unlock, { once: false });

  app.showScreen('loading');
  await preload(setLoadingProgress);
  await sleep(280);
  app.showScreen('title');
  audio.playBgm('title');
  refreshTitle();
  hideAppSplash();
}

boot().catch((e) => {
  console.error('boot failed', e);
  hideAppSplash();
  const tip = $('#loading-tip');
  if (tip) tip.textContent = '초기화 중 오류가 발생했어요: ' + (e && e.message ? e.message : e);
});
