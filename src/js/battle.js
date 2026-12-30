// 전투 핵심 로직 — 라운드/페이즈, 피해 공식, 속성 상성, 측면/고저차, 상태이상, AI 연동
import DATA from './data_bundle.js';
import { makeRng, clamp, sleep } from './util.js';
import {
  terrainAt, elevAt, computeReachable, buildPath, key, parseKey, unitAt, canLandAt,
  candidateTiles, areaFor, hasLoS, basicAttack, flankOf, dirFromVector, DIR_VEC, isFlying
} from './pathfind.js';
import { makeBattleAlly, makeBattleEnemy, computeStats, gainExp, expNeed, className, displayName, maxLevelFor } from './unit.js';
import { makeMember, recordMastery, recordCodex, grantMedal } from './save.js';
import { chooseAction } from './ai.js';

export class Battle {
  constructor({ save, stageId, stage, difficulty, hooks }) {
    this.save = save;
    this.stageId = stageId;
    // v0.3.0: 전투 중 지형 변화(빙판 녹이기·봉인문 개방·좌대 이동)가 원본 스테이지 데이터를 오염시키지 않도록 복제한다.
    this.stage = JSON.parse(JSON.stringify(stage));
    if (Array.isArray(this.stage.ground)) this.stage.ground = this.stage.ground.map(r => (typeof r === 'string' ? r.split('') : r));
    this.difficulty = difficulty || save.difficulty || 'standard';
    this.hooks = hooks || {};
    this.units = [];
    this.turn = 0;
    this.phase = 'ally';
    this.roundOrder = [];
    this.activeUnit = null;
    this.moved = false;
    this.moveOrigin = null; // v0.2.8: 이동 취소(Undo Move)용 출발 타일·경로·방향 기록
    this.ended = false;
    this.result = null;
    this.rng = makeRng((Date.now() & 0xffff) ^ 0x5eed);
    this.killExp = {};
    this.spawned = new Set();
    this.joined = []; // 전투 중 합류한 동료 id
    this.busy = false;
    this.playerResolver = null;
    this.log = [];

    // ---- v0.3.0 NG+ · 숨은 별 기믹 상태 ----
    this.branchChosen = false;
    this.sewerPhase = false;
    this.exposedValdren = false;
    this.pendingChest = null;
    this.karnonReviveUsed = false;
    const g = this.stage.gimmick || {};
    this.gimmick = g;
    this.pedestals = (g.pedestals || []).map(([x, y], i) => ({ x, y, state: 'empty', index: i }));
    this.doors = (g.doors || []).map(([x, y]) => ({ x, y, open: false }));
    this.openedDoors = 0;
    this.eclipseCount = null;
    this.eclipseNegated = false;
    this.eclipseStruck = false; // v0.3.1(P0-4): 잠식 5기 총식 타격은 전투당 1회
    this.radianceOn = false;
    this.chests = (this.stage.chests || []).map(c => ({ ...c, opened: !!(save.openedChests && Array.isArray(save.openedChests[stageId]) && save.openedChests[stageId].includes(c.id)) }));
    // 봉인문 타일은 초기 상태에서 막힌 벽(x)
    for (const d of this.doors) if (this.stage.ground[d.y] && this.stage.ground[d.y][d.x] !== undefined) this.stage.ground[d.y][d.x] = 'x';

    // 2회차 적 스케일
    const scale = this.enemyScale();

    // 아군 배치
    const allySlots = stage.allies || [];
    const npcIds = new Set(allySlots.filter(a => a.npc).map(a => a.id));
    const sortie = (save.sortie || save.order || []).slice(0, 4).filter(id => !npcIds.has(id));
    let slotIdx = 0;
    const used = new Set();
    for (const cid of sortie) {
      const member = save.party[cid];
      if (!member) continue;
      let pos = null;
      // 스테이지에 지정된 배치가 있으면 우선
      const spec = allySlots.find(a => a.id === cid && !a.npc && !used.has(key(a.x, a.y)));
      if (spec) pos = [spec.x, spec.y];
      else {
        while (slotIdx < allySlots.length && used.has(key(allySlots[slotIdx].x, allySlots[slotIdx].y))) slotIdx++;
        if (slotIdx < allySlots.length) pos = [allySlots[slotIdx].x, allySlots[slotIdx].y];
      }
      if (!pos) { pos = this.findFreeTile(); }
      // v0.2.9: 다른 유닛(아군·적군)과 같은 칸에서 시작하지 않도록 이중 확인
      if (this.units.some(u => u.x === pos[0] && u.y === pos[1])) pos = this.findFreeTile();
      used.add(key(pos[0], pos[1]));
      const u = makeBattleAlly(save, member, pos[0], pos[1]);
      u.dir = 0;
      this.units.push(u);
    }
    // NPC 아군 (1-1 니아 NPC 사격)
    for (const a of allySlots) {
      if (a.npc) {
        const member = save.party[a.id] || makeMember(save, a.id, DATA, 1);
        const tempMember = { ...member, npc: true };
        let nx = a.x, ny = a.y;
        // v0.2.9: NPC 아군도 이미 서 있는 유닛과 겹치지 않는 빈 칸에만 배치한다.
        if (!canLandAt(this, null, nx, ny)) { const f = this.findFreeTile(); nx = f[0]; ny = f[1]; }
        const u = makeBattleAlly({ ...save, name: save.name }, tempMember, nx, ny);
        u.uid = 'n_' + a.id; u.isNpc = true; u.npc = true;
        u.skills = ['aimed_shot', 'sharp_arrow'];
        u.dir = 0;
        this.units.push(u);
      }
    }
    // 적 배치
    for (const e of stage.enemies) {
      let ex = e.x, ey = e.y;
      // v0.2.9: 적도 점유 타일(아군·다른 적)과 겹치지 않게 빈 칸으로 보정
      if (!canLandAt(this, null, ex, ey)) { const f = this.findFreeTile(); ex = f[0]; ey = f[1]; }
      // v0.3.1(P0-1): 적 레벨 하한을 스테이지 권장 레벨로 보정(2~4장 저레벨 팔레트 재사용 → EXP 곡선 정상화).
      // v0.3.1(P1-1): 스테이지별 enemyHpMult(1-2·1-3 난이도 정상화) 반영.
      const edef = DATA.enemies[e.id];
      const effLv = Math.max((edef && edef.level) || 1, this.stage.recLevel || 1, e.level || 1);
      const sc = this.enemyScaleFor(e.id);
      const hm = this.stage.enemyHpMult || 1;
      const scale = hm !== 1 ? { ...sc, hp: (sc.hp || 1) * hm } : sc;
      const u = makeBattleEnemy(e.id, ex, ey, this.difficulty, effLv, scale);
      this.units.push(u);
    }
  }

  // v0.3.0: NG+ 적 스케일 — reset: 1~4장 ×1.15/×1.10, H1~H4 별도 배율, H5 보스 고정
  // v0.3.1(P1-2): keep(레벨 유지) 모드는 레벨 30 파티가 1~4장을 무쌍하지 않도록 챕터 배율 상향
  enemyScale() {
    if (!this.save || !this.save.ngPlus) return {};
    const tbl = DATA.balance.ngPlusScale || {};
    const key = this.stage.id || this.stageId;
    if (tbl[key]) return tbl[key];
    const ch = String(this.stage.chapter || '');
    const mode = this.save.ngPlusConfig && this.save.ngPlusConfig.levelMode;
    const keepTbl = DATA.balance.ngPlusKeepScale && DATA.balance.ngPlusKeepScale.chapters;
    if (mode === 'keep' && keepTbl && keepTbl[ch]) return keepTbl[ch];
    if (tbl.chapters && tbl.chapters[ch]) return tbl.chapters[ch];
    return { hp: 1.15, atk: 1.10 };
  }
  enemyScaleFor(enemyId) {
    // H5 녹티스 진형은 페이즈별 HP 가 데이터에 고정되어 있어 스케일을 곱하지 않는다
    const e = DATA.enemies[enemyId];
    if (e && e.phases && this.stage.isTrueFinal) return {};
    return this.enemyScale();
  }
  shouldBranch() {
    return !!(this.save && this.save.ngPlus && ((this.save.ngPlusState && this.save.ngPlusState.medalCount) || 0) >= 1);
  }

  // ---------- 숨은 별 · 좌대 / 봉인문 ----------
  pedestalAt(x, y) {
    return this.pedestals.find(p => p.x === x && p.y === y) || null;
  }
  isPedestalTile(x, y) {
    return !!this.pedestalAt(x, y);
  }
  doorAt(x, y) {
    return this.doors.find(d => d.x === x && d.y === y && !d.open) || null;
  }
  // 현재 아군 유닛이 할 수 있는 상호작용(봉인·정화·문 열기)
  interactableFor(unit) {
    if (!unit || !unit.alive || unit.team !== 'ally' || unit.isNpc) return null;
    const g = this.gimmick || {};
    const ped = this.pedestalAt(unit.x, unit.y);
    if (g.type === 'pedestals' && ped) {
      if (ped.state === 'empty') return { kind: 'seal', label: '봉인', index: ped.index };
      if (ped.state === 'corrupted') return { kind: 'purify', label: '정화', index: ped.index };
      return null;
    }
    if (g.type === 'sealDoors') {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const d = this.doorAt(unit.x + dx, unit.y + dy);
        if (d) {
          if (g.need && !(this.save.recruited || []).includes(g.need) && unit.charId !== g.need) return null;
          return { kind: 'door', label: '문 열기', x: d.x, y: d.y };
        }
      }
    }
    return null;
  }
  async doInteract(unit, act) {
    if (!act || !unit) return false;
    unit.guarding = true;
    if (act.kind === 'seal' || act.kind === 'purify') {
      const p = this.pedestals[act.index];
      if (!p) return false;
      p.state = 'sealed';
      p.sealedBy = unit.charId || unit.uid;
      if (this.hooks.onPedestal) await this.hooks.onPedestal(p, this.pedestals);
      // P4 총식 예고 — v0.3.1(P0-4): 정화 인정(잠식 0기) 또는 5/7기 봉인 시 무효화 + 녹티스 무방비(받는 피해 +30% · 2턴)
      if (this.eclipseCount !== null && !this.eclipseNegated && this.p4SealOk()) {
        this.eclipseNegated = true;
        this.eclipseCount = null;
        const boss = this.units.find(u => u.team === 'enemy' && u.isBoss && u.alive);
        if (boss) this.addStatus(boss, 'dmg_taken_up', 2, DATA.balance.h5?.unprotectedDmgUp || 0.3);
        if (this.hooks.onEclipse) await this.hooks.onEclipse('negated');
      }
    } else if (act.kind === 'door') {
      const d = this.doorAt(act.x, act.y);
      if (!d) return false;
      d.open = true;
      this.openedDoors += 1;
      if (this.stage.ground[d.y]) this.stage.ground[d.y][d.x] = 'o';
      if (this.hooks.onDoorOpen) await this.hooks.onDoorOpen(d, this.openedDoors, this.doors.length);
    }
    unit.acted = true;
    return true;
  }

  // ---------- 보물상자 (이동 시 자동 획득 · 되돌리기 시 원상 복구) ----------
  chestAt(x, y) {
    return this.chests.find(c => c.x === x && c.y === y && !c.opened) || null;
  }
  chestLoot(ch) {
    const useNg = !!(this.save && this.save.ngPlus && ch.ngItems);
    const items = { ...(useNg ? ch.ngItems : ch.items) || {} };
    const gold = (useNg ? (ch.ngGold ?? ch.gold) : ch.gold) || 0;
    for (const k of Object.keys(items)) if (!items[k]) delete items[k];
    return { items, gold };
  }
  openChestOnTile(unit, x, y) {
    if (!unit || unit.team !== 'ally' || unit.isNpc) return null;
    const ch = this.chestAt(x, y);
    if (!ch) return null;
    if (this.pendingChest) this.commitChest();
    const loot = this.chestLoot(ch);
    ch.opened = true;
    // 임시 지급(되돌리기 시 회수) — 확정 시 openedChests 에 기록
    for (const [id, n] of Object.entries(loot.items)) this.save.inventory.items[id] = (this.save.inventory.items[id] || 0) + n;
    if (loot.gold) this.save.inventory.gold = (this.save.inventory.gold || 0) + loot.gold;
    this.pendingChest = { chestId: ch.id, x, y, unitId: unit.uid, items: loot.items, gold: loot.gold };
    return { chest: ch, loot };
  }
  commitChest() {
    const pc = this.pendingChest;
    if (!pc) return;
    if (!this.save.openedChests) this.save.openedChests = {};
    const arr = this.save.openedChests[this.stageId] || (this.save.openedChests[this.stageId] = []);
    if (!arr.includes(pc.chestId)) arr.push(pc.chestId);
    this.pendingChest = null;
    if (this.hooks.onChestCommitted) this.hooks.onChestCommitted(pc);
  }
  revertChest() {
    const pc = this.pendingChest;
    if (!pc) return null;
    const ch = this.chests.find(c => c.id === pc.chestId);
    if (ch) ch.opened = false;
    for (const [id, n] of Object.entries(pc.items)) {
      const cur = (this.save.inventory.items[id] || 0) - n;
      if (cur > 0) this.save.inventory.items[id] = cur; else delete this.save.inventory.items[id];
    }
    if (pc.gold) this.save.inventory.gold = Math.max(0, (this.save.inventory.gold || 0) - pc.gold);
    this.pendingChest = null;
    return pc;
  }
  toggleChestVisual() {
    if (this.hooks.onChestState) for (const c of this.chests) this.hooks.onChestState(c);
  }

  findFreeTile() {
    const stage = this.stage;
    for (let y = stage.mapH - 1; y >= 0; y--) {
      for (let x = 0; x < stage.mapW; x++) {
        const t = terrainAt(stage, x, y);
        if (!t || t.block) continue;
        if (unitAt(this, x, y)) continue;
        return [x, y];
      }
    }
    return [0, 0];
  }

  // v0.2.9: 지정 타일이 막혔을 때 주변(맨해튼 반경) 빈 타일을 찾는다 — 합류 스폰 등에 사용
  findFreeTileNear(x, y) {
    if (canLandAt(this, null, x, y)) return [x, y];
    const stage = this.stage;
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== r) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= stage.mapW || ny >= stage.mapH) continue;
        const t = terrainAt(stage, nx, ny);
        if (!t || t.block) continue;
        if (unitAt(this, nx, ny)) continue;
        return [nx, ny];
      }
    }
    return this.findFreeTile();
  }

  // v0.3.1(P0-4): H5 P4 봉인 요구 완화 — 잠식된 좌대가 없으면(정화 인정) 또는 7기 중 5기 이상 봉인 시 인정
  p4SealOk() {
    const ps = this.pedestals || [];
    if (!ps.length) return false;
    const sealed = ps.filter(p => p.state === 'sealed').length;
    const corrupted = ps.filter(p => p.state === 'corrupted').length;
    return corrupted === 0 || sealed >= 5;
  }

  // ---------- 유닛/스탯 보정 ----------
  statusVal(unit, type) {
    let v = 0;
    for (const s of unit.statuses) if (s.type === type) v += s.value || 0;
    return v;
  }
  effAtk(unit) {
    let a = unit.atk * (1 + this.statusVal(unit, 'atk_up') - this.statusVal(unit, 'weaken'));
    return Math.max(1, Math.round(a));
  }
  effDef(unit) {
    let d = unit.def * (1 + this.statusVal(unit, 'def_up') - this.statusVal(unit, 'def_down'));
    return Math.max(0, Math.round(d));
  }
  hasStatus(unit, type) { return unit.statuses.some(s => s.type === type); }

  // v0.3.1(P0-5): 상태이상 상한 2 → 4 + 신규 타입(dmg_taken_down/up · frozen · flying_grant · burn)
  addStatus(unit, type, turns, value) {
    if (!unit.alive) return;
    const ex = unit.statuses.find(s => s.type === type);
    if (ex) { ex.turns = Math.max(ex.turns, turns); ex.value = Math.max(ex.value || 0, value || 0); }
    else {
      if (unit.statuses.length >= 4) unit.statuses.shift();
      unit.statuses.push({ type, turns, value });
    }
    const names = { weaken: '약화', def_up: '방어 강화', atk_up: '공격 강화', evade_up: '회피 상승', taunt: '도발', def_down: '방어 약화', fly: '비행', shield: '빙결의 벽',
      dmg_taken_down: '받는 피해 감소', dmg_taken_up: '무방비', frozen: '빙결', flying_grant: '상승기류', burn: '화상' };
    if (this.hooks.onStatus) this.hooks.onStatus(unit, names[type] || type);
  }

  isInvulnerable(def) {
    if (!def || !def.alive) return false;
    if (def.invulnTurns > 0) return true;
    const g = this.gimmick || {};
    if (g.type === 'radiance' && def.isBoss && def.team === 'enemy') {
      const st = new Set();
      for (const u of this.units) if (u.alive && u.team === 'ally' && !u.isNpc && this.isPedestalTile(u.x, u.y)) st.add(u.uid);
      this.radianceOn = st.size >= (g.need || 3);
      return !this.radianceOn;
    }
    return false;
  }

  removeStatuses(unit) {
    const had = unit.statuses.length;
    unit.statuses = [];
    return had > 0;
  }

  // ---------- 전투 계산 ----------
  elementMult(skElement, defender) {
    const el = skElement || 'none';
    const defEl = defender.element || 'none';
    const rules = DATA.balance.elements;
    const m = DATA.balance.elementMult;
    if (el === 'none' || defEl === 'none') return { mult: 1, tag: null };
    if ((el === 'light' && defEl === 'dark') || (el === 'dark' && defEl === 'light')) return { mult: m.lightDark, tag: 'adv' };
    const r = rules[el];
    if (!r) return { mult: 1, tag: null };
    if (r.beats === defEl) return { mult: m.advantage, tag: 'adv' };
    if (r.losesTo === defEl) return { mult: m.disadvantage, tag: 'dis' };
    return { mult: 1, tag: null };
  }

  // 공격 예측/해결 공용
  computeAttack(att, def, sk, opts = {}) {
    const stage = this.stage;
    const eA = elevAt(stage, att.x, att.y), eD = elevAt(stage, def.x, def.y);
    const dh = eA - eD;
    const tDef = terrainAt(stage, def.x, def.y);
    // v0.3.1(P0-5): 대기(방어 자세) 중에는 측면·후방 보정을 무효화(정면 취급)
    const guarding = !!def.guarding;
    const flank = opts.flank || (guarding ? 'front' : flankOf(def, att));
    const b = DATA.balance;
    const skEl = (sk.element && sk.element !== 'none') ? sk.element : (att.weapon && att.weapon.element) || 'none';

    // 명중
    const flankHit = flank === 'rear' ? 25 : flank === 'side' ? 10 : 0;
    const hit = clamp(
      Math.round(b.hit.base + (att.agi - def.agi) * b.hit.agiFactor + clamp(dh, -2, 2) * b.elevation.hitPer + flankHit - (tDef ? tDef.eva : 0)),
      b.hit.min, b.hit.max
    );
    // 치명타
    const crit = clamp(Math.round(b.crit.base + (att.agi - def.agi) * b.crit.agiFactor), 0, b.crit.max);
    // 위력
    const atk = this.effAtk(att);
    const power = atk * (sk.coeff || 1) + (sk.flat || 0);
    const em = this.elementMult(skEl, def);
    const dirMult = flank === 'rear' ? b.flank.rear : flank === 'side' ? b.flank.side : b.flank.front;
    const heightMult = clamp(1 + dh * b.elevation.damagePer, 1 - b.elevation.damageMax, 1 + b.elevation.damageMax);
    // 지형 배율
    let terrainMult = 1;
    if (tDef) {
      if (skEl === 'fire' && tDef.fireTaken) terrainMult *= tDef.fireTaken;
      if (skEl === 'water' && tDef.waterTaken) terrainMult *= tDef.waterTaken;
      if (skEl === 'light' && tDef.lightTaken) terrainMult *= tDef.lightTaken;
      // v0.3.1(P0-5): 물 지형 불 피해 버그 수정 — 물 타일 불 피해는 0.8(−20%)만 적용한다(이전 0.8×1.3=1.04 버그 제거)
    }
    // H3 황금 갑주 — 봉인문 2개가 모두 열리기 전까지 보스가 받는 피해 −30%
    if (this.gimmick && this.gimmick.type === 'sealDoors' && def.isBoss && this.openedDoors < this.doors.length) terrainMult *= 0.7;
    // 방어력
    let defStat = this.effDef(def);
    if (att.mods && att.mods.lightBonus && skEl === 'light') { /* 공격자 빛 피해 보너스 */ }
    // v0.3.1(P0-5): 지형 방어 보정(def: 석조 +10% · 숲 +5% · 시냇물 −10% · 불길 −5%) 적용
    if (tDef && tDef.def) defStat = Math.round(defStat * (1 + tDef.def / 100));
    if (def.grassDef && tDef && tDef.id === 'grass') defStat = Math.round(defStat * 1.1);
    defStat = Math.max(0, defStat);
    const defenseFactor = 1 - defStat / (defStat + b.defenseConst);
    let dmgBase = power * em.mult * dirMult * heightMult * terrainMult * defenseFactor;
    // 장비 특수 보정
    if (att.lightBonus && skEl === 'light') dmgBase *= (1 + att.lightBonus);
    if (def.fireResist && skEl === 'fire') dmgBase *= (1 - def.fireResist);
    if (def.guarding) dmgBase *= (1 - b.waitDefend);
    // v0.3.1(P0-4/P0-5): 받는 피해 증감 상태 — 무방비(+30%·룬 각인 +15%) / 빙결의 벽 등 받는 피해 감소
    const dtUp = this.statusVal(def, 'dmg_taken_up');
    const dtDown = this.statusVal(def, 'dmg_taken_down');
    if (dtUp) dmgBase *= (1 + dtUp);
    if (dtDown) dmgBase *= Math.max(0.2, 1 - dtDown);
    if (this.hasStatus(att, 'evade_up')) { /* 회피는 피격 시 명중 감소로 처리하지 않음 */ }
    // H4·H5 등 좌대 기믹의 무적은 computeAttack 에서 0 피해로 처리한다
    const dmg = Math.max(1, Math.floor(dmgBase));
    return {
      hit, crit, dmg, em, flank, dh, heightMult, dirMult, terrainMult, skEl,
      flankHit, tDef
    };
  }

  computeHeal(att, def, sk) {
    const atk = this.effAtk(att);
    let amount = (atk * (sk.coeff || 0) + (sk.flat || 0));
    if (att.lightBonus && sk.element === 'light') amount *= (1 + att.lightBonus);
    return Math.max(1, Math.floor(amount));
  }

  // ---------- 전투 시작 ----------
  async start() {
    if (this.hooks.onStart) await this.hooks.onStart(this);
    await this.beginRound();
  }

  async beginRound() {
    if (this.ended) return;
    this.turn += 1;
    // 라운드 시작: 지속시간 감소, 지속피해(burn), MP 자연 회복(+5%), 방어 자세 해제
    const burnHits = [];
    for (const u of this.units) {
      if (!u.alive) continue;
      // v0.3.1(P0-5): 화상(burn) 상태·불길 지형(burn 8) 턴 시작 피해
      const bst = u.statuses.find(s => s.type === 'burn');
      const terrBurn = (terrainAt(this.stage, u.x, u.y) || {}).burn || 0;
      const burnDmg = (bst ? Math.max(1, Math.round(bst.value || 8)) : 0) + terrBurn;
      if (burnDmg > 0) burnHits.push([u, burnDmg]);
      u.statuses = u.statuses.filter(s => --s.turns > 0);
      if (u.invulnTurns > 0) u.invulnTurns -= 1;
      if (u.flyingTurns > 0) u.flyingTurns -= 1;
      u.guarding = false;
      if (u.mp > 0 || u.maxMp > 0) {
        const regen = Math.max(1, Math.ceil(u.maxMp * DATA.balance.mpRegen.round));
        u.mp = Math.min(u.maxMp, u.mp + regen);
      }
    }
    for (const [u, dmg] of burnHits) {
      if (!u.alive) continue;
      u.hp = Math.max(0, u.hp - dmg);
      if (this.hooks.onActHit) await this.hooks.onActHit(u, u, { id: 'burn', name: '화상', element: 'fire' }, { dmg, crit: false, miss: false, element: 'fire' });
      if (u.hp <= 0) { u.alive = false; u.statuses = []; if (this.hooks.onDeath) await this.hooks.onDeath(u, null); }
    }
    if (this.hooks.onRoundStart) await this.hooks.onRoundStart(this.turn);
    await this.runRoundGimmicks();
    if (this.ended) return;

    // 턴 이벤트 (중간 대화·합류)
    const evs = (this.stage.midTurnEvents || []).filter(e => e.turn === this.turn && !this.spawned.has('ev' + e.turn) && (!e.ngPlusOnly || this.save.ngPlus));
    for (const ev of evs) {
      this.spawned.add('ev' + ev.turn);
      if (ev.dialogue && this.hooks.onDialogue) await this.hooks.onDialogue(ev.dialogue);
      for (const sp of (ev.spawn || [])) await this.spawnAlly(sp.id, sp.x, sp.y);
    }
    if (this.ended) return;

    // 턴 순서: 민첩 내림차순 (동률 시 아군 우선 → 편성 순서)
    const idx = (u) => this.units.indexOf(u);
    this.roundOrder = this.units.filter(u => u.alive).slice().sort((a, b) => {
      if (b.agi !== a.agi) return b.agi - a.agi;
      if (a.team !== b.team) return a.team === 'ally' ? -1 : 1;
      return idx(a) - idx(b);
    });
    if (this.hooks.onOrderChange) this.hooks.onOrderChange(this.roundOrder);
    if (this.hooks.onPhase) await this.hooks.onPhase('ally', this.turn);

    // 아군 페이즈
    for (const u of this.roundOrder) {
      if (this.ended) return;
      if (!u.alive || u.team !== 'ally') continue;
      this.activeUnit = u; this.moved = false; this.moveOrigin = null;
      u.acted = false;
      if (this.hasStatus(u, 'stun') || this.hasStatus(u, 'frozen')) { u.acted = true; continue; }
      if (this.hooks.onFocus) await this.hooks.onFocus(u);
      if (u.isNpc) {
        await sleep(280);
        await this.aiAct(u, 'ally');
      } else {
        await new Promise((resolve) => { this.playerResolver = resolve; });
      }
      await this.checkBossPhase();
      if (this.ended) return;
      await this.checkEnd();
      if (this.ended) return;
    }

    // 적군 페이즈
    if (this.hooks.onPhase) await this.hooks.onPhase('enemy', this.turn);
    for (const u of this.roundOrder) {
      if (this.ended) return;
      if (!u.alive || u.team !== 'enemy') continue;
      if (u.surrendered) { u.acted = true; continue; }
      this.activeUnit = u; this.moved = false; this.moveOrigin = null; u.acted = false;
      if (this.hooks.onFocus) await this.hooks.onFocus(u);
      await sleep(220);
      await this.aiAct(u, 'enemy');
      await this.checkBossPhase();
      if (this.ended) return;
      await this.checkEnd();
      if (this.ended) return;
    }
    if (!this.ended) await this.beginRound();
  }

  finishPlayerTurn() {
    // v0.3.0: 행동 확정 시점 — 이동 중 자동 획득한 보물상자(임시 지급)를 최종 확정한다(이후 되돌리기 불가).
    if (this.pendingChest) this.commitChest();
    if (this.hooks.onActionConfirm) this.hooks.onActionConfirm();
    if (this.playerResolver) { const r = this.playerResolver; this.playerResolver = null; r(); }
  }

  async spawnAlly(charId, x, y) {
    if (this.units.some(u => u.alive && u.charId === charId)) return null;
    // v0.2.9: 합류 위치가 점유되어 있으면 가까운 빈 칸으로 보정한다(유닛 칸 중복 방지).
    const free = this.findFreeTileNear(x, y);
    x = free[0]; y = free[1];
    let member = this.save.party[charId];
    let isNew = false;
    if (!member) {
      const avg = this.avgLevel();
      member = makeMember(this.save, charId, DATA, avg);
      isNew = true;
    }
    const u = makeBattleAlly(this.save, member, x, y);
    u.justJoined = isNew;
    this.units.push(u);
    if (isNew && !this.joined.includes(charId)) this.joined.push(charId);
    if (this.hooks.onSpawn) await this.hooks.onSpawn(u);
    if (this.hooks.onOrderChange) this.hooks.onOrderChange(this.roundOrder);
    return u;
  }

  avgLevel() {
    const ls = (this.save.order || []).map(id => this.save.party[id]).filter(Boolean).map(m => m.level);
    if (!ls.length) return 1;
    return Math.max(1, Math.round(ls.reduce((a, b) => a + b, 0) / ls.length));
  }

  // ---------- 이동 ----------
  reachableFor(unit) {
    return computeReachable(this, unit);
  }

  // v0.2.8: 유닛 타일 좌표 확정의 단일 경로 — 논리 좌표(unit.x/y)와 렌더러 캐시(스프라이트·2D 레코드)를 항상 함께 확정한다.
  //  이동 확정(doMove) · 이동 취소(undoMove) 모두 이 함수만 거쳐 v0.2.4 이동 잔상/스냅백이 재발하지 않게 한다.
  syncUnitTile(unit, x, y) {
    unit.x = x; unit.y = y;
    if (this.hooks.onSyncUnit) this.hooks.onSyncUnit(unit, x, y);
  }

  // v0.2.8: 이동 취소 가능 여부 — 아군이 이번 턴에 이동만 마치고 행동(공격·스킬·도구·대기)을 아직 확정하지 않았을 때
  canUndoMove(unit) {
    const u = unit || this.activeUnit;
    if (!u || !u.alive || u.team !== 'ally' || u.isNpc) return false;
    if (this.phase !== 'ally' || u.acted) return false;
    if (!this.moved || !this.moveOrigin) return false;
    return !(u.x === this.moveOrigin.x && u.y === this.moveOrigin.y);
  }

  async doMove(unit, tx, ty, reach) {
    // v0.2.9: 통과(dist)와 착지(tiles/set)를 구분한다. dist에 들어 있는 점유 타일(통과 가능한 아군·비행 경유지)로는
    //  이동을 마칠 수 없다. 클릭·AI·내부 호출 모두 이 단일 관문을 지나므로 유닛 칸 중복이 재발하지 않는다.
    if (!unit || !unit.alive) return false;
    if (tx === unit.x && ty === unit.y) return false;
    const r = reach || computeReachable(this, unit);
    const tk = key(tx, ty);
    if (!r.dist.has(tk)) return false;
    if (!r.set || !r.set.has(tk)) return false;
    if (!canLandAt(this, unit, tx, ty)) return false;
    const path = buildPath(r.prev, r.start, tk);
    if (!path.length) return false;
    const from = [unit.x, unit.y];
    // v0.2.8: 이동 취소(Undo Move)를 위해 출발 타일·경로·바라보던 방향을 기록한다(행동 확정 전까지 유지).
    this.moveOrigin = { x: from[0], y: from[1], dir: unit.dir, path: path.map(p => [p[0], p[1]]) };
    try {
      if (this.hooks.onMove) await this.hooks.onMove(unit, path, from);
    } finally {
      // v0.2.4(이동 잔상 핫픽스): 이동 연출이 끝나면(중간에 끊겨도) 유닛 좌표를 도착 타일로 확정한다.
      //  v0.2.8: 논리 좌표와 렌더 캐시를 함께 맞추는 syncUnitTile 하나로 통일한다.
      this.syncUnitTile(unit, tx, ty);
    }
    // 마지막 이동 방향으로 회전
    const last = path[path.length - 1];
    const prevPos = path.length > 1 ? path[path.length - 2] : from;
    if (last[0] !== prevPos[0] || last[1] !== prevPos[1]) {
      unit.dir = dirFromVector(last[0] - prevPos[0], last[1] - prevPos[1]);
    }
    this.moved = true;
    // v0.3.0: 보물상자 타일로 이동하면 별도 커맨드 없이 자동으로 열린다(되돌리기 시 원상 복구).
    const chestRes = this.openChestOnTile(unit, tx, ty);
    if (chestRes && this.hooks.onChestOpen) await this.hooks.onChestOpen(chestRes.chest, chestRes.loot, unit);
    if (this.hooks.onAfterMove) await this.hooks.onAfterMove(unit);
    return true;
  }

  // v0.2.8: 이동 취소(Undo Move) — 행동을 확정하기 전이라면 언제든 출발 타일로 완전히 되돌린다.
  //  같은 이동 연출(animateMove)로 역경로를 걸어 돌아가고, 좌표 확정은 doMove와 같은 syncUnitTile로 처리한다.
  //  턴을 소모하지 않으며(moved=false · acted=false · turn 그대로) 출발 타일·방향까지 원상 복구한다.
  async undoMove(unit) {
    const u = unit || this.activeUnit;
    if (!this.canUndoMove(u)) return false;
    const o = this.moveOrigin;
    // 역경로: 도착 타일에서 출발 타일로 한 칸씩(첫 스텝은 도착 타일의 바로 앞 칸)
    const backPath = o.path.slice(0, -1).reverse().concat([[o.x, o.y]]);
    try {
      if (this.hooks.onUndoMove) await this.hooks.onUndoMove(u, backPath, o);
      else if (this.hooks.onMove) await this.hooks.onMove(u, backPath, [u.x, u.y]);
    } finally {
      this.syncUnitTile(u, o.x, o.y);
      u.dir = o.dir;
      u.acted = false;
      this.moved = false;
      this.moveOrigin = null;
    }
    // v0.3.0: 이동 취소 — 이 이동으로 자동 개봉했던 보물상자(아직 확정 전)를 닫고 아이템을 회수한다.
    if (this.pendingChest && this.pendingChest.unitId === u.uid) {
      const pc = this.revertChest();
      if (pc && this.hooks.onChestRevert) await this.hooks.onChestRevert(pc);
    }
    return true;
  }

  // ---------- 행동 ----------
  getSkillDef(unit, skillId) {
    if (skillId === unit.attackSkill || skillId === 'basic') return basicAttack(unit);
    const sk = DATA.skills[skillId];
    return sk || null;
  }

  targetableFor(unit, sk) {
    const tiles = candidateTiles(this, unit, sk);
    const map = new Map();
    for (const [x, y] of tiles) map.set(key(x, y), [x, y]);
    return map;
  }

  canUseSkill(unit, sk) {
    if (!sk) return false;
    if ((sk.mp || 0) > unit.mp) return false;
    if (this.hasStatus(unit, 'stun') || this.hasStatus(unit, 'frozen')) return false;
    return true;
  }

  async act(unit, sk, tx, ty) {
    if (this.busy) return { ok: false };
    this.busy = true;
    try {
      const res = await this.resolveAction(unit, sk, tx, ty);
      return res;
    } finally {
      this.busy = false;
    }
  }

  async resolveAction(unit, sk, tx, ty) {
    const targetU = unitAt(this, tx, ty);
    const result = { ok: true, targets: [], actor: unit, skill: sk };
    // v0.3.0: 스킬 숙련 누적 (2회차 승계용)
    if (unit.team === 'ally' && !unit.isNpc && unit.charId) recordMastery(this.save, unit.charId, sk.id);

    const applyEffect = (tu, effect) => {
      if (!effect || !effect.type) return;
      if (effect.type === 'cleanse') {
        this.removeStatuses(tu);
        if (effect.value) this.addStatus(tu, 'def_up', effect.turns || 2, effect.value);
        return;
      }
      if (effect.type === 'fly' || effect.type === 'flying_grant') {
        tu.flyingTurns = Math.max(tu.flyingTurns || 0, effect.turns || 2);
        this.addStatus(tu, effect.type, effect.turns || 2, 1);
        return;
      }
      this.addStatus(tu, effect.type, effect.turns || 2, effect.value || 0);
    };

    if (sk.target === 'tile') {
      // 지형 스킬 — 빙판 부르기: 대상 지점 반경을 빙판으로 바꾼다
      unit.mp = Math.max(0, unit.mp - (sk.mp || 0));
      const area = areaFor(this, unit, sk, tx, ty);
      const changed = [];
      for (const [ax, ay] of area) {
        const t = terrainAt(this.stage, ax, ay);
        if (!t || t.block) continue;
        if (this.setTile(ax, ay, 'i')) changed.push([ax, ay]);
      }
      if (changed.length && this.hooks.onTerrainChange) await this.hooks.onTerrainChange(changed, 'i');
      if (this.hooks.onAct) await this.hooks.onAct(unit, targetU || unit, sk, { kind: 'buff', text: sk.name });
      result.text = sk.name;
    } else if (sk.shape === 'self' || sk.target === 'self' || sk.shape === 'self_aoe') {
      // 자신 대상 버프 / 자기중심 범위
      unit.mp = Math.max(0, unit.mp - (sk.mp || 0));
      if (sk.shape === 'self_aoe' && (sk.kind === 'buff' || sk.kind === 'debuff')) {
        // 자기중심 아군 버프 (왕국의 방패 · 화염 장막 · 성광의 날개)
        const area = areaFor(this, unit, sk, unit.x, unit.y);
        const hits = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (!tu || !tu.alive || tu.team !== unit.team) continue;
          applyEffect(tu, sk.effect);
          hits.push({ target: tu, kind: 'status' });
        }
        if (!hits.length && unit.team === unit.team) { applyEffect(unit, sk.effect); hits.push({ target: unit, kind: 'status' }); }
        result.targets = hits;
        if (this.hooks.onAct) await this.hooks.onAct(unit, unit, sk, { kind: 'buff', text: this.statusLabel(sk) });
        await this.playStatFx(unit, sk);
      } else if (sk.shape === 'self_aoe') {
        const area = areaFor(this, unit, sk, unit.x, unit.y);
        const hits = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (tu && tu.team !== unit.team) hits.push(await this.applyAttack(unit, tu, sk));
        }
        result.targets = hits;
        await this.afterHits(unit, hits);
      } else {
        applyEffect(unit, sk.effect);
        if (this.hooks.onAct) await this.hooks.onAct(unit, unit, sk, { kind: 'buff', text: this.statusLabel(sk) });
        await this.playStatFx(unit, sk);
      }
      result.text = this.statusLabel(sk);
    } else if (targetU) {
      // 대상 중심 (단일/반경/십자/직선)
      unit.mp = Math.max(0, unit.mp - (sk.mp || 0));
      const area = areaFor(this, unit, sk, tx, ty);
      if (sk.kind === 'heal' || (sk.target === 'ally' && sk.kind !== 'debuff')) {
        const hits = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (!tu || tu.team !== unit.team || !tu.alive) continue;
          let amount = this.computeHeal(unit, tu, sk);
          const variance = 0.97 + this.rng() * 0.06;
          amount = Math.max(1, Math.floor(amount * variance));
          const before = tu.hp;
          tu.hp = Math.min(tu.maxHp, tu.hp + amount);
          applyEffect(tu, sk.effect);
          hits.push({ target: tu, amount: tu.hp - before, kind: 'heal' });
        }
        result.targets = hits;
        if (hits.length) {
          if (this.hooks.onAct) await this.hooks.onAct(unit, targetU, sk, { kind: 'heal', hits });
          if (this.hooks.onHeal) for (const hh of hits) await this.hooks.onHeal(hh.target, hh.amount);
        }
      } else if (sk.kind === 'buff' || sk.kind === 'debuff') {
        const hits = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (!tu || !tu.alive) continue;
          if (sk.target === 'enemy' && tu.team === unit.team) continue;
          if (sk.target === 'ally' && tu.team !== unit.team) continue;
          applyEffect(tu, sk.effect);
          hits.push({ target: tu, kind: 'status' });
        }
        result.targets = hits;
        if (this.hooks.onAct) await this.hooks.onAct(unit, targetU, sk, { kind: 'buff' });
        await this.playStatFx(targetU, sk);
        result.text = this.statusLabel(sk);
      } else {
        // 공격형
        const hits = [];
        const targets = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (!tu || tu.team === unit.team || !tu.alive) continue;
          targets.push(tu);
        }
        // H1: 불 스킬로 빙판 타일을 초원으로 녹인다(1회 피해 0, 지형만 변경)
        if (this.stage.gimmick && this.stage.gimmick.type === 'ice' && sk.element === 'fire') {
          const melted = [];
          for (const [ax, ay] of area) {
            const t = terrainAt(this.stage, ax, ay);
            if (t && t.id === 'ice' && this.setTile(ax, ay, 'g')) melted.push([ax, ay]);
          }
          if (melted.length && this.hooks.onTerrainChange) await this.hooks.onTerrainChange(melted, 'g');
        }
        if (this.hooks.onAct) await this.hooks.onAct(unit, targetU, sk, { kind: 'attack', targets });
        for (const tu of targets) {
          if (!tu.alive) continue;
          const r = await this.applyAttack(unit, tu, sk, { attackPre: true });
          hits.push(r);
        }
        result.targets = hits;
        await this.afterHits(unit, hits);
      }
    } else if (this.stage.gimmick && this.stage.gimmick.type === 'ice' && sk.element === 'fire') {
      // H1: 유닛이 없는 빙판 타일 조준 — 피해 없이 빙판만 초원으로 녹인다
      unit.mp = Math.max(0, unit.mp - (sk.mp || 0));
      const area = areaFor(this, unit, sk, tx, ty);
      const melted = [];
      for (const [ax, ay] of area) {
        const tt = terrainAt(this.stage, ax, ay);
        if (tt && tt.id === 'ice' && this.setTile(ax, ay, 'g')) melted.push([ax, ay]);
      }
      if (melted.length && this.hooks.onTerrainChange) await this.hooks.onTerrainChange(melted, 'g');
      if (this.hooks.onAct) await this.hooks.onAct(unit, unit, sk, { kind: 'buff', text: sk.name });
      result.text = sk.name;
      result.melted = melted;
    }
    unit.acted = true;
    return result;
  }

  // 지형 타일 변경 (전투 런타임 사본만 변경)
  setTile(x, y, ch) {
    if (!this.stage.ground[y] || this.stage.ground[y][x] === undefined) return false;
    if (this.stage.ground[y][x] === ch) return false;
    this.stage.ground[y][x] = ch;
    return true;
  }

  statusLabel(sk) {
    if (!sk.effect) return '';
    const names = { weaken: '약화', def_up: '방어 강화', atk_up: '공격 강화', evade_up: '회피 상승', taunt: '도발', def_down: '방어 약화', cleanse: '정화',
      dmg_taken_down: '받는 피해 감소', dmg_taken_up: '무방비', frozen: '빙결', flying_grant: '상승기류', burn: '화상' };
    return names[sk.effect.type] || '';
  }

  async playStatFx(target, sk) {
    if (this.hooks.onStatFx) await this.hooks.onStatFx(target, sk);
  }

  async applyAttack(att, def, sk, opts = {}) {
    const hits = sk.hits || 1;
    const out = { target: def, total: 0, crit: false, miss: false, em: null, flank: null, elements: [], killed: false };
    let anyHit = false;
    // v0.3.0: 무적(페이즈 전환 · H4 성광 좌대 · H5) / 빙결의 벽(에른 서포트)
    if (this.isInvulnerable(def)) {
      if (this.hooks.onActHit) await this.hooks.onActHit(att, def, sk, { invuln: true, dmg: 0, miss: false });
      return { target: def, total: 0, crit: false, miss: false, invuln: true, elements: [], killed: false };
    }
    if (def.shieldCharges > 0) {
      def.shieldCharges -= 1;
      if (this.hooks.onActHit) await this.hooks.onActHit(att, def, sk, { shield: true, dmg: 0, miss: false });
      return { target: def, total: 0, crit: false, miss: false, shield: true, elements: [], killed: false };
    }
    for (let i = 0; i < hits; i++) {
      if (!def.alive) break;
      const calc = this.computeAttack(att, def, sk);
      const roll = this.rng() * 100;
      let evadeBonus = this.hasStatus(def, 'evade_up') ? 30 : 0;
      const hitChance = clamp(calc.hit - evadeBonus, 10, 100);
      if (roll >= hitChance) {
        out.miss = true;
        if (this.hooks.onActHit) await this.hooks.onActHit(att, def, sk, { miss: true, dmg: 0 });
        continue;
      }
      anyHit = true;
      const critRoll = this.rng() * 100;
      const isCrit = critRoll < calc.crit;
      const variance = 0.95 + this.rng() * 0.10;
      let dmg = Math.max(1, Math.floor(calc.dmg * variance * (isCrit ? DATA.balance.crit.mult : 1)));
      def.hp = Math.max(0, def.hp - dmg);
      out.total += dmg; out.crit = out.crit || isCrit; out.em = calc.em; out.flank = calc.flank;
      out.heightMult = calc.heightMult; out.dirMult = calc.dirMult; out.elements.push(calc.skEl);
      if (this.hooks.onActHit) {
        await this.hooks.onActHit(att, def, sk, { dmg, crit: isCrit, miss: false, em: calc.em, flank: calc.flank, element: calc.skEl });
      }
      // 상태이상 부여
      if (sk.effect && sk.effect.type && sk.effect.type !== 'cleanse' && def.alive) {
        const chance = sk.effect.chance ?? 100;
        if (this.rng() * 100 < chance) this.addStatus(def, sk.effect.type, sk.effect.turns || 2, sk.effect.value || 0);
      }
      // v0.3.1: 보조 상태이상(extraEffect — 예: 절대영도 빙결) — 새 타입 frozen 실사용 경로
      if (sk.extraEffect && sk.extraEffect.type && def.alive) {
        const c2 = sk.extraEffect.chance ?? 100;
        if (this.rng() * 100 < c2) this.addStatus(def, sk.extraEffect.type, sk.extraEffect.turns || 1, sk.extraEffect.value || 0);
      }
      // 흡혈
      if (sk.lifesteal && att.alive) {
        const heal = Math.max(1, Math.floor(dmg * sk.lifesteal));
        const before = att.hp;
        att.hp = Math.min(att.maxHp, att.hp + heal);
        if (this.hooks.onHeal && att.hp > before) await this.hooks.onHeal(att, att.hp - before);
      }
      if (def.hp <= 0) {
        def.alive = false; def.statuses = [];
        out.killed = true;
        if (def.team === 'enemy' && def.enemyId) recordCodex(this.save, def.enemyId);
        if (this.hooks.onDeath) await this.hooks.onDeath(def, att);
        // v0.3.1(P0-2): 막타 1인 독식 폐지 — 격파 EXP 는 정산 시 출격 전원에게 지급
      }
      if (hits > 1) await sleep(140);
    }
    if (out.miss && !anyHit && this.hooks.onActHit) { /* miss already reported */ }
    return out;
  }

  // v0.3.1(P0-1/P0-2): 격파 EXP = round((10+4×적Lv)×보스배율×(1+max(0,적Lv−4)/11)) × 페이즈 수(다페이즈 보스)
  killExpOf(enemy) {
    const b = DATA.balance.exp;
    const mult = b.bossMult[enemy.bossKind || 'normal'] || 1;
    const off = b.killLvOffset ?? 4, div = b.killLvDiv ?? 11;
    const lv = enemy.level || 1;
    const base = Math.round((b.killBase + b.killPerLv * lv) * mult * (1 + Math.max(0, lv - off) / div));
    const ph = (b.bossPhaseExp && (enemy.bossKind || 'normal') === 'boss' && enemy.phases && enemy.phases.length > 1) ? enemy.phases.length : 1;
    return base * ph;
  }

  async afterHits(unit, hits) {
    if (unit.team === 'ally' && !unit.isNpc) return;
  }

  // ---------- 도구 사용 ----------
  canUseItem(unit, item) {
    return !!item;
  }

  async useItem(unit, itemId, tx, ty) {
    const it = DATA.items.consumables[itemId];
    if (!it) return { ok: false };
    const target = unitAt(this, tx, ty);
    if (!target) return { ok: false };
    const e = it.use || {};
    if (e.hp) {
      const before = target.hp; target.hp = Math.min(target.maxHp, target.hp + e.hp);
      if (this.hooks.onHeal) await this.hooks.onHeal(target, target.hp - before, it.name);
    }
    if (e.mp) {
      const before = target.mp; target.mp = Math.min(target.maxMp, target.mp + e.mp);
      if (this.hooks.onHeal) await this.hooks.onHeal(target, target.mp - before, it.name, 'mp');
    }
    if (e.cleanse) this.removeStatuses(target);
    if (e.status === 'evade_up') this.addStatus(target, 'evade_up', 1, 0.3);
    if (e.revive) {
      target.alive = true; target.hp = Math.max(1, Math.floor(target.maxHp * e.revive)); target.acted = true; target.statuses = [];
      if (this.hooks.onSpawn) await this.hooks.onSpawn(target, true);
    }
    unit.acted = true;
    return { ok: true };
  }

  async waitUnit(unit) {
    // v0.2.9: 대기 시에도 다른 생존 유닛과 같은 칸에 머무르는 일이 없도록 방어한다(정상 흐름에서는 항상 단독 점유).
    if (!unit || !unit.alive) return { ok: false };
    if (unitAt(this, unit.x, unit.y) !== unit) return { ok: false };
    unit.guarding = true;
    const regen = Math.max(1, Math.ceil(unit.maxMp * DATA.balance.mpRegen.wait));
    const before = unit.mp;
    unit.mp = Math.min(unit.maxMp, unit.mp + regen);
    if (unit.mp > before && this.hooks.onHeal) await this.hooks.onHeal(unit, unit.mp - before, '대기 회복', 'mp');
    unit.acted = true;
    if (this.hooks.onToast) this.hooks.onToast && 0;
    return { ok: true };
  }

  // ---------- AI 행동 ----------
  aiAct(unit, team) {
    if (unit.surrendered) {
      unit.acted = true;
      if (unit.team === 'ally' && !unit.isNpc) this.finishPlayerTurn();
      return Promise.resolve();
    }
    const action = chooseAction(this, unit);
    if (!action) {
      unit.acted = true;
      if (unit.team === 'ally' && !unit.isNpc) this.finishPlayerTurn();
      return Promise.resolve();
    }
    const run = async () => {
      // v0.2.9: AI도 착지 가능 타일(빈 칸)일 때만 이동한다 — dist(통과 그래프)가 아니라 reach.set + canLandAt 으로 검증해
      //  아군·적군·비행 유닛이 같은 칸에 겹쳐 서는 일을 막는다.
      if (action.tile && (action.tile[0] !== unit.x || action.tile[1] !== unit.y)) {
        const reach = computeReachable(this, unit);
        const tk = key(action.tile[0], action.tile[1]);
        if (reach.set && reach.set.has(tk) && canLandAt(this, unit, action.tile[0], action.tile[1])) {
          await this.doMove(unit, action.tile[0], action.tile[1], reach);
        }
      }
      if (action.type === 'attack' || action.type === 'skill') {
        await this.act(unit, action.skill, action.target[0], action.target[1]);
      } else if (action.type === 'heal') {
        await this.act(unit, action.skill, action.target[0], action.target[1]);
      }
      unit.acted = true;
      if (unit.team === 'ally' && !unit.isNpc) this.finishPlayerTurn();
    };
    return run();
  }

  // ---------- v0.3.0: 라운드 기믹 (빙판 확장 · 좌대 잠식 · 황혼의 총식) ----------
  async runRoundGimmicks() {
    const g = this.gimmick || {};
    const boss = this.units.find(u => u.team === 'enemy' && u.isBoss);
    if (g.type === 'ice' && boss && boss.alive) {
      // 서리 사도의 한파 — 턴마다 빙판 2칸 확장
      const cands = [];
      for (let y = 0; y < this.stage.mapH; y++) for (let x = 0; x < this.stage.mapW; x++) {
        if (this.stage.ground[y][x] !== 'g') continue;
        if (unitAt(this, x, y)) continue;
        let near = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.stage.ground[y + dy] !== undefined && this.stage.ground[y + dy][x + dx] === 'i') near = true;
        }
        if (near) cands.push([x, y]);
      }
      const pick = cands.sort(() => this.rng() - 0.5).slice(0, 2);
      const changed = [];
      for (const [x, y] of pick) if (this.setTile(x, y, 'i')) changed.push([x, y]);
      if (changed.length && this.hooks.onTerrainChange) await this.hooks.onTerrainChange(changed, 'i');
    }
    if (g.type === 'pedestals' && boss && boss.alive) {
      const phase = boss.phase || 1;
      const h5 = DATA.balance.h5 || {};
      const interval = phase === 1 ? 3 : (phase === 2 || phase === 3 ? 2 : 0);
      if (interval && this.turn > 1 && this.turn % interval === 0) {
        const empty = this.pedestals.filter(p => p.state === 'empty');
        if (empty.length) {
          const p = empty[Math.floor(this.rng() * empty.length)];
          p.state = 'corrupted';
          if (this.hooks.onPedestal) await this.hooks.onPedestal(p, this.pedestals);
        }
      }
      const corrupted = this.pedestals.filter(p => p.state === 'corrupted').length;
      // v0.3.1(P0-4): 잠식 5기 이상 → 황혼의 총식 (전장 30% HP 피해 · 전투당 1회)
      if (phase < 4 && corrupted >= (h5.corruptThreshold || 5) && !(h5.eclipseOnce !== false && this.eclipseStruck)) {
        this.eclipseStruck = true;
        const dmgPct = h5.eclipseDmgPct || 0.3;
        if (this.hooks.onEclipse) await this.hooks.onEclipse('strike');
        for (const u of this.units) {
          if (!u.alive || u.team !== 'ally') continue;
          const dmg = Math.max(1, Math.floor(u.maxHp * dmgPct));
          u.hp = Math.max(0, u.hp - dmg);
          if (this.hooks.onActHit) await this.hooks.onActHit(boss, u, { id: 'eclipse', name: '황혼의 총식', element: 'dark' }, { dmg, crit: false, miss: false, element: 'dark' });
          if (u.hp <= 0) { u.alive = false; u.statuses = []; if (this.hooks.onDeath) await this.hooks.onDeath(u, boss); }
        }
        if (this.hooks.onPedestal) await this.hooks.onPedestal(null, this.pedestals);
      }
      if (phase === 4 && this.eclipseCount !== null && !this.eclipseNegated) {
        this.eclipseCount -= 1;
        if (this.hooks.onEclipseCount) await this.hooks.onEclipseCount(this.eclipseCount);
        if (this.eclipseCount <= 0) {
          // v0.3.1(P0-4): 정화 인정(잠식 0기) 또는 5/7기 봉인 시 총식 무효
          if (this.p4SealOk()) {
            this.eclipseNegated = true; this.eclipseCount = null;
            this.addStatus(boss, 'dmg_taken_up', 2, h5.unprotectedDmgUp || 0.3);
            if (this.hooks.onEclipse) await this.hooks.onEclipse('negated');
          } else {
            if (this.hooks.onEclipse) await this.hooks.onEclipse('fail');
            this.endBattle('defeat');
            return;
          }
        }
      }
    }
  }

  // ---------- v0.3.0: NG+ 전용 분기 (B1 · ERN · B2 · B3) ----------
  async triggerBranch(tag) {
    const flags = this.save.flags;
    if (tag === 'B1') {
      await this.hooks.onDialogue('nv_ch1_3_choice');
      const k = this.units.find(u => u.enemyId === 'karnon');
      if (flags.ch1_3_karnon_saved) {
        if (k) { k.surrendered = true; k.hp = Math.max(1, k.hp); k.statuses = []; k.phase2 = null; }
        this.save.ngPlusState.companionBonds.karnon = (this.save.ngPlusState.companionBonds.karnon || 0) + 20;
        if (this.hooks.onBranch) await this.hooks.onBranch('B1', 'saved');
      } else if (this.hooks.onBranch) await this.hooks.onBranch('B1', 'cut');
      return true;
    }
    if (tag === 'ERN') {
      await this.hooks.onDialogue('nv_karnon_02');
      const k = this.units.find(u => u.enemyId === 'frost_mask_knight');
      if (flags.ch3_3_ern_saved) {
        if (k) { k.surrendered = true; k.hp = Math.max(1, k.hp); k.statuses = []; }
        this.save.ngPlusState.companionBonds.ern = (this.save.ngPlusState.companionBonds.ern || 0) + 20;
        if (this.hooks.onBranch) await this.hooks.onBranch('ERN', 'saved');
      } else if (this.hooks.onBranch) await this.hooks.onBranch('ERN', 'cut');
      return true;
    }
    if (tag === 'B3') {
      await this.hooks.onDialogue('nv_ch4_4_choice');
      if (flags.ch4_4_pursue) {
        const ki = flags.keyItems || {};
        const ev = ['duke_letter', 'karnon_ring', 'sewer_key'].filter(id => (ki[id] || 0) > 0).length;
        const need = (DATA.balance.branch && DATA.balance.branch.evidenceNeed) || 2;
        if (ev >= need) {
          flags.ch4_4_valdren_exposed = true;
          flags.valdren_resolved = 'exposed';
          const bonds = this.save.ngPlusState.companionBonds;
          if ((this.save.recruited || []).includes('karnon')) bonds.karnon = (bonds.karnon || 0) + 10;
          if ((this.save.recruited || []).includes('leonard')) bonds.leonard = (bonds.leonard || 0) + 10;
          this.exposedValdren = true;
          await this.hooks.onDialogue('nv_ch4_4_reveal');
          const boss = this.units.find(u => u.enemyId === 'valdren');
          if (boss) { boss.surrendered = true; boss.alive = true; }
          this.endBattle('victory');
          return true;
        }
      }
      if (this.hooks.onBranch) await this.hooks.onBranch('B3', 'fail');
      return false;
    }
    return false;
  }

  // ---------- 보스 페이즈 (다중 페이즈 + 1회차 2페이즈 호환) ----------
  async checkBossPhase() {
    for (const u of this.units) {
      if (!u.alive || !u.isBoss) continue;
      // 2회차 전용 분기 트리거 (HP 임계)
      if (this.shouldBranch() && !this.branchChosen) {
        if (this.stage.branch === 'B1' && u.enemyId === 'karnon' && u.phase === 1 && u.hp <= u.maxHp * ((DATA.balance.branch && DATA.balance.branch.b1HpPct) || 0.3)) {
          this.branchChosen = true;
          await this.triggerBranch('B1');
          if (this.ended) return;
        } else if (this.stage.branch === 'ERN' && u.enemyId === 'frost_mask_knight' && this.save.flags.ch1_3_karnon_saved && u.phase === 1 && u.hp <= u.maxHp * ((DATA.balance.branch && DATA.balance.branch.ernHpPct) || 0.25)) {
          this.branchChosen = true;
          await this.triggerBranch('ERN');
          if (this.ended) return;
        }
      }
      if (u.surrendered) continue;
      if (u.phases && u.phases.length > 1) {
        while (u.phase < u.phases.length && u.alive) {
          const nextP = u.phases[u.phase];
          const pct = nextP.hpPct != null ? nextP.hpPct : 0.5;
          if (u.hp > u.maxHp * pct) break;
          // B3: 발드렌 공작 1페이즈 격파 후 선택지 (2회차 + 메달)
          if (this.stage.branch === 'B3' && u.enemyId === 'valdren' && u.phase === 1 && this.shouldBranch() && !this.branchChosen) {
            this.branchChosen = true;
            await this.triggerBranch('B3');
            if (this.ended) return;
          }
          u.phase += 1;
          const cur = u.phases[u.phase - 1];
          if (cur.hp) { u.maxHp = cur.hp; u.hp = cur.hp; }
          if (cur.atkMult) u.atk = Math.round(u.atk * cur.atkMult);
          for (const sid of (cur.unlock || [])) if (!u.skills.includes(sid)) u.skills.unshift(sid);
          if (cur.invuln != null) u.invulnTurns = cur.invuln;
          u.phaseName = cur.name || null;
          // H4 3페이즈: 성광 좌대 위치 한 번 이동
          if (this.gimmick && this.gimmick.type === 'radiance' && u.phase === 3 && this.gimmick.altPedestals) {
            const alt = this.gimmick.altPedestals;
            this.pedestals.forEach((p, i) => {
              this.setTile(p.x, p.y, 'o');
              if (alt[i]) { p.x = alt[i][0]; p.y = alt[i][1]; this.setTile(p.x, p.y, 'p'); }
            });
            if (this.hooks.onPedestal) await this.hooks.onPedestal(null, this.pedestals);
          }
          // H5 P4: 총식 5턴 예고 (v0.3.1 P0-4: 3턴 → 5턴)
          const eclipseNow = !!(this.stage.isTrueFinal && u.phase === 4);
          if (eclipseNow) {
            this.eclipseCount = (DATA.balance.h5 && DATA.balance.h5.eclipseTurns) || 5;
            if (this.hooks.onEclipseCount) await this.hooks.onEclipseCount(this.eclipseCount);
          }
          const dlg = (this.stage.isTrueFinal && u.enemyId === 'nyx_true') ? ('nv_h5_mid_' + Math.min(3, u.phase - 1)) : null;
          if (this.hooks.onBossPhase) await this.hooks.onBossPhase(u, cur.line, u.phaseName, u.phase, u.phases.length, dlg);
          if (dlg && this.hooks.onDialogue) await this.hooks.onDialogue(dlg);
          if (this.stage.isTrueFinal) await this.triggerH5Supports(u.phase);
          if (this.ended) return;
        }
      } else if (u.phase2 && u.phase < 2 && u.hp <= u.maxHp * u.phase2.hpPct) {
        // v0.2.9 기존 2페이즈 (1회차 호환)
        u.phase = 2;
        const heal = Math.round(u.maxHp * u.phase2.healPct);
        u.hp = Math.min(u.maxHp, u.hp + heal);
        u.atk = Math.round(u.atk * u.phase2.atkMult);
        for (const sid of (u.phase2.unlock || [])) if (!u.skills.includes(sid)) u.skills.unshift(sid);
        if (this.hooks.onBossPhase) await this.hooks.onBossPhase(u, u.phase2.line, heal);
      }
    }
  }

  // H5 4인 서포트 — 페이즈 전환마다 (합류 + 생존 시) 각 1회
  async triggerH5Supports(phase) {
    const g = this.gimmick || {};
    const list = g.supports || [];
    const recruited = this.save.recruited || [];
    for (const cid of list) {
      if (!recruited.includes(cid)) continue;
      const sup = this.units.find(x => x.team === 'ally' && x.charId === cid && x.alive && !x.isNpc);
      if (!sup) continue;
      const allies = this.units.filter(x => x.alive && x.team === 'ally');
      if (cid === 'leonard') {
        for (const a of allies) this.addStatus(a, 'atk_up', 2, 0.15);
        if (this.hooks.onSupport) await this.hooks.onSupport(sup, '왕명: 일곱 별의 서약', 'allies');
      } else if (cid === 'karnon') {
        if (!this.karnonReviveUsed) {
          const downed = this.units.find(x => x.team === 'ally' && !x.isNpc && !x.alive);
          if (downed) {
            downed.alive = true; downed.hp = Math.max(1, Math.floor(downed.maxHp * 0.3)); downed.statuses = [];
            this.karnonReviveUsed = true;
            if (this.hooks.onRevive) await this.hooks.onRevive(downed);
            if (this.hooks.onSupport) await this.hooks.onSupport(sup, '불씨의 재생', 'revive');
          }
        }
      } else if (cid === 'ern') {
        for (const a of allies) {
          a.shieldCharges = (a.shieldCharges || 0) + 1; // 원거리 1회 무효
          this.addStatus(a, 'dmg_taken_down', 2, 0.2);  // v0.3.1(P0-5): 받는 피해 −20%(2턴) — 신규 상태 타입
        }
        if (this.hooks.onSupport) await this.hooks.onSupport(sup, '빙결의 벽', 'shield');
      } else if (cid === 'ciel') {
        for (const a of allies) a.flyingTurns = Math.max(a.flyingTurns || 0, 2);
        if (this.hooks.onSupport) await this.hooks.onSupport(sup, '상승기류', 'fly');
      }
    }
    if (this.hooks.onOrderChange) this.hooks.onOrderChange(this.roundOrder);
  }

  // ---------- 승패 ----------
  async checkEnd() {
    if (this.ended) return true;
    const aliveEnemies = this.units.filter(u => u.alive && u.team === 'enemy');
    const aliveAllies = this.units.filter(u => u.alive && u.team === 'ally');
    let win = false;
    if (this.stage.isTrueFinal) {
      const bossAlive = aliveEnemies.some(u => u.isBoss);
      // v0.3.1(P0-4): 보스 격파 + P4 봉인 요구 완화(정화 인정 또는 5/7기)
      win = !bossAlive && this.pedestals.length > 0 && this.p4SealOk();
    } else if (this.sewerPhase) {
      win = aliveEnemies.length === 0;
    } else if (this.stage.win.type === 'defeatBoss') {
      win = aliveEnemies.length === 0 || aliveEnemies.every(u => !u.isBoss || u.surrendered);
    } else {
      win = aliveEnemies.length === 0;
    }
    // B2: 친위대장 격파 후 선택 — 비밀 수로 분기
    if (win && this.stage.branch === 'B2' && this.shouldBranch() && !this.branchChosen) {
      this.branchChosen = true;
      await this.hooks.onDialogue('nv_ch3_5_choice');
      if (this.save.flags.ch3_5_leonard_rescued) {
        if (this.save.ngPlusState && this.save.ngPlusState.companionBonds) {
          this.save.ngPlusState.companionBonds.leonard = (this.save.ngPlusState.companionBonds.leonard || 0) + 20;
        }
        await this.startSewerPhase();
        return false;
      }
    }
    if (win) { this.endBattle('victory'); return true; }
    if (aliveAllies.length === 0) { this.endBattle('defeat'); return true; }
    return false;
  }

  async startSewerPhase() {
    this.sewerPhase = true;
    let member = this.save.party['leonard'];
    if (!member) member = makeMember(this.save, 'leonard', DATA, Math.max(21, Math.min(30, this.avgLevel())));
    const npc = { ...member, npc: true };
    const free = this.findFreeTileNear(5, 8);
    const lu = makeBattleAlly(this.save, npc, free[0], free[1]);
    lu.uid = 'n_leonard'; lu.isNpc = true; lu.npc = true; lu.npcAlly = true;
    this.units.push(lu);
    if (this.hooks.onSpawn) await this.hooks.onSpawn(lu);
    for (const [ex, ey] of [[4, 1], [9, 1]]) {
      const f = this.findFreeTileNear(ex, ey);
      const en = makeBattleEnemy('mask_knight', f[0], f[1], this.difficulty, 20, this.enemyScaleFor('mask_knight'));
      en.uid = 'e_pursuer_' + f[0] + '_' + f[1];
      this.units.push(en);
      if (this.hooks.onUnitAdded) await this.hooks.onUnitAdded(en);
    }
    await this.hooks.onDialogue('nv_ch3_5_sewer');
    if (this.hooks.onOrderChange) this.hooks.onOrderChange(this.roundOrder);
  }

  endBattle(result) {
    if (this.ended) return;
    if (this.pendingChest) this.commitChest();
    this.ended = true;
    this.result = result;
    if (this.playerResolver) { const r = this.playerResolver; this.playerResolver = null; }
    if (this.hooks.onEnd) this.hooks.onEnd(result);
  }

  // ---------- 보상 정산 ----------
  settleRewards() {
    const save = this.save;
    const b = DATA.balance.exp;
    const recLv = this.stage.recLevel || 1;
    const clearExp = b.clearBase + b.clearPerLv * recLv;
    // v0.3.1(P0-1/P0-2): 스테이지 총 EXP = 격파 EXP 합 + 클리어 EXP.
    //  출격 전원(생존) 전액 / 전투 불능 50% / 비출격 50% (모두 스테이지 총 EXP 기준)
    let killTotal = 0;
    for (const u of this.units) if (u.team === 'enemy') killTotal += this.killExpOf(u);
    const stageTotal = killTotal + clearExp;
    const results = [];
    const fieldAllies = this.units.filter(u => u.team === 'ally' && !u.isNpc);
    for (const id of save.order) {
      const member = save.party[id];
      if (!member) continue;
      const u = fieldAllies.find(x => x.refId === id);
      let exp = 0;
      let source = 'bench';
      if (u) {
        if (u.alive) { source = 'sortie'; exp = stageTotal; }
        else { source = 'ko'; exp = Math.round(stageTotal * b.koShare); }
      } else {
        source = 'bench'; exp = Math.round(stageTotal * b.benchShare);
      }
      if (exp <= 0) continue;
      const r = gainExp(save, member, exp);
      results.push({
        id, name: displayName(save, member), className: className(member),
        exp, source, fromLevel: r.from, toLevel: member.level, levelUps: r.levelUps,
        newSkills: r.newSkills, statDelta: r.statDelta, moveGained: r.moveGained,
        movBefore: r.movBefore, movAfter: r.movAfter
      });
    }
    // 금화
    let gold = (this.stage.rewards && this.stage.rewards.gold) || 0;
    for (const u of this.units) if (u.team === 'enemy') gold += (u.gold || 0);
    let bonus = 0;
    for (const id of save.order) {
      const m = save.party[id]; if (!m) continue;
      const mods = computeStats(save, m).mods;
      if (mods.goldBonus) bonus = Math.max(bonus, mods.goldBonus);
    }
    gold = Math.round(gold * (1 + bonus));
    save.inventory.gold = (save.inventory.gold || 0) + gold;
    // 아이템 지급
    const items = {};
    for (const [k, v] of Object.entries((this.stage.rewards && this.stage.rewards.items) || {})) items[k] = (items[k] || 0) + v;
    for (const u of this.units) {
      if (u.team !== 'enemy') continue;
      for (const d of (u.drops || [])) {
        if (this.rng() * 100 < d.chance) items[d.id] = (items[d.id] || 0) + 1;
      }
    }
    const keyItems = [];
    if (!save.flags.keyItems) save.flags.keyItems = {};
    for (const [k, v] of Object.entries(items)) {
      if (DATA.items.consumables[k] || DATA.items.equipment[k]) {
        save.inventory.items[k] = (save.inventory.items[k] || 0) + v;
      } else if (DATA.items.keyItems[k]) {
        save.flags.keyItems[k] = (save.flags.keyItems[k] || 0) + v;
        if (!keyItems.includes(k)) keyItems.push(k);
      }
    }
    if (items.dawn_seal_fragment) { save.flags.dawnSeal = true; }
    if (items.class_scroll) { save.flags.classScroll = (save.flags.classScroll || 0) + items.class_scroll; }
    // 별의 서약 메달 — 4-5 · H5 클리어 보상 (1회차 4-5 클리어 + 2회차 H5 클리어)
    if (this.stageId === '4-5' || this.stageId === 'H5') {
      save.inventory.items.star_oath_medal = (save.inventory.items.star_oath_medal || 0) + 1;
      grantMedal(save, 1);
    }
    return { results, gold, items, keyItems, fieldAllies: fieldAllies.map(u => u.refId), expSummary: { killTotal, clearExp, stageTotal } };
  }
}
