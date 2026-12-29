// 월드맵 · 스테이지 선택 — 제1장~제4장 노드(제1장 개방 · 진행 중 한글 배지) · 상단 골드만 표시
import { $, h, assetUrl, ELEMENTS } from '../util.js';
import { t, applyI18n } from '../i18n.js';

// v2.5: stageId 초기값 null — 첫 진입 시 '개방 & 미클리어 첫 스테이지'로 기본 선택(기존에는 'P'가 늘 개방이라 P에 머물렀다)
const state = { chapterId: '1', stageId: null, revealStageId: null };

export function renderWorldmap(app) {
  const save = app.save;
  const chapters = app.data.chapters.chapters;
  const stages = app.data.stages;
  app.showScreen('worldmap');
  app.audio.playBgm('journey'); // v2.2: 월드맵 = journey (마을·대화·월드맵 공통)
  applyI18n($('#screen-worldmap'));

  // 기본 선택: 마지막으로 클리어하지 않은 개방 스테이지
  const allStages = chapters[0].stages;
  const firstOpen = allStages.find(s => save.unlockedStages.includes(s) && !save.clearedStages.includes(s)) || allStages.find(s => save.unlockedStages.includes(s)) || 'P';
  if (!state.stageId || !save.unlockedStages.includes(state.stageId)) state.stageId = firstOpen;
  if (!chapters.find(c => c.id === state.chapterId)) state.chapterId = '1';

  $('#wm-gold-value').textContent = (save.inventory.gold || 0).toLocaleString('ko-KR');

  // 노드
  const nodesEl = $('#wm-nodes');
  nodesEl.innerHTML = '';
  for (const ch of chapters) {
    const unlocked = ch.id === '1';
    const size = ch.node.size;
    const btn = h('button', {
      class: 'wm-node' + (unlocked ? '' : ' locked') + (state.chapterId === ch.id ? ' selected' : ''),
      'data-ui': 'wm-node-' + ch.id, 'data-anchor': 'C', 'data-interactive': '1',
      style: { left: (ch.node.x - size / 2) + 'px', top: (ch.node.y - size / 2) + 'px', width: size + 'px', height: size + 'px', fontSize: (unlocked ? 27 : 19) + 'px' },
      text: t(ch.label)
    });
    if (unlocked) {
      const clearedCount = ch.stages.filter(s => save.clearedStages.includes(s)).length;
      if (clearedCount < ch.stages.length) btn.appendChild(h('span', { class: 'node-badge', text: t('진행 중') }));
      btn.appendChild(h('span', { class: 'node-stars', text: `★ ${clearedCount}/${ch.stages.length}` }));
    } else {
      btn.appendChild(h('span', { class: 'node-lock', text: '🔒' }));
    }
    btn.addEventListener('click', () => { state.chapterId = ch.id; if (ch.id === '1') selectDefaultStage(app); app.audio.sfx('select'); renderWorldmap(app); });
    nodesEl.appendChild(btn);
  }

  renderCard(app);

  // v2.5: 스테이지 클리어 직후 복귀 — 다음 스테이지 버튼으로 포커스·강조를 1회 이동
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

// v2.5: 스테이지 클리어 후 월드맵 복귀 시 커서(선택)를 "다음에 깰 스테이지"로 자동 이동.
// 방금 깬 스테이지가 아니라 (1) 그 다음 순서부터 개방·미클리어 스테이지, (2) 없으면 앞쪽에 남은 개방·미클리어,
// (3) 모두 클리어했으면 방금 깬 스테이지(마지막 노드)에 머문다.
export function focusNextStageAfterClear(app, clearedStageId) {
  const save = app.save;
  const stages = app.data.chapters.chapters[0].stages;
  const isOpen = (s) => save.unlockedStages.includes(s);
  const isCleared = (s) => save.clearedStages.includes(s);
  let target = null;
  const ci = stages.indexOf(clearedStageId);
  for (let i = Math.max(0, ci + 1); i < stages.length; i++) {
    if (isOpen(stages[i]) && !isCleared(stages[i])) { target = stages[i]; break; }
  }
  if (!target) target = stages.find(s => isOpen(s) && !isCleared(s)) || null;
  if (!target) target = stages.includes(clearedStageId) ? clearedStageId : (stages[stages.length - 1] || 'P');
  state.chapterId = '1';
  state.stageId = target;
  state.revealStageId = target;
  return target;
}

function selectDefaultStage(app) {
  const save = app.save;
  const stages = app.data.chapters.chapters[0].stages;
  const firstOpen = stages.find(s => save.unlockedStages.includes(s) && !save.clearedStages.includes(s)) || stages.find(s => save.unlockedStages.includes(s)) || 'P';
  state.stageId = firstOpen;
}

function renderCard(app) {
  const save = app.save;
  const card = $('#wm-card');
  card.innerHTML = '';
  const ch = app.data.chapters.chapters.find(c => c.id === state.chapterId);
  const unlocked = ch.id === '1';
  card.appendChild(h('div', { class: 'panel-header' }, [h('span', { text: t(ch.title) })]));
  card.appendChild(h('img', { class: 'wm-thumb', src: assetUrl(ch.thumbnail), alt: '' }));

  let clearedCount = 0;
  if (unlocked) clearedCount = ch.stages.filter(s => save.clearedStages.includes(s)).length;
  const starN = ch.stages.length >= 4 ? Math.min(3, Math.round(clearedCount / ch.stages.length * 3)) : Math.min(3, clearedCount);
  card.appendChild(h('div', { class: 'wm-stars', text: '★'.repeat(starN) + '☆'.repeat(3 - starN) }));

  const stageDef = unlocked ? app.data.stages[state.stageId] : null;
  const attrRow = h('div', { class: 'wm-attrs' }, ch.attributes.map(a => {
    const el = ELEMENTS[a] || ELEMENTS.fire;
    return h('span', { class: 'attr-dot', style: { background: `linear-gradient(180deg, ${el.color}, ${el.core})` }, text: el.glyph });
  }));
  card.appendChild(h('div', { class: 'wm-rows' }, [
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('권장 Lv') }), h('span', { class: 'v', text: ch.recLevel })]),
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('속성') }), attrRow]),
    h('div', { class: 'wm-row' }, [h('span', { class: 'k', text: t('승리 조건') }), h('span', { class: 'v', text: stageDef ? t(stageDef.win.text) : t(ch.winText) })])
  ]));

  if (!unlocked) {
    card.appendChild(h('div', { class: 'wm-locked-overlay' }, [
      h('div', { class: 'lk-title', text: t('준비 중') }),
      h('div', { class: 'lk-desc', text: t(ch.desc) }),
      h('div', { class: 'lk-desc', text: t('다음 이야기는 3단계에서 개방됩니다.') })
    ]));
    const btn = h('button', { class: 'btn btn-gold wm-launch disabled', 'data-ui': 'wm-launch', 'data-anchor': 'BC', 'data-interactive': '1', text: t('출격') });
    card.appendChild(btn);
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
  card.appendChild(list);

  const launch = h('button', { class: 'btn btn-gold wm-launch', 'data-ui': 'wm-launch', 'data-anchor': 'BC', 'data-interactive': '1', text: t('출격') });
  launch.addEventListener('click', () => {
    app.audio.sfx('ui_ok');
    app.runStage(state.stageId);
  });
  card.appendChild(launch);
}

export function bindWorldmap(app) {
  $('#wm-back').addEventListener('click', () => { app.audio.sfx('ui_cancel'); app.goTitle(); });
  $('#wm-party').addEventListener('click', () => { app.audio.sfx('ui_ok'); app.goParty(); });
}

export function getWorldmapSelection() { return { ...state }; }
