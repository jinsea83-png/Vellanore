// 유닛 스탯 · 경험치 · 이동력 · 장비 계산
import DATA from './data_bundle.js';

export function classOf(member) {
  const base = DATA.classes.base[member.classId];
  const adv = member.advancedId ? DATA.classes.advanced[member.advancedId] : null;
  return { base, adv };
}

export function className(member) {
  const { base, adv } = classOf(member);
  return adv ? adv.name : base.name;
}

export function characterOf(member) {
  return DATA.classes.characters[member.id];
}

export function displayName(save, member) {
  if (member.id === 'arren') return save.name || '아렌';
  const ch = DATA.classes.characters[member.id];
  return ch ? ch.name : member.id;
}

export function familyOf(member) {
  const { base } = classOf(member);
  return base.family;
}

export function equipmentMods(save, member) {
  const eq = (save.inventory.equip && save.inventory.equip[member.id]) || {};
  const mods = { hp: 0, mp: 0, atk: 0, def: 0, agi: 0, mov: 0, fireResist: 0, lightBonus: 0, grassDef: 0, goldBonus: 0 };
  for (const slot of ['weapon', 'armor', 'accessory', 'crest']) {
    const id = eq[slot];
    if (!id) continue;
    const it = DATA.items.equipment[id];
    if (!it) continue;
    for (const k in it.mods) mods[k] = (mods[k] || 0) + it.mods[k];
  }
  return mods;
}

// v0.3.1(P0-5): 비행 MOV 상한 10 하드캡(장비 mov 포함) — computeMove 단일 경로
const FLYING_MOV_CAP = 10;
export function computeMove(member, save) {
  const { base, adv } = classOf(member);
  let mov = base.base.mov;
  const growths = (base.moveGrowth || []).concat(adv && adv.moveGrowth ? adv.moveGrowth : []);
  for (const g of growths) if (member.level >= g.lv) mov += g.amount;
  if (member.advancedId) mov += (base.moveOnClassChange || 0) + ((adv && adv.bonusMove) || 0);
  if (save) mov += (equipmentMods(save, member).mov || 0);
  const moveType = (adv && adv.moveType) || base.moveType;
  if (moveType === 'flying') mov = Math.min(FLYING_MOV_CAP, mov);
  return mov;
}

export function nextMoveUp(member) {
  const { base, adv } = classOf(member);
  const growths = (base.moveGrowth || []).concat(adv && adv.moveGrowth ? adv.moveGrowth : []).slice();
  growths.sort((a, b) => a.lv - b.lv);
  for (const g of growths) if (g.lv > member.level) return g.lv;
  return null;
}

export function computeStats(save, member) {
  const { base, adv } = classOf(member);
  const L = member.level;
  const st = {
    maxHp: Math.round(base.base.hp + base.growth.hp * (L - 1)),
    maxMp: Math.round(base.base.mp + base.growth.mp * (L - 1)),
    atk: Math.round(base.base.atk + base.growth.atk * (L - 1)),
    def: Math.round(base.base.def + base.growth.def * (L - 1)),
    agi: Math.round(base.base.agi + base.growth.agi * (L - 1))
  };
  const mods = equipmentMods(save, member);
  st.maxHp += mods.hp; st.maxMp += mods.mp; st.atk += mods.atk; st.def += mods.def; st.agi += mods.agi;
  if (adv && adv.mods) {
    for (const k in adv.mods) {
      if (k === 'hp') st.maxHp = Math.round(st.maxHp * adv.mods[k]);
      else if (k === 'mp') st.maxMp = Math.round(st.maxMp * adv.mods[k]);
      else if (k in st) st[k] = Math.round(st[k] * adv.mods[k]);
    }
  }
  st.maxHp = Math.max(1, st.maxHp); st.maxMp = Math.max(0, st.maxMp);
  st.atk = Math.max(1, st.atk); st.def = Math.max(0, st.def); st.agi = Math.max(1, st.agi);
  st.moveType = (adv && adv.moveType) || base.moveType;
  st.mov = Math.max(1, computeMove(member, save));
  st.moveTypeName = (adv && adv.moveTypeName) || base.moveTypeName;
  st.weapon = base.weapon;
  st.attackSkill = base.attackSkill;
  st.mods = mods;
  st.element = (adv && adv.element) || (DATA.classes.characters[member.id].element || 'none');
  return st;
}

export function expNeed(level) {
  return Math.round(DATA.balance.exp.needBase + DATA.balance.exp.needPow * Math.pow(level, DATA.balance.exp.needExp));
}

export function skillsAtLevel(member, level) {
  const { base } = classOf(member);
  const out = [];
  (base.skills || []).forEach((sid, idx) => {
    const need = (base.skillLevels && base.skillLevels[idx]) || 1;
    if (level >= need) out.push(sid);
  });
  return out;
}

// 경험치 획득 → 레벨업 정보 반환
export function maxLevelFor(save) {
  const b = DATA.balance.maxLevel || { normal: 30, ngPlus: 40 };
  return (save && save.ngPlus) ? (b.ngPlus || 40) : (b.normal || 30);
}

// 경험치 획득 → 레벨업 정보 반환
export function gainExp(save, member, amount) {
  const res = { gained: amount, levelUps: [], newSkills: [], from: member.level };
  if (amount <= 0) return res;
  const before = computeStats(save, member);
  const maxLv = maxLevelFor(save);
  if (member.level >= maxLv) { member.exp = 0; res.statDelta = { hp: 0, mp: 0, atk: 0, def: 0, agi: 0, mov: 0 }; res.movBefore = before.mov; res.movAfter = before.mov; res.moveGained = 0; return res; }
  member.exp = (member.exp || 0) + amount;
  let guard = 0;
  while (member.exp >= expNeed(member.level) && member.level < maxLv && guard++ < 20) {
    member.exp -= expNeed(member.level);
    member.level += 1;
    res.levelUps.push(member.level);
  }
  if (member.level >= maxLv) member.exp = 0;
  const after = computeStats(save, member);
  res.statDelta = {
    hp: after.maxHp - before.maxHp, mp: after.maxMp - before.maxMp,
    atk: after.atk - before.atk, def: after.def - before.def, agi: after.agi - before.agi,
    mov: after.mov - before.mov
  };
  res.movBefore = before.mov; res.movAfter = after.mov;
  res.moveGained = after.mov - before.mov;
  // 스킬 습득
  const have = new Set(member.skills || []);
  const list = skillsAtLevel(member, member.level);
  for (const sid of list) {
    if (!have.has(sid)) { member.skills.push(sid); have.add(sid); res.newSkills.push(sid); }
  }
  return res;
}

// 장비 착용 가능 여부
export function canEquip(member, itemId) {
  const it = DATA.items.equipment[itemId];
  if (!it) return false;
  if (it.slot === 'accessory' || it.slot === 'crest') return true;
  const fam = familyOf(member);
  return !it.families || it.families.length === 0 || it.families.includes(fam);
}

export function equipCandidates(save, member, slot) {
  const owned = save.inventory.items || {};
  const out = [];
  for (const id in owned) {
    if (owned[id] <= 0) continue;
    const it = DATA.items.equipment[id];
    if (!it || it.slot !== slot) continue;
    if (!canEquip(member, id)) continue;
    out.push(id);
  }
  return out;
}

// 저장된 유닛 → 전투용 인스턴스
export function makeBattleAlly(save, member, x, y) {
  const st = computeStats(save, member);
  const ch = characterOf(member);
  return {
    uid: 'a_' + member.id, refId: member.id, team: 'ally', charId: member.id,
    name: displayName(save, member), className: className(member),
    level: member.level, x, y, dir: 0,
    hp: st.maxHp, mp: st.maxMp, maxHp: st.maxHp, maxMp: st.maxMp,
    atk: st.atk, def: st.def, agi: st.agi, mov: st.mov, moveType: st.moveType, moveTypeName: st.moveTypeName,
    flyingTurns: 0,
    element: st.element, weapon: st.weapon, attackSkill: st.attackSkill,
    skills: (member.skills || []).filter(sid => DATA.skills[sid] && DATA.skills[sid].kind !== 'passive'), mods: st.mods,
    sprite: ch.sprite, portrait: ch.portrait, size: 1.0,
    isAlly: true, isBoss: false, isNpc: !!member.npc,
    statuses: [], acted: false, alive: true, ai: null,
    fireResist: st.mods.fireResist || 0, lightBonus: st.mods.lightBonus || 0, grassDef: st.mods.grassDef || 0
  };
}

export function makeBattleEnemy(defId, x, y, difficulty, levelOverride, scale) {
  const e = DATA.enemies[defId];
  const diff = DATA.balance.difficulty[difficulty || 'standard'] || DATA.balance.difficulty.standard;
  const lv = levelOverride || e.level;
  const sc = scale || {};
  const hpMult = diff.enemyHp * (sc.hp || 1);
  const atkMult = diff.enemyAtk * (sc.atk || 1);
  const baseHp = (e.phases && e.phases[0] && e.phases[0].hp) ? e.phases[0].hp : e.hp;
  const hp = Math.max(1, Math.round(baseHp * hpMult));
  const phases = e.phases ? e.phases.map(p => ({ ...p, hp: Math.round((p.hp || baseHp) * hpMult) })) : null;
  return {
    uid: 'e_' + defId + '_' + x + '_' + y, refId: defId, team: 'enemy', enemyId: defId,
    name: e.name, shortName: e.shortName || e.name, className: e.kind === 'boss' ? '보스' : (e.kind === 'mid' ? '중간보스' : '적군'),
    level: lv, x, y, dir: 2,
    hp, mp: e.mp, maxHp: hp, maxMp: e.mp,
    atk: Math.max(1, Math.round(e.atk * atkMult)), def: e.def, agi: e.agi, mov: e.mov, moveType: e.moveType,
    moveTypeName: e.moveType === 'flying' ? '비행' : (e.moveType === 'skirmisher' ? '경보병' : '도보'),
    element: e.weapon.element || 'none', weapon: e.weapon, attackSkill: e.attackSkill,
    skills: (e.skills || []).slice(), mods: {},
    sprite: e.sprite, portrait: e.portrait || null, size: e.size || 1.0,
    isAlly: false, isBoss: e.kind === 'boss', isMid: e.kind === 'mid',
    statuses: [], acted: false, alive: true, ai: e.ai,
    exp: e.exp, gold: e.gold, drops: e.drops || [], bossKind: e.kind,
    phase2: e.phase2 || null, phase: 1, phases,
    invulnTurns: 0, surrendered: false,
    fireResist: 0, lightBonus: 0, grassDef: 0
  };
}
