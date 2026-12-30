// 월드맵 · 스테이지 선택 — 제1장~제4장 + 숨은 별(2회차 NG+) · 2회차 배지 · 상단 골드
import { $, h, assetUrl, ELEMENTS } from '../util.js';
import { t, applyI18n } from '../i18n.js';
import { refreshUnlocks } from '../save.js';

const state = { chapterId: '1', stageId: null, revealStageId: null };

function chapterUnlocked(save, ch) {
  if (ch.id === '1') return true;
  if (ch.id === 'hidden') return !!(save.ngPlusState && save.ngPlusState.hiddenStages && save.ngPlusState.hiddenStages.unlocked);
  return (ch.stages || []).some(s => save.unlockedStages.includes(s));
}

function allOrderedStages(chapters) {
  const out = [];
  for (const ch of chapters) out.push(...(ch.stages || []));
  return out;
}

export function renderWorldmap(app) {
  const save = app.save;
  // 해금 규칙을 항상 최신 세이브 기준으로 재계산(2회차 · 숨은 별)
  refreshUnlocks(save, app.data);
  const chapters = app.data.chapters.chapters;
  app.showScreen('worldmap');
  app.audio.playBgm('journey');
  applyI18n($('#screen-worldmap'));

  // 2회차 배지
  const badge = $('#wm-ngplus');
  if (badge) {
    badge.hidden = !save.ngPlus;
    if (save.ngPlus) {
      const medal = (save.ngPlusState && save.ngPlusState.medalCount) || 0;
      const mEl = $('#wm-ngplus-medal');
      if (mEl) mEl.textContent = t('메달 ×{n}', { n: medal });
    }
  }

  const allStages = allOrderedStages(chapters);
  const firstOpen = allStages.find(s => save.unlockedStages.includes(s) && !save.clearedStages.includes(s)) || allStages.find(s => save.unlockedStages.includes(s)) || 'P';
  if (!state.stageId || !save.unlockedStages.includes(state.stageId)) state.stageId = firstOpen;
  // 선택된 스테이지가 속한 장과 노드를 맞춘다
  const chOfStage = chapters.find(c => (c.stages || []).includes(state.stageId));
  if (chOfStage && chapterUnlocked(save, chOfStage)) state.chapterId = chOfStage.id;
  if (!chapters.find(c => c.id === state.chapterId)) state.chapterId = '1';

  $('#wm-gold-value').textContent = (save.inventory.gold || 0).toLocaleString('ko-KR');

  // 노드
  const nodesEl = $('#wm-nodes');
  nodesEl.innerHTML = '';
  for (const ch of chapters) {
    const unlocked = chapterUnlocked(save, ch);
    const size = ch.node.size;
    const isHidden = ch.id === 'hidden';
    const btn = h('button', {
      class: 'wm-node' + (unlocked ? '' : ' locked') + (isHidden ? ' wm-node-hidden' : '') + (state.chapterId === ch.id ? ' selected' : ''),
      'data-ui': 'wm-node-' + ch.id, 'data-anchor': 'C', 'data-interactive': '1',
      style: { left: (ch.node.x - size / 2) + 'px', top: (ch.node.y - size / 2) + 'px', width: size + 'px', height: size + 'px', fontSize: (unlocked ? (isHidden ? 22 : 27) : 19) + 'px' },
      text: t(ch.label)
    });
    if (unlocked) {
      const clearedCount = ch.stages.filter(s => save.clearedStages.includes(s)).length;
      if (clearedCount < ch.stages.length) btn.appendChild(h('span', { class: 'node-badge', text: t('진행 중') }));
      btn.appendChild(h('span', { class: 'node-stars', text: `★ ${clearedCount}/${ch.stages.length}` }));
    } else {
      btn.appendChild(h('span', { class: 'node-lock', text: '🔒' }));
    }
    btn.addEventListener('click', () => {
      state.chapterId = ch.id;
      if (chapterUnlocked(save, ch)) selectDefaultStage(app, ch);
      app.audio.sfx('select');
      renderWorldmap(app);
    });
    nodesEl.appendChild(btn);
  }

  renderCard(app);

  if (state.revealStageId) {
    const target = state.revealStageId;
    state.revealStageId = null;
    const card = $('#wm-card');
    const el = card.querySelector(`[data-ui="wm-stage-${target}"]`) || card.querySelector('[data-ui="wm-launch"]');
    if (el) {
      el.classList.add('focus-next');
      try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* ignore */ } }
      setTimeout(() => { try { el.classList.remove('focus-next'); } catch (e) { /* ignore */ } }, 1700);
    }
  }
}

// v2.5: 스테이지 클리어 후 월드맵 복귀 시 커서(선택)를 "다음에 깰 스테이지"로 자동 이동 (숨은 별 포함 전체 순서)
export function focusNextStageAfterClear(app, clearedStageId) {
  const save = app.save;
  refreshUnlocks(save, app.data);
  const chapters = app.data.chapters.chapters;
  const stages = allOrderedStages(chapters);
  const isOpen = (s) => save.unlockedStages.includes(s);
  const isCleared = (s) => save.clearedStages.includes(s);
  let target = null;
  const ci = stages.indexOf(clearedStageId);
  for (let i = Math.max(0, ci + 1); i < stages.length; i++) {
    if (isOpen(stages[i]) && !isCleared(stages[i])) { target = stages[i]; break; }
  }
  if (!target) target = stages.find(s => isOpen(s) && !isCleared(s)) || null;
  if (!target) target = stages.includes(clearedStageId) ? clearedStageId : (stages[stages.length - 1] || 'P');
  const ch = chapters.find(c => (c.stages || []).includes(target));
  state.chapterId = ch ? ch.id : '1';
  state.stageId = target;
  state.revealStageId = target;
  return target;
}

function selectDefaultStage(app, ch) {
  const save = app.save;
  const list = (ch && ch.stages) || app.data.chapters.chapters[0].stages;
  const firstOpen = list.find(s => save.unlockedStages.includes(s) && !save.clearedStages.includes(s)) || list.find(s => save.unlockedStages.includes(s)) || 'P';
  state.stageId = firstOpen;
}

// v0.3.3: 장 제목이 길어도(특히 en/ja) 헤더 한 줄 안에 들어오도록 글씨 크기를 단계적으로 줄인다(최소 14px).
// 실제 레이아웃 폭을 재어 조정하므로 번역 길이와 무관하게 모든 국어에서 오버플로 0.
function fitHeaderText(headEl, text) {
  const span = headEl.querySelector('span');
  if (!span) return;
  const sizes = [21, 19, 17, 15.5, 14];
  for (const size of sizes) {
    headEl.style.fontSize = size + 'px';
    if (span.scrollWidth <= headEl.clientWidth - 16) return;
  }
  // 최소 크기에서도 넘치면(주로 긴 영문 장 제목) 두 줄 허용 — 잘림 없이 헤더 안에 담는다.
  headEl.classList.add('wrap');
  headEl.style.fontSize = '13px';
}

function renderCard(app) {
  const save = app.save;
  const card = $('#wm-card');
  card.innerHTML = '';
  const ch = app.data.chapters.chapters.find(c => c.id === state.chapterId);
  const unlocked = chapterUnlocked(save, ch);
  // v0.3.3: 헤더(고정) · 본문(스크롤) · 하단 출격 버튼(고정) 3단 flex 구조 — 스테이지가 많아도 버튼이 내용을 가리지 않는다.
  const body = h('div', { class: 'wm-card-body', 'data-ui': 'wm-card-body' });
  const foot = h('div', { class: 'wm-card-foot', 'data-ui': 'wm-card-foot' });
  const head = h('div', { class: 'panel-header' }, [h('span', { text: t(ch.title) })]);
  card.appendChild(head);
  fitHeaderText(head, t(ch.title));
  card.appendChild(body);
  card.appendChild(foot);
  body.appendChild(h('img', { class: 'wm-thumb', src: assetUrl(ch.thumbnail), alt: '' }));

  let clearedCount = 0;
  if (unlocked) clearedCount = ch.stages.filter(s => save.clearedStages.includes(s)).length;
  const starN = ch.stages.length >= 4 ? Math.min(3, Math.round(clearedCount / ch.stages.length * 3)) : Math.min(3, clearedCount);
  body.appendChild(h('div', { class: 'wm-stars', text: '★'.repeat(starN) + '☆'.repeat(3 - starN) }));

  const stageDef = unlocked ? app.data.stages[state.stageId] : null;
  const attrRow = h('div', { class: 'wm-attrs' }, ch.attributes.map(a => {
    const el = ELEMENTS[a] || ELEMENTS.fire;
    return h('span', { class: 'attr-dot', style: { background: `linear-gradient(180deg, ${el.color}, ${el.core})` }, text: el.glyph });
  }));
  body.appendChild(h('div', { class: 'wm-rows' }, [
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('권장 Lv') }), h('span', { class: 'v', text: ch.recLevel })]),
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('속성') }), attrRow]),
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('승리 조건') }), h('span', { class: 'v', text: stageDef ? t(stageDef.win.text) : t(ch.winText) })])
  ]));

  if (!unlocked) {
    const hidden = ch.id === 'hidden';
    body.appendChild(h('div', { class: 'wm-locked-overlay' }, [
      h('div', { class: 'lk-title', text: t(hidden ? '숨은 별' : '잠금') }),
      h('div', { class: 'lk-desc', text: t(ch.desc) }),
      h('div', { class: 'lk-desc', text: t(hidden ? '4-4에서 공작의 진의를 밝히고 4-5를 클리어하면 숨은 별이 열립니다.' : '앞 장의 스테이지를 클리어하면 개방됩니다.') })
    ]));
    const btn = h('button', { class: 'btn btn-gold wm-launch disabled', 'data-ui': 'wm-launch', 'data-anchor': 'BC', 'data-interactive': '1', text: t('출격') });
    foot.appendChild(btn);
    return;
  }

  // 스테이지 목록
  const list = h('div', { class: 'wm-stages' });
  for (const sid of ch.stages) {
    const st = app.data.stages[sid];
    const open = save.unlockedStages.includes(sid);
    const cleared = save.clearedStages.includes(sid);
    const label = `${st.code === '프롤로그' ? t('프롤로그') : st.code} · ${t(st.title)}`;
    const b = h('button', {
      class: 'wm-stage-btn' + (state.stageId === sid ? ' on' : '') + (open ? '' : ' locked'),
      'data-ui': 'wm-stage-' + sid, 'data-interactive': '1'
    }, [
      h('span', { class: 'st-name', text: label }),
      h('span', { class: 'st-mark', text: open ? (cleared ? '★' : '') : '🔒' })
    ]);
    b.addEventListener('click', () => {
      if (!open) { app.audio.sfx('error'); app.toast(t('앞 스테이지를 먼저 클리어하세요.')); return; }
      state.stageId = sid; app.audio.sfx('select'); renderCard(app);
    });
    list.appendChild(b);
  }
  body.appendChild(list);

  // 요구 동료 안내 (H3 — 레오날드)
  if (stageDef && stageDef.requireCompanion) {
    const needId = stageDef.requireCompanion;
    const has = (save.recruited || []).includes(needId);
    const nm = t(app.data.classes.characters[needId] ? app.data.classes.characters[needId].name : needId);
    body.appendChild(h('div', { class: 'wm-row wm-require-row', style: { marginTop: '4px' }, 'data-ui': 'wm-require' }, [
      h('span', { class: 'k', text: t('입장 조건') }),
      h('span', { class: 'v', text: has ? t('{name} 동행 중', { name: nm }) : t('{name} 필요 — 3-5 비밀 수로 분기에서 합류', { name: nm }) })
    ]));
  }

  const launch = h('button', { class: 'btn btn-gold wm-launch', 'data-ui': 'wm-launch', 'data-anchor': 'BC', 'data-interactive': '1', text: t('출격') });
  launch.addEventListener('click', () => {
    const st = app.data.stages[state.stageId];
    if (st && st.requireCompanion && !(save.recruited || []).includes(st.requireCompanion)) {
      app.audio.sfx('error');
      app.toast(t('이 스테이지는 레오날드와 함께라야 입장할 수 있습니다.'), 'warn');
      return;
    }
    app.audio.sfx('ui_ok');
    app.runStage(state.stageId);
  });
  foot.appendChild(launch);
}

export function bindWorldmap(app) {
  $('#wm-back').addEventListener('click', () => { app.audio.sfx('ui_cancel'); app.goTitle(); });
  $('#wm-party').addEventListener('click', () => { app.audio.sfx('ui_ok'); app.goParty(); });
}

export function getWorldmapSelection() { return { ...state }; }
