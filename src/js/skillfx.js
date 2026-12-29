// 《벨라노어 연대기 (VELLANOR)》 v0.2.7 — 스킬별 고유 VFX 디렉터
//  SKILL_FX(스킬 47종 레시피)를 전투 장면(WebGL BattleScene / Canvas2D FallbackScene2D)의
//  fx* 프리미티브로 실행한다. 두 렌더러 모두 동일한 메서드 이름·시그니처를 구현한다.
import { SKILL_FX } from './skillfx_data.js';
import { sleep } from './util.js';

export { SKILL_FX };

const dist2 = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function resolveSkillTiles(caster, target, info) {
  const c = caster ? { x: caster.x, y: caster.y } : { x: 0, y: 0 };
  const t = target ? { x: target.x, y: target.y } : c;
  const list = [];
  if (info) {
    if (Array.isArray(info.targets)) info.targets.forEach(u => { if (u) list.push({ x: u.x, y: u.y }); });
    else if (Array.isArray(info.hits)) info.hits.forEach(hh => { if (hh && hh.target) list.push({ x: hh.target.x, y: hh.target.y }); });
  }
  if (!list.length) list.push(t);
  // 'last' = 시전자에서 가장 먼 대상 (직선 관통 스킬의 beam 끝점)
  let last = list[0];
  for (const p of list) if (dist2(c, p) >= dist2(c, last)) last = p;
  return { c, t, list, last };
}

function tilesFor(at, ctx) {
  if (at === 'c') return [ctx.c];
  if (at === 'all') return ctx.list;
  if (at === 'last') return [ctx.last];
  return [ctx.t];
}

function refTile(k, ctx) {
  if (k === 'c') return ctx.c;
  if (k === 'last') return ctx.last;
  if (k === 'all') return ctx.last;
  return ctx.t;
}

// 스텝 1개를 장면 프리미티브로 변환 실행
function fireStep(scene, st, ctx) {
  const o = st;
  const has = (name) => typeof scene[name] === 'function';
  switch (st.k) {
    case 'ring':
      if (has('fxRing')) for (const p of tilesFor(st.at, ctx)) scene.fxRing(p.x, p.y, o);
      break;
    case 'burst':
      if (has('fxBurst')) for (const p of tilesFor(st.at, ctx)) scene.fxBurst(p.x, p.y, o);
      break;
    case 'flash':
      if (has('fxFlash')) for (const p of tilesFor(st.at, ctx)) scene.fxFlash(p.x, p.y, o);
      break;
    case 'slash':
      if (has('fxSlash')) for (const p of tilesFor(st.at, ctx)) scene.fxSlash(p.x, p.y, o);
      break;
    case 'streak':
      if (has('fxStreak')) scene.fxStreak(refTile(st.from || 'c', ctx), refTile(st.to || 't', ctx), o);
      break;
    case 'proj':
      if (has('fxProj')) scene.fxProj(refTile(st.from || 'c', ctx), refTile(st.to || 't', ctx), o);
      break;
    case 'beam':
      if (has('fxBeam')) scene.fxBeam(refTile(st.from || 'c', ctx), refTile(st.to || 'last', ctx), o);
      break;
    case 'pillar':
      if (has('fxPillar')) for (const p of tilesFor(st.at, ctx)) scene.fxPillar(p.x, p.y, o);
      break;
    case 'rune':
      if (has('fxRune')) for (const p of tilesFor(st.at, ctx)) scene.fxRune(p.x, p.y, o);
      break;
    case 'aura':
      if (has('fxAura')) for (const p of tilesFor(st.at, ctx)) scene.fxAura(p.x, p.y, o);
      break;
    case 'rain':
      if (has('fxRain')) for (const p of tilesFor(st.at, ctx)) scene.fxRain(p.x, p.y, o);
      break;
    case 'drain':
      if (has('fxDrain')) scene.fxDrain(refTile(st.from || 't', ctx), refTile(st.to || 'c', ctx), o);
      break;
    case 'wave': {
      if (!has('fxWave')) break;
      let df = ctx.c, dt = ctx.t;
      if (st.dir === 't2c') { df = ctx.t; dt = ctx.c; }
      else if (st.dir === 'c2last') { df = ctx.c; dt = ctx.last; }
      for (const p of tilesFor(st.at, ctx)) scene.fxWave(p.x, p.y, o, df, dt);
      break;
    }
    case 'bolt':
      if (has('fxBolt')) for (const p of tilesFor(st.at, ctx)) scene.fxBolt(p.x, p.y, o);
      break;
    // ---------- v0.2.9: 화려화된 스킬 VFX 스텝 ----------
    case 'swordwave':
      if (has('fxSwordWave')) scene.fxSwordWave(refTile(st.from || 'c', ctx), refTile(st.to || 't', ctx), o);
      break;
    case 'combo':
      if (has('fxCombo')) for (const p of tilesFor(st.at, ctx)) scene.fxCombo(p.x, p.y, o);
      break;
    case 'fireball':
      if (has('fxFireball')) for (const p of tilesFor(st.at, ctx)) scene.fxFireball(p.x, p.y, o);
      break;
    case 'shards':
      if (has('fxShards')) for (const p of tilesFor(st.at, ctx)) scene.fxShards(p.x, p.y, o);
      break;
    case 'frost':
      if (has('fxFrost')) for (const p of tilesFor(st.at, ctx)) scene.fxFrost(p.x, p.y, o);
      break;
    case 'mist':
      if (has('fxMist')) for (const p of tilesFor(st.at, ctx)) scene.fxMist(p.x, p.y, o);
      break;
    case 'lightning':
      if (has('fxLightning')) for (const p of tilesFor(st.at, ctx)) scene.fxLightning(p.x, p.y, o);
      break;
    case 'arc':
      if (has('fxArc')) scene.fxArc(refTile(st.from || 'c', ctx), refTile(st.to || 't', ctx), o);
      break;
    case 'scorch':
      if (has('fxScorch')) for (const p of tilesFor(st.at, ctx)) scene.fxScorch(p.x, p.y, o);
      break;
    case 'circle':
      if (has('fxCircle')) for (const p of tilesFor(st.at, ctx)) scene.fxCircle(p.x, p.y, o);
      break;
    case 'pulse':
      if (has('fxAuraPulse')) for (const p of tilesFor(st.at, ctx)) scene.fxAuraPulse(p.x, p.y, o);
      break;
    case 'sparkle':
      if (has('fxSparkle')) for (const p of tilesFor(st.at, ctx)) scene.fxSparkle(p.x, p.y, o);
      break;
    case 'embers':
      if (has('fxEmbers')) for (const p of tilesFor(st.at, ctx)) scene.fxEmbers(p.x, p.y, o);
      break;
    case 'leaves':
      if (has('fxLeaves')) for (const p of tilesFor(st.at, ctx)) scene.fxLeaves(p.x, p.y, o);
      break;
    default: break;
  }
}

export function hasSkillFx(skillId) { return !!SKILL_FX[skillId]; }
export function getSkillFx(skillId) { return SKILL_FX[skillId] || null; }
export const SKILL_FX_IDS = Object.keys(SKILL_FX);

// 스킬 시전 VFX 재생 — 근접 스킬은 돌진(lunge) 후 레시피 스텝을 발사하고 await 만큼 기다린다.
export async function playSkillFx(scene, skillId, caster, target, info, opts = {}) {
  const r = SKILL_FX[skillId];
  if (!r || !scene) return 0;
  const ctx = resolveSkillTiles(caster, target, info);
  const steps = (r.steps || []).filter(Boolean);
  if (!opts.skipLunge && r.lunge && caster && target && (caster.x !== target.x || caster.y !== target.y) && typeof scene.animateLunge === 'function') {
    try { await scene.animateLunge(caster, target); } catch (e) { /* ignore */ }
  }
  if (r.shake && typeof scene.shake === 'function') scene.shake(r.shake.amp, r.shake.ms);
  for (const st of steps) fireStep(scene, st, ctx);
  if (opts.noWait) return 0;
  if (r.await) await sleep(r.await);
  return r.await || 0;
}

// 명중 순간 피격자 타일에서 재생하는 고유 임팩트(hits) — onActHit 에서 호출
export function playSkillHitFx(scene, skillId, defender, res) {
  const r = SKILL_FX[skillId];
  if (!r || !scene || !defender || !r.hits) return;
  const p = { x: defender.x, y: defender.y };
  const ctx = { c: p, t: p, list: [p], last: p };
  for (const st of r.hits) fireStep(scene, st, ctx);
}

// 명중 순간 정지(hitstop) — 장면에 hitStop 이 있으면 적용
export function triggerSkillHitstop(scene, skillId) {
  const r = SKILL_FX[skillId];
  if (!r || !scene || !r.hitstop) return 0;
  if (typeof scene.hitStop === 'function') scene.hitStop(r.hitstop);
  return r.hitstop;
}

export default { SKILL_FX, playSkillFx, playSkillHitFx, triggerSkillHitstop, hasSkillFx, getSkillFx, SKILL_FX_IDS, resolveSkillTiles };
