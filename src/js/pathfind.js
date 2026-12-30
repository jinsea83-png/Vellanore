// 다익스트라(최소 비용) 이동 탐색 · 사거리/시야 계산 — 고저차·이동 형태 반영
import DATA from './data_bundle.js';

export const CHAR_TERRAIN = { g: 'grass', d: 'dirt', w: 'wheat', f: 'forest', s: 'stairs', o: 'stone', v: 'water', b: 'bridge', x: 'wall', r: 'rock', F: 'fire', u: 'updraft', p: 'seal_pedestal', k: 'dusk_veil', l: 'float', i: 'ice' };
// 비행 판정 — 기본 비행 이동 형태이거나, 상승기류 스킬(fly) 상태일 때
// (v0.3.0) 유닛 상태 중 'fly' · unit.flyingTurns 모두 비행 이동으로 취급한다.
export function isFlying(unit) {
  if (!unit) return false;
  if (unit.moveType === 'flying') return true;
  if (unit.flyingTurns > 0) return true;
  return Array.isArray(unit.statuses) && unit.statuses.some(s => (s.type === 'fly' || s.type === 'flying_grant') && s.turns > 0);
}
export const key = (x, y) => x + ',' + y;
export const parseKey = (k) => k.split(',').map(Number);

export function terrainAt(stage, x, y) {
  if (x < 0 || y < 0 || x >= stage.mapW || y >= stage.mapH) return null;
  const ch = stage.ground[y][x];
  return DATA.terrain[CHAR_TERRAIN[ch]] || DATA.terrain.grass;
}

export function elevAt(stage, x, y) {
  if (x < 0 || y < 0 || x >= stage.mapW || y >= stage.mapH) return 0;
  return Number(stage.elev[y][x]) || 0;
}

// 지형별 기본 이동 비용 (이동 형태 보정 포함)
export function baseTerrainCost(terr, unit) {
  if (!terr) return Infinity;
  const mt = unit.moveType || 'walk';
  if (isFlying(unit)) return 1; // 비행: 모든 지형 비용 1 (고저차·시냇물·장애물 무시)
  if (terr.block) return Infinity;
  if (terr.flyingOnly) return Infinity; // 상승기류: 지상 유닛 통과 불가
  let c = terr.cost;
  if (mt === 'skirmisher') {
    if (terr.id === 'forest' || terr.id === 'wheat') c = 1; // 경보병: 숲·밀밭 추가 비용 무시
  } else if (mt === 'cavalry') {
    if (terr.id === 'water') return Infinity;
    if (terr.id === 'forest') c = 3;
    if (terr.id === 'wheat') c = 2;
    if (terr.id === 'grass' || terr.id === 'dirt') c = 1;
  }
  return c;
}

// from → to 한 칸 이동 비용 (오르막 고저차 +1 당 +1, 급경사 불가)
export function stepCost(stage, unit, fx, fy, tx, ty) {
  const tTo = terrainAt(stage, tx, ty);
  const tFrom = terrainAt(stage, fx, fy);
  if (!tTo) return Infinity;
  if (isFlying(unit)) {
    // 비행: 고저차·장애물·시냇물 무시, 언제나 비용 1 (통과 가능; 착지는 별도 판정)
    return 1;
  }
  if (tTo && tTo.flyingOnly) return Infinity;
  if (tTo && tTo.block) return Infinity;
  const c = baseTerrainCost(tTo, unit);
  if (!isFinite(c)) return Infinity;
  const dh = elevAt(stage, tx, ty) - elevAt(stage, fx, fy);
  if (dh > 0) {
    const maxUp = Math.max(tTo.maxClimb || 1, (tFrom && tFrom.maxClimb) || 1);
    if (dh > maxUp) return Infinity; // 급경사: 오를 수 없음
    return c + dh; // 오르막: 고저차 1당 이동 비용 +1
  }
  return c; // 내리막·평지: 추가 비용 없음
}

export function unitAt(battle, x, y) {
  for (const u of battle.units) {
    if (u.alive && u.x === x && u.y === y) return u;
  }
  return null;
}

// v0.2.9: 착지(이동 종료·대기) 가능 판정 — 통과(pass-through)와 별개로, 다른 유닛이 서 있는 타일에는
//  어떤 유닛(아군·적군·비행 포함)도 이동을 마치거나 머무를 수 없다. 제자리(자기 타일)도 착지 대상이 아니다.
export function canLandAt(battle, unit, x, y) {
  const stage = battle && battle.stage;
  if (!stage) return false;
  if (x < 0 || y < 0 || x >= stage.mapW || y >= stage.mapH) return false;
  const t = terrainAt(stage, x, y);
  if (!t || t.block) return false;
  const occ = unitAt(battle, x, y);
  if (occ) return false; // 생존 유닛이 점유한 타일(자기 자신 포함)은 착지 불가
  return true;
}

// 다익스트라 탐색
export function computeReachable(battle, unit) {
  const stage = battle.stage;
  const start = key(unit.x, unit.y);
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const done = new Set();
  const W = stage.mapW, H = stage.mapH;
  // 작은 맵: 간단한 배열 기반 우선순위 큐
  const open = [[0, unit.x, unit.y]];
  while (open.length) {
    // 최소 비용 추출
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [d, x, y] = open.splice(bi, 1)[0];
    const k = key(x, y);
    if (done.has(k)) continue;
    done.add(k);
    if (d > unit.mov) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = key(nx, ny);
      if (done.has(nk)) continue;
      const occ = unitAt(battle, nx, ny);
      // 통과 판정: 지상 유닛은 적을 통과할 수 없다; 아군은 통과 가능. 비행은 유닛 위를 날아간다.
      if (occ && !isFlying(unit) && occ.team !== unit.team) continue;
      const c = stepCost(stage, unit, x, y, nx, ny);
      if (!isFinite(c)) continue;
      const nd = d + c;
      if (nd <= unit.mov && nd < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nd);
        prev.set(nk, k);
        open.push([nd, nx, ny]);
      }
    }
  }
  // 착지 가능 타일: 점유되지 않았고, 통과 불가 지형(바위·건물)이 아닌 곳
  //  v0.2.9: dist는 통과 경로 그래프(아군 타일 통과·비행 통과 포함)이고, tiles/set은 "실제로 이동을 마칠 수 있는"
  //  타일만 담는다. 강조 표시·클릭·AI·doMove 모두 이 set을 기준으로 검증해 유닛 칸 중복을 원천 차단한다.
  const tiles = [];
  const set = new Set();
  for (const [k, d] of dist) {
    if (k === start) continue;
    const [x, y] = parseKey(k);
    const t = terrainAt(stage, x, y);
    if (!t) continue;
    if (t.block) continue; // 바위·건물에는 착지 불가 (비행 포함)
    const occ = unitAt(battle, x, y);
    if (occ) continue; // 아군·적군·비행 불문 점유 타일에는 착지 불가
    tiles.push([x, y, d]);
    set.add(k);
  }
  return { dist, prev, tiles, set, start };
}

export function buildPath(prev, startKey, targetKey) {
  const path = [];
  let cur = targetKey;
  let guard = 0;
  while (cur && cur !== startKey && guard++ < 200) {
    path.push(parseKey(cur));
    cur = prev.get(cur);
  }
  path.reverse();
  return path;
}

// 원거리 시야(LoS) 판정
export function hasLoS(stage, fx, fy, tx, ty) {
  if (fx === tx && fy === ty) return true;
  const eFrom = elevAt(stage, fx, fy), eTo = elevAt(stage, tx, ty);
  if (eFrom - eTo >= 2) return true; // 높은 곳에서 내려다보면 중간 지형에 가리지 않는다
  // Bresenham
  let x0 = fx, y0 = fy;
  const dx = Math.abs(tx - fx), dy = Math.abs(ty - fy);
  const sx = fx < tx ? 1 : -1, sy = fy < ty ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard++ < 100) {
    if (x0 === tx && y0 === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === tx && y0 === ty) break;
    const t = terrainAt(stage, x0, y0);
    if (!t) continue;
    if (t.losBlock && elevAt(stage, x0, y0) >= eTo) return false;
  }
  return true;
}

export function skillDef(skillId) {
  return DATA.skills[skillId] || null;
}

// 유닛의 기본 공격 정보
export function basicAttack(unit) {
  const w = unit.weapon || { rangeMin: 1, rangeMax: 1, element: 'none' };
  const sk = DATA.skills[unit.attackSkill];
  return {
    id: unit.attackSkill, name: sk ? sk.name : '공격', kind: sk ? sk.kind : 'phys',
    element: (sk && sk.element && sk.element !== 'none') ? sk.element : (w.element || 'none'),
    coeff: sk ? sk.coeff : 1.0, flat: 0, mp: 0,
    rangeMin: w.rangeMin, rangeMax: w.rangeMax, shape: 'single', target: 'enemy', anim: sk ? sk.anim : 'slash',
    desc: sk ? sk.desc : '무기로 공격합니다.', isBasic: true
  };
}

// 고저차에 따른 사거리 보정 후 [min,max]
export function adjustedRange(stage, unit, sk, tx, ty) {
  let mn = sk.rangeMin, mx = sk.rangeMax;
  const dh = elevAt(stage, unit.x, unit.y) - elevAt(stage, tx, ty);
  if (mx >= 2) {
    if (dh >= 2) mx += 1;
    else if (dh <= -2) mx = Math.max(1, mx - 1);
  }
  // 숲에서 원거리 사격 시 사거리 −1 (궁수 계열 면제)
  if (mx >= 2) {
    const st = terrainAt(stage, unit.x, unit.y);
    const isArcherClass = unit.className && (unit.className.includes('궁수') || unit.className.includes('명궁') || unit.className.includes('궁사') || unit.className === '창공 기사' || unit.className.includes('창기사'));
    if (st && st.rangedRangeMinus && !isArcherClass) mx = Math.max(1, mx - st.rangedRangeMinus);
  }
  return [mn, mx];
}

// 스킬의 대상 후보 타일 계산
export function candidateTiles(battle, unit, sk) {
  const stage = battle.stage;
  const out = [];
  const target = sk.target || 'enemy';
  if (sk.shape === 'self' || target === 'self') return [[unit.x, unit.y]];
  for (let y = 0; y < stage.mapH; y++) {
    for (let x = 0; x < stage.mapW; x++) {
      const dx = Math.abs(x - unit.x), dy = Math.abs(y - unit.y);
      const manhattan = dx + dy;
      if (sk.shape === 'self_aoe') {
        if (manhattan <= (sk.radius || 1) && manhattan > 0) out.push([x, y]);
        continue;
      }
      const [mn, mx] = adjustedRange(stage, unit, sk, x, y);
      if (manhattan < mn || manhattan > mx) continue;
      const occ = unitAt(battle, x, y);
      if (target === 'enemy') {
        const g = battle.stage && battle.stage.gimmick;
        if (g && g.type === 'ice' && sk.element === 'fire' && !(occ && occ.alive && occ.team !== unit.team)) {
          // H1: 불 스킬로 빙판 타일을 직접 조준해 녹인다(유닛이 없는 빙판 타일 포함)
          const tt = terrainAt(stage, x, y);
          if (tt && tt.id === 'ice') {
            const dh0 = elevAt(stage, x, y) - elevAt(stage, unit.x, unit.y);
            if (!(mx <= 1 && dh0 >= 2) && !(mx >= 2 && !hasLoS(stage, unit.x, unit.y, x, y))) out.push([x, y]);
          }
          continue;
        }
        if (!occ || occ.team === unit.team || !occ.alive) continue;
        // 근접(사거리 1)은 고도차 2 이상이면 공격 불가
        const dh = elevAt(stage, x, y) - elevAt(stage, unit.x, unit.y);
        if (mx <= 1 && dh >= 2) continue;
        if (mx >= 2 && !hasLoS(stage, unit.x, unit.y, x, y)) continue;
        out.push([x, y]);
      } else if (target === 'ally') {
        if (!occ || occ.team !== unit.team || !occ.alive) continue;
        if (mx >= 2 && sk.kind === 'heal' && !hasLoS(stage, unit.x, unit.y, x, y)) { /* 치유는 시야 무시 */ }
        out.push([x, y]);
      } else if (target === 'downed') {
        if (!occ || occ.team !== unit.team || occ.alive) continue;
        out.push([x, y]);
      } else if (target === 'tile') {
        // 지형 스킬(빙판 부르기 등): 유닛 유무와 무관하게 사거리 안의 빈 지형 타일
        const t = terrainAt(stage, x, y);
        if (!t || t.block) continue;
        out.push([x, y]);
      }
    }
  }
  return out;
}

// 대상 타일 기준 영향 범위 타일 (스킬 shape별)
export function areaFor(battle, unit, sk, tx, ty) {
  const stage = battle.stage;
  const area = [];
  const inb = (x, y) => x >= 0 && y >= 0 && x < stage.mapW && y < stage.mapH;
  const shape = sk.shape || 'single';
  if (shape === 'single' || shape === 'self') {
    area.push([tx, ty]);
  } else if (shape === 'radius') {
    const r = sk.radius || 1;
    for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
      if (!inb(x, y)) continue;
      if (Math.abs(x - tx) + Math.abs(y - ty) <= r) area.push([x, y]);
    }
  } else if (shape === 'cross') {
    area.push([tx, ty]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(tx + dx, ty + dy)) area.push([tx + dx, ty + dy]);
  } else if (shape === 'line') {
    const len = sk.lineLen || 2;
    let dx = tx - unit.x, dy = ty - unit.y;
    // 4방향 중 주축 선택
    if (Math.abs(dx) >= Math.abs(dy)) { dx = Math.sign(dx) || 1; dy = 0; } else { dx = 0; dy = Math.sign(dy) || 1; }
    for (let i = 1; i <= len; i++) {
      const x = unit.x + dx * i, y = unit.y + dy * i;
      if (!inb(x, y)) break;
      area.push([x, y]);
    }
  } else if (shape === 'self_aoe') {
    const r = sk.radius || 1;
    area.push([tx, ty]);
    for (let y = unit.y - r; y <= unit.y + r; y++) for (let x = unit.x - r; x <= unit.x + r; x++) {
      if (!inb(x, y)) continue;
      if ((x === unit.x && y === unit.y)) continue;
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= r) area.push([x, y]);
    }
  }
  return area;
}

// 이동 방향(0:동 1:서 2:남 3:북) → 벡터
export const DIR_VEC = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function dirFromVector(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 0 : 1;
  return dy >= 0 ? 2 : 3;
}
// 공격자 → 대상 방향에 따른 측면/후방 판정
export function flankOf(defender, attacker) {
  const dv = DIR_VEC[defender.dir ?? 2];
  const ax = attacker.x - defender.x, ay = attacker.y - defender.y;
  const len = Math.hypot(ax, ay) || 1;
  const dot = (dv[0] * ax + dv[1] * ay) / len;
  if (dot <= -0.5) return 'frontal'; // 공격자가 정면에 있음
  if (dot >= 0.5) return 'rear';     // 등 뒤에서 공격
  return 'side';
}
