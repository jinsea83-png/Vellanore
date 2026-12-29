// 적군/아군 NPC 유틸리티 AI — 이동·공격·회복·고지 선점·보스 패턴
import DATA from './data_bundle.js';
import {
  computeReachable, candidateTiles, areaFor, unitAt, elevAt, terrainAt, basicAttack, key, canLandAt
} from './pathfind.js';

function skillListFor(battle, unit) {
  const list = [];
  const basic = basicAttack(unit);
  list.push(basic);
  for (const sid of (unit.skills || [])) {
    if (sid === unit.attackSkill) continue;
    const sk = DATA.skills[sid];
    if (!sk) continue;
    if ((sk.mp || 0) > unit.mp) continue;
    list.push(sk);
  }
  return list;
}

export function chooseAction(battle, unit) {
  const reach = computeReachable(battle, unit);
  // v0.2.9: AI 이동 후보도 "실제로 착지 가능한 빈 칸"만 사용한다(통과 가능한 아군/비유닛 점유 칸 제외).
  const tiles = [[unit.x, unit.y]].concat(reach.tiles.filter(t2 => t2[0] === unit.x && t2[1] === unit.y || canLandAt(battle, unit, t2[0], t2[1])).map(t => [t[0], t[1]]));
  const skills = skillListFor(battle, unit);
  const myTeam = unit.team;
  const enemies = battle.units.filter(u => u.alive && u.team !== myTeam);
  const alliesOfMine = battle.units.filter(u => u.alive && u.team === myTeam);
  const isHealer = unit.ai === 'healer' || unit.ai === 'boss_caster';
  const isHigh = unit.ai === 'highground';
  const isBoss = unit.ai === 'boss' || unit.ai === 'boss_caster';

  let best = { score: 0.01, type: 'wait', tile: [unit.x, unit.y] };

  for (const tile of tiles) {
    const ghost = { ...unit, x: tile[0], y: tile[1] };
    // 이동 후 안전도(적에게 노출되는 정도)
    let threat = 0;
    for (const e of enemies) {
      const dist = Math.abs(e.x - tile[0]) + Math.abs(e.y - tile[1]);
      const rng = e.weapon ? e.weapon.rangeMax : 1;
      if (dist <= (e.mov || 4) + rng) threat += dist <= rng ? 1.0 : 0.45;
    }
    const safety = Math.max(0.55, 1 - 0.16 * threat);
    const elevHere = elevAt(battle.stage, tile[0], tile[1]);
    const tHere = terrainAt(battle.stage, tile[0], tile[1]);

    for (const sk of skills) {
      const targetMode = sk.target || 'enemy';

      if (sk.shape === 'self' || targetMode === 'self') {
        // 자기 버프
        if (sk.kind === 'buff' && sk.effect) {
          if (battle.hasStatus(unit, sk.effect.type)) continue;
          const hpPct = unit.hp / unit.maxHp;
          let sc = 6;
          if (isBoss && hpPct < 0.75) sc = 26;
          if (sk.effect.type === 'def_up' && threat > 0) sc += 8; // 위협받을 때 방어 태세
          if (sc > best.score && (tile[0] === unit.x && tile[1] === unit.y || threat === 0)) {
            best = { score: sc, type: 'skill', tile, target: tile, skill: sk };
          }
        }
        continue;
      }

      if (sk.shape === 'self_aoe') {
        const area = areaFor(battle, ghost, sk, tile[0], tile[1]);
        let dmgSum = 0, count = 0, kills = 0;
        for (const [ax, ay] of area) {
          const tu = unitAt(battle, ax, ay);
          if (!tu || tu.team === myTeam || !tu.alive) continue;
          const calc = battle.computeAttack(ghost, tu, sk);
          const exp = calc.dmg * calc.hit / 100;
          dmgSum += exp; count++;
          if (exp >= tu.hp) kills++;
        }
        if (!count) continue;
        let sc = dmgSum * 1.0 * safety + kills * 18;
        if (sc > best.score) best = { score: sc, type: 'skill', tile, target: tile, skill: sk };
        continue;
      }

      const targets = candidateTiles(battle, ghost, sk);
      if (!targets.length) continue;

      if (sk.kind === 'heal' || targetMode === 'ally') {
        if (sk.kind !== 'heal') continue;
        for (const [tx, ty] of targets) {
          const tu = unitAt(battle, tx, ty);
          if (!tu || tu.team !== myTeam || !tu.alive) continue;
          const missing = tu.maxHp - tu.hp;
          if (missing <= 0) continue;
          const amount = battle.computeHeal(ghost, tu, sk);
          // 다중 치유(반경)는 범위 내 아군 합산
          let total = Math.min(missing, amount);
          if (sk.shape === 'radius') {
            const area = areaFor(battle, ghost, sk, tx, ty);
            total = 0;
            for (const [ax, ay] of area) {
              const au = unitAt(battle, ax, ay);
              if (!au || au.team !== myTeam || !au.alive) continue;
              total += Math.min(au.maxHp - au.hp, amount);
            }
          }
          if (total < 8 && tu.hp / tu.maxHp > 0.45) continue;
          let sc = total * (isHealer ? 2.0 : 1.0) * (tu.hp / tu.maxHp < 0.35 ? 1.4 : 1.0) * safety - (sk.mp || 0) * 0.8;
          if (isHealer && tu.hp / tu.maxHp < 0.5) sc *= 1.5;
          if (sc > best.score) best = { score: sc, type: 'heal', tile, target: [tx, ty], skill: sk };
        }
        continue;
      }

      if (sk.kind === 'buff' || sk.kind === 'debuff') {
        // 대상 지정 디버프(약화 등): 이미 걸려 있지 않은 적에게
        if (sk.kind === 'debuff') {
          for (const [tx, ty] of targets) {
            const tu = unitAt(battle, tx, ty);
            if (!tu || tu.team === myTeam || !tu.alive) continue;
            if (sk.effect && battle.hasStatus(tu, sk.effect.type)) continue;
            let sc = 10 * safety + (tu.atk > 15 ? 4 : 0);
            if (sk.coeff) sc += battle.computeAttack(ghost, tu, sk).dmg * 0.5;
            if (sc > best.score) best = { score: sc, type: 'skill', tile, target: [tx, ty], skill: sk };
          }
        }
        continue;
      }

      // 공격 스킬 (단일/직선/반경/십자)
      for (const [tx, ty] of targets) {
        const primary = unitAt(battle, tx, ty);
        if (!primary || primary.team === myTeam || !primary.alive) continue;
        const affected = (sk.shape === 'single') ? [[tx, ty]] : areaFor(battle, ghost, sk, tx, ty);
        let dmgSum = 0, kills = 0, count = 0, weakHit = false;
        const seen = new Set();
        for (const [ax, ay] of affected) {
          const k2 = key(ax, ay);
          if (seen.has(k2)) continue; seen.add(k2);
          const tu = unitAt(battle, ax, ay);
          if (!tu || tu.team === myTeam || !tu.alive) continue;
          const calc = battle.computeAttack(ghost, tu, sk);
          const exp = calc.dmg * calc.hit / 100;
          dmgSum += exp; count++;
          if (exp >= tu.hp) kills++;
          if (calc.em && calc.em.tag === 'adv') weakHit = true;
        }
        if (!count) continue;
        let score = dmgSum * safety + kills * 20 + (weakHit ? 4 : 0) - (sk.mp || 0) * 0.35;
        // 우선 목표 가중치: 후열(힐러·마법사·궁병) 선호
        if (primary.weapon && primary.weapon.rangeMax >= 2) score *= 1.15;
        if (primary.className && (primary.className.includes('사제') || primary.className.includes('마법사') || primary.className.includes('대사제') || primary.className.includes('현자'))) score *= 1.15;
        // 고지 선점형: 높은 타일·원거리 유지 선호
        if (isHigh) {
          score += elevHere * 2.5 + (terrainAt(battle.stage, tx, ty) ? 0 : 0);
          const d = Math.abs(tx - tile[0]) + Math.abs(ty - tile[1]);
          score += Math.min(3, d) * 0.6;
        }
        // 기회비용: 이동으로 인한 노출
        score -= threat * 3.2;
        if (score > best.score) {
          best = { score, type: sk.isBasic ? 'attack' : 'skill', tile, target: [tx, ty], skill: sk };
        }
      }
    }
  }

  if (best.type === 'wait') return null;
  return best;
}
