// 전투 핵심 로직 — 라운드/페이즈, 피해 공식, 속성 상성, 측면/고저차, 상태이상, AI 연동
import DATA from './data_bundle.js';
import { makeRng, clamp, sleep } from './util.js';
import {
  terrainAt, elevAt, computeReachable, buildPath, key, parseKey, unitAt, canLandAt,
  candidateTiles, areaFor, hasLoS, basicAttack, flankOf, dirFromVector, DIR_VEC
} from './pathfind.js';
import { makeBattleAlly, makeBattleEnemy, computeStats, gainExp, expNeed, className, displayName } from './unit.js';
import { makeMember } from './save.js';
import { chooseAction } from './ai.js';

export class Battle {
  constructor({ save, stageId, stage, difficulty, hooks }) {
    this.save = save;
    this.stageId = stageId;
    this.stage = stage;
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
      const u = makeBattleEnemy(e.id, ex, ey, this.difficulty, e.level);
      this.units.push(u);
    }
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

  addStatus(unit, type, turns, value) {
    if (!unit.alive) return;
    const ex = unit.statuses.find(s => s.type === type);
    if (ex) { ex.turns = Math.max(ex.turns, turns); ex.value = Math.max(ex.value || 0, value || 0); }
    else {
      if (unit.statuses.length >= 2) unit.statuses.shift();
      unit.statuses.push({ type, turns, value });
    }
    const names = { weaken: '약화', def_up: '방어 강화', atk_up: '공격 강화', evade_up: '회피 상승', taunt: '도발', def_down: '방어 약화' };
    if (this.hooks.onStatus) this.hooks.onStatus(unit, names[type] || type);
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
    const flank = opts.flank || flankOf(def, att);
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
      if (skEl === 'fire' && tDef.waterTaken) terrainMult *= (1 - (1 - tDef.waterTaken) * 1.5); // 물 지형 불 피해 감소
    }
    // 방어력
    let defStat = this.effDef(def);
    if (att.mods && att.mods.lightBonus && skEl === 'light') { /* 공격자 빛 피해 보너스 */ }
    if (def.grassDef && tDef && tDef.id === 'grass') defStat = Math.round(defStat * 1.1);
    const defenseFactor = 1 - defStat / (defStat + b.defenseConst);
    let dmgBase = power * em.mult * dirMult * heightMult * terrainMult * defenseFactor;
    // 장비 특수 보정
    if (att.lightBonus && skEl === 'light') dmgBase *= (1 + att.lightBonus);
    if (def.fireResist && skEl === 'fire') dmgBase *= (1 - def.fireResist);
    if (def.guarding) dmgBase *= (1 - b.waitDefend);
    if (this.hasStatus(att, 'evade_up')) { /* 회피는 피격 시 명중 감소로 처리하지 않음 */ }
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
    // 라운드 시작: 지속시간 감소, 지속피해, MP 자연 회복(+5%), 방어 자세 해제
    for (const u of this.units) {
      if (!u.alive) continue;
      u.statuses = u.statuses.filter(s => --s.turns > 0);
      u.guarding = false;
      if (u.mp > 0 || u.maxMp > 0) {
        const regen = Math.max(1, Math.ceil(u.maxMp * DATA.balance.mpRegen.round));
        u.mp = Math.min(u.maxMp, u.mp + regen);
      }
    }
    if (this.hooks.onRoundStart) await this.hooks.onRoundStart(this.turn);

    // 턴 이벤트 (중간 대화·합류)
    const evs = (this.stage.midTurnEvents || []).filter(e => e.turn === this.turn && !this.spawned.has('ev' + e.turn));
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
      if (this.hasStatus(u, 'stun')) { u.acted = true; continue; }
      if (this.hooks.onFocus) await this.hooks.onFocus(u);
      if (u.isNpc) {
        await sleep(280);
        await this.aiAct(u, 'ally');
      } else {
        await new Promise((resolve) => { this.playerResolver = resolve; });
      }
      this.checkBossPhase();
      await this.checkEnd();
      if (this.ended) return;
    }

    // 적군 페이즈
    if (this.hooks.onPhase) await this.hooks.onPhase('enemy', this.turn);
    for (const u of this.roundOrder) {
      if (this.ended) return;
      if (!u.alive || u.team !== 'enemy') continue;
      this.activeUnit = u; this.moved = false; this.moveOrigin = null; u.acted = false;
      if (this.hooks.onFocus) await this.hooks.onFocus(u);
      await sleep(220);
      await this.aiAct(u, 'enemy');
      this.checkBossPhase();
      await this.checkEnd();
      if (this.ended) return;
    }
    if (!this.ended) await this.beginRound();
  }

  finishPlayerTurn() {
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
    if (this.hasStatus(unit, 'stun')) return false;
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

    if (sk.shape === 'self' || sk.target === 'self' || sk.shape === 'self_aoe') {
      // 자신 대상 버프 / 자기중심 범위
      unit.mp = Math.max(0, unit.mp - (sk.mp || 0));
      if (sk.effect && sk.effect.type) this.addStatus(unit, sk.effect.type, sk.effect.turns || 2, sk.effect.value || 0);
      if (sk.shape === 'self_aoe') {
        const area = areaFor(this, unit, sk, unit.x, unit.y);
        const hits = [];
        for (const [ax, ay] of area) {
          const tu = unitAt(this, ax, ay);
          if (tu && tu.team !== unit.team) hits.push(await this.applyAttack(unit, tu, sk));
        }
        result.targets = hits;
        await this.afterHits(unit, hits);
      } else {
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
          if (sk.effect && sk.effect.type === 'cleanse') this.removeStatuses(tu);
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
          if (sk.effect && sk.effect.type) this.addStatus(tu, sk.effect.type, sk.effect.turns || 2, sk.effect.value || 0);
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
        if (this.hooks.onAct) await this.hooks.onAct(unit, targetU, sk, { kind: 'attack', targets });
        for (const tu of targets) {
          if (!tu.alive) continue;
          const r = await this.applyAttack(unit, tu, sk, { attackPre: true });
          hits.push(r);
        }
        result.targets = hits;
        await this.afterHits(unit, hits);
      }
    }
    unit.acted = true;
    return result;
  }

  statusLabel(sk) {
    if (!sk.effect) return '';
    const names = { weaken: '약화', def_up: '방어 강화', atk_up: '공격 강화', evade_up: '회피 상승', taunt: '도발', def_down: '방어 약화', cleanse: '정화' };
    return names[sk.effect.type] || '';
  }

  async playStatFx(target, sk) {
    if (this.hooks.onStatFx) await this.hooks.onStatFx(target, sk);
  }

  async applyAttack(att, def, sk, opts = {}) {
    const hits = sk.hits || 1;
    const out = { target: def, total: 0, crit: false, miss: false, em: null, flank: null, elements: [], killed: false };
    let anyHit = false;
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
        if (this.hooks.onDeath) await this.hooks.onDeath(def, att);
        if (att.team === 'ally' && def.team === 'enemy') {
          this.killExp[att.uid] = (this.killExp[att.uid] || 0) + this.killExpOf(def);
          if (att.refId === 'arren' || att.charId) { /* */ }
        }
      }
      if (hits > 1) await sleep(140);
    }
    if (out.miss && !anyHit && this.hooks.onActHit) { /* miss already reported */ }
    return out;
  }

  killExpOf(enemy) {
    const b = DATA.balance.exp;
    const mult = b.bossMult[enemy.bossKind || 'normal'] || 1;
    return Math.round((b.killBase + b.killPerLv * enemy.level) * mult);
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

  // ---------- 보스 페이즈 ----------
  checkBossPhase() {
    for (const u of this.units) {
      if (!u.alive || !u.isBoss || !u.phase2 || u.phase >= 2) continue;
      if (u.hp <= u.maxHp * u.phase2.hpPct) {
        u.phase = 2;
        const heal = Math.round(u.maxHp * u.phase2.healPct);
        u.hp = Math.min(u.maxHp, u.hp + heal);
        u.atk = Math.round(u.atk * u.phase2.atkMult);
        for (const sid of (u.phase2.unlock || [])) if (!u.skills.includes(sid)) u.skills.unshift(sid);
        if (this.hooks.onBossPhase) this.hooks.onBossPhase(u, u.phase2.line, heal);
      }
    }
  }

  // ---------- 승패 ----------
  checkEnd() {
    if (this.ended) return true;
    const aliveEnemies = this.units.filter(u => u.alive && u.team === 'enemy');
    const aliveAllies = this.units.filter(u => u.alive && u.team === 'ally');
    let win = false;
    if (this.stage.win.type === 'defeatBoss') {
      win = aliveEnemies.length === 0 || aliveEnemies.every(u => !(u.isBoss));
    } else {
      win = aliveEnemies.length === 0;
    }
    if (win) { this.endBattle('victory'); return true; }
    if (aliveAllies.length === 0) { this.endBattle('defeat'); return true; }
    return false;
  }

  endBattle(result) {
    if (this.ended) return;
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
    const enemyExp = {};
    for (const u of this.units) {
      if (u.team !== 'enemy') continue;
      const ex = this.killExpOf(u);
      // 처치 경험치는 파티 전체에 분배하지 않고, 마지막 공격자 기록이 있으면 그에게 (헌터), 없으면 참가자 균등
      enemyExp[u.uid] = ex;
    }
    const totalEnemyExp = Object.values(enemyExp).reduce((a, c) => a + c, 0);
    const results = [];
    const fieldAllies = this.units.filter(u => u.team === 'ally' && !u.isNpc);
    const fieldShareSum = fieldAllies.length;
    for (const id of save.order) {
      const member = save.party[id];
      if (!member) continue;
      const u = fieldAllies.find(x => x.refId === id);
      let exp = 0;
      let shareOk = 1;
      if (u) {
        if (!u.alive) shareOk = b.koShare;
        exp = Math.round((this.killExp[u.uid] || 0) + clearExp * shareOk);
      } else {
        // 미출격: 클리어 경험치 30%
        exp = Math.round(clearExp * b.benchShare);
      }
      if (exp <= 0) continue;
      const beforeStats = computeStats(save, member);
      const r = gainExp(save, member, exp);
      results.push({
        id, name: displayName(save, member), className: className(member),
        exp, fromLevel: r.from, toLevel: member.level, levelUps: r.levelUps,
        newSkills: r.newSkills, statDelta: r.statDelta, moveGained: r.moveGained,
        movBefore: r.movBefore, movAfter: r.movAfter
      });
    }
    // 금화
    let gold = (this.stage.rewards && this.stage.rewards.gold) || 0;
    for (const u of this.units) if (u.team === 'enemy') gold += (u.gold || 0);
    // 행운의 동전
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
    // 드롭
    for (const u of this.units) {
      if (u.team !== 'enemy') continue;
      for (const d of (u.drops || [])) {
        if (this.rng() * 100 < d.chance) items[d.id] = (items[d.id] || 0) + 1;
      }
    }
    for (const [k, v] of Object.entries(items)) {
      if (DATA.items.consumables[k] || DATA.items.equipment[k]) {
        save.inventory.items[k] = (save.inventory.items[k] || 0) + v;
      }
    }
    // 핵심 아이템 플래그
    if (items.dawn_seal_fragment) { save.flags.dawnSeal = true; }
    if (items.class_scroll) { save.flags.classScroll = (save.flags.classScroll || 0) + items.class_scroll; }
    return { results, gold, items, fieldAllies: fieldAllies.map(u => u.refId) };
  }
}
