// 전투 화면 컨트롤러 — HUD · 입력 · 연출 훅 · 결과 팝업
import { $, $$, h, assetUrl, clamp, sleep, ELEMENTS, escapeHtml, clientToLogical } from '../util.js';
import { Battle } from '../battle.js';
import { BattleScene, STEP } from '../render/scene.js';
import { FallbackScene2D } from '../render/fallback2d.js';
import { openModal, closeModal, toast } from './modal.js';
import { openSettings } from './settings.js';
import { computeReachable, basicAttack, areaFor, candidateTiles, key, terrainAt, unitAt, canLandAt } from '../pathfind.js';
import { computeStats, characterOf, expNeed } from '../unit.js';
import { t, applyI18n } from '../i18n.js';
import { TEXT_SIZE_MULT } from '../save.js';
import { focusNextStageAfterClear } from './worldmap.js';
import { refreshUnlocks, saveMeta, writeMeta } from '../save.js';
import { playSkillFx, playSkillHitFx, triggerSkillHitstop, hasSkillFx } from '../skillfx.js';

const SIDE_COLOR = { side: '#FFD45C', rear: '#FF9A4A', frontal: null };

// 오버레이 레인(px, 유닛 발밑 화면 y 기준) — 말풍선은 머리 위, 데미지·라벨은 그 아래로 분리해 겹침 0
const LANE = {
  bubbleTop: -192,      // 말풍선 상단 (말풍선 박스 높이 46 → 하단 -146)
  damage: { oy: -92, vy: -22 },   // 데미지 숫자 (queue 0)
  flank: { oy: -56, vy: -14 },    // 측면/후방 라벨 (queue 1)
  element: { oy: -26, vy: -10 },  // 속성 효과 문구 (queue 2)
  status: { oy: 8, vy: -8 }       // 상태이상·방어 자세 (queue 3)
};
const PAN_THRESHOLD = 11; // 논리 px — 이 이상 끌면 팬(드래그), 미만이면 탭
const ZOOM_MIN = 0.7, ZOOM_MAX = 1.8, ZOOM_STEP = 1.2;

export class BattleUI {
  constructor(app, stageId, opts = {}) {
    this.app = app;
    this.stageId = stageId;
    this.stage = app.data.stages[stageId];
    this.opts = opts;
    this.mode = 'idle';
    this.reach = null;
    this.attackTiles = null;
    this.targetTiles = null;
    this.selectedSkill = null;
    this.selectedItem = null;
    this.hoverTile = null;
    this.busy = false;
    this.numbers = [];
    this.bubble = null;
    this.first = !(app.save.clearedStages || []).includes(stageId);
    this.destroyed = false;
    this.unlockedAfter = false;
    this._ptrs = new Map();
    this._gesture = null;
    this._pinch = null;
    this.rot = 0; // v0.2.9: 맵 회전 상태 (0/1/2/3 = 0°·90°·180°·270°)
  }

  dispName(u) {
    const s = this.app.save;
    if (u.team === 'ally') {
      if (u.charId === 'arren' || u.refId === 'arren') return (s && s.name) || t('아렌');
      return t(u.name);
    }
    return t(u.name);
  }
  dispShort(u) {
    if (u.team === 'ally') return this.dispName(u);
    return t(u.shortName || u.name);
  }

  async start() {
    const app = this.app;
    app.showScreen('battle');
    app.audio.playBgm(this.stage.bgm === 'boss' ? 'boss' : 'battle');
    this.canvas = $('#glcanvas');
    this.fx2d = $('#fx2d');
    this.fxCtx = this.fx2d.getContext('2d');
    document.documentElement.style.setProperty('--text-size', String(TEXT_SIZE_MULT[app.settings.textSize] || TEXT_SIZE_MULT.normal));
    applyI18n($('#screen-battle'));

    if (!this.scene) {
      // WebGL 실패·지연 대비: 실패하면 Canvas2D 폴백 렌더러로 전환(빈 화면 방지)
      const force2d = !!(window.__VELLANOR_FORCE_2D__ || app.settings.force2d);
      let scene = null;
      if (!force2d) {
        try { scene = new BattleScene(this.canvas); }
        catch (e) { console.warn('[VELLANOR] WebGL 초기화 실패 → Canvas2D 폴백:', e && e.message); scene = null; }
      }
      if (!scene) {
        this.replaceCanvas2D();
        scene = new FallbackScene2D($('#glcanvas'));
        this.using2D = true;
      } else {
        this.canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); this.switchTo2D(); }, false);
      }
      this.scene = scene;
      app.currentScene = this.scene;
    }
    this.scene.setQuality(app.settings.fxQuality ?? 1);
    await this.scene.load(this.stage);
    if (this.destroyed) return;
    this.scene.buildWorld(this.stage);
    this.scene.syncUnits([]);
    if (this.scene.setRotation) this.scene.setRotation(this.rot, true);
    this.updateRotLabel();

    this.battle = new Battle({
      save: app.save, stageId: this.stageId, stage: this.stage,
      difficulty: app.save.difficulty, hooks: this.makeHooks()
    });
    this.scene.syncUnits(this.battle.units);
    for (const u of this.battle.units) if (u.alive) this.scene.addUnit(u);
    this.syncChests();
    this.updateSealsHud();

    // HUD 초기화
    this.updateObjectiveHud();
    $('#hud-turn-num').textContent = t('턴 {n}', { n: 1 });
    $('#hud-phase').textContent = t('아군 페이즈');
    $('#hud-boss').hidden = true;
    this.hideSub();
    this.bindInput();
    this.renderOrder();
    this.updateZoomLabel();
    this.scene.start();
    this._fxLoop();
    this.scene.setQuality(app.settings.fxQuality ?? 1);
    this.updateBossBar();
    if (this.stage.tutorial && this.first) {
      this.showPrompt(t(this.stage.tutorial), 5200);
    }
    await this.battle.start();
  }

  // 언어 변경 직후 HUD 텍스트 재적용
  // v0.3.1: 상단 목표 바 — 긴 문구(예 H5)는 stage.hudObjective 컴팩트 문구 + 축소 글꼴로 잘림 0
  updateObjectiveHud() {
    const el = $('#hud-objective');
    if (!el || !this.stage) return;
    const short = !!this.stage.hudObjective;
    el.classList.toggle('compact', short);
    $('#hud-objective-text').textContent = t('승리 조건: {x}', { x: t(short ? this.stage.hudObjective : this.stage.win.text) });
  }

  refreshLanguage() {
    applyI18n($('#screen-battle'));
    if (!this.battle) return;
    if (this.stage) this.updateObjectiveHud();
    $('#hud-turn-num').textContent = t('턴 {n}', { n: this.battle.turn || 1 });
    const phaseEl = $('#hud-phase');
    phaseEl.textContent = this.battle.phase === 'ally' ? t('아군 페이즈') : t('적군 페이즈');
    this.updateStatusCard();
    this.updateBossBar();
    this.updateCmds();
    this.updateZoomLabel();
  }

  replaceCanvas2D() {
    const old = $('#glcanvas');
    const nc = document.createElement('canvas');
    nc.id = 'glcanvas'; nc.width = 1280; nc.height = 720;
    if (old && old.parentNode) old.parentNode.replaceChild(nc, old);
    this.canvas = nc;
  }

  async switchTo2D() {
    if (this.using2D || this.destroyed) return;
    try { this.scene.stop(); this.scene.dispose(); } catch (e) { /* ignore */ }
    this.replaceCanvas2D();
    const sc = new FallbackScene2D($('#glcanvas'));
    sc.setQuality(this.app.settings.fxQuality ?? 1);
    await sc.load(this.stage);
    sc.buildWorld(this.stage);
    this.scene = sc; this.app.currentScene = sc; this.using2D = true;
    if (sc.setRotation) sc.setRotation(this.rot, true);
    if (this.battle) {
      sc.syncUnits(this.battle.units);
      for (const u of this.battle.units) if (u.alive) sc.addUnit(u);
    }
    sc.start();
    this.app.toast(t('그래픽을 2D 모드로 전환했어요'));
    if (this.battle && this.battle.activeUnit && this.isMyTurn()) this.enterMoveMode();
  }

  destroy() {
    this.destroyed = true;
    if (this.scene) {
      try { this.scene.stop(); } catch (e) { /* ignore */ }
      if (!this.using2D && this.scene.dispose) { try { this.scene.dispose(); } catch (e) { /* ignore */ } }
      this.scene = null;
      if (this.app && this.app.currentScene === this.scene) this.app.currentScene = null;
    }
    if (this.app && this.app.currentScene) this.app.currentScene = null;
    if (this._inputAbort) this._inputAbort.abort();
    if (this._fxRaf) cancelAnimationFrame(this._fxRaf);
  }

  // ===================== 훅 =====================
  makeHooks() {
    return {
      onStart: async (battle) => {
        for (const u of battle.units) if (u.alive) this.scene.addUnit(u);
      },
      onRoundStart: async (turn) => {
        $('#hud-turn-num').textContent = t('턴 {n}', { n: turn });
        this.renderOrder();
      },
      onPhase: async (phase, turn) => {
        const el = $('#hud-phase');
        el.textContent = phase === 'ally' ? t('아군 페이즈') : t('적군 페이즈');
        el.classList.toggle('enemy', phase !== 'ally');
        this.renderOrder();
        if (phase === 'ally') this.showPrompt(t('턴 {n} — 아군 페이즈', { n: turn }), 900);
        else { this.showPrompt(t('적군 페이즈'), 900); this.audioSfx('select'); }
      },
      onOrderChange: (order) => { this.renderOrder(); },
      onFocus: async (unit) => {
        this.mode = 'idle'; this.selectedSkill = null; this.selectedItem = null;
        this.reach = null; this.attackTiles = null; this.targetTiles = null;
        this.scene.clearOverlays();
        this.scene.setCursor(null);
        this.hideSub();
        this.updateStatusCard(unit);
        this.updateCmds();
        this.renderOrder();
        if (unit.team === 'ally' && !unit.isNpc) {
          this.enterMoveMode();
        } else {
          this.showPrompt(unit.team === 'ally' ? t('{name} — 자동 지원', { name: this.dispName(unit) }) : t('{name}의 차례', { name: this.dispShort(unit) }), 700);
          this.scene.setCursor(unit, null);
        }
      },
      onMove: async (unit, path, from) => {
        this.scene.clearOverlays(); this.scene.clearPath(); this.scene.setCursor(null); this.hideSub();
        this.audioSfx('step');
        try {
          await this.scene.animateMove(unit, path, () => {
            this.updateStatusCard(unit);
          });
        } finally {
          // v0.2.4(이동 잔상 핫픽스): 연출 종료 후 유닛 좌표에 스프라이트/2D 레코드를 한 번 더 맞춘다(WebGL·Canvas2D 공통)
          if (this.scene.refreshUnit) this.scene.refreshUnit(unit);
        }
      },
      // v0.2.8: 좌표 확정 단일 후크 — 이동 확정(doMove)과 이동 취소(undoMove) 모두 이 경로로 렌더 캐시를 고정한다.
      onSyncUnit: (unit, x, y) => {
        if (this.scene && this.scene.refreshUnit) this.scene.refreshUnit(unit);
        this.updateStatusCard();
      },
      onAfterMove: async (unit) => {
        if (unit.team === 'ally' && !unit.isNpc && this.battle.activeUnit === unit) {
          this.enterCmdMode(unit);
        }
      },
      onAct: async (unit, target, sk, info) => {
        const el = (sk.element && sk.element !== 'none') ? sk.element : (unit.weapon && unit.weapon.element) || 'none';
        const col = (ELEMENTS[el] || ELEMENTS.none).color;
        const anim = sk.anim || 'slash';
        this.scene.setCursor(null);
        const hasFx = hasSkillFx(sk.id);
        // v0.2.7: 각 스킬 이름·컨셉에 맞는 고유 SFX(cast) — 스킬마다 레이어드 합성 레시피가 다르다
        if (hasFx) this.audioSfx('sk:' + sk.id);
        if (info && info.kind === 'buff') {
          if (hasFx) { await playSkillFx(this.scene, sk.id, unit, target, info); this.floatText(target, t(sk.name), '#FFE08A', 20); return; }
          this.audioSfx('magic_light');
          this.scene.ringBurst(target.x, target.y, col, 1.1);
          this.floatText(target, t(sk.name), '#FFE08A', 20);
          await sleep(180);
          return;
        }
        if (info && info.kind === 'heal') {
          if (hasFx) { await playSkillFx(this.scene, sk.id, unit, target, info); return; }
          this.audioSfx('heal');
          for (const hh of info.hits) await this.scene.healBurst(hh.target.x, hh.target.y, el === 'water' ? '#7FD3FF' : '#FFE08A');
          return;
        }
        // 공격 연출 — v0.2.7: 스킬별 고유 VFX 레시피(SKILL_FX[sk.id])를 WebGL·Canvas2D 공통 러너로 재생
        if (hasFx) { await playSkillFx(this.scene, sk.id, unit, target, info); return; }
        // ↓ 레시피가 없는 경우(안전 폴백) — 기존 속성 공용 연출
        if (anim === 'arrow') {
          this.audioSfx('arrow');
          await this.scene.animateLunge(unit, target);
          await this.scene.projectile(unit.x, unit.y, target.x, target.y, col, 0.42, 220);
        } else if (anim === 'bolt') {
          this.audioSfx('magic_' + (el === 'none' ? 'light' : el));
          this.scene.ringBurst(unit.x, unit.y, col, 0.85);
          await sleep(110);
          await this.scene.projectile(unit.x, unit.y, target.x, target.y, col, 0.62, 250);
        } else if (anim === 'burst') {
          this.audioSfx('magic_' + (el === 'none' ? 'fire' : el));
          this.scene.ringBurst(unit.x, unit.y, col, 0.9);
          await sleep(120);
          this.scene.flashAt(target.x, target.y, col, 2.6);
          this.scene.spawnParticles(target.x + 0.5, this.scene._tileTop(target.x, target.y) + 0.6, target.y + 0.5, col, 22, 1.2, 2.4);
          this.scene.shake(0.07, 240);
          await sleep(120);
        } else if (anim === 'line') {
          this.audioSfx('magic_' + (el === 'none' ? 'wind' : el));
          this.scene.ringBurst(unit.x, unit.y, col, 0.9);
          const last = (info.targets && info.targets[info.targets.length - 1]) || target;
          await this.scene.beam(unit.x, unit.y, last.x, last.y, col, 260);
        } else if (anim === 'holy' || anim === 'dark') {
          this.audioSfx(anim === 'holy' ? 'magic_light' : 'magic_dark');
          this.scene.ringBurst(unit.x, unit.y, col, 1.0);
          await this.scene.animateLunge(unit, target);
          await this.scene.slashAt(target.x, target.y, col, Math.random() * 1.2 - 0.6, 260);
          this.scene.flashAt(target.x, target.y, col, 1.8, 200);
        } else if (anim === 'blunt') {
          this.audioSfx('blunt');
          await this.scene.animateLunge(unit, target);
          this.scene.flashAt(target.x, target.y, col, 1.3, 180);
        } else {
          this.audioSfx(el === 'fire' ? 'magic_fire' : el === 'wind' ? 'magic_wind' : el === 'earth' ? 'magic_earth' : 'slash');
          await this.scene.animateLunge(unit, target);
          await this.scene.slashAt(target.x, target.y, col, Math.random() * 1.4 - 0.7, 220);
        }
      },
      onActHit: async (att, def, sk, res) => {
        if (res.invuln) { this.floatText(def, t('무적'), '#BFD7FF', 22); this.audioSfx('miss'); await sleep(90); return; }
        if (res.shield) { this.floatText(def, t('빙결의 벽'), '#9FE6FF', 22); this.audioSfx('magic_ice'); await sleep(90); return; }
        if (res.miss) {
          this.audioSfx('miss');
          this.floatText(def, t('회피!'), '#DCE6F5', 22);
          await sleep(80);
          return;
        }
        const hasFx = hasSkillFx(sk.id);
        // v0.2.7: 스킬별 고유 명중음 + 고유 임팩트 + 짧은 히트스톱
        if (hasFx) { this.app.audio.sfxSkillHit(sk.id, !!res.crit); playSkillHitFx(this.scene, sk.id, def, res); triggerSkillHitstop(this.scene, sk.id); if (res.crit) this.audioSfx('crit'); }
        else this.audioSfx(res.crit ? 'crit' : 'hit');
        const topY = this.scene._tileTop(def.x, def.y);
        if (!hasFx) this.scene.spawnParticles(def.x + 0.5, topY + 0.8, def.y + 0.5, res.element && res.element !== 'none' ? ELEMENTS[res.element].color : '#FFD45C', res.crit ? 16 : 10, 0.6, res.crit ? 2.2 : 1.6, 0.26);
        if (res.crit) this.scene.shake(0.09, 220);
        const isAllyTarget = def.team === 'ally';
        this.floatText(def, String(res.dmg), isAllyTarget ? '#8FD0FF' : (res.crit ? '#FFD45C' : '#FF8A6A'), res.crit ? 34 : 27, res.crit);
        // 측면/후방 라벨
        if (res.flank === 'side') this.floatText(def, t('측면!'), '#FFD45C', 18, false, 1);
        else if (res.flank === 'rear') this.floatText(def, t('후방!'), '#FF9A4A', 19, false, 1);
        if (res.em && res.em.tag === 'adv') this.floatText(def, t('효과가 굉장했다!'), (ELEMENTS[res.element] || ELEMENTS.light).glow, 19, false, 2);
        else if (res.em && res.em.tag === 'dis') this.floatText(def, t('효과가 별로였다…'), '#9AA3B2', 17, false, 2);
        this.scene.animateHit(def);
        this.updateStatusCard();
        this.updateBossBar();
        await sleep(110);
      },
      onHeal: async (unit, amount, label, kind) => {
        if (amount <= 0) return;
        this.floatText(unit, (kind === 'mp' ? '+' : '+') + amount, kind === 'mp' ? '#8FD0FF' : '#7BF29A', 26);
        this.updateStatusCard();
        await sleep(60);
      },
      onStatFx: async (target, sk) => {
        if (hasSkillFx(sk.id)) return; // v0.2.7: 능력치 변동 이펙트도 스킬별 레시피가 담당
        const col = (ELEMENTS[sk.element] || ELEMENTS.light).color;
        this.scene.ringBurst(target.x, target.y, col, 1.0);
        await sleep(160);
      },
      onStatus: (unit, label) => {
        this.floatText(unit, t(label), '#FFD45C', 17, false, 3);
      },
      onDeath: async (unit, killer) => {
        this.audioSfx('hit');
        await this.scene.animateDeath(unit);
        if (unit.team === 'enemy') this.showBubble(unit, unit.isBoss ? t('크윽……!') : t('으윽!'));
        this.renderOrder();
        this.updateBossBar();
      },
      onSpawn: async (unit) => {
        this.scene.addUnit(unit);
        await this.scene.animateSpawn(unit);
        this.audioSfx('join');
        toast(t('{name} 합류!', { name: this.dispName(unit) }));
        this.renderOrder();
      },
      onBossPhase: async (unit, line, phaseName, phase, totalPhases, dlgScene) => {
        this.scene.shake(0.12, 420);
        this.audioSfx('flare');
        this.showBubble(unit, line || t('……아직이다!'));
        if (typeof phaseName === 'number') {
          // v0.2.9 기존 시그니처 (unit, line, heal)
          this.floatText(unit, '+' + phaseName, '#7BF29A', 28);
          toast(t('{name} 각성 — 페이즈 2!', { name: this.dispShort(unit) }));
        } else {
          if (phaseName) unit.phaseName = phaseName;
          toast(t('{name} — 페이즈 {p}/{n}', { name: this.dispShort(unit), p: phase || unit.phase, n: totalPhases || unit.phases.length }));
        }
        this.updateBossBar();
        this.updateSealsHud();
        await sleep(500);
      },
      onBranch: async (tag, outcome) => {
        if (outcome === 'saved') toast(t('2회차 분기 — {tag} 성공!', { tag }));
        else if (outcome === 'cut') toast(t('2회차 분기 — {tag} 기존 진행', { tag }));
        else if (outcome === 'fail') toast(t('증거가 부족해 공작이 입을 열지 않았습니다.'), 'warn');
        this.updateBossBar();
      },
      onPedestal: async (ped, list) => {
        this.updateSealsHud();
        if (ped) {
          this.audioSfx(ped.state === 'sealed' ? 'join' : 'error');
          toast(ped.state === 'sealed' ? t('별의 좌대 {n} 봉인!', { n: ped.index + 1 }) : t('별의 좌대 {n} 잠식!', { n: ped.index + 1 }), ped.state === 'sealed' ? undefined : 'warn');
        }
      },
      onEclipse: async (kind) => {
        if (kind === 'strike') { this.scene.shake(0.16, 500); this.audioSfx('flare'); toast(t('황혼의 총식 — 전장에 어둠이 쏟아진다!'), 'warn'); }
        else if (kind === 'negated') { this.audioSfx('victory'); toast(t('일곱 좌대 봉인 — 황혼의 총식 무효! 녹티스가 무방비 상태가 되었다.')); }
        else if (kind === 'fail') { this.scene.shake(0.2, 600); toast(t('총식: 영원한 황혼 — 황혼이 모든 것을 삼켰다.'), 'warn'); }
        this.updateSealsHud();
        this.updateBossBar();
        await sleep(320);
      },
      onEclipseCount: async (n) => { this.updateSealsHud(); },
      onSupport: async (unit, name, kind) => {
        this.audioSfx('buff');
        this.floatText(unit, name, '#FFE08A', 24, false, 1);
        this.scene.ringBurst(unit.x, unit.y, '#FFE08A', 1.4);
        toast(t('{name} 서포트 — {sup}', { name: this.dispName(unit), sup: t(name) }));
        this.updateStatusCard();
        await sleep(220);
      },
      onRevive: async (unit) => {
        if (this.scene.addUnit) { try { this.scene.addUnit(unit); await this.scene.animateSpawn(unit); } catch (e) { /* ignore */ } }
        toast(t('불씨의 재생 — {name} 부활!', { name: this.dispName(unit) }));
        this.renderOrder();
      },
      onDoorOpen: async (door, opened, total) => {
        this.audioSfx('ui_ok');
        this.scene.ringBurst(door.x, door.y, '#FFD45C', 1.2);
        toast(t('봉인문 개방 ({a}/{b})', { a: opened, b: total }));
        this.updateBossBar();
        await sleep(160);
      },
      onTerrainChange: async (tiles, ch) => {
        if (tiles && tiles.length) {
          for (const [x, y] of tiles) this.scene.ringBurst(x, y, ch === 'i' ? '#7FD3FF' : '#FFB15C', 0.9);
        }
      },
      onChestOpen: async (chest, loot, unit) => {
        this.audioSfx('item');
        if (this.scene.setChestOpened) this.scene.setChestOpened(chest.id, true);
        const parts = Object.entries(loot.items).map(([id, n]) => {
          const d = this.app.data.items.consumables[id] || this.app.data.items.equipment[id] || this.app.data.items.keyItems[id];
          return `${t(d ? d.name : id)} ×${n}`;
        });
        if (loot.gold) parts.push(t('금화 {n}', { n: loot.gold }));
        const txt = parts.join(' · ') || t('빈 상자');
        this.showBubble(unit, t('보물상자!'), 1800);
        this.floatText(unit, t('보물상자!'), '#FFD45C', 24, true, 1);
        toast(t('보물상자 획득 — {items}', { items: txt }));
        this.openChestPopup(chest, loot, txt);
      },
      onChestRevert: async (pc) => {
        if (this.scene.setChestOpened) this.scene.setChestOpened(pc.chestId, false);
        toast(t('이동 취소 — 보물상자를 닫았습니다.'));
      },
      onChestCommitted: async (pc) => {
        if (this.app.saveAuto) this.app.saveAuto();
      },
      onChestState: (chest) => { if (this.scene.setChestOpened) this.scene.setChestOpened(chest.id, chest.opened); },
      onUnitAdded: async (unit) => {
        if (this.scene && unit.alive) this.scene.addUnit(unit);
        this.renderOrder();
      },
      onDialogue: async (sceneId) => {
        this.scene.stop();
        this.app.audio.suspend();
        const { playDialogue } = await import('./dialogue.js');
        await playDialogue(this.app, sceneId);
        // 전투 화면 복귀
        this.app.showScreen('battle');
        this.app.audio.resume();
        this.app.audio.playBgm(this.stage.bgm === 'boss' ? 'boss' : 'battle');
        this.scene.syncUnits(this.battle.units);
        for (const u of this.battle.units) if (!this.scene.unitSprites.has(u.uid) && u.alive) this.scene.addUnit(u);
        document.documentElement.style.setProperty('--text-size', String(TEXT_SIZE_MULT[this.app.settings.textSize] || TEXT_SIZE_MULT.normal));
        this.scene.start();
        this.renderOrder();
        this.updateBossBar();
      },
      onEnd: async (result) => { this.onBattleEnd(result); },
      onToast: (msg) => { this.showPrompt(t(msg), 1200); }
    };
  }

  audioSfx(n) {
    if (typeof n === 'string' && n.startsWith('sk:')) { this.app.audio.sfxSkill(n.slice(3)); return; }
    this.app.audio.sfx(n);
  }

  syncChests() {
    if (!this.scene || !this.scene.setChests) return;
    this.scene.setChests(this.battle ? this.battle.chests : (this.stage.chests || []));
  }

  // 보물상자 획득 팝업 (자동 획득 — 이동 직후 표시, 되돌리기 시 닫힘 안내)
  openChestPopup(chest, loot, txt) {
    const old = document.getElementById('chest-popup');
    if (old) old.remove();
    const el = h('div', { id: 'chest-popup', class: 'chest-popup', 'data-ui': 'chest-popup' }, [
      h('div', { class: 'cp-title', text: t('보물상자 획득!') }),
      h('div', { class: 'cp-items', text: txt }),
      h('div', { class: 'cp-hint', text: t('되돌리기 시 획득이 취소됩니다') })
    ]);
    el.style.cssText = 'position:absolute;left:50%;top:150px;transform:translateX(-50%);z-index:30;padding:10px 18px;border-radius:12px;background:linear-gradient(180deg,rgba(30,48,88,0.97),rgba(21,35,63,0.97));border:2px solid #FFD45C;color:#FFF6E0;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,0.5);pointer-events:none;';
    el.querySelector('.cp-title').style.cssText = 'font-weight:900;font-size:19px;color:#FFD45C;';
    el.querySelector('.cp-items').style.cssText = 'font-weight:800;font-size:16px;margin-top:2px;';
    el.querySelector('.cp-hint').style.cssText = 'font-size:12px;color:#B9C7E2;margin-top:2px;';
    ($('#battle-hud') || document.body).appendChild(el);
    clearTimeout(this._chestPopupTimer);
    this._chestPopupTimer = setTimeout(() => { try { el.remove(); } catch (e) { /* */ } }, 2600);
  }

  updateSealsHud() {
    const wrap = $('#hud-seals');
    if (!wrap || !this.battle) return;
    const g = this.battle.gimmick || {};
    const peds = this.battle.pedestals || [];
    const show = (g.type === 'pedestals' || g.type === 'radiance') && peds.length > 0;
    wrap.hidden = !show;
    const icons = $('#hud-seals-icons');
    if (!show) return;
    icons.innerHTML = '';
    peds.forEach((p, i) => {
      const cls = p.state === 'sealed' ? 'sealed' : (p.state === 'corrupted' ? 'corrupted' : 'empty');
      icons.appendChild(h('span', { class: 'seal-chip ' + cls, 'data-seal': String(i), title: t('별의 좌대 {n}', { n: i + 1 }), text: String(i + 1) }));
    });
    const ec = $('#hud-eclipse');
    if (ec) {
      if (this.battle.eclipseNegated) { ec.hidden = false; ec.className = 'hud-eclipse negated'; ec.textContent = t('총식 무효 · 무방비'); }
      else if (this.battle.eclipseCount !== null) { ec.hidden = false; ec.className = 'hud-eclipse danger'; ec.textContent = t('총식: 영원한 황혼 {n}턴', { n: Math.max(0, this.battle.eclipseCount) }); }
      else if (g.type === 'radiance') { ec.hidden = false; ec.className = 'hud-eclipse'; ec.textContent = t('성광 좌대 {a}/{b}', { a: peds.filter(p => { const u = this.battle.units.find(x => x.alive && x.team === 'ally' && !x.isNpc && x.x === p.x && x.y === p.y); return !!u; }).length, b: g.need || 3 }); }
      else { ec.hidden = true; ec.textContent = ''; }
    }
  }

  // ===================== 모드 전환 =====================
  get active() { return this.battle ? this.battle.activeUnit : null; }
  isMyTurn() {
    const u = this.active;
    return u && u.alive && u.team === 'ally' && !u.isNpc && this.battle.phase === 'ally' && !this.busy;
  }

  enterMoveMode() {
    const u = this.active;
    if (!u || u.isNpc || u.team !== 'ally') return;
    this.mode = 'move'; this.selectedSkill = null; this.selectedItem = null;
    this.hideSub();
    this.reach = computeReachable(this.battle, u);
    this.scene.clearOverlays();
    this.scene.setOverlay('move', this.reach.tiles.map(t2 => [t2[0], t2[1]]));
    // v0.2.9: 턴 시작(이동 전)부터 제자리 공격 가능 범위를 빨간 타일로 함께 표시해 바로 공격·스킬을 쓸 수 있음을 보여 준다.
    const atkPreview = candidateTiles(this.battle, u, basicAttack(u));
    if (atkPreview.length) this.scene.setOverlay('attack', atkPreview);
    if (this.app.settings.showThreat) this.showThreat(u);
    this.scene.setCursor(u, null);
    this.showPrompt(t('이동하거나 공격·스킬로 바로 행동하세요'), 0);
    this.updateCmds();
    this.updateStatusCard(u);
  }

  // v0.2.9: 이동 착지 가능 판정 — 통과(dist)와 구분해 점유 타일(빨간 강조 없음)·막힌 타일에는 이동을 마칠 수 없다.
  canMoveTo(x, y) {
    const u = this.active;
    if (!u || !this.reach) return false;
    if (x === u.x && y === u.y) return false;
    const k = key(x, y);
    if (!this.reach.dist.has(k)) return false;
    if (this.reach.set && !this.reach.set.has(k)) return false;
    return canLandAt(this.battle, u, x, y);
  }

  showThreat(u) {
    // 적이 다음 턴에 노릴 수 있는 타일(보라) 표시
    const danger = new Set();
    for (const e of this.battle.units) {
      if (!e.alive || e.team === u.team) continue;
      const reach = computeReachable(this.battle, e);
      const tiles = [[e.x, e.y]].concat(reach.tiles.map(t2 => [t2[0], t2[1]]));
      const ghosts = tiles.slice(0, 90);
      const rmax = Math.min(5, e.weapon ? e.weapon.rangeMax : 1);
      for (const [gx, gy] of ghosts) {
        for (let dy = -rmax; dy <= rmax; dy++) for (let dx = -rmax; dx <= rmax; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < 1 || d > rmax) continue;
          const tx = gx + dx, ty = gy + dy;
          if (tx < 0 || ty < 0 || tx >= this.stage.mapW || ty >= this.stage.mapH) continue;
          danger.add(key(tx, ty));
        }
      }
    }
    this.threatSet = danger;
    this.renderThreat();
  }

  renderThreat() {
    if (!this.threatSet) { this.scene.setOverlay('threat', []); return; }
    if (!this.app.settings.showThreat) { this.scene.setOverlay('threat', []); return; }
    const skip = new Set();
    if (this.mode === 'move' && this.reach) for (const t2 of this.reach.tiles) skip.add(key(t2[0], t2[1]));
    const tiles = [];
    for (const k of this.threatSet) { if (skip.has(k)) continue; const [x, y] = k.split(',').map(Number); tiles.push([x, y]); }
    this.scene.setOverlay('threat', tiles);
  }

  enterCmdMode(unit) {
    this.mode = 'cmd'; this.selectedSkill = null; this.selectedItem = null;
    this.scene.clearOverlays();
    if (this.app.settings.showThreat) this.renderThreat();
    this.scene.setCursor(unit, null);
    this.showPrompt(t('명령 선택: 공격 · 스킬 · 도구 · 대기'), 0);
    this.updateCmds();
    this.updateStatusCard();
  }

  enterAttackMode(sk, isBasic) {
    const u = this.active;
    if (!u) return;
    this.selectedSkill = sk; this.selectedBasic = !!isBasic;
    this.mode = isBasic ? 'attack' : 'skill';
    this.hideSub();
    this.scene.clearOverlays();
    if (this.app.settings.showThreat) this.renderThreat();
    const tilesMap = this.battle.targetableFor(u, sk);
    this.targetTiles = tilesMap;
    this.scene.setOverlay(sk.target === 'ally' ? 'heal' : 'attack', Array.from(tilesMap.values()));
    this.scene.setCursor(u, null);
    this.showPrompt(isBasic ? t('{name} — 대상을 선택 (빈 곳: 취소)', { name: t(sk.name) }) : t('{name} · MP {mp} — 대상을 선택 (빈 곳: 취소)', { name: t(sk.name), mp: sk.mp }), 0);
    this.updateCmds();
  }

  enterItemMode(itemId) {
    const u = this.active;
    const it = this.app.data.items.consumables[itemId];
    if (!u || !it) return;
    this.selectedItem = itemId; this.selectedSkill = null;
    this.mode = 'item';
    this.hideSub();
    this.scene.clearOverlays();
    if (this.app.settings.showThreat) this.renderThreat();
    const tiles = new Map();
    const range = it.rangeMax ?? 1;
    if (it.target === 'self' || range === 0) tiles.set(key(u.x, u.y), [u.x, u.y]);
    else {
      for (const tgt of this.battle.units) {
        if (!tgt.alive && it.target !== 'downed') continue;
        if (it.target === 'downed' && tgt.alive) continue;
        if (tgt.team !== u.team) continue;
        const d = Math.abs(tgt.x - u.x) + Math.abs(tgt.y - u.y);
        if (d <= range) tiles.set(key(tgt.x, tgt.y), [tgt.x, tgt.y]);
      }
      if (!tiles.has(key(u.x, u.y))) tiles.set(key(u.x, u.y), [u.x, u.y]);
    }
    this.targetTiles = tiles;
    this.scene.setOverlay('heal', Array.from(tiles.values()));
    this.showPrompt(t('{name} — 대상을 선택 (빈 곳: 취소)', { name: t(it.name) }), 0);
    this.updateCmds();
  }

  // v0.3.0: 별의 좌대 봉인/정화 · 봉인문 열기
  async doInteractAction() {
    if (!this.isMyTurn() || this.busy) return;
    const u = this.active;
    const act = this.battle.interactableFor(u);
    if (!act) return;
    this.busy = true;
    this.scene.clearOverlays(); this.hideSub(); this.hidePrompt();
    try {
      await this.battle.doInteract(u, act);
      this.updateSealsHud();
      this.updateBossBar();
      this.updateStatusCard();
      await sleep(160);
    } finally { this.busy = false; }
    if (this.battle.ended) return;
    this.finishUnitTurn();
  }

  cancelMode() {
    if (this.busy) return;
    if (this.mode === 'attack' || this.mode === 'skill' || this.mode === 'item') {
      this.audioSfx('ui_cancel');
      this.enterCmdMode(this.active);
    } else if (this.mode === 'sub') {
      this.audioSfx('ui_cancel');
      this.hideSub();
      this.enterCmdMode(this.active);
    }
  }

  // v0.2.8: 이동 취소(Undo Move) — 행동(공격·스킬·도구·대기) 확정 전이면 출발 타일로 되돌리고 이동 모드로 복귀한다.
  //  턴을 소모하지 않고(moved=false · acted=false) 이동 범위를 다시 표시하므로 다른 타일로 재이동할 수 있다.
  async undoMove() {
    const u = this.active;
    if (!u || this.busy || !this.isMyTurn()) return false;
    if (!this.battle.canUndoMove(u)) return false;
    this.busy = true;
    this.scene.clearPath(); this.scene.setHover(null); this.hideSub(); this.hidePrompt();
    let ok = false;
    try {
      ok = await this.battle.undoMove(u);
    } finally { this.busy = false; }
    if (!ok) return false;
    this.audioSfx('ui_cancel');
    toast(t('이동을 취소했습니다.'));
    this.updateStatusCard(u);
    this.updateCmds();
    if (this.battle.ended) return true;
    this.enterMoveMode();
    return true;
  }

  // v0.2.8: 뒤로가기(하드웨어 back · ESC) 우선순위 — ① 대상 선택·목록 닫기 → ② 이동 취소 → ③ 그 외에는 기존 동작(일시정지)
  handleBack() {
    if (this.busy || !this.battle) return false;
    if (this.mode === 'attack' || this.mode === 'skill' || this.mode === 'item' || this.mode === 'sub') {
      this.cancelMode();
      return true;
    }
    if (this.isMyTurn() && this.battle.canUndoMove(this.active)) {
      this.undoMove();
      return true;
    }
    return false;
  }

  // ===================== 명령 패널 =====================
  updateCmds() {
    const u = this.active;
    const my = this.isMyTurn();
    const btns = { move: $('#cmd-move'), attack: $('#cmd-attack'), magic: $('#cmd-magic'), item: $('#cmd-item'), wait: $('#cmd-wait'), undo: $('#cmd-undo') };
    for (const k in btns) { if (btns[k]) btns[k].classList.remove('disabled', 'on'); }
    // v0.2.8: 이동 직후~행동 확정 전까지는 이동 버튼 자리에 되돌리기 버튼을 표시한다(같은 슬롯·같은 크기 → 겹침 0).
    const canUndo = !!(u && my && this.battle && this.battle.canUndoMove(u));
    if (btns.undo) { btns.undo.hidden = !canUndo; if (!canUndo) btns.undo.classList.add('disabled'); }
    if (btns.move) { btns.move.hidden = canUndo; if (canUndo) btns.move.classList.add('disabled'); }
    if (!u || !my) {
      for (const k in btns) { if (btns[k]) btns[k].classList.add('disabled'); }
      if (btns.undo) btns.undo.hidden = true;
      if (btns.move) btns.move.hidden = false;
      return;
    }
    const moved = this.battle.moved;
    if (moved) btns.move.classList.add('disabled');
    // 공격 가능 여부
    const basic = basicAttack(u);
    const atkTargets = candidateTiles(this.battle, u, basic);
    if (!atkTargets.length) btns.attack.classList.add('disabled');
    // 마법
    const skills = (u.skills || []).map(id => this.app.data.skills[id]).filter(Boolean).filter(s => s.kind !== 'passive');
    if (!skills.length) btns.magic.classList.add('disabled');
    const ib = $('#cmd-interact');
    if (ib) {
      const act = (u && my) ? this.battle.interactableFor(u) : null;
      ib.hidden = !act;
      if (act) { ib.textContent = t(act.label); ib.dataset.kind = act.kind; ib.className = 'cmd-interact-btn ' + act.kind; }
    }
    // 도구
    const items = this.consumableList();
    if (!items.length) btns.item.classList.add('disabled');
    if (this.mode === 'attack') btns.attack.classList.add('on');
    if (this.mode === 'skill') btns.magic.classList.add('on');
    if (this.mode === 'item') btns.item.classList.add('on');
    btns.magic.querySelector('.cmd-mp')?.remove();
    const cheapest = skills.filter(s => s.id !== u.attackSkill).sort((a, b) => a.mp - b.mp)[0];
    if (cheapest) {
      const badge = h('span', { class: 'cmd-mp', text: `MP ${cheapest.mp}~` });
      btns.magic.appendChild(badge);
    }
  }

  consumableList() {
    const inv = this.app.save.inventory.items || {};
    const out = [];
    for (const id in inv) {
      if (inv[id] <= 0) continue;
      if (this.app.data.items.consumables[id]) out.push({ id, count: inv[id], def: this.app.data.items.consumables[id] });
    }
    return out;
  }

  hideSub() {
    const sub = $('#hud-sub');
    sub.hidden = true; sub.innerHTML = '';
    if (this.mode === 'sub') this.mode = 'idle';
  }

  openSkillList() {
    const u = this.active;
    if (!this.isMyTurn() || !u) return;
    const sub = $('#hud-sub');
    sub.hidden = false; sub.innerHTML = '';
    this.mode = 'sub';
    const head = h('div', { class: 'sub-head' }, [h('span', { text: t('스킬 · MP {cur}/{max}', { cur: u.mp, max: u.maxMp }) }), h('button', { class: 'sub-close', 'data-ui': 'sub-close', 'data-interactive': '1', text: '✕', onclick: () => this.cancelMode() })]);
    sub.appendChild(head);
    const list = h('div', { class: 'sub-list' });
    const skills = (u.skills || []).map(id => this.app.data.skills[id]).filter(Boolean).filter(s => s.kind !== 'passive' && s.id !== u.attackSkill);
    if (!skills.length) list.appendChild(h('div', { class: 'sub-tip', text: t('사용할 수 있는 스킬이 없습니다.') }));
    for (const sk of skills) {
      const lack = (sk.mp || 0) > u.mp;
      const el = ELEMENTS[sk.element] || ELEMENTS.none;
      const row = h('button', { class: 'sub-row' + (lack ? ' disabled' : ''), 'data-ui': 'skill-' + sk.id, 'data-interactive': '1' }, [
        h('span', { class: 'sr-ico', style: { background: `linear-gradient(180deg, ${el.color}, ${el.core})` }, text: el.glyph }),
        h('span', { class: 'sr-main' }, [
          h('div', { class: 'sr-name', text: t(sk.name) }),
          h('div', { class: 'sr-desc', text: lack ? t('MP 부족 — 필요 {need}, 현재 {cur}', { need: sk.mp, cur: u.mp }) : t('위력 {p}% · 사거리 {a}~{b}', { p: Math.round((sk.coeff || 0) * 100), a: sk.rangeMin, b: sk.rangeMax }) })
        ]),
        h('span', { class: 'sr-mp' + (lack ? ' no' : ''), text: `MP ${sk.mp || 0}` })
      ]);
      row.addEventListener('click', () => {
        if (lack) { this.audioSfx('error'); toast(t('MP가 부족해요! (필요 {need}, 현재 {cur})', { need: sk.mp, cur: u.mp }), 'warn'); return; }
        this.audioSfx('select');
        this.enterAttackMode(sk, false);
      });
      list.appendChild(row);
    }
    sub.appendChild(list);
    sub.appendChild(h('div', { class: 'sub-tip', text: t('MP는 매 턴 5% 자연 회복 · 대기 시 10% 추가 회복') }));
    sub.dataset.ui = 'hud-sub';
    this.updateCmds();
  }

  openItemList() {
    const u = this.active;
    if (!this.isMyTurn() || !u) return;
    const sub = $('#hud-sub');
    sub.hidden = false; sub.innerHTML = '';
    this.mode = 'sub';
    sub.appendChild(h('div', { class: 'sub-head' }, [h('span', { text: t('도구') }), h('button', { class: 'sub-close', 'data-ui': 'sub-close', 'data-interactive': '1', text: '✕', onclick: () => this.cancelMode() })]));
    const list = h('div', { class: 'sub-list' });
    const items = this.consumableList();
    if (!items.length) list.appendChild(h('div', { class: 'sub-tip', text: t('보유한 도구가 없습니다.') }));
    for (const it of items) {
      const row = h('button', { class: 'sub-row', 'data-ui': 'item-' + it.id, 'data-interactive': '1' }, [
        h('span', { class: 'sr-ico', style: { background: 'linear-gradient(180deg, #4FCF8E, #1E8A5C)' }, text: '✚' }),
        h('span', { class: 'sr-main' }, [h('div', { class: 'sr-name', text: t(it.def.name) }), h('div', { class: 'sr-desc', text: t(it.def.desc) })]),
        h('span', { class: 'sr-mp', text: `×${it.count}` })
      ]);
      row.addEventListener('click', () => { this.audioSfx('select'); this.enterItemMode(it.id); });
      list.appendChild(row);
    }
    sub.appendChild(list);
    this.updateCmds();
  }

  // ===================== 입력 (탭 · 드래그 팬 · 핀치 줌 — 강제 가로 회전 보정 통합) =====================
  _pinchInfo() {
    const arr = Array.from(this._ptrs.values());
    if (arr.length < 2) return null;
    const a = arr[0], b = arr[1];
    const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
    const mx = (a.cx + b.cx) / 2, my = (a.cy + b.cy) / 2;
    const mid = clientToLogical(mx, my);
    return { dist, mid, zoom: this.scene ? this.scene.zoom : 1 };
  }

  bindInput() {
    if (this._inputAbort) this._inputAbort.abort();
    this._inputAbort = new AbortController();
    const sig = { signal: this._inputAbort.signal };
    this._ptrs.clear(); this._gesture = null; this._pinch = null;
    const screen = $('#screen-battle');

    screen.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#battle-hud') || e.target.closest('.modal-layer')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const pt = clientToLogical(e.clientX, e.clientY);
      this._ptrs.set(e.pointerId, { cx: e.clientX, cy: e.clientY, lx: pt.x, ly: pt.y });
      if (this._ptrs.size === 1) {
        this._gesture = { moved: false, pinched: false, panning: false, startLx: pt.x, startLy: pt.y, lastLx: pt.x, lastLy: pt.y, t0: performance.now() };
      } else if (this._ptrs.size === 2) {
        if (this._gesture) { this._gesture.pinched = true; this._gesture.panning = false; }
        this._pinch = this._pinchInfo();
      }
    }, sig);

    window.addEventListener('pointermove', (e) => {
      if (!this._ptrs.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && !e.buttons) {
          const pt = clientToLogical(e.clientX, e.clientY);
          this.onHover(pt.x, pt.y);
        }
        return;
      }
      const rec = this._ptrs.get(e.pointerId);
      rec.cx = e.clientX; rec.cy = e.clientY;
      const pt = clientToLogical(e.clientX, e.clientY);
      rec.lx = pt.x; rec.ly = pt.y;
      if (this._ptrs.size >= 2 && this._pinch) {
        const now = this._pinchInfo();
        if (now && now.dist > 0 && this._pinch.dist > 0 && this.scene) {
          const targetZ = clamp(this._pinch.zoom * (now.dist / this._pinch.dist), ZOOM_MIN, ZOOM_MAX);
          this.scene.zoomAround(targetZ, now.mid.x, now.mid.y);
          this.updateZoomLabel();
        }
        return;
      }
      const g = this._gesture;
      if (this._ptrs.size === 1 && g && !g.pinched && this.scene) {
        const dx = pt.x - g.lastLx, dy = pt.y - g.lastLy;
        if (!g.moved) {
          if (Math.hypot(pt.x - g.startLx, pt.y - g.startLy) > PAN_THRESHOLD) { g.moved = true; g.panning = true; }
        }
        if (g.panning) { this.scene.panBy(dx, dy); }
        g.lastLx = pt.x; g.lastLy = pt.y;
      }
    }, sig);

    const endPointer = (e, cancelled) => {
      if (!this._ptrs.has(e.pointerId)) return;
      const rec = this._ptrs.get(e.pointerId);
      this._ptrs.delete(e.pointerId);
      if (this._ptrs.size === 1) {
        // 핀치 중 한 손가락만 떨어짐 → 남은 손가락으로는 탭·드래그를 새로 시작하지 않음
        const rest = Array.from(this._ptrs.values())[0];
        this._gesture = { moved: true, pinched: true, panning: false, startLx: rest.lx, startLy: rest.ly, lastLx: rest.lx, lastLy: rest.ly, t0: performance.now() };
        this._pinch = null;
        return;
      }
      if (this._ptrs.size > 0) return;
      const g = this._gesture;
      this._gesture = null; this._pinch = null;
      if (!g || cancelled) return;
      if (!g.moved && !g.pinched && performance.now() - g.t0 < 800) {
        this.onTileTap(rec.lx, rec.ly);
      }
    };
    window.addEventListener('pointerup', (e) => endPointer(e, false), sig);
    window.addEventListener('pointercancel', (e) => endPointer(e, true), sig);

    // 줌 컨트롤 버튼 (+ / − / 1× 리셋)
    const zIn = $('#zoom-in'), zOut = $('#zoom-out'), zReset = $('#zoom-reset');
    if (zIn) zIn.addEventListener('click', () => { if (!this.scene) return; this.audioSfx('select'); this.scene.zoomAround(clamp(this.scene.zoom * ZOOM_STEP, ZOOM_MIN, ZOOM_MAX), 640, 360); this.updateZoomLabel(); }, sig);
    if (zOut) zOut.addEventListener('click', () => { if (!this.scene) return; this.audioSfx('select'); this.scene.zoomAround(clamp(this.scene.zoom / ZOOM_STEP, ZOOM_MIN, ZOOM_MAX), 640, 360); this.updateZoomLabel(); }, sig);
    if (zReset) zReset.addEventListener('click', () => { if (!this.scene) return; this.audioSfx('ui_ok'); this.scene.resetZoom(); this.updateZoomLabel(); }, sig);

    // v0.2.9: 맵 회전 버튼 — 왼쪽 90° / 오른쪽 90° / 각도 배지 탭 = 0° 초기화
    const rotLeft = $('#rot-left'), rotRight = $('#rot-right'), rotVal = $('#rot-val');
    if (rotLeft) rotLeft.addEventListener('click', () => { if (!this.scene) return; this.audioSfx('select'); this.setRotation(this.rot - 1); }, sig);
    if (rotRight) rotRight.addEventListener('click', () => { if (!this.scene) return; this.audioSfx('select'); this.setRotation(this.rot + 1); }, sig);
    if (rotVal) rotVal.addEventListener('click', () => { if (!this.scene || this.rot === 0) return; this.audioSfx('ui_ok'); this.setRotation(0); }, sig);

    $('#cmd-move').addEventListener('click', () => {
      if (!this.isMyTurn()) return;
      if (this.battle.moved) { toast(t('이미 이동했습니다.')); return; }
      this.audioSfx('select'); this.enterMoveMode();
    }, sig);
    $('#cmd-attack').addEventListener('click', () => {
      if (!this.isMyTurn()) return;
      const u = this.active;
      const basic = basicAttack(u);
      const targets = candidateTiles(this.battle, u, basic);
      if (!targets.length) { this.audioSfx('error'); toast(t('사거리 안에 공격할 적이 없습니다.'), 'warn'); return; }
      this.audioSfx('select');
      this.enterAttackMode(basic, true);
    }, sig);
    $('#cmd-magic').addEventListener('click', () => {
      if (!this.isMyTurn()) return;
      this.audioSfx('select');
      if (this.mode === 'sub') { this.hideSub(); this.enterCmdMode(this.active); return; }
      this.openSkillList();
    }, sig);
    $('#cmd-item').addEventListener('click', () => {
      if (!this.isMyTurn()) return;
      this.audioSfx('select');
      if (this.mode === 'sub') { this.hideSub(); this.enterCmdMode(this.active); return; }
      this.openItemList();
    }, sig);
    $('#cmd-undo').addEventListener('click', () => {
      if (!this.isMyTurn()) return;
      this.undoMove();
    }, sig);
    const ib = $('#cmd-interact');
    if (ib) ib.addEventListener('click', () => { this.doInteractAction(); }, sig);
    $('#cmd-wait').addEventListener('click', async () => {
      if (!this.isMyTurn()) return;
      const u = this.active;
      this.audioSfx('ui_ok');
      this.hideSub();
      await this.battle.waitUnit(u);
      this.floatText(u, t('방어 자세'), '#DCE6F5', 18, false, 3);
      this.finishUnitTurn();
    }, sig);
    $('#hud-gear').addEventListener('click', () => {
      this.openPause();
    }, sig);
  }

  // v0.2.9: 맵 회전 적용 — 장면(WebGL/Canvas2D 동일 인터페이스)의 setRotation 으로 90° 단위 회전을 적용하고 각도 배지를 갱신한다.
  setRotation(rot) {
    this.rot = ((Math.round(rot) % 4) + 4) % 4;
    if (this.scene && this.scene.setRotation) this.scene.setRotation(this.rot, false);
    if (this.scene) { this.scene.setHover(null); this.scene.setPath([]); }
    this.updateRotLabel();
    this.updateZoomLabel();
  }
  updateRotLabel() {
    const el = $('#rot-val');
    if (!el) return;
    el.textContent = (this.rot * 90) + '°';
    el.classList.toggle('on', this.rot !== 0);
  }

  updateZoomLabel() {
    const el = $('#zoom-reset');
    if (!el || !this.scene) return;
    const z = this.scene.zoom || 1;
    el.textContent = (Math.abs(z - 1) < 0.02 ? '1×' : z.toFixed(1) + '×');
    el.classList.toggle('disabled', Math.abs(z - 1) < 0.02 && Math.abs(this.scene.panX || 0) < 1 && Math.abs(this.scene.panY || 0) < 1);
  }

  openPause() {
    this.audioSfx('select');
    openSettings(this.app, {
      inBattle: true,
      onResume: () => {},
      onRestart: () => { closeModal(); this.restart(); },
      onTitle: () => { closeModal(); this.app.goTitle(); }
    });
  }

  onHover(lx, ly) {
    if (!this.battle) return;
    const pick = this.scene.pickAt(lx, ly);
    const tile = pick ? pick.tile : null;
    this.scene.setHover(tile);
    if (!tile) { this.scene.setPath([]); this.hidePreviewText(); return; }
    if (this.mode === 'move' && this.isMyTurn() && this.canMoveTo(tile[0], tile[1])) {
      const path = [];
      let cur = key(tile[0], tile[1]);
      const start = this.reach.start;
      let guard = 0;
      while (cur && cur !== start && guard++ < 100) { path.push(cur.split(',').map(Number)); cur = this.reach.prev.get(cur); }
      path.reverse();
      this.scene.setPath(path);
    } else this.scene.setPath([]);
    if ((this.mode === 'attack' || this.mode === 'skill') && this.targetTiles && this.targetTiles.has(key(tile[0], tile[1]))) {
      const u = this.active, sk = this.selectedSkill;
      const target = unitAt(this.battle, tile[0], tile[1]);
      if (target && sk) {
        const area = areaFor(this.battle, u, sk, tile[0], tile[1]);
        this.scene.setOverlay('area', area);
        const calc = this.battle.computeAttack(u, target, sk);
        const kl = t({ side: '측면', rear: '후방', frontal: '정면' }[calc.flank]);
        this.showPrompt(t('{name} · 피해 {dmg} ({hit}%) · {flank}{adv}', {
          name: this.dispShort(target), dmg: calc.dmg, hit: Math.round(calc.hit), flank: kl,
          adv: calc.em.tag === 'adv' ? t(' · 우위!') : calc.em.tag === 'dis' ? t(' · 열위') : ''
        }), 0);
      }
    } else {
      this.hidePreviewText();
    }
  }

  hidePreviewText() {
    if (this._previewShown) { this.hidePrompt(); this._previewShown = false; }
  }

  async onTileTap(lx, ly) {
    this.lastTap = { lx, ly, busy: this.busy, mode: this.mode };
    if (!this.battle || this.busy) return;
    const pick = this.scene.pickAt(lx, ly);
    const tile = pick ? pick.tile : null;
    if (!tile) {
      if (this.isMyTurn()) {
        // v0.2.8: 행동 메뉴(cmd)에서 빈 칸 탭 = 이동 취소 (대상 선택 중이면 기존대로 선택 취소)
        if (this.mode === 'cmd' && this.battle.canUndoMove(this.active)) { this.undoMove(); return; }
        this.cancelMode();
      }
      return;
    }
    const [tx, ty] = tile;
    if (!this.isMyTurn()) {
      // 아군/적 정보 미리보기
      const tu = unitAt(this.battle, tx, ty);
      if (tu) { this.updateStatusCard(tu); this.scene.setCursor(null, tile); this.audioSfx('select'); }
      return;
    }
    const u = this.active;
    if (this.mode === 'move') {
      const k = key(tx, ty);
      // v0.2.9: 착지 가능 타일(빈 칸)만 이동 — dist에 있는 점유 타일(통과 가능한 아군 칸·비행 경유지)은 차단한다.
      if (this.canMoveTo(tx, ty)) {
        this.busy = true;
        this.scene.clearPath(); this.scene.setHover(null);
        this.audioSfx('select');
        let movedOk = false;
        try { movedOk = await this.battle.doMove(u, tx, ty, this.reach); } finally { this.busy = false; }
        if (this.battle.ended) return;
        if (movedOk) this.enterCmdMode(u);
        else { this.enterMoveMode(); }
      } else if (tx === u.x && ty === u.y) {
        this.audioSfx('select');
        this.enterCmdMode(u);
      } else {
        const tu = unitAt(this.battle, tx, ty);
        if (tu && tu.team === 'enemy') {
          // v0.2.9: 이동 전(제자리)이라도 기본 공격 사거리 안의 적을 탭하면 바로 공격 대상 선택으로 들어간다.
          const basic = basicAttack(u);
          const atks = candidateTiles(this.battle, u, basic);
          if (atks.some(p => p[0] === tx && p[1] === ty)) {
            this.audioSfx('select');
            this.enterAttackMode(basic, true);
            return;
          }
          // 이동 범위 밖 적 탭 → 정보 표시
          this.updateStatusCard(tu); this.scene.setCursor(null, tile); this.audioSfx('select');
        } else if (tu) {
          // 다른 유닛이 서 있는 타일 — 이동 불가 안내 + 정보 표시
          if (this.reach && this.reach.dist.has(k)) { toast(t('이미 다른 유닛이 서 있는 칸입니다.'), 'warn'); this.audioSfx('error'); }
          else this.audioSfx('ui_cancel');
          this.updateStatusCard(tu); this.scene.setCursor(null, tile);
        } else if (this.reach && this.reach.dist.has(k)) {
          // 통과 그래프에는 있으나 착지 불가(막힌 지형 등)
          toast(t('이 칸에는 이동할 수 없습니다.'), 'warn'); this.audioSfx('error');
        } else { this.audioSfx('ui_cancel'); }
      }
      return;
    }
    if (this.mode === 'attack' || this.mode === 'skill') {
      const k = key(tx, ty);
      if (this.targetTiles && this.targetTiles.has(k)) {
        await this.executeAttack(u, this.selectedSkill, tx, ty);
      } else {
        const tu = unitAt(this.battle, tx, ty);
        if (tu) { this.updateStatusCard(tu); this.audioSfx('select'); } else this.cancelMode();
      }
      return;
    }
    if (this.mode === 'item') {
      const k = key(tx, ty);
      if (this.targetTiles && this.targetTiles.has(k)) {
        await this.executeItem(u, this.selectedItem, tx, ty);
      } else {
        this.cancelMode();
      }
      return;
    }
    // cmd 모드에서 타일 탭: 유닛이 있으면 정보 표시, 이동 직후 빈 칸(지형) 탭은 이동 취소
    const tu = unitAt(this.battle, tx, ty);
    if (tu) { this.updateStatusCard(tu); this.scene.setCursor(null, tile); this.audioSfx('select'); return; }
    if (this.mode === 'cmd' && this.battle.canUndoMove(u)) { this.undoMove(); return; }
  }

  async executeAttack(u, sk, tx, ty) {
    if (this.busy) return;
    this.busy = true;
    this.scene.clearOverlays(); this.scene.setHover(null); this.hideSub(); this.hidePrompt();
    try {
      await this.battle.act(u, sk, tx, ty);
      this.scene.clearOverlays();
      if (this.app.settings.showThreat) this.renderThreat();
      this.updateStatusCard();
      await sleep(120);
    } finally { this.busy = false; }
    if (this.battle.ended) return;
    this.finishUnitTurn();
  }

  async executeItem(u, itemId, tx, ty) {
    if (this.busy) return;
    const inv = this.app.save.inventory.items;
    if (!inv[itemId] || inv[itemId] <= 0) { toast(t('도구가 부족합니다.'), 'warn'); return; }
    this.busy = true;
    this.scene.clearOverlays(); this.hideSub(); this.hidePrompt();
    try {
      inv[itemId] -= 1;
      if (inv[itemId] <= 0) delete inv[itemId];
      this.audioSfx('item');
      const target = unitAt(this.battle, tx, ty);
      const it = this.app.data.items.consumables[itemId];
      if (target && (it.use.hp || it.use.mp)) {
        this.scene.ringBurst(target.x, target.y, it.use.hp ? '#7BF29A' : '#8FD0FF', 1.0);
        await sleep(140);
      }
      await this.battle.useItem(u, itemId, tx, ty);
      await sleep(120);
    } finally { this.busy = false; }
    if (this.battle.ended) return;
    this.finishUnitTurn();
  }

  finishUnitTurn() {
    this.mode = 'idle';
    this.scene.clearOverlays();
    if (this.app.settings.showThreat) this.renderThreat();
    this.updateCmds();
    this.battle.finishPlayerTurn();
  }

  // ===================== HUD 렌더 =====================
  updateStatusCard(forcedUnit) {
    const u = forcedUnit || this.active;
    if (!u) return;
    $('#hud-status-name').textContent = this.dispName(u);
    $('#hud-status-lv').textContent = `Lv ${u.level}`;
    const portrait = u.portrait || (u.charId ? characterOf(this.app.save.party[u.charId] || { id: u.charId }).portrait : null);
    const img = $('#hud-status-img');
    if (portrait) img.src = assetUrl(`assets/portraits/${portrait}_normal.webp`);
    else img.src = assetUrl(`assets/units/${u.sprite}.webp`);
    img.style.objectFit = portrait ? 'cover' : 'contain';
    img.style.objectPosition = portrait ? '50% 6%' : '50% 50%';
    const hpPct = clamp(u.hp / u.maxHp * 100, 0, 100);
    const mpPct = u.maxMp > 0 ? clamp(u.mp / u.maxMp * 100, 0, 100) : 0;
    $('#hud-hp-fill').style.width = hpPct + '%';
    $('#hud-mp-fill').style.width = mpPct + '%';
    $('#hud-hp-text').textContent = `${u.hp}/${u.maxHp}`;
    $('#hud-mp-text').textContent = `${u.mp}/${u.maxMp}`;
    const terr = terrainAt(this.stage, u.x, u.y) || { def: 0, eva: 0, name: '—', short: '—' };
    const terrName = t(terr.short || terr.name || '—');
    const parts = [t('지형 보너스 {v}% 방어', { v: (terr.def >= 0 ? '+' : '') + terr.def }), t(u.moveTypeName || '도보'), t('이동 {n}', { n: u.mov })];
    if (u.guarding) parts.push(t('방어 자세'));
    if (u.flyingTurns > 0 || (u.statuses && u.statuses.some(s2 => s2.type === 'fly'))) parts.push(t('비행'));
    if (u.statuses && u.statuses.length) parts.push(...u.statuses.map(s => t({ weaken: '약화', def_up: '방어↑', atk_up: '공격↑', evade_up: '회피↑', taunt: '도발', def_down: '방어↓',
      dmg_taken_down: '받는 피해↓', dmg_taken_up: '무방비', frozen: '빙결', flying_grant: '상승기류', burn: '화상', fly: '비행' }[s.type] || s.type)));
    const el = $('#hud-terrain');
    el.textContent = parts.join(' · ');
    el.setAttribute('data-terr', terrName);
  }

  renderOrder() {
    const bar = $('#hud-order');
    if (!bar || !this.battle) return;
    bar.innerHTML = '';
    const order = this.battle.roundOrder || [];
    const active = this.battle.activeUnit;
    let list = order.slice();
    let curIdx = list.indexOf(active);
    if (active && curIdx >= 0) list = list.slice(curIdx);
    // 다음 라운드 선두를 약간 보여주기
    if (list.length < 6) {
      const more = order.filter(u => !list.includes(u)).slice(0, 6 - list.length);
      list = list.concat(more);
    }
    list = list.slice(0, 6);
    for (const u of list) {
      const isAct = u === active && u.alive;
      const imgSrc = u.team === 'ally'
        ? assetUrl(`assets/portraits/${(u.charId && characterOf(this.app.save.party[u.charId] || { id: u.charId }).portrait) || u.portrait || 'arren'}_normal.webp`)
        : assetUrl(`assets/units/${u.sprite}.webp`);
      const item = h('div', { class: 'ord-item' + (u.team === 'enemy' ? ' enemy' : '') + (isAct ? ' active' : '') + ((u.acted && u.alive && !isAct) ? ' done' : ''), 'data-ui': 'ord-' + u.uid, 'data-overlap-ok': '1' }, [
        h('img', { src: imgSrc, alt: '', style: u.team === 'enemy' ? { objectFit: 'contain', objectPosition: '50% 30%', background: '#2b1a1a' } : {} }),
        h('span', { class: 'ord-hp' }, [h('i', { style: { width: clamp(u.hp / u.maxHp * 100, 0, 100) + '%' } })])
      ]);
      bar.appendChild(item);
    }
  }

  updateBossBar() {
    if (!this.battle) return;
    const boss = this.battle.units.find(u => u.isBoss && u.team === 'enemy');
    const el = $('#hud-boss');
    if (!boss) { el.hidden = true; return; }
    el.hidden = false;
    $('#hud-boss-name').textContent = t('보스 · {name}', { name: t(boss.phaseName || boss.name) });
    const total = boss.phases ? boss.phases.length : 2;
    let phTxt = total > 1 ? (boss.phase >= 2 ? t('페이즈 {p}/{n}', { p: boss.phase, n: total }) : t('페이즈 1/{n}', { n: total })) : '';
    if (this.battle.isInvulnerable(boss)) phTxt += (phTxt ? ' · ' : '') + t('무적');
    $('#hud-boss-phase').textContent = phTxt;
    const pct = clamp(boss.hp / boss.maxHp * 100, 0, 100);
    $('#hud-boss-fill').style.width = pct + '%';
    $('#hud-boss-hp').textContent = boss.alive ? `${boss.hp} / ${boss.maxHp}` : t('격파');
  }

  // ===================== 프롬프트/토스트/말풍선 =====================
  showPrompt(text, ms = 1400) {
    const el = $('#hud-prompt');
    if (!el) return;
    el.textContent = text; el.classList.add('show');
    this._previewShown = ms > 2000;
    clearTimeout(this._promptTimer);
    if (ms > 0) this._promptTimer = setTimeout(() => { el.classList.remove('show'); this._previewShown = false; }, ms);
  }
  hidePrompt() { const el = $('#hud-prompt'); if (el) el.classList.remove('show'); this._previewShown = false; }

  // 말풍선 — 유닛 타일 좌표에 앵커(줌·팬 따라감), 머리 위 레인
  showBubble(unit, text) {
    this.bubble = { tx: unit.x, ty: unit.y, text, life: 0, dur: 2200 };
  }

  // ===================== 2D 오버레이 (데미지 숫자 등) — 레인 분리로 말풍선과 절대 겹치지 않음 =====================
  floatText(unit, text, color, size = 26, crit = false, queue = 0) {
    const lane = queue === 1 ? LANE.flank : queue === 2 ? LANE.element : queue === 3 ? LANE.status : LANE.damage;
    const jitter = queue === 0 ? (Math.random() - 0.5) * 26 : 0;
    this.numbers.push({ tx: unit.x, ty: unit.y, ox: jitter, oy: lane.oy, text, color, size, life: 0, dur: crit ? 1150 : 950, crit, vy: lane.vy });
  }

  _fxLoop() {
    if (this.destroyed) return;
    this._fxRaf = requestAnimationFrame(() => this._fxLoop());
    if (this.app.screen !== 'battle' || !this.fxCtx) return;
    const ctx = this.fxCtx;
    ctx.clearRect(0, 0, 1280, 720);
    const now = performance.now();
    let dt = this._lastFx ? (now - this._lastFx) / 1000 : 0.016;
    this._lastFx = now;
    dt = Math.min(0.05, dt);
    const anchor = (tx, ty) => {
      const topY = this.scene._tileTop(tx, ty);
      return this.scene.worldToScreen(tx + 0.5, topY, ty + 0.5);
    };
    // 숫자
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life += dt * 1000;
      const p = clamp(n.life / n.dur, 0, 1);
      const a = anchor(n.tx, n.ty);
      const x = a.x + n.ox, y = a.y + n.oy + n.vy * (n.life / 1000);
      const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      const scale = n.crit ? 1 + 0.35 * Math.sin(Math.min(1, p * 5) * Math.PI) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(n.size * scale)}px "Noto Sans CJK KR", "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(4, n.size * 0.2); ctx.strokeStyle = 'rgba(30,20,14,0.92)';
      ctx.strokeText(n.text, x, y);
      ctx.fillStyle = n.color; ctx.fillText(n.text, x, y);
      ctx.restore();
      if (p >= 1) this.numbers.splice(i, 1);
    }
    // 말풍선 — 머리 위 레인(LANE.bubbleTop), 데미지 레인과 수직 분리
    if (this.bubble) {
      this.bubble.life += dt * 1000;
      const b = this.bubble;
      const p = b.life / b.dur;
      if (p >= 1) this.bubble = null;
      else {
        const a = anchor(b.tx, b.ty);
        ctx.save();
        ctx.globalAlpha = p < 0.85 ? 1 : (1 - p) / 0.15;
        ctx.font = '700 20px "Noto Sans CJK KR", "Noto Sans JP", sans-serif';
        const w = Math.min(380, ctx.measureText(b.text).width + 32);
        const x = clamp(a.x - w / 2, 12, 1268 - w);
        const y = clamp(a.y + LANE.bubbleTop, 8, 600);
        ctx.fillStyle = 'rgba(251,242,222,0.97)';
        ctx.strokeStyle = '#C9962E'; ctx.lineWidth = 3;
        const r = 12;
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + 38 - r); ctx.quadraticCurveTo(x + w, y + 38, x + w - r, y + 38);
        ctx.lineTo(x + w / 2 + 8, y + 38); ctx.lineTo(x + w / 2, y + 48); ctx.lineTo(x + w / 2 - 8, y + 38);
        ctx.lineTo(x + r, y + 38); ctx.quadraticCurveTo(x, y + 38, x, y + 38 - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22304A'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(b.text, x + w / 2, y + 20, w - 22);
        ctx.restore();
      }
    }
    // 활성 유닛 표시 링 (골드)
    if (this.battle && this.battle.activeUnit && this.battle.activeUnit.alive) {
      const u = this.battle.activeUnit;
      const a = anchor(u.x, u.y);
      const z = (this.scene.zoom || 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,212,92,' + (0.75 + 0.2 * Math.sin(now / 180)) + ')';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(a.x, a.y + 2, 26 * z, 13 * z, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // ===================== 전투 종료/결과 =====================
  async onBattleEnd(result) {
    this.busy = true;
    this.mode = 'idle';
    this.scene.clearOverlays(); this.scene.setCursor(null); this.hideSub(); this.hidePrompt();
    const app = this.app;
    if (result === 'victory') {
      app.audio.playBgm('ending');
      app.audio.sfx('victory');
      // 합류 적용(전투 중 합류 포함) — v0.3.0: 분기 합류(카르논·에른·레오날드) + 4-2 시엘
      const save = app.save;
      const joins = [];
      const joinList = [];
      if (this.stageId === '1-1') joinList.push('nia');
      if (this.stageId === '1-2') joinList.push('ael');
      if (this.stageId === '1-3') joinList.push('sera');
      if (this.stageId === '4-2') joinList.push('ciel');
      if (this.stageId === '1-3' && save.ngPlus && save.flags.ch1_3_karnon_saved) joinList.push('karnon');
      if (this.stageId === '3-3' && save.ngPlus && save.flags.ch3_3_ern_saved) joinList.push('ern');
      if (this.stageId === '3-5' && save.ngPlus && save.flags.ch3_5_leonard_rescued) joinList.push('leonard');
      for (const j of joinList) if (applyJoin(app, j)) joins.push(j);
      for (const j of (this.battle.joined || [])) if (!joinList.includes(j) && applyJoin(app, j)) joins.push(j);
      // 분기 보상 핵심 아이템 (B1 카르논의 반지 · B2 비밀 수로의 열쇠 · B3 공작의 인장 지도)
      if (this.stageId === '1-3' && save.ngPlus && save.flags.ch1_3_karnon_saved && joins.includes('karnon')) {
        save.flags.keyItems.karnon_ring = (save.flags.keyItems.karnon_ring || 0) + 1;
      }
      if (this.stageId === '3-5' && save.ngPlus && save.flags.ch3_5_leonard_rescued) {
        save.flags.keyItems.sewer_key = (save.flags.keyItems.sewer_key || 0) + 1;
      }
      if (this.stageId === '4-4' && save.ngPlus && save.flags.ch4_4_valdren_exposed) {
        save.flags.keyItems.valdren_map = (save.flags.keyItems.valdren_map || 0) + 1;
      }
      const rewards = this.battle.settleRewards();
      this.rewards = rewards; this.joins = joins;
      // 진행 저장
      const firstClear = !save.clearedStages.includes(this.stageId);
      if (firstClear) {
        save.clearedStages.push(this.stageId);
        // 인장 획득
        if (this.stage.sealOnClear) {
          for (const sl of [].concat(this.stage.sealOnClear)) {
            if (!save.flags.seals.includes(sl)) save.flags.seals.push(sl);
            if (String(this.stageId).startsWith('H') && save.ngPlusState && save.ngPlusState.hiddenStages) {
              if (!save.ngPlusState.hiddenStages.seals.includes(sl)) save.ngPlusState.hiddenStages.seals.push(sl);
            }
          }
        }
        if (String(this.stageId).startsWith('H') && save.ngPlusState && save.ngPlusState.hiddenStages) {
          if (!save.ngPlusState.hiddenStages.cleared.includes(this.stageId)) save.ngPlusState.hiddenStages.cleared.push(this.stageId);
        }
        // 엔딩 등록 · 메타 갱신
        if (this.stageId === '4-5' || this.stageId === 'H5') {
          const m = saveMeta();
          m.cleared = true; m.clearCount = (m.clearCount || 0) + 1; m.ngPlusUnlocked = true;
          const ec = this.stageId === 'H5' ? 'oath' : (save.ngPlus ? 'dusk' : 'dawn');
          if (!m.endings.includes(ec)) m.endings.push(ec);
          writeMeta(m);
          if (save.ngPlusState) {
            if (!save.ngPlusState.endings.includes(ec)) save.ngPlusState.endings.push(ec);
          }
        }
        if (String(this.stageId).startsWith('H') && save.ngPlusState && save.ngPlusState.hiddenStages && !save.ngPlusState.hiddenStages.cleared.length) {
          /* noop */
        }
        refreshUnlocks(save, app.data);
        const ch = app.data.chapters.chapters.find(c => (c.stages || []).includes(this.stageId));
        if (ch && ch.id !== 'hidden') save.chapter = ch.id;
      }
      const nextStage = save.unlockedStages.find(s2 => !save.clearedStages.includes(s2)) || this.stageId;
      save.stageNext = nextStage;
      if (app.flushPlayTime) app.flushPlayTime();
      if (app.saveAuto) app.saveAuto();
      this.showResultModal('victory', rewards, joins, firstClear);
    } else {
      // v0.2.9: 신스 BGM 폐지 — 패배 결과에서도 실제 악기 오케스트라 MP3(ending)를 재생한다.
      app.audio.playBgm('ending');
      app.audio.sfx('defeat');
      this.showResultModal('defeat', null, [], false);
    }
  }

  showResultModal(result, rewards, joins, firstClear) {
    const app = this.app;
    const panel = h('div', { class: 'panel result-panel', 'data-ui': 'result-panel', 'data-anchor': 'C' });
    panel.appendChild(h('div', { class: 'panel-header' }, [h('span', { text: result === 'victory' ? t('승리') : t('패배') })]));
    const body = h('div', { class: 'modal-body', style: { bottom: '84px' } });
    if (result === 'victory') {
      body.appendChild(h('div', { class: 'result-title victory', text: t('승리! {title}', { title: t(this.stage.title) }) }));
      const cols = h('div', { class: 'result-cols' });
      // 경험치 열
      const colA = h('div', { class: 'result-col' }, [h('h4', { text: t('경험치 · 성장') })]);
      for (const r of rewards.results) {
        const ch = characterOf(app.save.party[r.id] || { id: r.id });
        const nm = r.id === 'arren' ? r.name : t(r.name);
        const row = h('div', { class: 'result-row' }, [
          h('span', { class: 'rr-face' }, [h('img', { src: assetUrl(`assets/portraits/${ch.portrait}_normal.webp`), alt: '' })]),
          h('span', { class: 'rr-main' }, [
            h('div', { class: 'rr-name', text: `${nm} · ${t(r.className)}` }),
            h('div', { class: 'rr-sub', text: r.levelUps.length ? `Lv ${r.fromLevel} → Lv ${r.toLevel}` : t('Lv {lv} (다음까지 {exp})', { lv: r.fromLevel, exp: Math.max(0, expNeed(r.fromLevel) - (app.save.party[r.id].exp || 0)) }) })
          ]),
          h('span', { class: 'rr-exp', text: `+${r.exp} EXP` })
        ]);
        colA.appendChild(row);
      }
      // 레벨업 배너
      for (const r of rewards.results) {
        if (!r.levelUps.length) continue;
        const bits = [];
        bits.push(t('Lv {lv} 달성!', { lv: r.toLevel }));
        if (r.statDelta) bits.push(t('HP +{hp} · MP +{mp} · 공격 +{atk} · 방어 +{def} · 민첩 +{agi}', r.statDelta));
        if (r.moveGained > 0) bits.push(`<span class="mv">${escapeHtml(t('★ 이동력 +{g} ({a} → {b})', { g: r.moveGained, a: r.movBefore, b: r.movAfter }))}</span>`);
        if (r.newSkills && r.newSkills.length) bits.push(t('새 스킬: {list}', { list: r.newSkills.map(s => t(app.data.skills[s]?.name || s)).join(', ') }));
        colA.appendChild(h('div', { class: 'levelup-banner', html: `<b>${escapeHtml(r.id === 'arren' ? r.name : t(r.name))}</b> — ${bits.join('<br>')}` }));
      }
      if (!rewards.results.length) colA.appendChild(h('div', { class: 'cm-info', text: t('경험치를 얻은 아군이 없습니다.') }));
      cols.appendChild(colA);
      // 보상 열
      const itemNames = Object.entries(rewards.items).map(([id, n]) => {
        const d = app.data.items.consumables[id] || app.data.items.equipment[id] || app.data.items.keyItems[id];
        return `${d ? t(d.name) : id} ×${n}`;
      });
      const joinNames = joins.map(j => t(app.data.classes.characters[j].name));
      const colB = h('div', { class: 'result-col' }, [
        h('h4', { text: t('획득 보상') }),
        h('div', { class: 'reward-big', text: t('금화 {n}', { n: rewards.gold.toLocaleString('ko-KR') }) }),
        h('div', { class: 'reward-items', text: itemNames.length ? itemNames.join(' · ') : t('획득 아이템 없음') })
      ]);
      if (joinNames.length) colB.appendChild(h('div', { class: 'levelup-banner', html: `<b>${escapeHtml(t('동료 합류!'))}</b> ${escapeHtml(joinNames.join(', '))} — ${escapeHtml(t('편성 화면에서 출격 멤버를 바꿀 수 있어요.'))}` }));
      if (this.stageId === '1-3') colB.appendChild(h('div', { class: 'levelup-banner', html: `<b>${escapeHtml(t('새벽별의 인장(단편)'))}</b> ${escapeHtml(t('획득 — 왕도 루멘하트로 향할 이유가 생겼습니다.'))}` }));
      cols.appendChild(colB);
      body.appendChild(cols);
    } else {
      body.appendChild(h('div', { class: 'result-title defeat', text: t('패배…') }));
      body.appendChild(h('div', { class: 'cm-info', html: `${escapeHtml(t('아군이 모두 쓰러졌습니다.'))}<br>${escapeHtml(t('같은 스테이지 시작 상태로 즉시 다시 도전할 수 있어요. (경험치·아이템 변화 없음)'))}` }));
    }
    panel.appendChild(body);
    const actions = h('div', { class: 'result-actions' });
    if (result === 'victory') {
      const btn = h('button', { class: 'btn btn-gold', style: { width: '240px' }, 'data-ui': 'result-continue', 'data-interactive': '1', text: t('계속') });
      btn.addEventListener('click', () => { closeModal(); this.afterVictory(firstClear); });
      actions.appendChild(btn);
    } else {
      const retry = h('button', { class: 'btn btn-gold', style: { width: '220px' }, 'data-ui': 'result-retry', 'data-interactive': '1', text: t('다시 도전') });
      retry.addEventListener('click', () => { closeModal(); this.restart(); });
      const title = h('button', { class: 'btn btn-navy', style: { width: '200px' }, 'data-ui': 'result-title', 'data-interactive': '1', text: t('타이틀로') });
      title.addEventListener('click', () => { closeModal(); this.app.goTitle(); });
      actions.appendChild(retry); actions.appendChild(title);
    }
    panel.appendChild(actions);
    this._resultEntry = openModal(panel, { closeOnScrim: false });
  }

  async afterVictory(firstClear) {
    const app = this.app;
    const stage = this.stage;
    const save = app.save;
    // v2.5: 클리어 후 월드맵 복귀 시 방금 깬 스테이지가 아니라 다음 해금 스테이지로 커서 자동 이동
    focusNextStageAfterClear(app, this.stageId);
    let postScene = stage.post;
    if (save.ngPlus) {
      if (this.stageId === '1-3' && save.flags.ch1_3_karnon_saved) postScene = 'nv_ch1_3_post';
      else if (this.stageId === '3-3' && save.flags.ch3_3_ern_saved) postScene = 'nv_ch3_3_post';
      else if (this.stageId === '3-5' && save.flags.ch3_5_leonard_rescued) postScene = 'nv_ch3_5_post';
      else if (this.stageId === '4-4' && save.flags.ch4_4_valdren_exposed) postScene = 'nv_ch4_4_post';
      else if (this.stageId === '4-2') postScene = 'nv_ch4_2_post';
    }
    if (firstClear && postScene) {
      const end = await this.playPostDialogue(postScene);
      if (this.destroyed) return;
      if (this.stageId === 'H4' && save.ngPlus) {
        await this.playPostDialogue('nv_seven_seals');
        if (this.destroyed) return;
      }
      if (end && end.type === 'ending') {
        const code = this.stageId === 'H5' ? 'oath' : (this.stageId === '4-5' ? (save.ngPlus ? 'dusk' : 'dawn') : null);
        app.showEnding(code);
        return;
      }
    }
    app.goWorldmap();
  }

  async playPostDialogue(sceneId) {
    if (this.scene) this.scene.stop();
    this.app.audio.suspend();
    const { playDialogue } = await import('./dialogue.js');
    const end = await playDialogue(this.app, sceneId);
    this.app.audio.resume();
    this.app.showScreen('battle');
    return end;
  }

  restart() {
    const app = this.app;
    this.destroy();
    // 같은 스테이지 다시 시작(스테이지 시작 자동 저장 상태 사용)
    app.startBattle(this.stageId);
  }
}

function appplayTime(app) { return (app.playTimeBase || 0) + (performance.now() - (app.sessionStart || performance.now())) / 1000; }

// 동료 합류 처리 (기본 장비·스킬 지급)
const DEFAULT_EQUIP = {
  nia: { weapon: 'short_bow', armor: 'hunter_garb', accessory: null, crest: null },
  sera: { weapon: 'oak_staff', armor: 'mage_cloak', accessory: null, crest: null },
  ael: { weapon: 'sky_spear', armor: 'feather_mail', accessory: null, crest: null },
  karnon: { weapon: 'ash_greatsword', armor: 'cinder_plate', accessory: 'ember_sigil', crest: null },
  leonard: { weapon: 'royal_rapier', armor: 'royal_cloak', accessory: null, crest: 'royal_crest' },
  ern: { weapon: 'frost_spear', armor: 'frost_plate', accessory: 'frost_shard', crest: null },
  ciel: { weapon: 'griffon_lance', armor: null, accessory: 'griffon_saddle', crest: 'wind_plume' }
};
// NG+ 추가 동료 4인 합류 고정 레벨 (파티 평균이 더 높으면 파티 평균, 최대 30)
const JOIN_LEVEL = { karnon: 4, ern: 18, leonard: 21, ciel: 24 };

export function applyJoin(app, charId) {
  const save = app.save;
  if (save.recruited && save.recruited.includes(charId)) return false;
  const data = app.data;
  const levels = save.order.map(id => save.party[id]?.level || 1);
  const avg = Math.max(1, Math.round(levels.reduce((a, b) => a + b, 0) / Math.max(1, levels.length)));
  const ch = data.classes.characters[charId];
  const cls = data.classes.base[ch.classId];
  const fixed = JOIN_LEVEL[charId];
  let joinLv = fixed ? Math.min(Math.max(fixed, avg), 30) : avg;
  // v0.3.1(P1-3): 합류 Lv 상한 — 고정 Lv 이 파티 평균보다 3 이상 높으면 avg+2 로 보정
  if (joinLv > avg + 2) joinLv = avg + 2;
  const member = { id: charId, classId: ch.classId, advancedId: null, level: joinLv, exp: 0, skills: [] };
  (cls.skills || []).forEach((sid, idx) => {
    const need = (cls.skillLevels && cls.skillLevels[idx]) || 1;
    if (joinLv >= need) member.skills.push(sid);
  });
  save.party[charId] = member;
  save.recruited = save.recruited || [];
  save.recruited.push(charId);
  save.order.push(charId);
  save.inventory.equip[charId] = { ...(DEFAULT_EQUIP[charId] || { weapon: null, armor: null, accessory: null, crest: null }) };
  if (save.sortie.length < 4) save.sortie.push(charId);
  return true;
}

export { computeStats };
