// 동료/편성 · 전직 · 장비 슬롯 화면 — 시안 04 레이아웃 (v0.3.0: 최대 14인 6+6+2 페이지 · 비행 배지 · 2회차 배지)
import { $, h, assetUrl, escapeHtml } from '../util.js';
import { openModal, closeModal, toast } from './modal.js';
import { t, applyI18n, getLang } from '../i18n.js';
import {
  computeStats, className, displayName, classOf, equipCandidates, canEquip, nextMoveUp, characterOf, skillsAtLevel
} from '../unit.js';

let selectedId = 'arren';
let page = 0;
const PAGE_SIZE = 6;

const SLOT_GLYPH = { weapon: '‡', armor: '⛨', accessory: '◈', crest: '✦' };
const LOCKED_CARDS = [
  { slot: '도적', cls: '제2장 합류', glyph: '匕' },
  { slot: '창기사', cls: '제2장 합류', glyph: '矛' }
];
const STAT_LABEL = { hp: 'HP', mp: 'MP', atk: '공격', def: '방어', agi: '민첩', fireResist: '불저', lightBonus: '빛', grassDef: '초원', goldBonus: '금화' };
const FAMILY_COLOR = { 전사: '#B3392E', 성직자: '#C9962E', 마법사: '#3B4E9A', 궁수: '#2E7D3F', '창공 기사': '#1E8A8A', '왕세자': '#C9962E', '잿빛 기사': '#B0472E', '서리 기사': '#3F8FC0', '그리폰 기사': '#2E9E7A' };

function slotLabel(slot) {
  return t({ weapon: '무기', armor: '방어구', accessory: '장신구', crest: '문장' }[slot] || slot);
}

function classNeedLevel(save) {
  return (save.ngPlus && save.ngPlusState && (save.ngPlusState.medalCount || 0) >= 1) ? 8 : 10;
}

// v0.3.2: zh-TW 전용 보조 라벨(기존 ko·en·ja 표기는 그대로 유지)
const STAT_LABEL_TW = { fireBonus: '불꽃', waterBonus: '물결', windBonus: '바람결' };

function statLabel(k) {
  const raw = STAT_LABEL[k];
  const tw = STAT_LABEL_TW[k];
  if (getLang() === 'zh-TW') return t(raw || tw || k);
  if (raw) return (raw.length <= 3 && /[a-z]/.test(k)) ? raw : t(raw);
  return k;
}

function modText(it, sep = ' ') {
  return Object.entries(it.mods).map(([k, v]) => `${statLabel(k)}${v > 0 ? '+' : ''}${['fireResist', 'lightBonus', 'grassDef', 'goldBonus', 'fireBonus', 'waterBonus', 'windBonus'].includes(k) ? Math.round(v * 100) + '%' : v}`).join(sep);
}

export function renderParty(app) {
  const save = app.save;
  app.showScreen('party');
  app.audio.playBgm('journey');
  applyI18n($('#screen-party'));
  if (!save.party[selectedId]) selectedId = save.order[0];
  const ngb = $('#party-ngplus');
  if (ngb) ngb.hidden = !save.ngPlus;

  renderCards(app);
  renderCenter(app);
  renderRight(app);
}

function renderCards(app) {
  const save = app.save;
  const wrap = $('#party-cards');
  wrap.innerHTML = '';
  const total = save.order.length;
  const pages = Math.max(1, Math.ceil(Math.max(6, total) / PAGE_SIZE));
  if (page >= pages) page = pages - 1;
  if (page < 0) page = 0;
  const start = page * PAGE_SIZE;
  const cards = [];
  for (let i = start; i < Math.min(total, start + PAGE_SIZE); i++) cards.push({ id: save.order[i] });
  // 1회차(동료 5명 이하)에는 기존처럼 빈 자리를 잠금 카드로 채운다
  if (total <= 5 && page === 0) {
    let li = 0;
    while (cards.length < 6) cards.push({ locked: LOCKED_CARDS[li++ % LOCKED_CARDS.length] });
  }

  for (const c of cards) {
    if (c.locked) {
      const l = c.locked;
      wrap.appendChild(h('div', { class: 'party-card locked', 'data-ui': 'party-card-lock-' + l.slot, 'data-anchor': 'ML' }, [
        h('span', { class: 'emblem', style: { background: 'linear-gradient(180deg,#6E7A8E,#3C4658)' }, text: '?' }),
        h('div', { class: 'pinfo' }, [h('div', { class: 'pname', text: t(l.slot) }), h('div', { class: 'pcls', text: t(l.cls) })])
      ]));
      continue;
    }
    const m = save.party[c.id];
    const ch = characterOf(m);
    const st = computeStats(save, m);
    const isSortie = save.sortie.includes(c.id);
    const fam = classOf(m).base.family;
    const famT = t(fam);
    const elColor = FAMILY_COLOR[fam] || '#2B4474';
    const card = h('button', {
      class: 'party-card' + (c.id === selectedId ? ' on' : ''),
      'data-ui': 'party-card-' + c.id, 'data-anchor': 'ML', 'data-interactive': '1'
    }, [
      h('span', { class: 'emblem', style: { background: `linear-gradient(180deg, ${elColor}, #1a2b4d)` }, text: famT.slice(0, 1) }),
      h('span', { class: 'face' }, [h('img', { src: assetUrl(`assets/portraits/${ch.portrait}_normal.webp`), alt: '' })]),
      h('div', { class: 'pinfo' }, [
        h('div', { class: 'pname', text: m.id === 'arren' ? displayName(save, m) : t(displayName(save, m)) }),
        h('div', { class: 'pcls', text: `${t(className(m))} · Lv ${m.level}` })
      ]),
      h('span', { class: 'sortie-tag', 'data-ui': 'sortie-tag-' + c.id, text: isSortie ? t('출격') : t('대기') }),
      ...(st.moveType === 'flying' ? [h('span', { class: 'party-fly-badge', 'data-ui': 'party-fly-' + c.id, text: t('비행') })] : [])
    ]);
    card.addEventListener('click', (e) => {
      const tag = e.target.closest('.sortie-tag');
      if (tag) {
        e.stopPropagation();
        toggleSortie(app, c.id);
        return;
      }
      selectedId = c.id; app.audio.sfx('select'); renderParty(app);
    });
    wrap.appendChild(card);
  }

  // 페이지 탭 (2회차 6+6+2)
  const pager = $('#party-pager');
  if (pager) {
    pager.innerHTML = '';
    if (pages <= 1) pager.hidden = true;
    else {
      pager.hidden = false;
      for (let p = 0; p < pages; p++) {
        const b = h('button', { class: p === page ? 'on' : '', 'data-ui': 'party-page-' + p, 'data-interactive': '1', text: String(p + 1) });
        b.addEventListener('click', () => { page = p; app.audio.sfx('select'); renderParty(app); });
        pager.appendChild(b);
      }
    }
  }
}

export function toggleSortie(app, id) {
  const save = app.save;
  const i = save.sortie.indexOf(id);
  if (i >= 0) {
    if (save.sortie.length <= 1) { app.audio.sfx('error'); toast(t('최소 1명은 출격해야 해요.')); return; }
    save.sortie.splice(i, 1);
  } else {
    if (save.sortie.length >= 4) { app.audio.sfx('error'); toast(t('출격 편성은 최대 4명까지예요.')); return; }
    save.sortie.push(id);
  }
  app.audio.sfx('select');
  if (app.saveAuto) app.saveAuto();
  renderParty(app);
}

function renderCenter(app) {
  const save = app.save;
  const m = save.party[selectedId];
  const ch = characterOf(m);
  const st = computeStats(save, m);
  const { base, adv } = classOf(m);
  const illus = $('#party-illust');
  illus.src = assetUrl(`assets/portraits/${ch.portrait}_normal.webp`);
  const panel = $('#party-stats');
  panel.innerHTML = '';
  panel.appendChild(h('div', { class: 'panel-header' }, [h('span', { text: t('스탯') })]));
  const grid = h('div', { class: 'party-stat-grid' });
  const rows = [
    ['HP', st.maxHp, '#C0392B'], ['MP', st.maxMp, '#2B6CB0'], [t('공격'), st.atk, '#8C5E1A'],
    [t('방어'), st.def, '#4A6B8A'], [t('민첩'), st.agi, '#2E7D5B'], [t('이동'), st.mov, '#6B4410']
  ];
  for (const [k, v] of rows) grid.appendChild(h('div', { class: 'pstat' }, [h('span', { class: 'pk', text: k }), h('span', { class: 'pv', text: String(v) })]));
  panel.appendChild(grid);
  const nxt = nextMoveUp(m);
  const growthTxt = (base.moveGrowth || []).map(g => `Lv ${g.lv} +${g.amount}`).join(' · ') || '—';
  const moveLine = t('이동 형태 {type} · 이동력 {mov} · 다음 증가 {lv}', { type: t(st.moveTypeName), mov: st.mov, lv: nxt ? `Lv ${nxt}` : t('성장 완료') });
  panel.appendChild(h('div', { class: 'party-move-line', html: escapeHtml(moveLine).replace(/Lv (\d+)/g, '<b>Lv $1</b>') }));
  panel.appendChild(h('div', { class: 'party-move-line sub', html: `${escapeHtml(t('이동력 성장표: {table} · 전직 시 +{n}', { table: growthTxt, n: base.moveOnClassChange || 0 }))}` }));
}

function renderRight(app) {
  const save = app.save;
  const m = save.party[selectedId];
  const { base, adv } = classOf(m);
  // 전직 트리
  const treePanel = $('#party-right-top');
  treePanel.innerHTML = '';
  treePanel.appendChild(h('div', { class: 'panel-header' }, [h('span', { text: t('전직 트리') })]));
  const tree = h('div', { class: 'class-tree' });
  tree.appendChild(h('div', { class: 'ct-root' }, [
    h('div', { class: 'ct-node', text: t(base.name) }),
  ]));
  tree.appendChild(h('div', { class: 'ct-arrows', text: '▼▼' }));
  const branches = h('div', { class: 'ct-branches' });
  for (const advId of base.advanced) {
    const a = app.data.classes.advanced[advId];
    const on = m.advancedId === advId;
    const br = h('div', { class: 'ct-branch' }, [
      h('div', { class: 'ct-node adv' + (on ? ' on' : '') + (m.advancedId ? (on ? '' : ' locked') : ''), text: t(a.name) }),
      h('div', { class: 'ct-sub' }, (a.tier2Preview || []).map(nm => h('div', { class: 'ct-lock', text: '🔒' })))
    ]);
    branches.appendChild(br);
  }
  tree.appendChild(branches);
  const needLv = classNeedLevel(save);
  // v0.3.1(P0-5): Lv 3 무료 '전직 미리체험' 제거 — 정식 전직(Lv 10, NG+ 메달 보유 시 Lv 8) + 전직의 서 1개만 허용
  const canFormal = m.level >= needLv && (save.flags.classScroll || 0) > 0;
  tree.appendChild(h('div', { class: 'ct-hint', html: m.advancedId ? t('{cls}으로/로 전직 완료 · 이동력 +1 적용', { cls: t(className(m)) }) : (canFormal ? t('전직 가능! (전직의 서 1개 사용 · Lv {lv})', { lv: needLv }) : `${escapeHtml(t('전직 조건: Lv {lv} 이상 + 전직의 서 1개 (현재 Lv {cur})', { lv: needLv, cur: m.level }))}`) }));
  treePanel.appendChild(tree);

  // 장비 슬롯
  const eqPanel = $('#party-right-bottom');
  eqPanel.innerHTML = '';
  eqPanel.appendChild(h('div', { class: 'panel-header' }, [h('span', { text: t('장비 슬롯') })]));
  const grid = h('div', { class: 'equip-grid' });
  const equip = save.inventory.equip[m.id] || {};
  for (const slot of ['weapon', 'armor', 'accessory', 'crest']) {
    const id = equip[slot];
    const it = id ? app.data.items.equipment[id] : null;
    const modTxt = it ? modText(it) : t('비어 있음');
    const cell = h('button', { class: 'equip-slot' + (it ? '' : ' empty'), 'data-ui': 'equip-' + slot, 'data-interactive': '1' }, [
      h('span', { class: 'es-icon', text: SLOT_GLYPH[slot] }),
      h('span', { class: 'es-slot', text: slotLabel(slot) }),
      h('span', { class: 'es-name', text: it ? t(it.name) : '—' }),
      h('span', { class: 'es-mod', text: modTxt })
    ]);
    cell.addEventListener('click', () => openEquipPicker(app, m, slot));
    grid.appendChild(cell);
  }
  eqPanel.appendChild(grid);
}

function openEquipPicker(app, member, slot) {
  const save = app.save;
  const cur = (save.inventory.equip[member.id] || {})[slot];
  const cands = equipCandidates(save, member, slot);
  const list = h('div', { class: 'picker-list' });
  for (const id of cands) {
    const it = app.data.items.equipment[id];
    const mods = modText(it, ' · ');
    const row = h('button', { class: 'picker-row' + (id === cur ? ' on' : ''), 'data-interactive': '1' }, [
      h('span', { class: 'pr-name', text: t(it.name) }),
      h('span', { class: 'pr-desc', text: `${mods} — ${t(it.desc)}` }),
      h('span', { class: 'pr-tag', text: id === cur ? t('장착 중') : t('보유 ×{n}', { n: save.inventory.items[id] || 0 }) })
    ]);
    row.addEventListener('click', () => { equipItem(app, member, slot, id); closeModal(); });
    list.appendChild(row);
  }
  if (cur) {
    const row = h('button', { class: 'picker-row', 'data-interactive': '1' }, [
      h('span', { class: 'pr-name', text: t('해제') }),
      h('span', { class: 'pr-desc', text: t('{name}을/를 벗습니다.', { name: t(app.data.items.equipment[cur].name) }) })
    ]);
    row.addEventListener('click', () => { equipItem(app, member, slot, null); closeModal(); });
    list.appendChild(row);
  }
  if (!cands.length && !cur) list.appendChild(h('div', { class: 'cm-info', text: t('보유한 장비가 없습니다. 스테이지 보상으로 장비를 얻으세요.') }));

  const panel = h('div', { class: 'panel picker-panel', 'data-ui': 'equip-picker', 'data-anchor': 'C' }, [
    h('div', { class: 'panel-header' }, [h('span', { text: t('{name} · {slot} 선택', { name: member.id === 'arren' ? displayName(save, member) : t(displayName(save, member)), slot: slotLabel(slot) }) }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'picker-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body' }, [list])
  ]);
  openModal(panel);
}

export function equipItem(app, member, slot, itemId) {
  const save = app.save;
  const eq = save.inventory.equip[member.id] || (save.inventory.equip[member.id] = { weapon: null, armor: null, accessory: null, crest: null });
  const old = eq[slot];
  if (old) save.inventory.items[old] = (save.inventory.items[old] || 0) + 1;
  if (itemId) {
    if (!canEquip(member, itemId)) { toast(t('이 직업은 장착할 수 없어요.')); return; }
    save.inventory.items[itemId] = (save.inventory.items[itemId] || 0) - 1;
    if (save.inventory.items[itemId] <= 0) delete save.inventory.items[itemId];
    eq[slot] = itemId;
  } else eq[slot] = null;
  app.audio.sfx('item');
  if (app.saveAuto) app.saveAuto();
  renderParty(app);
}

export function openClassModal(app) {
  const save = app.save;
  const member = save.party[selectedId];
  const { base } = classOf(member);
  const scrolls = save.flags.classScroll || 0;
  const needLv = classNeedLevel(save);
  const canFormal = member.level >= needLv && scrolls > 0;
  let pick = null;
  const mName = member.id === 'arren' ? displayName(save, member) : t(displayName(save, member));

  const cards = h('div', { class: 'cm-choices' });
  function renderChoices() {
    cards.innerHTML = '';
    for (const advId of base.advanced) {
      const a = app.data.classes.advanced[advId];
      const isCur = member.advancedId === advId;
      const grants = (a.grantSkills || [a.grantSkill]).filter(Boolean);
      const active = grants.filter(g => app.data.skills[g] && app.data.skills[g].kind !== 'passive');
      const passive = grants.filter(g => app.data.skills[g] && app.data.skills[g].kind === 'passive');
      const skText = active.map(g => `${t(app.data.skills[g].name)} (MP ${app.data.skills[g].mp})`).join(' · ');
      const psText = passive.map(g => t(app.data.skills[g].name)).join(' · ');
      const card = h('button', { class: 'cm-card' + (pick === advId ? ' on' : ''), 'data-interactive': '1' }, [
        h('div', { class: 'cm-name', text: t(a.name) }),
        h('div', { class: 'cm-desc', text: t(a.desc) }),
        h('div', { class: 'cm-skill', text: t('특전 스킬: {name}', { name: skText || '—' }) }),
        ...(psText ? [h('div', { class: 'cm-skill', text: t('패시브: {name}', { name: psText }) })] : []),
        h('div', { class: 'cm-status', text: isCur ? t('현재 전직 완료') : (canFormal ? t('전직 가능 — 전직의 서 1개 사용') : t('조건 미달 — Lv {lv} 이상 + 전직의 서 1개 필요 (현재 Lv {cur})', { lv: needLv, cur: member.level })) })
      ]);
      if (!isCur && canFormal) card.addEventListener('click', () => { pick = advId; app.audio.sfx('select'); renderChoices(); });
      cards.appendChild(card);
    }
  }
  renderChoices();

  const confirmBtn = h('button', { class: 'btn btn-gold', style: { width: '240px' }, 'data-interactive': '1', text: t('전직하기') });
  confirmBtn.addEventListener('click', () => {
    if (!pick) { toast(t('전직할 상위 직업을 선택하세요.'), 'warn'); return; }
    if (member.level < needLv) { toast(t('Lv {lv} 이상이어야 전직할 수 있어요.', { lv: needLv }), 'warn'); return; }
    if (scrolls <= 0) { toast(t('전직의 서가 필요해요.'), 'warn'); return; }
    if (member.advancedId === pick) { toast(t('이미 전직한 직업입니다.')); return; }
    const a = app.data.classes.advanced[pick];
    member.advancedId = pick; save.flags.classScroll = Math.max(0, scrolls - 1);
    for (const g of (a.grantSkills || [a.grantSkill])) if (g && !member.skills.includes(g)) member.skills.unshift(g);
    for (const sid of skillsAtLevel(member, member.level)) if (!member.skills.includes(sid)) member.skills.push(sid);
    app.audio.sfx('transform');
    toast(t('{name} → {cls}으로/로 전직! 이동력 +1', { name: mName, cls: t(a.name) }));
    if (app.saveAuto) app.saveAuto();
    closeModal();
    renderParty(app);
  });

  const panel = h('div', { class: 'panel class-modal', 'data-ui': 'class-modal', 'data-anchor': 'C' }, [
    h('div', { class: 'panel-header' }, [h('span', { text: t('전직 확인 — {name} ({cls} · Lv {lv})', { name: mName, cls: t(className(member)), lv: member.level }) }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'class-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body' }, [
      h('div', { class: 'cm-info', html: `${escapeHtml(t('전직 조건: 해당 직업 Lv {lv} 이상 + 전직의 서 1개', { lv: needLv }))} (${escapeHtml(t('보유 {n}개', { n: scrolls }))}) — ${escapeHtml(t('Lv 3 무료 미리체험은 폐지되었습니다'))}<br>${escapeHtml(t('전직 시 이동력 +1과 상위 직업 특전 스킬을 얻습니다.'))}` }),
      cards,
      h('div', { class: 'modal-actions' }, [confirmBtn, h('button', { class: 'btn btn-navy', style: { width: '180px' }, text: t('닫기'), onclick: () => closeModal() })])
    ])
  ]);
  openModal(panel);
}

export function bindParty(app) {
  $('#party-sortie').addEventListener('click', () => { app.audio.sfx('ui_ok'); app.goWorldmap(); });
  $('#party-class-btn').addEventListener('click', () => { app.audio.sfx('ui_ok'); openClassModal(app); });
}
