// 월드맵 · 스테이지 선택 — 제1장~제4장 노드(제1장 개방 · 진행 중 한글 배지) · 상단 골드만 표시
import { $, h, assetUrl, ELEMENTS } from '../util.js';
import { t, applyI18n } from '../i18n.js';

const state = { chapterId: '1', stageId: 'P' };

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
