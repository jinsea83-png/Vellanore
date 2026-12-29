// 《벨라노어 연대기 (VELLANOR)》 — 진입점
import DATA from './data_bundle.js';
import { $, $$, h, assetUrl, clamp, sleep, formatPlayTime, formatDate, ELEMENTS, escapeHtml, clientToLogical } from './util.js';
import { initStorage, loadSettings, saveSettings, listSlots, loadSlot, writeSlot, deleteSlot, newSave, getItem, setItem, TEXT_SIZE_MULT } from './save.js';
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
  for (const ch of ['arren', 'riena', 'nia', 'sera', 'ael', 'elder', 'karnon']) {
    for (const em of ['normal', 'happy', 'surprised', 'angry', 'sad', 'resolve', 'flustered']) list.push(`assets/portraits/${ch}_${em}.webp`);
  }
  for (const u of ['u_arren', 'u_riena', 'u_sera', 'u_nia', 'u_ael', 'u_goblin', 'u_scout', 'u_archer_enemy', 'u_bandit', 'u_wolf', 'u_bandit_boss', 'u_darkknight', 'u_shaman', 'u_karnon', 'u_harpy']) list.push(`assets/units/${u}.webp`);
  for (const p of ['prop_tree', 'prop_tree2', 'prop_house', 'prop_warehouse', 'prop_cart', 'prop_bush', 'prop_rock']) list.push(`assets/props/${p}.webp`);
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
    const card = h('div', { class: 'slot-card' + (app.slotIndex === s.index ? ' selected' : ''), 'data-ui': 'slot-' + s.index, 'data-anchor': 'C' }, [
      h('div', { class: 'slot-no', text: t('슬롯 {n}', { n: s.index }) }),
      h('div', { class: 'slot-info', html: sum ? `
        <div><b>${escapeHtml(sum.name)}</b> · ${escapeHtml(sum.difficulty)}</div>
        <div>${escapeHtml(sum.stage)}</div>
        <div>${t('주인공 Lv {lv} · 클리어 {c}/4', { lv: sum.level, c: sum.cleared })}</div>
        <div class="muted">${t('플레이 {time}', { time: sum.playTime })}</div>
        <div class="muted">${sum.savedAt}</div>
      ` : (s.corrupt ? `<div class="muted">${t('손상된 세이브')}</div>` : `<div class="muted">${t('빈 슬롯')}</div><div class="muted">${t('새 게임을 시작할 수 있어요.')}</div>`) })
    ]);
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
  if (first && stage.pre) {
    const end = await playDialogue(app, stage.pre);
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

app.showEnding = function () {
  if (app.currentBattleUI) { try { app.currentBattleUI.destroy(); } catch (e) { /* ignore */ } app.currentBattleUI = null; }
  audio.playBgm('ending');
  app.showScreen('ending');
  renderEnding();
};

function renderEnding() {
  const teaser = app.data.chapters.endingTeaser;
  const card = $('#ending-card');
  card.innerHTML = '';
  card.appendChild(h('div', { class: 'ending-eyebrow', text: t('제1장 「햇살 드는 초원」 완료') }));
  card.appendChild(h('div', { class: 'ending-title', text: t('다음 이야기 — {ch} 「{title}」', { ch: t(teaser.chapter), title: t(teaser.title) }) }));
  const txt = h('div', { class: 'ending-text' });
  for (const line of teaser.lines) txt.appendChild(h('p', { text: line }));
  card.appendChild(txt);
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
