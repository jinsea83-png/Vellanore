// WebGL 실패·지연 대비 Canvas2D 아이소메트릭 폴백 렌더러 — BattleUI와 동일 인터페이스
// v2.1: 줌/팬(0.7×~1.8×) · 바닥 타일 정밀 질감(프리렌더 레이어) · 절벽·계단 디테일 · 물결/불꽃 애니메이션 · 들꽃/풀포기/바위/등불/깃발 소품 · 대기 파티클 · 배경 그라데이션/구름/원경
import { assetUrl, clamp, tween, sleep, easeOut, easeInOut } from '../util.js';
import DATA from '../data_bundle.js';
import { CHAR_TERRAIN } from '../pathfind.js';

const TERRAIN_COLOR = {
  grass: ['#74B452', '#548C3C'], dirt: ['#C29866', '#9A7246'], wheat: ['#E3BF55', '#C39A33'],
  forest: ['#447D49', '#2E5532'], stairs: ['#CFC0A2', '#9E8D6E'], stone: ['#D3C4A4', '#A8967A'],
  water: ['#58B0EA', '#3682C8'], bridge: ['#A9743F', '#7E532B'], wall: ['#8E7C66', '#5F5241'],
  rock: ['#84965F', '#56693F'], fire: ['#D07E44', '#A45626']
};
// 프리렌더용 정밀 팔레트: [top, hi, lo, sideA, sideB, sod, detailHi, detailLo]
const PAL = {
  grass:  ['#76B455', '#93CC69', '#5B9743', '#7E6B47', '#5E4F33', '#79B756', '#B7DD86', '#4F8A3B'],
  dirt:   ['#C69B68', '#D9B284', '#A67C4C', '#8C6B45', '#6B5033', '#8FA85A', '#E9CFA6', '#8A6539'],
  wheat:  ['#E2C25A', '#F2D97C', '#C7A43C', '#A98B3E', '#866B2C', '#C9B44E', '#F8E69A', '#9F7E2A'],
  forest: ['#3F7A48', '#57985B', '#2D5A37', '#3A5A3B', '#2A442C', '#4E8A50', '#86C07E', '#234A2B'],
  stairs: ['#CDC0A4', '#E4D8BE', '#A5957A', '#93856C', '#74684F', '#9E9A6F', '#F2E9D2', '#8A7C63'],
  stone:  ['#D1C3A5', '#E6DABF', '#AE9E81', '#9C8C70', '#7B6D55', '#9A966F', '#F3EBDA', '#94856A'],
  water:  ['#4FA8E0', '#8FD2F2', '#2F79BD', '#2B6BA8', '#1F5388', '#5CAFCF', '#D8F3FF', '#2A6FB0'],
  bridge: ['#AF7A46', '#C9945A', '#845A2F', '#6E4823', '#523418', '#7F9150', '#E0B57F', '#6B4620'],
  wall:   ['#93816A', '#AA9882', '#6D5F4D', '#5D5141', '#453C30', '#7C8A5C', '#B9A994', '#574B3C'],
  rock:   ['#86986A', '#A2B282', '#62744C', '#5A6B46', '#435234', '#7C9A5A', '#C4D4A6', '#4E5F3C'],
  fire:   ['#C97A41', '#E59956', '#9A5224', '#7E421E', '#5E3016', '#8C7A45', '#FFC17A', '#6E3616'],
  float:  ['#CFC8E8', '#E8E2FA', '#A9A0C8', '#8E86AC', '#6C658A', '#B8B0D8', '#F6F2FF', '#7A7398'],
  updraft:['#8FD2F2', '#CFF0FF', '#5FA8D8', '#4A8FC0', '#356E9A', '#7CC8E8', '#F0FAFF', '#3F86B8'],
  seal_pedestal: ['#E8D8A8', '#FFF0C4', '#C0AC78', '#A89460', '#857444', '#D4C48C', '#FFFBE6', '#9A8650'],
  dusk_veil: ['#7A5FA8', '#9A7FCD', '#5A4384', '#4A356E', '#33234F', '#8A6FB8', '#C9B0F0', '#3D2B5C'],
  ice:    ['#9FD8F2', '#D8F4FF', '#6AA8C8', '#5A8FA8', '#3E6C84', '#8CCAE6', '#F2FCFF', '#5E9AB8']
};
const PROP_MAP = { house: 'prop_house', warehouse: 'prop_warehouse', tree: 'prop_tree', tree2: 'prop_tree2', cart: 'prop_cart', bush: 'prop_bush', rock: 'prop_rock' };
const PROP_PX = { prop_tree: 74, prop_tree2: 92, prop_house: 82, prop_warehouse: 90, prop_cart: 42, prop_bush: 26, prop_rock: 32 };
const HILITE = {
  move: 'rgba(74,168,255,0.42)', attack: 'rgba(255,107,74,0.42)', heal: 'rgba(64,220,130,0.42)',
  area: 'rgba(255,190,70,0.5)', telegraph: 'rgba(255,205,60,0.45)', threat: 'rgba(176,124,255,0.16)'
};
const HILITE_EDGE = { move: '#BFE3FF', attack: '#FFD0B8', heal: '#B8F5D0', area: '#FFE9A8', telegraph: '#FFE9A8', threat: '#B07CFF' };
const FLOWER_COLORS = ['#FFFFFF', '#FFF0A0', '#FFB3D1', '#A8D8FF', '#F0B8FF', '#FFD27A'];

// 프리렌더 레이어가 덮는 기저 논리 좌표 범위 (줌 0.7×~1.8× + 팬 한계를 모두 포함)
const LAYER = { x0: -480, y0: -380, w: 2240, h: 1480 };
const ZOOM_MIN = 0.7, ZOOM_MAX = 1.8;

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const c = (v) => clamp(Math.round(v + 255 * amt), 0, 255);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export class FallbackScene2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.images = {};
    this.stage = null;
    this.units = new Map(); // uid -> {unit, img, ox, oy, scale, visible}
    this.overlays = { move: [], attack: [], heal: [], area: [], telegraph: [], threat: [] };
    this.hover = null;
    this.path = [];
    this.cursor = null;
    this.fx = [];
    this.time = 0;
    this.running = false;
    this.fxQuality = 1;
    this.shakeAmt = 0; this.shakeUntil = 0;
    this.hitstopUntil = 0;   // v2.7: 스킬 명중 순간 짧은 히트스톱
    this.tileW = 84; this.tileH = 42; this.stepH = 21;
    this.ox = 640; this.oy = 260;
    // 줌/팬 상태 (논리 1280×720 기준)
    this.zoom = 1; this.panX = 0; this.panY = 0;
    this.minZoom = ZOOM_MIN; this.maxZoom = ZOOM_MAX;
    this.waterTiles = []; this.fireTiles = []; this.lamps = []; this.flags = [];
    this.ambient = []; this.theme = 'meadow';
    this.layer = null;
    // v0.2.9: 맵 회전(0/1/2/3 = 0°·90°·180°·270° 시계 방향) · prefers-reduced-motion · 이펙트 상한
    this.rot = 0; this.rotAngle = 0;
    this._reducedMotion = false;
    try { this._reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { this._reducedMotion = false; }
    this.maxFx = 1000;
    this._loop = this._loop.bind(this);
    this.isFallback2D = true;
  }

  // ---------- v0.2.9: 맵 회전 ----------
  // v0.3.1(검수 피드백 2): 캔버스 전체를 rotate() 로 돌리면 아이소메트릭 보드가 찌그러지고 스프라이트가 눕는다.
  //  대신 타일 논리 좌표를 90° 단위로 회전(쿼터뷰 좌표 회전)한 뒤 정투영하고, 스프라이트는 항상 정방향 빌보드로 그린다.
  setRotation(rot, snap) {
    const nr = ((Math.round(rot) % 4) + 4) % 4;
    const changed = nr !== (this.rot || 0);
    this.rot = nr;
    this.rotAngle = this.rot * Math.PI / 2; // 참고용 각도(로직 회전 방향: 1 = 시계 90°)
    this.panX = 0; this.panY = 0;
    if (this.stage && changed) this._prerender();
  }
  // 논리 타일 좌표(연속값) → 회전된 좌표계. rot=1 이면 (x,y) → (H−y, x) (맵을 시계 90° 회전)
  _rotXZ(wx, wz) {
    const r = this.rot || 0;
    if (!r || !this.stage) return [wx, wz];
    const W = this.stage.mapW, H = this.stage.mapH;
    if (r === 1) return [H - wz, wx];
    if (r === 2) return [W - wx, H - wz];
    return [wz, W - wx];
  }
  _rotOffsetX() {
    const r = this.rot || 0;
    if ((r === 1 || r === 3) && this.stage) return (this.stage.mapW - this.stage.mapH) * this.tileW / 2;
    return 0;
  }
  _boardCenter() {
    if (!this.stage) return { x: 640, y: 360 };
    return this._baseToScreen(this.stage.mapW / 2, 0, this.stage.mapH / 2);
  }
  // 회전 깊이 키 — 화면(카메라)에 가까운 타일일수록 큰 값 (WebGL _rotDepth 와 동일 규칙)
  _rotDepth(x, y) {
    if (!this.stage) return x + y;
    const W = this.stage.mapW, H = this.stage.mapH;
    switch (this.rot || 0) {
      case 1: return (H - 1 - y) + x;
      case 2: return (W - 1 - x) + (H - 1 - y);
      case 3: return y + (W - 1 - x);
      default: return x + y;
    }
  }

  setQuality(q) { this.fxQuality = q ?? 1; }

  // ---------- 줌/팬 ----------
  _clampPan() {
    const lx = clamp((this.zoom - 1) * 640 + 240, 40, 460);
    const ly = clamp((this.zoom - 1) * 360 + 160, 30, 340);
    this.panX = clamp(this.panX, -lx, lx);
    this.panY = clamp(this.panY, -ly, ly);
  }
  viewToBase(lx, ly) {
    return { x: (lx - 640 - this.panX) / this.zoom + 640, y: (ly - 360 - this.panY) / this.zoom + 360 };
  }
  zoomAround(z, fx, fy) {
    const b = this.viewToBase(fx, fy);
    this.zoom = clamp(z, this.minZoom, this.maxZoom);
    this.panX = fx - 640 - (b.x - 640) * this.zoom;
    this.panY = fy - 360 - (b.y - 360) * this.zoom;
    this._clampPan();
  }
  panBy(dx, dy) { this.panX += dx; this.panY += dy; this._clampPan(); }
  resetZoom() { this.zoom = 1; this.panX = 0; this.panY = 0; }

  _img(path) {
    if (this.images[path]) return this.images[path];
    const im = new Image();
    im.src = assetUrl(path);
    this.images[path] = im;
    return im;
  }

  async load(stage) {
    const paths = new Set();
    for (const id in DATA.enemies) if (DATA.enemies[id].sprite) paths.add(`assets/units/${DATA.enemies[id].sprite}.webp`);
    for (const id in DATA.classes.characters) if (DATA.classes.characters[id].sprite) paths.add(`assets/units/${DATA.classes.characters[id].sprite}.webp`);
    for (const p of (stage.props || [])) paths.add(`assets/props/${PROP_MAP[p.type] || 'prop_tree'}.webp`);
    for (const p of (stage.deco || [])) paths.add(`assets/props/${PROP_MAP[p.type] || 'prop_bush'}.webp`);
    await Promise.all(Array.from(paths).map((p) => new Promise((res) => {
      const im = this._img(p);
      if (im.complete) return res();
      im.onload = () => res(); im.onerror = () => res();
      setTimeout(res, 1500);
    })));
  }

  _hash(x, y, s) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s | 0) + 7, 1442695041)) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  buildWorld(stage) {
    this.stage = stage;
    const W = stage.mapW, H = stage.mapH;
    const unitsW = (W + H) / 2;
    let tw = clamp(Math.floor(1040 / (unitsW / 1)), 44, 92);
    tw = Math.floor(tw / 2) * 2;
    this.tileW = tw; this.tileH = Math.round(tw / 2); this.stepH = Math.round(tw * 0.25);
    const centerX = 630, centerY = 340;
    const boardCenterSX = (W - H) * this.tileW / 4;
    const maxElev = (() => { let m = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m = Math.max(m, Number(stage.elev[y][x]) || 0); return m; })();
    const boardCenterSY = (W + H) * this.tileH / 4 - maxElev * this.stepH * 0.5;
    this.ox = centerX - boardCenterSX;
    this.oy = centerY - boardCenterSY + 30;
    this.zoom = 1; this.panX = 0; this.panY = 0;
    this.dirty = true;

    // 지형 테마(대기 파티클·소품 연출)
    let fire = 0, forest = 0, water = 0, wheat = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = stage.ground[y][x];
      if (c === 'F') fire++; else if (c === 'f') forest++; else if (c === 'v') water++; else if (c === 'w') wheat++;
    }
    this.theme = fire >= 3 ? 'fire' : (forest >= Math.max(8, (W * H) * 0.14) ? 'forest' : 'meadow');

    // 애니메이션 타일 목록
    this.waterTiles = []; this.fireTiles = []; this.lamps = []; this.flags = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const terr = CHAR_TERRAIN[stage.ground[y][x]] || 'grass';
      if (terr === 'water') this.waterTiles.push([x, y]);
      if (terr === 'fire') this.fireTiles.push([x, y]);
      const h1 = this._hash(x, y, 91);
      if ((terr === 'dirt' || terr === 'stone') && (x === 0 || y === 0 || x === W - 1 || y === H - 1) && h1 < 0.16 && this.lamps.length < 4) this.lamps.push([x, y]);
      const h2 = this._hash(x, y, 137);
      if ((terr === 'stone' || terr === 'wall' || terr === 'stairs') && h2 < 0.12 && this.flags.length < 4) this.flags.push([x, y, h2 < 0.06 ? 0 : 1]);
    }
    // v0.3.0: 보물상자 목록 (닫힘/열림 상태는 setChests / setChestOpened 로 동기화)
    this.chestList = (stage.chests || []).map(c => ({ id: c.id, x: c.x, y: c.y, opened: !!c.opened }));

    this._prerender();
    this._initAmbient();
  }

  _elev(x, y) { return Number(this.stage.elev[y] && this.stage.elev[y][x]) || 0; }
  _terr(x, y) { return CHAR_TERRAIN[this.stage.ground[y][x]] || 'grass'; }
  _tileTop(x, y) { return this._elev(x, y); }

  // 기저(줌 전) 화면 좌표 — v0.3.1: 회전 좌표를 먼저 적용한 뒤 아이소메트릭 정투영(정방향)
  _baseToScreen(wx, wy, wz) {
    const [rx, rz] = this._rotXZ(wx, wz);
    const sx = this.ox + this._rotOffsetX() + (rx - rz) * this.tileW / 2;
    const sy = this.oy + (rx + rz) * this.tileH / 2 - (wy || 0) * this.stepH;
    return { x: sx, y: sy };
  }
  // 최종(줌·팬 반영) 화면 좌표 — BattleUI의 오버레이·말풍선·숫자 앵커가 사용
  worldToScreen(wx, wy, wz) {
    const b = this._baseToScreen(wx, wy, wz);
    return { x: 640 + (b.x - 640) * this.zoom + this.panX, y: 360 + (b.y - 360) * this.zoom + this.panY };
  }

  pickAt(lx, ly) {
    if (!this.stage) return null;
    const b = this.viewToBase(lx, ly);
    let best = null, bestD = 1e9;
    for (let y = 0; y < this.stage.mapH; y++) {
      for (let x = 0; x < this.stage.mapW; x++) {
        const top = this._elev(x, y);
        const p = this._baseToScreen(x + 0.5, top, y + 0.5);
        const dx = Math.abs(b.x - p.x) / (this.tileW / 2);
        const dy = (b.y - p.y);
        if (dx <= 1.02 && dy >= -this.tileH * 0.55 && dy <= this.tileH * 1.1) {
          const d = dx + Math.abs(dy) / this.tileH - this._rotDepth(x, y) * 0.0001;
          if (d < bestD) { bestD = d; best = [x, y]; }
        }
      }
    }
    if (!best) return null;
    let unit = null;
    for (const rec of this.units.values()) {
      const u = rec.unit;
      if (u && u.alive && u.x === best[0] && u.y === best[1]) unit = u;
    }
    return { tile: best, unit };
  }

  addUnit(unit) {
    const rec = this.units.get(unit.uid) || { unit, ox: 0, oy: 0, flash: 0, visible: true, hidden: false, alpha: 1 };
    rec.unit = unit; rec.visible = true; rec.hidden = false; rec.alpha = 1;
    rec.img = this._img(`assets/units/${unit.sprite}.webp`);
    this.units.set(unit.uid, rec);
    return rec;
  }
  removeUnit(unit) { this.units.delete(unit.uid); }
  syncUnits(units) {
    for (const u of units) if (u.alive || this.units.has(u.uid)) this.addUnit(u);
    for (const [uid, rec] of Array.from(this.units)) if (!units.find(u => u.uid === uid)) this.units.delete(uid);
  }

  // v0.2.4: 한 유닛의 좌표 확정을 2D 레코드에 즉시 반영(보간 좌표 초기화). 이동 직후 잔상 방지용.
  refreshUnit(unit) {
    const rec = this.units.get(unit.uid);
    if (!rec) return;
    rec.unit = unit; rec.mx = null; rec.my = null; rec.hop = 0;
  }

  async animateSpawn(unit) {
    const rec = this.addUnit(unit);
    rec.alpha = 0.2;
    await tween(240, (t) => { rec.alpha = 0.2 + 0.8 * t; });
    rec.alpha = 1;
  }

  async animateMove(unit, path, onStep) {
    const rec = this.units.get(unit.uid) || this.addUnit(unit);
    const per = 130;
    try {
      for (const [nx, ny] of path) {
        const fx = unit.x, fy = unit.y;
        await tween(per, (t) => {
          rec.mx = (fx + (nx - fx) * t); rec.my = (fy + (ny - fy) * t);
          rec.hop = Math.sin(t * Math.PI) * (unit.moveType === 'flying' ? 10 : 18);
        }, easeInOut);
        // v0.2.4: 스텝 완료 시점에 좌표를 확정 — WebGL 경로와 동일한 규약(연속 스텝이 직전 타일에서 이어진다)
        unit.x = nx; unit.y = ny; rec.mx = null; rec.my = null; rec.hop = 0;
        if (onStep) onStep(nx, ny);
      }
    } finally {
      // 연출이 중간에 끊겨도 보간 좌표를 남기지 않는다
      rec.mx = null; rec.my = null; rec.hop = 0;
    }
  }

  async animateLunge(unit, target) {
    const rec = this.units.get(unit.uid);
    if (!rec || !target) return;
    // v0.2.9: 화면 회전과 무관하게 타일 방향을 기저 아이소메트릭 벡터로 변환
    // v0.3.1: 회전 좌표계에서는 돌진 방향도 같은 90° 회전을 적용한다
    const dx = target.x - unit.x, dz = target.y - unit.y;
    const vx0 = (dx - dz) * this.tileW / 2, vy0 = (dx + dz) * this.tileH / 2;
    const len = Math.hypot(vx0, vy0) || 1;
    const maxD = 14;
    let ox = vx0 / len * maxD, oy = vy0 / len * maxD;
    if (this.rot) {
      const a = this.rotAngle, c2 = Math.cos(a), s2 = Math.sin(a);
      const nx = ox * c2 - oy * s2, ny = ox * s2 + oy * c2;
      ox = nx; oy = ny;
    }
    await tween(110, (t) => { rec.ox = ox * t; rec.oy = oy * t; });
    await tween(130, (t) => { rec.ox = ox * (1 - t); rec.oy = oy * (1 - t); });
    rec.ox = 0; rec.oy = 0;
  }
  async animateHit(unit) {
    const rec = this.units.get(unit.uid);
    if (!rec) return;
    rec.flash = 0.26;
    await sleep(200);
    rec.flash = 0;
  }
  async animateDeath(unit) {
    const rec = this.units.get(unit.uid);
    if (!rec) return;
    await tween(320, (t) => { rec.alpha = 1 - t; });
    rec.visible = false; rec.alpha = 1;
  }

  addFx(obj) { this._pushFx(obj); }
  // v0.2.9: 이펙트 상한 — 폭주 시 가장 오래된 것부터 정리(메모리·성능 보호)
  _pushFx(obj) {
    this.fx.push(obj);
    if (this.fx.length > this.maxFx) this.fx.splice(0, this.fx.length - this.maxFx);
    return obj;
  }

  ringBurst(x, y, color, radius = 1) {
    const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
    this.addFx({ kind: 'ring', x: p.x, y: p.y, color, r0: 8, r1: 26 * (radius || 1), dur: 380, life: 0 });
  }
  spawnParticles(wx, topY, wz, color, count = 14, spread = 1, speed = 2) {
    const p = this._baseToScreen(wx, topY, wz);
    const n = Math.round(count * (this.fxQuality === 0 ? 0.4 : 0.8));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = 30 + Math.random() * 70;
      this.addFx({ kind: 'particle', x: p.x, y: p.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, color, dur: 460 + Math.random() * 240, life: 0, size: 4 + Math.random() * 5 });
    }
  }
  async flashAt(x, y, color, size = 2) {
    const p = this._baseToScreen(x + 0.5, this._elev(x, y) + 0.5, y + 0.5);
    this.addFx({ kind: 'flash', x: p.x, y: p.y - 20, color, r: 26 * (size || 1.5), dur: 240, life: 0 });
    await sleep(120);
  }
  async slashAt(x, y, color, angle = 0) {
    const p = this._baseToScreen(x + 0.5, this._elev(x, y) + 0.5, y + 0.5);
    this.addFx({ kind: 'slash', x: p.x, y: p.y - 22, color, angle, dur: 220, life: 0 });
    await sleep(140);
  }
  async projectile(fx, fy, tx, ty, color) {
    const a = this._baseToScreen(fx + 0.5, this._elev(fx, fy) + 0.8, fy + 0.5);
    const b = this._baseToScreen(tx + 0.5, this._elev(tx, ty) + 0.7, ty + 0.5);
    this.addFx({ kind: 'proj', x0: a.x, y0: a.y - 20, x1: b.x, y1: b.y - 20, color, dur: 230, life: 0 });
    await sleep(230);
  }
  async beam(fx, fy, tx, ty, color) {
    const a = this._baseToScreen(fx + 0.5, this._elev(fx, fy) + 0.7, fy + 0.5);
    const b = this._baseToScreen(tx + 0.5, this._elev(tx, ty) + 0.7, ty + 0.5);
    this.addFx({ kind: 'beam', x0: a.x, y0: a.y - 18, x1: b.x, y1: b.y - 18, color, dur: 260, life: 0 });
    await sleep(160);
  }
  async healBurst(x, y) {
    this.ringBurst(x, y, '#FFE08A', 1);
    const p = this._baseToScreen(x + 0.5, this._elev(x, y) + 0.5, y + 0.5);
    for (let i = 0; i < 8; i++) this.addFx({ kind: 'particle', x: p.x + (Math.random() - 0.5) * 30, y: p.y - 20 - Math.random() * 20, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 30, color: i % 2 ? '#FFE08A' : '#7CF2A8', dur: 520 + Math.random() * 200, life: 0, size: 5 });
    await sleep(140);
  }
  shake(amp = 0.08, ms = 240) { this.shakeAmt = this._reducedMotion ? 2 : 6; this.shakeUntil = performance.now() + (this._reducedMotion ? Math.min(ms, 120) : ms); }

  // ---------- v0.2.7: 스킬별 고유 VFX 프리미티브 (Canvas 2D 폴백 — WebGL scene.js 와 동일 시그니처) ----------
  hitStop(ms = 40) {
    this.hitstopUntil = Math.max(this.hitstopUntil || 0, performance.now() + (this._reducedMotion ? Math.min(ms, 16) : ms));
  }
  _fxQ() {
    const q = this.fxQuality === 0 ? 0.5 : this.fxQuality === 1 ? 0.82 : 1;
    return this._reducedMotion ? q * 0.4 : q;
  }
  _fxAD(x, y) { return this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5); }

  fxRing(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 380;
    this._pushFx({ kind: 'ring', x: p.x, y: p.y, color: o.c1 || '#FFE08A', r0: (o.r0 ?? 0.35) * 42, r1: (o.r1 ?? 1.15) * 42, dur, life: -(o.delay || 0) });
    if (o.c2) this._pushFx({ kind: 'ring', x: p.x, y: p.y, color: o.c2, r0: (o.r0 ?? 0.35) * 42 * 0.7, r1: (o.r1 ?? 1.15) * 42 * 0.82, dur: dur * 0.8, life: -((o.delay || 0) + 40), thin: true });
    if (o.glow !== false) this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: o.c1 || '#FFE08A', r: Math.max(30, (o.r1 ?? 1.15) * 42 * 1.05), dur: dur + 60, life: -(o.delay || 0), alpha: 0.28 });
  }


  fxBurst(x, y, o = {}) {
    const p = this._fxAD(x, y); const cy = p.y - 22;
    const n = Math.max(2, Math.round((o.n ?? 14) * this._fxQ()));
    const mode = o.mode || 'radial';
    const speed = (o.speed ?? 2.2) * 46, up = o.up ?? 0.9, size = o.size ?? 0.3, grav = o.grav ?? -3.2, delay = o.delay || 0;
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? (o.c2 || o.c1 || '#FFE08A') : (o.c1 || '#FFE08A');
      const a = Math.random() * 6.283, rnd = Math.random();
      let vx, vy, px = p.x, py = cy;
      if (mode === 'fountain') { vx = Math.cos(a) * speed * 0.3 * rnd; vy = -(up * (0.9 + rnd * 0.7) + speed * 0.3) * 1.1; }
      else if (mode === 'spiral') { vx = Math.cos(a) * speed * 0.4 + Math.cos(a + 1.57) * speed * 0.8 * (0.7 + rnd * 0.5); vy = Math.sin(a) * speed * 0.4 * 0.6 + Math.sin(a + 1.57) * speed * 0.8 * 0.6 - up * 44; }
      else if (mode === 'implode') { const r0 = 30 + Math.random() * 22, a2 = Math.random() * 6.283; px = p.x + Math.cos(a2) * r0; py = cy + Math.sin(a2) * r0 * 0.6 - 10; vx = -Math.cos(a2) * speed * (0.9 + rnd * 0.5); vy = -Math.sin(a2) * speed * (0.9 + rnd * 0.5) * 0.6 - 10; }
      else { vx = Math.cos(a) * Math.cos(rnd * 1.7) * speed * (0.4 + Math.random() * 0.8); vy = Math.sin(a) * Math.cos(rnd * 1.7) * speed * (0.4 + Math.random() * 0.8) * 0.6 - up * 28 * (0.5 + Math.random() * 0.6); }
      const dur = (o.dur || 480) * (0.75 + Math.random() * 0.5);
      this._pushFx({ kind: 'particle', x: px, y: py, vx, vy, grav: -grav * 26, color, dur, size: size * 42 * (0.5 + Math.random() * 0.5), life: -delay - (o.delay ? Math.random() * 40 : 0) });
    }
  }


  fxStreak(from, to, o = {}) {
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    this._pushFx({ kind: 'streak', x0: a.x, y0: a.y - 24, x1: b.x, y1: b.y - 24, color: o.c1 || '#FFFFFF', color2: o.c2 || '#FFFFFF', width: (o.width ?? 0.22) * 42, dur: o.dur || 200, life: -(o.delay || 0) });
  }

  fxProj(from, to, o = {}) {
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    const x0 = a.x, y0 = a.y - 24, x1 = b.x, y1 = b.y - 22;
    this._pushFx({ kind: 'proj2', pkind: o.kind || 'orb', x0, y0, x1, y1, color: o.c1 || '#FFE08A', color2: o.c2 || '#FFFFFF', size: (o.size ?? 0.5) * 42, arc: (o.arc ?? 0.45) * 46, dur: o.dur || 250, life: -(o.delay || 0), trail: o.trail !== false, ang: Math.atan2(y1 - y0, x1 - x0) });
  }

  fxBeam(from, to, o = {}) {
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    this._pushFx({ kind: 'beam2', bkind: o.kind || 'beam', x0: a.x, y0: a.y - 22, x1: b.x, y1: b.y - 22, color: o.c1 || '#FFE08A', color2: o.c2 || '#FFFFFF', width: (o.width ?? 0.3) * 30, dur: o.dur || 280, life: -(o.delay || 0) });
  }



  fxAura(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(3, Math.round((o.n ?? 14) * this._fxQ()));
    const dur = o.dur || 620, delay = o.delay || 0, mode = o.mode || 'rise';
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? (o.c2 || o.c1 || '#FFE08A') : (o.c1 || '#FFE08A');
      const life = dur * (0.65 + Math.random() * 0.4);
      this._pushFx({ kind: 'mote', cx: p.x, cy: p.y, a0: Math.random() * 6.283, rr: (o.r ?? 0.55) * 42 * (0.45 + Math.random() * 0.6), hgt: (o.height ?? 1.4) * 30 * (0.55 + Math.random() * 0.5), swirl: (mode === 'swirl' ? 2.6 : 0.4) * (Math.random() < 0.5 ? 1 : -1), fall: mode === 'fall', color, size: 3 + Math.random() * 3, dur: life, life: -(delay + (i / n) * dur * 0.55 + Math.random() * 40) });
    }
  }

  fxRain(x, y, o = {}) {
    const n = Math.max(2, Math.round((o.n ?? 10) * this._fxQ()));
    const r = o.r ?? 0.9, dur = o.dur || 560, delay = o.delay || 0, kind = o.kind || 'arrow';
    const c1 = o.c1 || '#E8F2FF', c2 = o.c2 || '#FFFFFF';
    const base = this._fxAD(x, y);
    for (let i = 0; i < n; i++) {
      const ox = base.x + (Math.random() - 0.5) * 2 * r * 42;
      const oy = base.y + (Math.random() - 0.5) * 2 * r * 21;
      const soft = kind === 'petal' || kind === 'leaf' || kind === 'rune' || kind === 'plus';
      const fallDur = soft ? 340 : 210;
      const startH = (2.4 + r + Math.random() * 0.5) * 30;
      const st0 = delay + (i / n) * Math.max(60, dur - fallDur) + Math.random() * 40;
      this._pushFx({ kind: 'rainitem', rkind: kind, x: ox, y: oy, startH, soft, fallDur, color: i % 2 ? c1 : c2, color2: i % 2 ? c2 : c1, tilt: kind === 'arrow' ? -0.42 : (kind === 'petal' || kind === 'leaf' ? Math.random() * 6.28 : 0), dur: fallDur + 90, life: -st0 });
    }
  }

  fxDrain(from, to, o = {}) {
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    const n = Math.max(1, Math.round((o.n ?? 5) * this._fxQ()));
    const dur = o.dur || 460, delay = o.delay || 0;
    for (let i = 0; i < n; i++) {
      this._pushFx({ kind: 'drainorb', x0: a.x, y0: a.y - 26, x1: b.x, y1: b.y - 26, side: (Math.random() - 0.5) * 46, arc: 16 + Math.random() * 18, color: i % 2 ? (o.c2 || '#FFFFFF') : (o.c1 || '#FF4D7A'), dur, life: -(delay + i * Math.round(dur * 0.35 / Math.max(1, n))) });
    }
  }

  fxWave(x, y, o = {}, dirFrom, dirTo) {
    const p = this._fxAD(x, y);
    const kind = o.kind || 'rings', dur = o.dur || 380, delay = o.delay || 0, r1 = o.r1 ?? 1.5;
    const c1 = o.c1 || '#FFE08A', c2 = o.c2 || '#FFFFFF';
    if (kind === 'chevron') {
      let ang = 0;
      if (dirFrom && dirTo) { const a = this._fxAD(dirFrom.x, dirFrom.y), b = this._fxAD(dirTo.x, dirTo.y); ang = Math.atan2(b.y - a.y, b.x - a.x); }
      for (let i = 0; i < 3; i++) this._pushFx({ kind: 'chevron', x: p.x, y: p.y - 22, ang, r1: r1 * 42, color: i === 1 ? c2 : c1, i, dur: dur * 0.8, life: -(delay + i * 70) });
      return;
    }
    const count = kind === 'pulse' ? 1 : kind === 'swirl' ? 3 : 2;
    for (let i = 0; i < count; i++) this._pushFx({ kind: 'sring', x: p.x, y: p.y, color: i % 2 ? c2 : c1, r: r1 * (1 - i * 0.14) * 42, swirl: kind === 'swirl', i, dur: dur * (kind === 'pulse' ? 0.7 : 1), life: -(delay + i * (kind === 'swirl' ? 60 : 90)) });
  }


  // ---------- v0.2.9: 화려화된 스킬 VFX 프리미티브 (Canvas 2D 폴백 — WebGL 과 동일 시그니처) ----------
  _fxTS() { return this.tileW / 84; }

  fxFlash(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 260, delay = o.delay || 0;
    this._pushFx({ kind: 'flash', x: p.x, y: p.y - 22, color: o.c1 || '#FFE08A', color2: o.c2 || '#FFFFFF', r: 26 * (o.size ?? 2.0), dur, life: -delay });
    this._pushFx({ kind: 'star', x: p.x, y: p.y - 22, color: o.c2 || '#FFFFFF', size: 22 * (o.size ?? 2.0) * 0.9, rot: 0, spin: 1.4, dur: Math.min(dur + 80, 360), life: -delay });
    this._pushFx({ kind: 'ring', x: p.x, y: p.y + 2, color: o.c1 || '#FFE08A', r0: 10, r1: 42 * Math.max(0.9, (o.size ?? 2.0) * 0.55), dur: Math.min(dur, 320), life: -delay });
  }

  _pushBlade(p, o = {}) {
    this._pushFx({ kind: 'blade', x: p.x, y: p.y - 26, color: o.c1 || '#DCEBFF', color2: o.c2 || '#FFFFFF', angle: o.angle || 0, scale: o.scale ?? 1.4, soft: !!o.soft, dur: o.dur || 220, life: -(o.delay || 0), spin: o.spin ?? 1 });
  }

  fxSlash(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 220, delay = o.delay || 0, scale = o.scale ?? 1.4, angle = o.angle || 0;
    const c1 = o.c1 || '#DCEBFF', c2 = o.c2 || '#FFFFFF';
    this._pushBlade(p, { c1, c2, angle: angle - 0.18, scale: scale * 1.18, soft: true, dur: dur + 40, delay });
    this._pushBlade(p, { c1, c2: c1, angle, scale, dur, delay });
    this._pushBlade(p, { c1: c2, c2, angle: angle + 0.05, scale: scale * 0.74, dur: dur * 0.9, delay });
    // 칼끝 스파크
    for (let i = 0; i < 4; i++) {
      const a = angle + (i - 1.5) * 0.5;
      const rr = 30 * scale * (0.75 + 0.1 * i);
      this._pushFx({ kind: 'star', x: p.x + Math.cos(a) * rr, y: p.y - 26 + Math.sin(a) * rr * 0.7, color: c2, size: 7 + i * 1.6, rot: a, spin: 2.2, dur: 220, life: -(delay + 30 + i * 8) });
    }
  }

  fxCombo(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const hits = o.hits ?? 3, dur = o.dur || 240, baseDelay = o.delay || 0;
    const c1 = o.c1 || '#DCEBFF', c2 = o.c2 || '#FFFFFF';
    const scale = o.scale ?? 1.35;
    for (let i = 0; i < hits; i++) {
      const ang = (o.angle || 0) + (i % 2 ? 0.9 : -0.7) + i * 0.35;
      this.fxSlash(x, y, { angle: ang, scale: scale * (0.92 + (i === hits - 1 ? 0.3 : 0)), c1, c2, dur: dur * 0.9, delay: baseDelay + i * 70 });
      this.fxBurst(x, y, { n: 6, speed: 2.6, up: 0.7, size: 0.2, dur: 300, c1, c2, delay: baseDelay + i * 70 + 20 });
    }
    this._pushFx({ kind: 'star', x: p.x, y: p.y - 28, color: c2, size: 18 * scale, rot: 0, spin: 2.4, dur: 320, life: -(baseDelay + (hits - 1) * 70) });
  }

  fxSwordWave(from, to, o = {}) {
    if (!from || !to) return;
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    const x0 = a.x, y0 = a.y - 24, x1 = b.x, y1 = b.y - 24;
    const ang = o.angle ?? Math.atan2(y1 - y0, x1 - x0);
    const dur = o.dur || 300, delay = o.delay || 0, size = (o.size ?? 1.35) * 42;
    const c1 = o.c1 || '#DCEBFF', c2 = o.c2 || '#FFFFFF';
    for (let i = 0; i < 3; i++) {
      this._pushFx({ kind: 'swordwave', x0, y0, x1, y1, ang, index: i, color: i === 0 ? c1 : (i === 1 ? c2 : c1), size, mode: i === 0 ? 'soft' : 'main', dur, life: -(delay + i * 55) });
    }
    for (let i = 0; i < 10; i++) {
      const tq = i / 10;
      this._pushFx({ kind: 'star', moving: 'wave', x0, y0, x1, y1, tq, color: i % 2 ? c2 : c1, size: 6 + (i % 3) * 2, rot: i, spin: 3, dur: dur * 0.8, life: -(delay + i * 22) });
    }
  }

  fxFireball(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const size = o.size ?? 1.6, dur = o.dur || 560, delay = o.delay || 0;
    const c1 = o.c1 || '#FF6B2C', c2 = o.c2 || '#FFD45C', c3 = o.c3 || '#FFF3C4';
    this._pushFx({ kind: 'fireball', x: p.x, y: p.y - 14, color: c1, color2: c2, color3: c3, r: 26 * size, dur, life: -delay });
    this.fxRing(x, y, { c1: c2, c2: c3, r0: 0.3, r1: size * 1.35, dur: dur * 0.8, delay });
    this.fxRing(x, y, { c1, r0: 0.55, r1: size * 1.75, dur: dur * 0.95, delay: delay + 50 });
    this.fxBurst(x, y, { n: 16, speed: 2.6, up: 1.5, size: 0.26, dur: dur * 0.85, c1, c2, mode: 'fountain', delay });
    this.fxBurst(x, y, { n: 12, speed: 3.0, up: 0.7, size: 0.22, dur: dur * 0.7, c1: c2, c2: c3, mode: 'radial', delay: delay + 40 });
    this.fxEmbers(x, y, { n: 12, r: size * 0.55, height: 1.8, dur: dur + 300, c1, c2, delay: delay + 60 });
    this.fxMist(x, y, { n: 5, c1: '#6A5148', r: size * 0.5, dur: dur + 260, delay: delay + 120, rise: 0.7, size: 0.9 });
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c1, r: 44 * size, dur, life: -delay, alpha: 0.55 });
  }

  fxShards(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(3, Math.round((o.n ?? 7) * this._fxQ() * 1.3));
    const dur = o.dur || 620, delay = o.delay || 0, size = o.size ?? 1.0;
    const c1 = o.c1 || '#DFF8FF', c2 = o.c2 || '#7FD3FF';
    this.fxRing(x, y, { c1: c2, c2: c1, r0: 0.3, r1: 1.15 * size, dur: 420, delay });
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c2, r: 42 * size, dur: dur * 0.9, life: -delay, alpha: 0.36 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const rr = (10 + Math.random() * 26) * size * this._fxTS();
      const life = dur * (0.8 + Math.random() * 0.35);
      this._pushFx({ kind: 'shard', x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr * 0.5, w: (10 + Math.random() * 5) * size * this._fxTS(), h: (46 + Math.random() * 32) * size * this._fxTS(), tilt: (Math.random() - 0.5) * 0.5, color: i % 3 === 0 ? c1 : c2, color2: '#FFFFFF', dur: life, life: -(delay + i * 26 + Math.random() * 40) });
      if (i % 2 === 0) this.fxBurst(x, y, { n: 4, speed: 2.0, up: 0.9, size: 0.14, dur: 340, c1, c2: '#FFFFFF', delay: delay + Math.round(life * 0.55) });
    }
    this.fxSparkle(x, y, { n: 6, r: 0.5 * size, c1, c2: '#FFFFFF', dur: dur * 0.9, delay: delay + 60 });
  }

  fxFrost(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 560, delay = o.delay || 0, r = o.r ?? 1.0;
    const c1 = o.c1 || '#CFF4FF', c2 = o.c2 || '#7FD3FF';
    this._pushFx({ kind: 'frostDisc', x: p.x, y: p.y + 2, color: c1, color2: c2, r: 42 * r, dur, life: -delay });
    this.fxRing(x, y, { c1, c2: '#FFFFFF', r0: 0.35, r1: 1.15 * r, dur: dur * 0.85, delay });
    this.fxRing(x, y, { c1: c2, r0: 0.5, r1: 1.5 * r, dur, delay: delay + 70 });
    this.fxRain(x, y, { n: 10, r: r * 0.75, dur: dur * 0.9, kind: 'snow', c1, c2: '#FFFFFF', delay: delay + 40 });
    this.fxSparkle(x, y, { n: 6, r: r * 0.6, c1, c2: '#FFFFFF', dur, delay: delay + 48 });
    this.fxMist(x, y, { n: 4, c1, c2: '#FFFFFF', r: r * 0.6, dur: dur + 200, delay: delay + 60, alpha: 0.24, rise: 0.5 });
  }

  fxMist(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(2, Math.round((o.n ?? 6) * this._fxQ() * 1.2));
    const dur = o.dur || 620, delay = o.delay || 0, r = (o.r ?? 0.55) * 42 * this._fxTS(), rise = (o.rise ?? 0.9) * 28;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.3 + Math.random() * 0.7);
      this._pushFx({ kind: 'mist', x: p.x + Math.cos(a) * rr, y: p.y - 8 + Math.sin(a) * rr * 0.5, dx: Math.cos(a) * rr * 0.4, dy: -rise, size: (o.size ?? 0.8) * 40 * this._fxTS() * (0.7 + Math.random() * 0.6), color: i % 2 ? (o.c2 || '#FFFFFF') : (o.c1 || '#BFE9FF'), alpha: o.alpha ?? 0.32, dur: dur * (0.75 + Math.random() * 0.35), life: -(delay + Math.random() * 80) });
    }
  }

  fxLightning(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 300, delay = o.delay || 0, width = o.width ?? 0.24;
    const c1 = o.c1 || '#BFE4FF', c2 = o.c2 || '#FFFFFF';
    const branches = o.branches ?? 3, skyH = (o.height ?? 4.2) * 28;
    const rnd = (a) => (Math.random() - 0.5) * a;
    const buildBolt = (sx, sy, ex, ey, segs, jit) => {
      const pts = [];
      for (let i = 0; i <= segs; i++) { const t = i / segs, taper = Math.sin(t * Math.PI); pts.push({ x: sx + (ex - sx) * t + rnd(jit) * taper, y: sy + (ey - sy) * t }); }
      return pts;
    };
    const main = buildBolt(p.x + rnd(26), p.y - 10 - skyH, p.x, p.y - 8, 10, 34);
    this._pushFx({ kind: 'lightning', pts: main, color: c1, color2: c2, w: width * 30, dur, life: -delay, gy: p.y });
    for (let b = 0; b < branches; b++) {
      const a = main[2 + Math.floor(Math.random() * 5)];
      const dir = Math.random() < 0.5 ? -1 : 1;
      const len = 3 + Math.floor(Math.random() * 2), bp = [];
      for (let i = 0; i <= len; i++) { const t = i / len; bp.push({ x: a.x + dir * t * (34 + Math.random() * 24), y: a.y + t * (30 + Math.random() * 20) }); }
      this._pushFx({ kind: 'lightning', pts: bp, color: c1, color2: c2, w: width * 16, dur, life: -(delay + 20 + b * 15), gy: p.y, branch: true });
    }
    this._pushFx({ kind: 'flash', x: p.x, y: p.y - 16, color: c1, color2: c2, r: 30, dur: Math.min(240, dur), life: -delay });
    this.fxRing(x, y, { c1: c2, c2: c1, r0: 0.35, r1: 1.5, dur: 420, delay: delay + 20 });
    this.fxBurst(x, y, { n: 10, speed: 2.8, up: 1.2, size: 0.2, dur: 380, c1, c2, delay: delay + 30 });
    if (o.scorch !== false) this.fxScorch(x, y, { dur: Math.max(dur * 2.2, 520), delay: delay + 30 });
  }

  fxArc(from, to, o = {}) {
    if (!from || !to) return;
    const a = this._fxAD(from.x, from.y), b = this._fxAD(to.x, to.y);
    const x0 = a.x, y0 = a.y - 24, x1 = b.x, y1 = b.y - 24;
    const n = o.n ?? 3, dur = o.dur || 240, delay = o.delay || 0, width = o.width ?? 0.18;
    const c1 = o.c1 || '#BFE4FF', c2 = o.c2 || '#FFFFFF';
    for (let k = 0; k < n; k++) {
      const side = (Math.random() - 0.5) * 40, arc = 14 + Math.random() * 22, segs = 7, pts = [];
      for (let i = 0; i <= segs; i++) { const t = i / segs, bump = Math.sin(t * Math.PI); pts.push({ x: x0 + (x1 - x0) * t + (Math.random() - 0.5) * 16 * bump + side * bump * 0.3, y: y0 + (y1 - y0) * t + arc * bump + (Math.random() - 0.5) * 14 * bump }); }
      this._pushFx({ kind: 'lightning', pts, color: c1, color2: c2, w: width * 26, dur, life: -(delay + k * 35), gy: y1, branch: true });
    }
  }

  fxScorch(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 700, delay = o.delay || 0;
    this._pushFx({ kind: 'scorch', x: p.x, y: p.y + 2, r: 40 * this._fxTS(), dur, life: -delay });
    this.fxBurst(x, y, { n: 5, speed: 1.1, up: 1.2, size: 0.16, dur: dur * 0.8, c1: o.c1 || '#FF8A3C', c2: '#FFD45C', delay: delay + 40, mode: 'fountain' });
  }

  fxCircle(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const r = (o.r ?? 0.75) * 42, dur = o.dur || 600, delay = o.delay || 0, spin = o.spin ?? 1;
    const c1 = o.c1 || '#FFD45C', c2 = o.c2 || '#FFFFFF';
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c1, r: r * 1.75, dur, life: -delay, alpha: 0.42 });
    this._pushFx({ kind: 'rune', x: p.x, y: p.y + 2, color: c1, color2: c2, glyph: o.glyph || 'circle', r: r * 1.05, spin: spin, dur, life: -delay, scl: 1.0 });
    this._pushFx({ kind: 'rune', x: p.x, y: p.y + 2, color: c2, color2: c1, glyph: o.glyph || 'circle', r: r * 0.72, spin: -spin * 0.8, dur: dur * 0.92, life: -(delay + 30), scl: 0.8 });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      this._pushFx({ kind: 'star', orbit: { cx: p.x, cy: p.y, r: r * (0.78 + 0.18 * (i % 2)), a0: a, speed: 2.2 * spin, rise: 26 }, color: i % 2 ? c2 : c1, size: 7 + (i % 3) * 2, rot: i, spin: 2, dur: dur * 0.95, life: -(delay + 30 + i * 12) });
    }
  }
  fxRune(x, y, o = {}) { return this.fxCircle(x, y, o); }

  fxPillar(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const width = (o.width ?? 0.8) * 42 * this._fxTS(), height = (o.height ?? 2.4) * 30 * this._fxTS(), dur = o.dur || 420, delay = o.delay || 0;
    const c1 = o.c1 || '#FFE08A', c2 = o.c2 || '#FFFFFF';
    this._pushFx({ kind: 'pillar', x: p.x, y: p.y + 4, color: c1, color2: c2, w: width, h: height, dur, life: -delay });
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c1, r: width * 1.5, dur: dur + 120, life: -delay, alpha: 0.45 });
    for (let i = 0; i < 6; i++) {
      this._pushFx({ kind: 'star', riseCol: { cx: p.x, cy: p.y + 2, h: height, sway: width * 0.42, ph: i * 1.1 }, color: c2, size: 6 + (i % 3) * 2, rot: i, spin: 3, dur: dur * 0.9, life: -(delay + i * 40) });
    }
  }

  fxAuraPulse(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const dur = o.dur || 700, delay = o.delay || 0, r = (o.r ?? 0.9) * 42, height = (o.height ?? 2.2) * 30 * this._fxTS();
    const c1 = o.c1 || '#FFE9A8', c2 = o.c2 || '#7BF29A';
    this._pushFx({ kind: 'pillar', x: p.x, y: p.y + 4, color: c2, color2: c1, w: r * 2.0, h: height * 0.92, dur, life: -delay });
    this.fxRing(x, y, { c1, c2, r0: 0.3, r1: (r / 42) * 1.3, dur: dur * 0.8, delay });
    this.fxRing(x, y, { c1: c2, c2: '#FFFFFF', r0: 0.45, r1: (r / 42) * 1.65, dur: dur * 0.95, delay: delay + 90 });
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c1, r: r * 1.5, dur, life: -delay, alpha: 0.5 });
    this.fxSparkle(x, y, { n: 10, r: (r / 42) * 0.55, c1, c2: '#FFFFFF', dur: dur * 1.05, delay: delay + 40, rise: (height / 28) * 0.75 });
    if (o.leaves) this.fxLeaves(x, y, { n: 8, r: (r / 42) * 0.7, c1: '#7BD86A', c2, dur: dur * 1.1, delay: delay + 20 });
  }

  fxSparkle(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(2, Math.round((o.n ?? 8) * this._fxQ() * 1.3));
    const dur = o.dur || 700, delay = o.delay || 0, r = (o.r ?? 0.5) * 42 * this._fxTS(), rise = (o.rise ?? 1.0) * 30;
    const c1 = o.c1 || '#FFE27A', c2 = o.c2 || '#FFFFFF';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.2 + Math.random() * 0.8);
      this._pushFx({ kind: 'star', x: p.x + Math.cos(a) * rr, y: p.y - 10 + Math.sin(a) * rr * 0.5, rise, color: i % 2 ? c1 : c2, size: (o.size ?? 0.32) * 22 * this._fxTS() * (0.6 + Math.random() * 0.7), rot: Math.random() * 6, spin: 2.4, dur: dur * (0.7 + Math.random() * 0.4), life: -(delay + Math.random() * 120) });
    }
  }

  fxEmbers(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(3, Math.round((o.n ?? 12) * this._fxQ() * 1.3));
    const dur = o.dur || 900, delay = o.delay || 0, r = (o.r ?? 0.5) * 42 * this._fxTS(), height = (o.height ?? 1.8) * 30;
    const c1 = o.c1 || '#FF7A2C', c2 = o.c2 || '#FFD45C';
    this._pushFx({ kind: 'glowdisc', x: p.x, y: p.y + 2, color: c1, r: r * 1.5, dur: dur * 0.7, life: -delay, alpha: 0.3 });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.15 + Math.random() * 0.85);
      this._pushFx({ kind: 'ember', x: p.x + Math.cos(a) * rr, y: p.y - 8 + Math.sin(a) * rr * 0.5, height, drift: (Math.random() - 0.5) * 26, color: i % 2 ? c2 : c1, size: (o.size ?? 0.2) * 20 * this._fxTS() * (0.5 + Math.random() * 0.7), dur: dur * (0.65 + Math.random() * 0.45), life: -(delay + Math.random() * dur * 0.35) });
    }
  }

  fxLeaves(x, y, o = {}) {
    const p = this._fxAD(x, y);
    const n = Math.max(3, Math.round((o.n ?? 8) * this._fxQ() * 1.3));
    const dur = o.dur || 900, delay = o.delay || 0, r = (o.r ?? 0.65) * 42 * this._fxTS(), height = (o.height ?? 1.6) * 30;
    const c1 = o.c1 || '#7BD86A', c2 = o.c2 || '#B7F0C8';
    for (let i = 0; i < n; i++) {
      this._pushFx({ kind: 'leaf', cx: p.x, cy: p.y - 6, a0: Math.random() * Math.PI * 2, rr: r * (0.35 + Math.random() * 0.7), swirl: (o.swirl ?? 2.2) * (Math.random() < 0.5 ? 1 : -1), hgt: height * (0.55 + Math.random() * 0.5), color: i % 2 ? c1 : c2, size: (o.size ?? 0.34) * 18 * this._fxTS() * (0.6 + Math.random() * 0.7), dur: dur * (0.7 + Math.random() * 0.4), life: -(delay + Math.random() * dur * 0.3) });
    }
  }

  fxBolt(x, y, o = {}) { return this.fxLightning(x, y, { ...o, branches: o.branches ?? 2, scorch: o.scorch ?? false }); }

  setOverlay(kind, tiles) { if (this.overlays[kind]) this.overlays[kind] = tiles || []; }
  clearOverlays() { for (const k in this.overlays) this.overlays[k] = []; this.path = []; }
  setPath(tiles) { this.path = tiles || []; }
  clearPath() { this.path = []; }
  setHover(tile) { this.hover = tile || null; }
  setCursor(unit, tile) { this.cursor = tile ? { tile } : (unit ? { unit } : null); }

  // v0.3.0: 보물상자 상태 (Canvas2D 폴백 — WebGL 과 동일한 닫힘/열림 스프라이트)
  setChests(chests) {
    this.chestList = (chests || []).map(c => ({ id: c.id, x: c.x, y: c.y, opened: !!c.opened }));
  }
  setChestOpened(chestId, opened) {
    const c = (this.chestList || []).find(x => x.id === chestId);
    if (c) c.opened = !!opened;
  }
  _drawChest(e) {
    const c = this.ctx;
    const opened = e.opened;
    const img = this._img(opened ? 'assets/props/prop_chest_open.webp' : 'assets/props/prop_chest_closed.webp');
    const p = this._baseToScreen(e.x + 0.5, this._elev(e.x, e.y), e.y + 0.5);
    const hpx = Math.round(this.tileW * 0.52);
    const wpx = img.width && img.height ? hpx * (img.width / img.height) : hpx * 0.9;
    c.save();
    c.fillStyle = 'rgba(10,14,26,0.26)';
    c.beginPath(); c.ellipse(p.x + 4, p.y + 4, wpx * 0.42, this.tileH * 0.2, 0, 0, 6.28); c.fill();
    c.restore();
    if (img.complete && img.width) c.drawImage(img, p.x - wpx / 2, p.y + 4 - hpx, wpx, hpx);
    else {
      c.save(); c.fillStyle = opened ? '#8a6a3a' : '#c9962e'; c.fillRect(p.x - wpx / 2, p.y + 4 - hpx, wpx, hpx); c.restore();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    requestAnimationFrame(this._loop);
  }
  stop() { this.running = false; }

  _loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - (this._last || now)) / 1000);
    this._last = now;
    // v2.7: 히트스톱(스킬 명중 순간 수십 ms 프레임 정지) — 정지 중에는 그리기만
    if (this.hitstopUntil && now < this.hitstopUntil) { this.draw(); return; }
    this.time += dt;
    this.update(dt);
    this.draw();
  }

  update(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.life += dt * 1000;
      if (f.life < 0) continue;
      if (f.kind === 'particle') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.grav || 120) * dt; }
      if (f.life >= f.dur) this.fx.splice(i, 1);
    }
    for (const rec of this.units.values()) if (rec.flash > 0) rec.flash = Math.max(0, rec.flash - dt);
    // 대기 파티클
    const span = { x0: 40, x1: 1240, y0: 80, y1: 660 };
    for (const p of this.ambient) {
      p.x += p.vx * dt + Math.sin(this.time * p.wob + p.ph) * p.wobAmp * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') { p.size += dt * 9; p.a = Math.max(0, p.a - dt * 0.28); if (p.a <= 0.02) this._resetAmbient(p, true); }
      if (p.x > span.x1) p.x = span.x0;
      if (p.x < span.x0) p.x = span.x1;
      if (p.vy < 0 && p.y < span.y0) { p.y = span.y1; if (p.kind === 'ember') p.x = span.x0 + Math.random() * (span.x1 - span.x0); }
      if (p.vy > 0 && p.y > span.y1) p.y = span.y0;
    }
  }

  _resetAmbient(p, smokeAfter) {
    p.x = 40 + Math.random() * 1200;
    p.y = smokeAfter ? (300 + Math.random() * 300) : (80 + Math.random() * 580);
    p.ph = Math.random() * 6.28;
    p.a = 0.5 + Math.random() * 0.4;
    if (p.kind === 'smoke') { p.size = 14 + Math.random() * 12; p.a = 0.35; }
  }

  _initAmbient() {
    const kinds = {
      meadow: ['petal', 'petal', 'dust', 'dust'],
      forest: ['firefly', 'firefly', 'leaf'],
      fire: ['ember', 'ember', 'smoke']
    }[this.theme] || ['dust'];
    const count = [8, 18, 30][clamp(this.fxQuality ?? 1, 0, 2)];
    this.ambient = [];
    for (let i = 0; i < count; i++) {
      const kind = kinds[i % kinds.length];
      const p = { kind, ph: Math.random() * 6.28, wob: 1 + Math.random() * 1.6, wobAmp: 6 + Math.random() * 12 };
      const speed = { petal: [16 + Math.random() * 14, 8 + Math.random() * 8], dust: [6 + Math.random() * 8, -5 - Math.random() * 6], firefly: [10 + Math.random() * 12, -6 - Math.random() * 8], leaf: [12 + Math.random() * 10, 18 + Math.random() * 14], ember: [6 + Math.random() * 10, -34 - Math.random() * 26], smoke: [8 + Math.random() * 8, -16 - Math.random() * 10] }[kind];
      p.vx = speed[0]; p.vy = speed[1];
      p.x = 40 + Math.random() * 1200; p.y = 80 + Math.random() * 580;
      p.a = 0.45 + Math.random() * 0.4;
      p.size = { petal: 4 + Math.random() * 3, dust: 1.6 + Math.random() * 2, firefly: 2 + Math.random() * 1.6, leaf: 4 + Math.random() * 3, ember: 2 + Math.random() * 2.4, smoke: 14 + Math.random() * 12 }[kind];
      p.color = kind === 'petal' ? (Math.random() < 0.5 ? '#FFD8E6' : '#FFF7DC') : kind === 'dust' ? '#FFF1BF' : kind === 'firefly' ? '#F2FF9C' : kind === 'leaf' ? (Math.random() < 0.5 ? '#E0A05A' : '#C97A44') : kind === 'ember' ? (Math.random() < 0.5 ? '#FFB24A' : '#FF7A2C') : '#8A8A90';
      this.ambient.push(p);
    }
  }

  // ===================== 프리렌더 (정적 지형 + 질감 + 환경 소품) =====================
  _prerender() {
    const c = document.createElement('canvas');
    c.width = LAYER.w; c.height = LAYER.h;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, -LAYER.x0, -LAYER.y0);
    const W = this.stage.mapW, H = this.stage.mapH, tw = this.tileW, th = this.tileH;

    // 1) 외곽 초원 바탕(보드 주변으로 부드럽게 퍼지는 잔디)
    const boardC = this._baseToScreen(W / 2, 0, H / 2);
    const rad = (W + H) * tw * 0.36 + 120;
    g.save();
    const og = g.createRadialGradient(boardC.x, boardC.y + 30, rad * 0.35, boardC.x, boardC.y + 30, rad);
    og.addColorStop(0, 'rgba(128,180,90,0.98)'); og.addColorStop(0.62, 'rgba(117,168,84,0.9)'); og.addColorStop(0.86, 'rgba(104,152,78,0.45)'); og.addColorStop(1, 'rgba(104,152,78,0)');
    g.fillStyle = og;
    g.beginPath(); g.ellipse(boardC.x, boardC.y + 30, rad, rad * 0.74, 0, 0, 6.28); g.fill();
    // 초원 패치(밝고 어두운 잔디 얼룩) — 바탕 위에만
    for (let i = 0; i < 46; i++) {
      const a = this._hash(i, 3, 5) * 6.28, rr = this._hash(i, 7, 9) * rad * 0.8;
      const px = boardC.x + Math.cos(a) * rr, py = boardC.y + 30 + Math.sin(a) * rr * 0.7;
      const rx = 26 + this._hash(i, 11, 2) * 60, ryy = rx * 0.46;
      g.fillStyle = i % 3 === 0 ? 'rgba(160,204,112,0.22)' : (i % 3 === 1 ? 'rgba(72,120,62,0.18)' : 'rgba(196,214,120,0.14)');
      g.beginPath(); g.ellipse(px, py, rx, ryy, 0, 0, 6.28); g.fill();
    }
    g.restore();
    // 초원 풀포기·들꽃 산포 (보드 바깥)
    for (let i = 0; i < 260; i++) {
      const a = this._hash(i, 21, 4) * 6.28, rr = (0.32 + this._hash(i, 23, 8) * 0.62) * rad;
      const px = boardC.x + Math.cos(a) * rr, py = boardC.y + 30 + Math.sin(a) * rr * 0.7;
      const tc = this._tileAtBase(px, py);
      if (tc.inside) continue;
      const kind = this._hash(i, 29, 1);
      if (kind < 0.55) this._paintTuft(g, px, py, 4 + this._hash(i, 31, 2) * 4, 0.5 + this._hash(i, 37, 3) * 0.6);
      else if (kind < 0.82) this._paintFlower(g, px, py, 3 + Math.floor(this._hash(i, 41, 5) * 3), 0.75);
      else this._paintPebble(g, px, py, 0.8);
    }

    // 2) 뒤쪽(원경) 외곽 나무·덤불 — 보드 뒤쪽(far) 먼저
    const outers = this._outerTrees(boardC, rad);
    for (const tObj of outers) if (tObj.front === false) this._paintTree(g, tObj.x, tObj.y, tObj.s, tObj.hue);

    // 3) 타일 (회전 후 깊이순 — 앞 타일이 뒤 타일을 덮도록)
    const tileList = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tileList.push([this._rotDepth(x, y), x, y]);
    tileList.sort((a, b) => a[0] - b[0]);
    for (const [, x, y] of tileList) this._paintTile(g, x, y);
    // 4) 앞쪽 외곽 나무
    for (const tObj of outers) if (tObj.front) this._paintTree(g, tObj.x, tObj.y, tObj.s, tObj.hue);

    this.layer = c;
  }

  _tileAtBase(bx, by) {
    const tw = this.tileW, th = this.tileH;
    const bx0 = bx - this.ox - this._rotOffsetX();
    const rx = ((bx0) / (tw / 2) + (by - this.oy) / (th / 2)) / 2;
    const rz = ((by - this.oy) / (th / 2) - bx0 / (tw / 2)) / 2;
    const r = this.rot || 0;
    const W = this.stage.mapW, H = this.stage.mapH;
    let wx = rx, wz = rz;
    if (r === 1) { wx = rz; wz = H - rx; }
    else if (r === 2) { wx = W - rx; wz = H - rz; }
    else if (r === 3) { wx = W - rz; wz = rx; }
    const gx = Math.floor(wx), gy = Math.floor(wz);
    const inside = gx >= 0 && gy >= 0 && gx < W && gy < H;
    return { wx, wz, gx, gy, inside };
  }

  _outerTrees(boardC, rad) {
    const list = [];
    const W = this.stage.mapW, H = this.stage.mapH;
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * 6.28 + this._hash(i, 51, 2) * 0.5;
      const rr = 0.9 + this._hash(i, 53, 4) * 0.42;
      const bx = boardC.x + Math.cos(a) * rad * rr;
      const by = boardC.y + 46 + Math.sin(a) * rad * rr * 0.72;
      const tc = this._tileAtBase(bx, by);
      if (tc.inside) continue;
      if (tc.gx >= -1.4 && tc.gx <= W + 0.4 && tc.gy >= -1.4 && tc.gy <= H + 0.4) continue; // 보드 변두리 바깥 여유
      const s = 0.58 + this._hash(i, 59, 6) * 0.48;
      list.push({ x: bx, y: by, s, hue: this._hash(i, 61, 8), front: by > boardC.y + 10 + (W + H) * this.tileH * 0.12 });
    }
    list.sort((a, b) => a.y - b.y);
    return list;
  }

  _paintTree(g, x, y, s, hue) {
    const h = 92 * s;
    // 접지 그림자
    g.save();
    g.fillStyle = 'rgba(16,30,24,0.26)';
    g.beginPath(); g.ellipse(x + 8 * s, y + 4, 30 * s, 12 * s, 0, 0, 6.28); g.fill();
    // 줄기
    g.fillStyle = '#5B4326';
    g.beginPath(); g.moveTo(x - 5 * s, y + 4); g.lineTo(x - 3 * s, y - h * 0.42); g.lineTo(x + 3 * s, y - h * 0.42); g.lineTo(x + 5 * s, y + 4); g.closePath(); g.fill();
    // 잎 덩어리 3단
    const cols = [['#2E5E38', '#3F7D49', '#5CA463'], ['#356B3B', '#4A8C4F', '#6DB56B'], ['#2A5733', '#3B7444', '#56995C']][Math.floor(hue * 3) % 3];
    const blobs = [[0, -h * 0.52, 30], [-18, -h * 0.38, 22], [18, -h * 0.4, 23], [0, -h * 0.78, 22]];
    for (const [bx, by, br] of blobs) {
      g.fillStyle = cols[0]; g.beginPath(); g.arc(x + bx * s, y + by, br * s, 0, 6.28); g.fill();
      g.fillStyle = cols[1]; g.beginPath(); g.arc(x + bx * s - br * 0.14 * s, y + by - br * 0.16 * s, br * 0.76 * s, 0, 6.28); g.fill();
      g.fillStyle = cols[2]; g.beginPath(); g.arc(x + bx * s - br * 0.3 * s, y + by - br * 0.34 * s, br * 0.38 * s, 0, 6.28); g.fill();
    }
    g.restore();
  }

  _diamondPath(g, cx, cy, w, h) {
    g.beginPath();
    g.moveTo(cx, cy - h / 2); g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + h / 2); g.lineTo(cx - w / 2, cy); g.closePath();
  }

  _paintTile(g, x, y) {
    const terr = this._terr(x, y);
    const elev = this._elev(x, y);
    const pal = PAL[terr] || PAL.grass;
    const p = this._baseToScreen(x + 0.5, elev, y + 0.5);
    const w = this.tileW, h = this.tileH;
    const isWater = terr === 'water';
    const isLiquidLike = isWater || terr === 'ice' || terr === 'updraft';
    const topY = p.y + (isLiquidLike ? 4 : 0);
    const side = elev * this.stepH;

    // --- 절벽(측면) : 고저차만큼 ---
    if (side > 0.5) {
      // 왼쪽(SW) 면
      const gl = g.createLinearGradient(0, topY, 0, topY + h / 2 + side);
      gl.addColorStop(0, pal[3]); gl.addColorStop(1, pal[4]);
      g.fillStyle = gl;
      g.beginPath(); g.moveTo(p.x - w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x, topY + h / 2 + side); g.lineTo(p.x - w / 2, topY + side); g.closePath(); g.fill();
      // 오른쪽(SE) 면 (더 어둡게)
      const gr = g.createLinearGradient(0, topY, 0, topY + h / 2 + side);
      gr.addColorStop(0, shade(pal[3], -0.08)); gr.addColorStop(1, shade(pal[4], -0.08));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(p.x + w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x, topY + h / 2 + side); g.lineTo(p.x + w / 2, topY + side); g.closePath(); g.fill();
      // 층리·석재 블록·이끼 그늘
      g.save();
      g.beginPath(); g.moveTo(p.x - w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x + w / 2, topY); g.lineTo(p.x + w / 2, topY + side); g.lineTo(p.x, topY + h / 2 + side); g.lineTo(p.x - w / 2, topY + side); g.closePath(); g.clip();
      const strata = Math.max(1, Math.round(side / 9));
      g.strokeStyle = 'rgba(30,22,12,0.22)'; g.lineWidth = 1;
      for (let i = 1; i <= strata; i++) {
        const yy = topY + (side + h / 2) * (i / (strata + 1));
        g.beginPath(); g.moveTo(p.x - w / 2, yy); g.lineTo(p.x, yy + h / 2); g.lineTo(p.x + w / 2, yy); g.stroke();
      }
      if (terr === 'stone' || terr === 'wall' || terr === 'rock' || terr === 'stairs') {
        g.strokeStyle = 'rgba(40,32,20,0.28)';
        for (let i = 0; i < 4; i++) {
          const fx = p.x - w / 2 + w * (0.14 + 0.22 * i);
          const yy = topY + ((fx - (p.x - w / 2)) / (w / 2)) * (h / 2) * 0.5;
          g.beginPath(); g.moveTo(fx, yy); g.lineTo(fx, yy + side); g.stroke();
        }
      }
      // 위쪽 잔디 이끼 띠(흙 위 sod)
      g.fillStyle = rgba(pal[5], 0.85);
      g.beginPath(); g.moveTo(p.x - w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x + w / 2, topY); g.lineTo(p.x + w / 2, topY + 6); g.lineTo(p.x, topY + h / 2 + 6); g.lineTo(p.x - w / 2, topY + 6); g.closePath(); g.fill();
      g.fillStyle = 'rgba(20,26,16,0.22)';
      g.beginPath(); g.moveTo(p.x - w / 2, topY + side); g.lineTo(p.x, topY + h / 2 + side); g.lineTo(p.x + w / 2, topY + side); g.lineTo(p.x + w / 2, topY + side + 4); g.lineTo(p.x, topY + h / 2 + side + 4); g.lineTo(p.x - w / 2, topY + side + 4); g.closePath(); g.fill();
      g.restore();
    } else if (!isLiquidLike && terr !== 'bridge') {
      // 고도 0 타일도 얇은 흙 테두리를 아래 두 변에 그려 입체감
      g.fillStyle = rgba(pal[4], 0.55);
      g.beginPath(); g.moveTo(p.x - w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x, topY + h / 2 + 5); g.lineTo(p.x - w / 2, topY + 5); g.closePath(); g.fill();
      g.fillStyle = rgba(pal[4], 0.75);
      g.beginPath(); g.moveTo(p.x + w / 2, topY); g.lineTo(p.x, topY + h / 2); g.lineTo(p.x, topY + h / 2 + 5); g.lineTo(p.x + w / 2, topY + 5); g.closePath(); g.fill();
    }

    // --- 상면 ---
    const tg = g.createLinearGradient(0, topY - h / 2, 0, topY + h / 2);
    tg.addColorStop(0, pal[1]); tg.addColorStop(1, pal[0]);
    g.fillStyle = tg;
    this._diamondPath(g, p.x, topY, w, h); g.fill();

    // 타일별 미세 색 변주
    const v = this._hash(x, y, 3);
    if (v < 0.5) { g.fillStyle = v < 0.25 ? 'rgba(255,255,220,0.07)' : 'rgba(20,40,10,0.06)'; this._diamondPath(g, p.x, topY, w, h); g.fill(); }

    // 클리핑 후 질감
    g.save();
    this._diamondPath(g, p.x, topY, w, h); g.clip();
    this._paintTexture(g, x, y, p.x, topY, terr, pal, w, h);
    // 경계 디더링(아래 두 변 어두운 잔디 틱, 위 두 변 밝은 테두리)
    g.strokeStyle = rgba(pal[7], 0.55); g.lineWidth = 2;
    g.beginPath(); g.moveTo(p.x - w / 2 + 2, topY + 1); g.lineTo(p.x, topY - h / 2 + 2); g.lineTo(p.x + w / 2 - 2, topY + 1); g.stroke();
    g.restore();

    // 계단 디테일 (단 차오르는 선)
    if (terr === 'stairs') {
      g.save();
      this._diamondPath(g, p.x, topY, w, h); g.clip();
      g.strokeStyle = 'rgba(60,48,28,0.5)'; g.lineWidth = 2;
      for (let i = 1; i <= 3; i++) {
        const k = i / 4;
        g.beginPath(); g.moveTo(p.x - w / 2 + w * 0.5 * k, topY + h / 2 * k * -0 + h * 0.5 * (1 - k) * 0 + (h / 2) * k);
        g.lineTo(p.x + w / 2 - w * 0.5 * k, topY - (h / 2) * k + h * 0.5 * k);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,250,230,0.35)';
      g.beginPath(); g.moveTo(p.x - w / 2 + 3, topY + 2); g.lineTo(p.x, topY - h / 2 + 3); g.stroke();
      g.restore();
      // 계단 옆 단면 강조
      g.strokeStyle = 'rgba(255,246,220,0.6)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(p.x - w / 2 + 3, topY + 2.5); g.lineTo(p.x, topY - h / 2 + 3.5); g.lineTo(p.x + w / 2 - 3, topY + 2.5); g.stroke();
    }

    // 타일 격자 테두리
    this._diamondPath(g, p.x, topY, w, h);
    g.strokeStyle = 'rgba(22,34,24,0.34)'; g.lineWidth = 1.3; g.stroke();

    // 타일 위 소품(들꽃·풀포기·작은 바위·통나무) — 깊이순이므로 유닛보다 먼저 깔림
    if (!isLiquidLike && terr !== 'bridge') this._paintTileDecor(g, x, y, p.x, topY, terr, pal, w, h);
  }

  _paintTexture(g, x, y, cx, cy, terr, pal, w, h) {
    const H1 = (n) => this._hash(x * 3 + n, y * 5 + n * 2, 17 + n);
    const hw = w / 2, hh = h / 2;
    if (terr === 'grass') {
      for (let i = 0; i < 9; i++) {
        const u = H1(i * 2) * 2 - 1, v = H1(i * 2 + 1) * 2 - 1;
        if (Math.abs(u) + Math.abs(v) > 1.1) continue;
        const px = cx + u * hw * 0.72, py = cy + v * hh * 0.72;
        const len = 4 + H1(i + 40) * 4;
        g.strokeStyle = i % 3 === 0 ? rgba(pal[7], 0.6) : rgba(pal[6], 0.5);
        g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + (H1(i + 60) - 0.5) * 3, py - len); g.stroke();
      }
      if (H1(99) < 0.32) {
        g.fillStyle = rgba(pal[7], 0.28);
        g.beginPath(); g.ellipse(cx + (H1(101) - 0.5) * hw * 0.7, cy + (H1(102) - 0.5) * hh * 0.6, hw * 0.26, hh * 0.2, 0, 0, 6.28); g.fill();
      }
    } else if (terr === 'dirt') {
      for (let i = 0; i < 8; i++) {
        const u = H1(i * 2) * 2 - 1, v = H1(i * 2 + 1) * 2 - 1;
        if (Math.abs(u) + Math.abs(v) > 1.05) continue;
        const px = cx + u * hw * 0.7, py = cy + v * hh * 0.7;
        const r = 1.2 + H1(i + 30) * 2.2;
        g.fillStyle = i % 2 ? rgba(pal[6], 0.6) : rgba(pal[7], 0.55);
        g.beginPath(); g.ellipse(px, py, r, r * 0.62, 0, 0, 6.28); g.fill();
      }
      // 바퀴 자국·디딤 흔적
      g.strokeStyle = 'rgba(110,80,45,0.22)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx - hw * 0.55, cy + hh * 0.1); g.quadraticCurveTo(cx, cy - hh * 0.25, cx + hw * 0.55, cy - hh * 0.1); g.stroke();
    } else if (terr === 'wheat') {
      for (let i = 0; i < 16; i++) {
        const u = H1(i * 2) * 2 - 1, v = H1(i * 2 + 1) * 2 - 1;
        if (Math.abs(u) + Math.abs(v) > 1.05) continue;
        const px = cx + u * hw * 0.78, py = cy + v * hh * 0.78;
        const len = 6 + H1(i + 30) * 5;
        g.strokeStyle = i % 3 === 0 ? rgba(pal[6], 0.85) : rgba(pal[7], 0.6);
        g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + (H1(i + 50) - 0.5) * 2.4, py - len); g.stroke();
        g.fillStyle = rgba(pal[6], 0.9);
        g.beginPath(); g.ellipse(px + (H1(i + 50) - 0.5) * 2.4, py - len - 1.5, 1.5, 2.6, 0, 0, 6.28); g.fill();
      }
    } else if (terr === 'forest') {
      for (let i = 0; i < 5; i++) {
        const u = H1(i * 2) * 2 - 1, v = H1(i * 2 + 1) * 2 - 1;
        if (Math.abs(u) + Math.abs(v) > 1.0) continue;
        const px = cx + u * hw * 0.66, py = cy + v * hh * 0.66;
        g.fillStyle = i % 2 ? 'rgba(30,60,36,0.35)' : 'rgba(120,170,90,0.25)';
        g.beginPath(); g.ellipse(px, py, 6 + H1(i + 20) * 6, 3 + H1(i + 22) * 2.5, 0, 0, 6.28); g.fill();
      }
      for (let i = 0; i < 4; i++) {
        const u = H1(i + 60) * 2 - 1, v = H1(i + 62) * 2 - 1;
        const px = cx + u * hw * 0.6, py = cy + v * hh * 0.6;
        g.fillStyle = i % 2 ? 'rgba(214,148,74,0.65)' : 'rgba(160,104,52,0.6)';
        g.beginPath(); g.ellipse(px, py, 2.4, 1.3, H1(i + 70) * 3, 0, 6.28); g.fill();
      }
    } else if (terr === 'stone' || terr === 'stairs' || terr === 'wall') {
      // 석재 블록 줄눈 (등각 방향 두 축)
      g.strokeStyle = 'rgba(98,84,62,0.42)'; g.lineWidth = 1.2;
      const n = 3;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        g.beginPath(); g.moveTo(cx - hw + hw * 0.5 * k, cy - hh + hh * 0.5 * k); g.lineTo(cx + hw * 0.5 * k + hw * 0.5, cy + hh * 0.5 * k - hh * 0.5 + hh); g.stroke();
      }
      for (let i = 1; i < n; i++) {
        const k = i / n;
        g.beginPath(); g.moveTo(cx + hw - hw * 0.5 * k, cy - hh + hh * 0.5 * k); g.lineTo(cx - hw * 0.5 * k - hw * 0.5, cy + hh * 0.5 * k - hh * 0.5 + hh); g.stroke();
      }
      // 균열·이끼
      if (H1(88) < 0.4) {
        g.strokeStyle = 'rgba(70,58,40,0.5)'; g.lineWidth = 1;
        const px = cx + (H1(90) - 0.5) * hw * 0.6, py = cy + (H1(92) - 0.5) * hh * 0.5;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + 7, py + 3); g.lineTo(px + 5, py + 7); g.stroke();
      }
      if (terr !== 'stone' && H1(95) < 0.5) {
        g.fillStyle = 'rgba(96,140,72,0.32)';
        g.beginPath(); g.ellipse(cx - hw * 0.3, cy + hh * 0.2, 8, 3.4, 0, 0, 6.28); g.fill();
      }
    } else if (terr === 'water') {
      // 정적인 깊이 음영 + 물가 밝은 선
      g.fillStyle = 'rgba(18,70,130,0.28)';
      g.beginPath(); g.ellipse(cx, cy + 4, hw * 0.62, hh * 0.42, 0, 0, 6.28); g.fill();
      g.strokeStyle = rgba(pal[6], 0.5); g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx - hw * 0.5, cy - 2); g.quadraticCurveTo(cx - hw * 0.2, cy - hh * 0.24, cx + hw * 0.1, cy - 2); g.stroke();
    } else if (terr === 'bridge') {
      // 판자 줄눈
      g.strokeStyle = 'rgba(70,44,20,0.5)'; g.lineWidth = 1.4;
      for (let i = -2; i <= 2; i++) {
        g.beginPath(); g.moveTo(cx + i * hw * 0.22 - hw * 0.3, cy + hh * 0.48); g.lineTo(cx + i * hw * 0.22, cy - hh * 0.48); g.stroke();
      }
      g.fillStyle = 'rgba(255,225,180,0.25)';
      g.fillRect(cx - hw * 0.5, cy - hh * 0.5, 3, hh);
    } else if (terr === 'fire') {
      g.fillStyle = 'rgba(60,26,10,0.36)';
      for (let i = 0; i < 4; i++) {
        const px = cx + (H1(i + 10) - 0.5) * hw * 0.9, py = cy + (H1(i + 20) - 0.5) * hh * 0.8;
        g.beginPath(); g.ellipse(px, py, 7 + H1(i + 30) * 6, 3.4, 0, 0, 6.28); g.fill();
      }
      g.strokeStyle = 'rgba(255,170,80,0.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx - 8, cy + 2); g.lineTo(cx - 1, cy - 3); g.lineTo(cx + 6, cy + 3); g.lineTo(cx + 11, cy - 1); g.stroke();
    } else if (terr === 'rock') {
      g.fillStyle = 'rgba(50,70,40,0.35)';
      g.beginPath(); g.ellipse(cx - hw * 0.14, cy + 2, hw * 0.36, hh * 0.3, 0, 0, 6.28); g.fill();
      g.fillStyle = 'rgba(210,225,190,0.4)';
      g.beginPath(); g.ellipse(cx - hw * 0.2, cy - 2, hw * 0.16, hh * 0.14, 0, 0, 6.28); g.fill();
    } else if (terr === 'ice') {
      // 빙판: 균열선 + 반짝임
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx - hw * 0.5, cy); g.lineTo(cx - hw * 0.1, cy - hh * 0.18); g.lineTo(cx + hw * 0.25, cy + hh * 0.12); g.lineTo(cx + hw * 0.5, cy - hh * 0.05); g.stroke();
      g.strokeStyle = 'rgba(70,130,170,0.45)';
      g.beginPath(); g.moveTo(cx - hw * 0.2, cy - hh * 0.3); g.lineTo(cx + hw * 0.05, cy + hh * 0.05); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.ellipse(cx - hw * 0.28, cy - hh * 0.16, 4, 2, 0, 0, 6.28); g.fill();
    } else if (terr === 'float') {
      // 부유석: 별 문양 + 밝은 테두리
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(cx, cy, Math.min(hw, hh) * 0.34, 0, 6.28); g.stroke();
      g.fillStyle = 'rgba(255,246,200,0.75)';
      for (const [dx, dy] of [[-6, 0], [6, 0], [0, -4], [0, 4]]) { g.beginPath(); g.ellipse(cx + dx, cy + dy * 0.6, 1.8, 1.8, 0, 0, 6.28); g.fill(); }
    } else if (terr === 'updraft') {
      // 상승기류: 소용돌이
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) { g.beginPath(); g.ellipse(cx, cy, hw * (0.22 + i * 0.16), hh * (0.2 + i * 0.14) * 0.8, 0.3, 0.4, 5.6); g.stroke(); }
    } else if (terr === 'seal_pedestal') {
      // 별의 좌대: 이중 원 + 별
      g.strokeStyle = 'rgba(140,94,26,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(cx, cy, hw * 0.42, hh * 0.42, 0, 0, 6.28); g.stroke();
      g.fillStyle = 'rgba(255,212,92,0.85)';
      g.beginPath(); g.moveTo(cx, cy - hh * 0.26); g.lineTo(cx + hw * 0.1, cy - hh * 0.06); g.lineTo(cx + hw * 0.24, cy); g.lineTo(cx + hw * 0.1, cy + hh * 0.08); g.lineTo(cx, cy + hh * 0.26); g.lineTo(cx - hw * 0.1, cy + hh * 0.08); g.lineTo(cx - hw * 0.24, cy); g.lineTo(cx - hw * 0.1, cy - hh * 0.06); g.closePath(); g.fill();
    } else if (terr === 'dusk_veil') {
      // 황혼 장막: 보랏빛 물결
      g.fillStyle = 'rgba(40,20,70,0.28)';
      g.beginPath(); g.ellipse(cx, cy + 3, hw * 0.5, hh * 0.32, 0, 0, 6.28); g.fill();
      g.strokeStyle = 'rgba(220,180,255,0.4)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(cx - hw * 0.42, cy - 2); g.quadraticCurveTo(cx, cy - hh * 0.3, cx + hw * 0.42, cy - 2); g.stroke();
    }
  }

  _paintTileDecor(g, x, y, cx, cy, terr, pal, w, h) {
    const H = (n) => this._hash(x * 7 + n, y * 11 + n, 43 + n);
    const topOfTile = (u, v) => ({ x: cx + u * w * 0.32, y: cy + v * h * 0.34 });
    if (terr === 'grass' || terr === 'forest') {
      const r = H(1);
      if (r < 0.34) { const q = topOfTile(H(2) * 2 - 1, H(3) * 2 - 1); this._paintTuft(g, q.x, q.y, 6 + H(4) * 5, 1); }
      else if (r < 0.56) { const q = topOfTile(H(5) * 2 - 1, H(6) * 2 - 1); this._paintFlower(g, q.x, q.y, 3 + Math.floor(H(7) * 4), 1); }
      else if (r < 0.64 && terr === 'grass') { const q = topOfTile(H(8) * 2 - 1, H(9) * 2 - 1); this._paintPebble(g, q.x, q.y, 1); }
      else if (r < 0.68 && terr === 'grass') { const q = topOfTile(H(10) * 2 - 1, H(11) * 2 - 1); this._paintSmallRock(g, q.x, q.y, 7 + H(12) * 4); }
      if (terr === 'forest' && H(13) < 0.22) { const q = topOfTile(H(14) * 2 - 1, H(15) * 2 - 1); this._paintLog(g, q.x, q.y, 12 + H(16) * 8); }
      if (terr === 'forest' && H(17) < 0.26) { const q = topOfTile(H(18) * 2 - 1, H(19) * 2 - 1); this._paintMushroom(g, q.x, q.y, 4 + H(20) * 3); }
    } else if (terr === 'dirt') {
      if (H(21) < 0.3) { const q = topOfTile(H(22) * 2 - 1, H(23) * 2 - 1); this._paintPebble(g, q.x, q.y, 1.2); }
      if (H(24) < 0.16) { const q = topOfTile(H(25) * 2 - 1, H(26) * 2 - 1); this._paintTuft(g, q.x, q.y, 5, 0.9); }
      if (H(27) < 0.08) { const q = topOfTile(H(28) * 2 - 1, H(29) * 2 - 1); this._paintLog(g, q.x, q.y, 14); }
    } else if (terr === 'stone' || terr === 'stairs') {
      if (H(30) < 0.3) { const q = topOfTile(H(31) * 2 - 1, H(32) * 2 - 1); this._paintTuft(g, q.x, q.y, 5, 0.8); }
    }
  }

  _paintTuft(g, x, y, n, scale) {
    g.save();
    g.strokeStyle = '#4E8C3C'; g.lineWidth = 1.6 * scale; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * 2.4 * scale;
      const hgt = (5 + (i % 3) * 2) * scale;
      g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + (i % 2 ? 2 : -2), y - hgt * 0.6, x + dx + (i % 2 ? 3.4 : -3.4) * scale, y - hgt); g.stroke();
    }
    g.strokeStyle = 'rgba(160,214,110,0.8)'; g.lineWidth = 1.2 * scale;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1.5, y - 6 * scale); g.stroke();
    g.restore();
  }

  _paintFlower(g, x, y, n, scale) {
    g.save();
    g.strokeStyle = '#4E8C3C'; g.lineWidth = 1.2; 
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * 4.4 * scale + (i % 2 ? 1 : -1);
      const dy = ((i * 37) % 5 - 2) * 1.4 * scale;
      const hgt = (5 + (i % 3) * 1.5) * scale;
      const col = FLOWER_COLORS[(Math.floor(Math.abs(x * 7 + y * 13 + i * 5)) + i) % FLOWER_COLORS.length];
      g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + 0.6, y + dy - hgt); g.stroke();
      g.fillStyle = col;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.4;
        g.beginPath(); g.arc(x + dx + 0.6 + Math.cos(a) * 1.9 * scale, y + dy - hgt + Math.sin(a) * 1.9 * scale, 1.7 * scale, 0, 6.28); g.fill();
      }
      g.fillStyle = '#FFC83C';
      g.beginPath(); g.arc(x + dx + 0.6, y + dy - hgt, 1.3 * scale, 0, 6.28); g.fill();
    }
    g.restore();
  }

  _paintPebble(g, x, y, scale) {
    g.save();
    g.fillStyle = 'rgba(90,84,74,0.75)';
    g.beginPath(); g.ellipse(x, y, 3.4 * scale, 2.2 * scale, 0.2, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(190,186,172,0.8)';
    g.beginPath(); g.ellipse(x - 0.8 * scale, y - 0.8 * scale, 1.8 * scale, 1.1 * scale, 0.2, 0, 6.28); g.fill();
    g.restore();
  }

  _paintSmallRock(g, x, y, s) {
    g.save();
    g.fillStyle = 'rgba(30,30,24,0.28)';
    g.beginPath(); g.ellipse(x + 1, y + 2, s * 0.8, s * 0.34, 0, 0, 6.28); g.fill();
    g.fillStyle = '#8B8F86';
    g.beginPath(); g.moveTo(x - s * 0.7, y); g.lineTo(x - s * 0.4, y - s * 0.62); g.lineTo(x + s * 0.2, y - s * 0.78); g.lineTo(x + s * 0.7, y - s * 0.28); g.lineTo(x + s * 0.56, y + 1); g.closePath(); g.fill();
    g.fillStyle = '#B9BDB2';
    g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.56); g.lineTo(x + s * 0.16, y - s * 0.72); g.lineTo(x + s * 0.34, y - s * 0.34); g.lineTo(x - s * 0.2, y - s * 0.28); g.closePath(); g.fill();
    g.restore();
  }

  _paintLog(g, x, y, len) {
    g.save();
    g.fillStyle = 'rgba(26,24,16,0.28)';
    g.beginPath(); g.ellipse(x + 1, y + 3, len * 0.55, len * 0.16, 0, 0, 6.28); g.fill();
    g.fillStyle = '#8A5E34';
    g.beginPath(); g.roundRect ? g.roundRect(x - len / 2, y - 6, len, 7, 3.4) : g.rect(x - len / 2, y - 6, len, 7); g.fill();
    g.fillStyle = '#B07E4C';
    g.beginPath(); g.roundRect ? g.roundRect(x - len / 2, y - 6, len, 3, 3) : g.rect(x - len / 2, y - 6, len, 3); g.fill();
    g.fillStyle = '#D9B384';
    g.beginPath(); g.ellipse(x + len / 2 - 1.5, y - 2.5, 2.6, 3.4, 0, 0, 6.28); g.fill();
    g.strokeStyle = '#8A5E34'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(x + len / 2 - 1.5, y - 2.5, 1.2, 1.8, 0, 0, 6.28); g.stroke();
    g.restore();
  }

  _paintMushroom(g, x, y, s) {
    g.save();
    g.fillStyle = '#F3E6D0'; g.fillRect(x - 1.4, y - s, 2.8, s);
    g.fillStyle = '#D8543E';
    g.beginPath(); g.ellipse(x, y - s, s * 1.3, s * 0.8, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#FFF2DC';
    g.beginPath(); g.arc(x - s * 0.5, y - s * 1.2, s * 0.26, 0, 6.28); g.fill();
    g.beginPath(); g.arc(x + s * 0.45, y - s * 1.1, s * 0.2, 0, 6.28); g.fill();
    g.restore();
  }

  // ===================== 렌더 루프 =====================
  _diamond(cx, cy, w, h) { this._diamondPath(this.ctx, cx, cy, w, h); }

  draw() {
    const c = this.ctx;
    if (!c || !this.stage) return;
    c.clearRect(0, 0, 1280, 720);

    // 1) 화면 공간 배경(하늘·구름·원경 산·지평선) — 줌/팬과 무관한 대기 원경
    this._drawBackdrop(c);
    // v0.2.9: 대기 파티클(뒤 레이어) — 회전과 무관한 화면 공간(줌만 적용)에서 그린다
    c.save(); c.translate(640 + this.panX, 360 + this.panY); c.scale(this.zoom, this.zoom); c.translate(-640, -360);
    this._drawAmbient(c, false);
    c.restore();

    // 2) 월드 공간(줌·팬·셰이크·회전 적용)
    c.save();
    if (performance.now() < this.shakeUntil) {
      c.translate((Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt);
    }
    c.translate(640 + this.panX, 360 + this.panY);
    c.scale(this.zoom, this.zoom);
    c.translate(-640, -360);
    // v0.3.1: 맵 회전은 _baseToScreen 의 좌표 회전으로 처리한다(캔버스 rotate 폐지 — 보드 찌그러짐·스프라이트 눕기 수정)

    // 프리렌더 지형 레이어
    if (this.layer) c.drawImage(this.layer, LAYER.x0, LAYER.y0);

    const W = this.stage.mapW, H = this.stage.mapH, w = this.tileW, h = this.tileH;

    // 동적 지형 디테일: 물결 · 불꽃 · 등불 · 깃발
    this._drawWater(c);
    this._drawFires(c);
    this._drawLamps(c);
    this._drawFlags(c);

    // 하이라이트
    for (const kind of ['threat', 'move', 'attack', 'heal', 'telegraph', 'area']) {
      const arr = this.overlays[kind];
      if (!arr || !arr.length) continue;
      for (const [x, y] of arr) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
        this._diamond(p.x, p.y, w - 4, h - 2);
        if (kind !== 'threat') { c.fillStyle = HILITE[kind]; c.fill(); }
        c.strokeStyle = HILITE_EDGE[kind]; c.lineWidth = 2.5; c.stroke();
      }
    }
    if (this.hover) {
      const [hx, hy] = this.hover;
      if (hx >= 0 && hy >= 0 && hx < W && hy < H) {
        const p = this._baseToScreen(hx + 0.5, this._elev(hx, hy), hy + 0.5);
        this._diamond(p.x, p.y, w - 2, h - 1);
        c.strokeStyle = 'rgba(255,246,224,0.95)'; c.lineWidth = 3; c.stroke();
      }
    }
    if (this.path && this.path.length) {
      for (const [px, py] of this.path) {
        const p = this._baseToScreen(px + 0.5, this._elev(px, py), py + 0.5);
        c.beginPath(); c.arc(p.x, p.y, 6, 0, 6.28); c.fillStyle = 'rgba(255,212,92,0.95)'; c.fill();
        c.strokeStyle = '#6b4612'; c.lineWidth = 2; c.stroke();
      }
    }

    // 소품+유닛을 회전 깊이순으로 합쳐 그리기 (v0.2.9: 회전 후에도 앞/뒤 가림이 맞도록 _rotDepth 사용)
    const ents = [];
    for (const p of (this.stage.props || [])) ents.push({ depth: this._rotDepth(p.x, p.y) * 10 + 3, type: 'prop', x: p.x, y: p.y, kind: p.type });
    for (const p of (this.stage.deco || [])) ents.push({ depth: this._rotDepth(p.x, p.y) * 10 + 2.5, type: 'prop', x: p.x, y: p.y, kind: p.type, deco: true });
    for (const ch of (this.chestList || [])) ents.push({ depth: this._rotDepth(ch.x, ch.y) * 10 + 4, type: 'chest', x: ch.x, y: ch.y, opened: ch.opened, id: ch.id });
    for (const rec of this.units.values()) {
      const u = rec.unit;
      if (!u || !u.alive || !rec.visible) continue;
      ents.push({ depth: this._rotDepth(u.x, u.y) * 10 + 5, type: 'unit', rec, u });
    }
    ents.sort((a, b) => a.depth - b.depth);
    for (const e of ents) {
      if (e.type === 'prop') this._drawProp(e);
      else if (e.type === 'chest') this._drawChest(e);
      else this._drawUnit(e.rec, e.u);
    }

    // fx (유닛 뒤/앞 대기 파티클은 회전 영향 없는 화면 공간에서 별도로 그린다)
    for (const f of this.fx) this._drawFx(f);
    // 커서
    if (this.cursor) {
      let cx, cy;
      if (this.cursor.tile) { const t = this.cursor.tile; const p = this._baseToScreen(t[0] + 0.5, this._elev(t[0], t[1]), t[1] + 0.5); cx = p.x; cy = p.y - 30; }
      else { const u = this.cursor.unit; const p = this._baseToScreen(u.x + 0.5, this._elev(u.x, u.y), u.y + 0.5); cx = p.x; cy = p.y - 78; }
      c.save(); c.translate(cx, cy + Math.sin(this.time * 4) * 4);
      c.fillStyle = '#FFD45C'; c.strokeStyle = '#5A3A10'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, -18); c.lineTo(7, 6); c.lineTo(0, 2); c.lineTo(-7, 6); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    c.restore();

    // v0.2.9: 대기 파티클(앞 레이어) — 화면 공간(줌만 적용)
    c.save(); c.translate(640 + this.panX, 360 + this.panY); c.scale(this.zoom, this.zoom); c.translate(-640, -360);
    this._drawAmbient(c, true);
    c.restore();
  }

  _drawBackdrop(c) {
    // 하늘 → 대기 → 초원 그라데이션
    const bg = c.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#86C6EE'); bg.addColorStop(0.26, '#B7E0F4'); bg.addColorStop(0.48, '#E9EFC8'); bg.addColorStop(0.72, '#B6D590'); bg.addColorStop(1, '#80AC62');
    c.fillStyle = bg; c.fillRect(0, 0, 1280, 720);
    // 태양 글로우
    const sx = 210 - this.panX * 0.05, sy = 90 - this.panY * 0.05;
    const sun = c.createRadialGradient(sx, sy, 10, sx, sy, 330);
    sun.addColorStop(0, 'rgba(255,248,214,0.92)'); sun.addColorStop(0.35, 'rgba(255,240,190,0.35)'); sun.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = sun; c.fillRect(0, 0, 1280, 480);
    // 구름(느린 드리프트 + 패럴랙스, 부드러운 방사형 그라데이션)
    c.save();
    const puff = (cx, cy, cw, ch, alpha) => {
      c.save(); c.translate(cx, cy); c.scale(1, ch / cw);
      const g = c.createRadialGradient(0, 0, 2, 0, 0, cw * 0.5);
      g.addColorStop(0, `rgba(255,252,242,${alpha})`); g.addColorStop(0.55, `rgba(255,250,236,${alpha * 0.55})`); g.addColorStop(1, 'rgba(255,250,236,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, cw * 0.5, 0, 6.28); c.fill();
      c.restore();
    };
    for (let i = 0; i < 5; i++) {
      const cw = 190 + (i % 3) * 80, ch = 46 + (i % 2) * 16;
      const span = 1280 + cw * 2;
      const cx = ((i * 311 + this.time * (5 + i * 1.6) - this.panX * 0.08) % span + span) % span - cw;
      const cy = 46 + i * 34 - this.panY * 0.05;
      const al = 0.62 - i * 0.07;
      puff(cx, cy, cw, ch, al); puff(cx - cw * 0.24, cy + 7, cw * 0.62, ch * 0.86, al * 0.9); puff(cx + cw * 0.22, cy + 5, cw * 0.66, ch * 0.8, al * 0.85);
    }
    c.restore();
    // 원경 산 실루엣(2겹) + 지평선 숲
    const mk = (baseY, amp, col, off) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, baseY);
      for (let x = 0; x <= 1280; x += 40) {
        const y = baseY - (Math.sin((x + off + this.panX * 0.06) * 0.0065) * 0.55 + Math.sin((x + off) * 0.013) * 0.3 + 0.5) * amp;
        c.lineTo(x, y);
      }
      c.lineTo(1280, baseY + 120); c.lineTo(0, baseY + 120); c.closePath(); c.fill();
    };
    mk(300, 86, 'rgba(120,164,196,0.55)', 120);
    mk(340, 58, 'rgba(92,142,132,0.6)', 420);
    // 지평선 숲 실루엣
    c.fillStyle = 'rgba(70,118,74,0.72)';
    for (let x = -20; x < 1300; x += 26) {
      const hh = 18 + ((x * 7919) % 17);
      c.beginPath(); c.arc(x + ((this.panX * 0.1) % 26), 352 - hh * 0.4 + Math.sin(x * 0.05) * 4, hh * 0.62, 0, 6.28); c.fill();
    }
    c.fillStyle = 'rgba(88,132,84,0.85)';
    c.fillRect(0, 356, 1280, 370);
    // 안개 그라데이션
    const hz = c.createLinearGradient(0, 300, 0, 470);
    hz.addColorStop(0, 'rgba(240,244,214,0)'); hz.addColorStop(0.45, 'rgba(240,244,214,0.42)'); hz.addColorStop(1, 'rgba(240,244,214,0)');
    c.fillStyle = hz; c.fillRect(0, 300, 1280, 170);
  }

  _drawWater(c) {
    const w = this.tileW, h = this.tileH;
    for (const [x, y] of this.waterTiles) {
      const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
      const cy = p.y + 4, hw = w / 2, hh = h / 2;
      const ph = this.time * 1.7 + (x * 1.3 + y * 2.1);
      c.save();
      this._diamondPath(c, p.x, cy, w - 2, h - 2); c.clip();
      // 흐르는 물결 2겹
      for (let k = 0; k < 2; k++) {
        const a = 0.32 + 0.22 * Math.sin(ph + k * 2.1);
        const off = Math.sin(ph * 0.8 + k * 1.7) * hw * 0.16;
        c.strokeStyle = `rgba(224,246,255,${a})`; c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x - hw * 0.5 + off, cy - hh * 0.12 + k * 6);
        c.quadraticCurveTo(p.x - hw * 0.15 + off, cy - hh * 0.32 + k * 6, p.x + hw * 0.12 + off, cy - hh * 0.1 + k * 6);
        c.stroke();
      }
      const tw = 0.5 + 0.5 * Math.sin(ph * 2.3);
      c.fillStyle = `rgba(255,255,255,${0.25 + tw * 0.5})`;
      c.beginPath(); c.arc(p.x + Math.sin(ph) * hw * 0.2 + hw * 0.18, cy - hh * 0.05, 1.8, 0, 6.28); c.fill();
      c.restore();
      // 물가 윤슬 테두리
      c.strokeStyle = 'rgba(190,236,255,0.5)'; c.lineWidth = 1.4;
      this._diamondPath(c, p.x, cy, w - 3, h - 3); c.stroke();
    }
  }

  _drawFires(c) {
    if (!this.fireTiles.length) return;
    for (const [x, y] of this.fireTiles) {
      const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
      const ph = this.time * 9 + x * 1.7 + y * 2.3;
      const base = p.y + 2;
      // 불길 혓바닥 3개
      for (let k = 0; k < 3; k++) {
        const fl = Math.sin(ph + k * 1.9) * 0.5 + 0.5;
        const hgt = 16 + fl * 14 + k * 3;
        const ox = (k - 1) * 9 + Math.sin(ph * 1.3 + k) * 3;
        const grd = c.createLinearGradient(0, base, 0, base - hgt);
        grd.addColorStop(0, 'rgba(255,220,110,0.95)'); grd.addColorStop(0.5, 'rgba(255,140,50,0.9)'); grd.addColorStop(1, 'rgba(220,70,30,0)');
        c.fillStyle = grd;
        c.beginPath();
        c.moveTo(p.x + ox - 6, base);
        c.quadraticCurveTo(p.x + ox - 8, base - hgt * 0.55, p.x + ox + Math.sin(ph * 1.7 + k) * 3, base - hgt);
        c.quadraticCurveTo(p.x + ox + 8, base - hgt * 0.5, p.x + ox + 6, base);
        c.closePath(); c.fill();
      }
      // 불티
      for (let k = 0; k < 3; k++) {
        const t2 = ((this.time * (0.7 + k * 0.23) + x * 0.13 + k * 0.37 + y * 0.19) % 1);
        c.fillStyle = `rgba(255,${170 + k * 20},80,${(1 - t2) * 0.9})`;
        c.beginPath(); c.arc(p.x + Math.sin(t2 * 6 + k * 2 + x) * 10, base - 8 - t2 * 34, 2.2 * (1 - t2 * 0.5), 0, 6.28); c.fill();
      }
    }
  }

  _drawLamps(c) {
    for (const [x, y] of this.lamps) {
      const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
      const flick = 0.75 + 0.25 * Math.sin(this.time * 6 + x * 3 + y);
      // 기둥
      c.strokeStyle = '#3E3226'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - 34); c.stroke();
      c.fillStyle = '#3E3226'; c.fillRect(p.x - 6, p.y - 38, 12, 5);
      // 등불 유리
      c.fillStyle = `rgba(255,224,130,${0.85 * flick + 0.15})`;
      c.beginPath(); c.roundRect ? c.roundRect(p.x - 4.5, p.y - 48, 9, 11, 2) : c.rect(p.x - 4.5, p.y - 48, 9, 11); c.fill();
      c.strokeStyle = '#5A4020'; c.lineWidth = 1.4; c.stroke();
      // 빛무리
      const g = c.createRadialGradient(p.x, p.y - 42, 2, p.x, p.y - 42, 34);
      g.addColorStop(0, `rgba(255,232,150,${0.5 * flick})`); g.addColorStop(1, 'rgba(255,232,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y - 42, 34, 0, 6.28); c.fill();
    }
  }

  _drawFlags(c) {
    for (const [x, y, variant] of this.flags) {
      const p = this._baseToScreen(x + 0.5, this._elev(x, y), y + 0.5);
      const wave = Math.sin(this.time * 3.4 + x + y) * 4;
      c.strokeStyle = '#5B4326'; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - 50); c.stroke();
      c.fillStyle = '#FFD45C'; c.beginPath(); c.arc(p.x, p.y - 52, 2.6, 0, 6.28); c.fill();
      const col = variant ? '#C9483A' : '#3D6BB4';
      const col2 = variant ? '#F2C26B' : '#9AD0FF';
      c.fillStyle = col;
      c.beginPath(); c.moveTo(p.x + 1, p.y - 48); c.quadraticCurveTo(p.x + 14 + wave, p.y - 44 + wave * 0.3, p.x + 24 + wave * 1.3, p.y - 40); c.lineTo(p.x + 1, p.y - 30); c.closePath(); c.fill();
      c.fillStyle = col2;
      c.beginPath(); c.moveTo(p.x + 1, p.y - 48); c.quadraticCurveTo(p.x + 8 + wave * 0.5, p.y - 46, p.x + 12 + wave * 0.7, p.y - 44); c.lineTo(p.x + 1, p.y - 40); c.closePath(); c.fill();
    }
  }

  _drawAmbient(c, front) {
    const frontKinds = { petal: true, leaf: false, dust: false, firefly: true, ember: true, smoke: true };
    c.save();
    for (const p of this.ambient) {
      const isFront = !!frontKinds[p.kind];
      if (isFront !== front) continue;
      const a = p.a * (p.kind === 'firefly' ? (0.35 + 0.65 * Math.abs(Math.sin(this.time * 1.8 + p.ph))) : 1);
      if (p.kind === 'petal') {
        c.save(); c.translate(p.x, p.y); c.rotate(this.time * 1.2 + p.ph);
        c.globalAlpha = a; c.fillStyle = p.color;
        c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 6.28); c.fill();
        c.restore();
      } else if (p.kind === 'dust') {
        c.globalAlpha = a * 0.8; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.28); c.fill();
      } else if (p.kind === 'firefly') {
        c.globalAlpha = a;
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 5);
        g.addColorStop(0, 'rgba(250,255,170,0.95)'); g.addColorStop(0.35, 'rgba(220,255,130,0.5)'); g.addColorStop(1, 'rgba(200,255,120,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.size * 5, 0, 6.28); c.fill();
        c.fillStyle = '#FBFFD0'; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.28); c.fill();
      } else if (p.kind === 'leaf') {
        c.save(); c.translate(p.x, p.y); c.rotate(this.time * 2 + p.ph);
        c.globalAlpha = a; c.fillStyle = p.color;
        c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, 6.28); c.fill();
        c.restore();
      } else if (p.kind === 'ember') {
        c.globalAlpha = a * 0.9; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.28); c.fill();
      } else if (p.kind === 'smoke') {
        c.globalAlpha = Math.min(0.32, a * 0.6); c.fillStyle = '#9A9AA0';
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.28); c.fill();
      }
    }
    c.restore();
  }

  _drawProp(e) {
    const c = this.ctx;
    const name = PROP_MAP[e.kind] || 'prop_tree';
    const img = this._img(`assets/props/${name}.webp`);
    const p = this._baseToScreen(e.x + 0.5, this._elev(e.x, e.y), e.y + 0.5);
    const ph = e.deco ? 26 : (PROP_PX[name] || 60);
    const pw = img.width && img.height ? ph * (img.width / img.height) : ph * 0.8;
    // 접지 그림자(2겹 소프트)
    c.save();
    c.fillStyle = 'rgba(10,14,26,0.22)';
    c.beginPath(); c.ellipse(p.x + 5, p.y + 3, pw * 0.48, this.tileH * 0.24, 0, 0, 6.28); c.fill();
    c.fillStyle = 'rgba(10,14,26,0.3)';
    c.beginPath(); c.ellipse(p.x + 3, p.y + 3, pw * 0.32, this.tileH * 0.16, 0, 0, 6.28); c.fill();
    c.restore();
    if (img.complete && img.width) c.drawImage(img, p.x - pw / 2, p.y + 4 - ph, pw, ph);
  }

  _drawUnit(rec, u) {
    const c = this.ctx;
    const wx = rec.mx !== undefined && rec.mx !== null ? rec.mx : u.x;
    const wy = rec.my !== undefined && rec.my !== null ? rec.my : u.y;
    const top = this._elev(Math.floor(wx), Math.floor(wy));
    const p = this._baseToScreen(wx + 0.5, top, wy + 0.5);
    const fly = u.moveType === 'flying';
    const hover = fly ? 18 + Math.sin(this.time * 2.2 + u.x + u.y) * 3 : 0;
    const hpx = (u.isBoss ? 116 : u.size ? Math.round(84 * u.size) : 84);
    const px = p.x + (rec.ox || 0), py = p.y - hover - (rec.hop || 0) + (rec.oy || 0);
    // 그림자 (비행 유닛은 고도에 따라 오프셋·확대·옅게)
    c.save();
    const f = fly ? 1 : 0;
    c.fillStyle = 'rgba(10,14,26,0.18)';
    c.beginPath(); c.ellipse(p.x + f * 6, p.y + 4 + f * 3, (this.tileW * 0.34) * (fly ? 0.82 : 1) * (u.isBoss ? 1.3 : 1), this.tileH * 0.2 * (fly ? 0.82 : 1), 0, 0, 6.28); c.fill();
    c.globalAlpha = fly ? 0.3 : 0.42;
    c.fillStyle = '#0a0e1a';
    c.beginPath(); c.ellipse(p.x + f * 6, p.y + 4 + f * 3, (this.tileW * 0.26) * (fly ? 0.82 : 1) * (u.isBoss ? 1.3 : 1), this.tileH * 0.16 * (fly ? 0.82 : 1), 0, 0, 6.28); c.fill();
    c.restore();
    const img = rec.img;
    if (!img || !img.complete || !img.width) return;
    const aspect = img.width / img.height;
    const wpx = hpx * aspect;
    c.save();
    c.globalAlpha = rec.alpha === undefined ? 1 : rec.alpha;
    if (rec.flash > 0) { c.filter = 'brightness(1.8) saturate(0.7)'; }
    c.drawImage(img, px - wpx / 2, py + 6 - hpx, wpx, hpx);
    c.restore();
  }

  _drawFx(f) {
    if (f.life < 0) return;
    const c = this.ctx;
    const t = clamp(f.life / f.dur, 0, 1);
    c.save();
    if (f.kind === 'ring') {
      c.globalAlpha = 1 - t; c.strokeStyle = f.color; c.lineWidth = 4;
      c.beginPath(); c.ellipse(f.x, f.y, (f.r0 + (f.r1 - f.r0) * t), (f.r0 + (f.r1 - f.r0) * t) * 0.5, 0, 0, 6.28); c.stroke();
    } else if (f.kind === 'sring') {
      const e = 1 - Math.pow(1 - t, 2.4);
      const rr = f.r * (0.2 + 0.8 * e);
      c.globalAlpha = 0.9 * (1 - t); c.strokeStyle = f.color; c.lineWidth = 4.5 * (1 - t * 0.5);
      c.beginPath(); c.ellipse(f.x, f.y, rr, rr * (f.swirl ? 0.5 * (0.65 + 0.35 * Math.sin(t * 6 + f.i)) : 0.5), 0, 0, 6.28); c.stroke();
      if (f.swirl) { c.globalAlpha = 0.5 * (1 - t); c.beginPath(); c.ellipse(f.x, f.y, rr * 0.72, rr * 0.36, 0, 0, 6.28); c.stroke(); }
    } else if (f.kind === 'particle') {
      c.globalAlpha = 1 - t; c.fillStyle = f.color;
      c.beginPath(); c.arc(f.x, f.y, f.size * (1 - t * 0.5), 0, 6.28); c.fill();
    } else if (f.kind === 'flash') {
      c.globalAlpha = (1 - t) * 0.8; c.fillStyle = f.color;
      c.beginPath(); c.arc(f.x, f.y, f.r * (0.4 + 0.8 * t), 0, 6.28); c.fill();
      if (f.color2) { c.globalAlpha = (1 - t) * (1 - t) * 0.9; c.fillStyle = f.color2; c.beginPath(); c.arc(f.x, f.y, f.r * 0.5 * (0.4 + 0.8 * t), 0, 6.28); c.fill(); }
    } else if (f.kind === 'slash') {
      const sc = f.scale || 1;
      const e = 1 - Math.pow(1 - t, 3);
      c.translate(f.x, f.y); c.rotate((f.angle || 0) - 0.35 * (1 - e));
      c.globalAlpha = 1 - t; c.strokeStyle = f.color; c.lineWidth = 8 * sc * (1 - t * 0.5); c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, (26 + 10 * e) * sc, -1.1, 0.3); c.stroke();
      if (f.color2) { c.globalAlpha = (1 - t) * 0.9; c.strokeStyle = f.color2; c.lineWidth = 3.5 * sc * (1 - t * 0.5); c.beginPath(); c.arc(0, 0, (26 + 10 * e) * sc * 0.82, -0.95, 0.15); c.stroke(); }
    } else if (f.kind === 'proj') {
      c.globalAlpha = 0.95; c.fillStyle = f.color;
      c.beginPath(); c.arc(f.x0 + (f.x1 - f.x0) * t, f.y0 + (f.y1 - f.y0) * t - Math.sin(t * Math.PI) * 16, 9, 0, 6.28); c.fill();
    } else if (f.kind === 'beam') {
      c.globalAlpha = Math.sin(t * Math.PI) * 0.9; c.strokeStyle = f.color; c.lineWidth = 10;
      c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(f.x0 + (f.x1 - f.x0) * t, f.y0 + (f.y1 - f.y0) * t); c.stroke();
    } else if (f.kind === 'streak') {
      const grow = 0.35 + 0.65 * Math.min(1, t * 2.2);
      const op = t < 0.15 ? t / 0.15 : (1 - (t - 0.15) / 0.85);
      const ex = f.x0 + (f.x1 - f.x0) * grow, ey = f.y0 + (f.y1 - f.y0) * grow;
      c.lineCap = 'round';
      c.globalAlpha = op * 0.85; c.strokeStyle = f.color; c.lineWidth = f.width * 1.9;
      c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(ex, ey); c.stroke();
      c.globalAlpha = op * 0.9; c.strokeStyle = f.color2; c.lineWidth = f.width * 0.75;
      c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(ex, ey); c.stroke();
    } else if (f.kind === 'proj2') {
      const q = t; const k = f.pkind;
      const bx = f.x0 + (f.x1 - f.x0) * q, by = f.y0 + (f.y1 - f.y0) * q - Math.sin(q * Math.PI) * f.arc;
      const fade = q > 0.9 ? (1 - q) / 0.1 : 1;
      if (f.trail) {
        const pts = 5; for (let i = 1; i <= pts; i++) { const qq = Math.max(0, q - i * 0.035); const tx = f.x0 + (f.x1 - f.x0) * qq, ty = f.y0 + (f.y1 - f.y0) * qq - Math.sin(qq * Math.PI) * f.arc; c.globalAlpha = 0.3 * (1 - i / (pts + 1)) * fade; c.fillStyle = f.color; c.beginPath(); c.arc(tx, ty, f.size * 0.45 * (1 - i / (pts + 1)), 0, 6.28); c.fill(); }
      }
      c.globalAlpha = 0.95 * fade;
      if (k === 'arrow' || k === 'spear') {
        const L = f.size * (k === 'spear' ? 3.0 : 2.3), W = f.size * (k === 'spear' ? 0.4 : 0.42);
        c.save(); c.translate(bx, by); c.rotate(f.ang);
        c.fillStyle = f.color; c.beginPath(); c.moveTo(L * 0.55, 0); c.lineTo(-L * 0.45, -W * 0.6); c.lineTo(-L * 0.25, 0); c.lineTo(-L * 0.45, W * 0.6); c.closePath(); c.fill();
        c.fillStyle = f.color2; c.fillRect(-L * 0.1, -W * 0.22, L * 0.5, W * 0.44);
        c.restore();
      } else if (k === 'leaf') {
        c.save(); c.translate(bx, by); c.rotate(q * 6); c.fillStyle = f.color; c.beginPath(); c.ellipse(0, 0, f.size * 0.6, f.size * 0.3, 0, 0, 6.28); c.fill(); c.restore();
        c.globalAlpha = 0.9 * fade; c.fillStyle = f.color2; c.beginPath(); c.arc(bx, by, f.size * 0.2, 0, 6.28); c.fill();
      } else {
        const rx = f.size * (k === 'drop' ? 0.42 : 0.55), ry = f.size * (k === 'drop' ? 0.7 : 0.55);
        c.fillStyle = f.color; c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, 6.28); c.fill();
        c.fillStyle = f.color2; c.beginPath(); c.ellipse(bx, by, rx * 0.5, ry * 0.5, 0, 0, 6.28); c.fill();
      }
    } else if (f.kind === 'beam2') {
      const k = f.bkind; const len = Math.hypot(f.x1 - f.x0, f.y1 - f.y0) || 1;
      const nx = -(f.y1 - f.y0) / len, ny = (f.x1 - f.x0) / len;
      if (k === 'beam') {
        for (let i = 0; i <= 8; i++) {
          const tt = i / 8; const local = clamp(t * 9 * 1.4 - i, 0, 1); const op = Math.sin(local * Math.PI);
          if (op <= 0.01) continue;
          c.globalAlpha = op * 0.9; c.fillStyle = i % 3 === 0 ? f.color2 : f.color;
          c.beginPath(); c.arc(f.x0 + (f.x1 - f.x0) * tt, f.y0 + (f.y1 - f.y0) * tt, f.width * (i % 3 === 0 ? 0.9 : 0.6), 0, 6.28); c.fill();
        }
      } else if (k === 'zigzag') {
        const op = (t > 0.6 ? Math.max(0, (1 - t) / 0.4) : 1) * (0.75 + 0.25 * Math.sin(t * 40));
        c.globalAlpha = clamp(op, 0, 1); c.strokeStyle = f.color; c.lineWidth = f.width * 1.1; c.lineJoin = 'round';
        c.beginPath(); for (let i = 0; i <= 8; i++) { const tt = i / 8; const off = (i === 0 || i === 8) ? 0 : ((i % 2) ? 0.36 : -0.36) * (10 + 8 * Math.sin(i * 1.7 + t * 18)); const px = f.x0 + (f.x1 - f.x0) * tt + nx * off, py = f.y0 + (f.y1 - f.y0) * tt + ny * off; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); } c.stroke();
        c.globalAlpha = clamp(op * 0.9, 0, 1); c.strokeStyle = f.color2; c.lineWidth = f.width * 0.4; c.stroke();
      } else {
        c.lineCap = 'round';
        for (let i = 1; i <= 10; i++) {
          const tt = i / 10; const local = clamp(t * 1.15 - tt * 0.35, 0, 1); if (local <= 0 || local >= 1) continue;
          const wv = Math.sin(tt * 9 * 5.5 * 0.6 - t * 7) * 0.22 * Math.sin(tt * Math.PI) * 18;
          const px = f.x0 + (f.x1 - f.x0) * tt + nx * wv, py = f.y0 + (f.y1 - f.y0) * tt + ny * wv - Math.abs(Math.sin(tt * 6 - t * 6)) * 8;
          c.globalAlpha = Math.sin(local * Math.PI) * 0.85; c.fillStyle = i % 2 ? f.color2 : f.color; c.beginPath(); c.arc(px, py, f.width * 0.55, 0, 6.28); c.fill();
        }
      }
    } else if (f.kind === 'pillar') {
      const rise = Math.min(1, t / 0.22), e = 1 - Math.pow(1 - rise, 3);
      const fade = t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.45) : 1;
      const h = f.h * (0.35 + 0.65 * rise) * (0.9 + 0.1 * Math.sin(t * 30));
      const w = f.w * (0.8 + 0.25 * Math.sin(t * 22));
      const g = c.createLinearGradient(0, f.y, 0, f.y - h);
      g.addColorStop(0, f.color); g.addColorStop(0.55, f.color); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalAlpha = 0.62 * fade * e; c.fillStyle = g;
      c.beginPath(); c.ellipse(f.x, f.y - h * 0.5, w * 0.9, h * 0.55, 0, 0, 6.28); c.fill();
      const g2 = c.createLinearGradient(0, f.y, 0, f.y - h * 0.86);
      g2.addColorStop(0, f.color2); g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalAlpha = 0.75 * fade * e; c.fillStyle = g2;
      c.beginPath(); c.ellipse(f.x, f.y - h * 0.43, w * 0.42, h * 0.5, 0, 0, 6.28); c.fill();
    } else if (f.kind === 'rune') {
      const inQ = Math.min(1, t / 0.14), outQ = t > 0.72 ? (1 - t) / 0.28 : 1;
      const R = f.r * (1.25 - 0.25 * inQ);
      c.globalAlpha = 0.95 * inQ * outQ;
      c.translate(f.x, f.y); c.scale(1, 0.5); c.rotate(f.spin * t * Math.PI * 2);
      c.strokeStyle = f.color; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R, 0, 6.28); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R * 0.86, 0, 6.28); c.stroke();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); c.lineTo(Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.99); c.stroke(); }
      const poly = (n, r, rot = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n; if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.stroke(); };
      c.lineWidth = 4;
      if (f.glyph === 'hex') { poly(6, R * 0.72); poly(6, R * 0.72, Math.PI / 6); }
      else if (f.glyph === 'star') { poly(5, R * 0.75); }
      else if (f.glyph === 'tri') { poly(3, R * 0.76); poly(3, R * 0.76, Math.PI); }
      else if (f.glyph === 'cross') { c.lineWidth = 6; c.beginPath(); c.moveTo(0, -R * 0.76); c.lineTo(0, R * 0.76); c.moveTo(-R * 0.76, 0); c.lineTo(R * 0.76, 0); c.stroke(); }
      else if (f.glyph === 'eye') { c.beginPath(); c.ellipse(0, 0, R * 0.7, R * 0.4, 0, 0, 6.28); c.stroke(); c.beginPath(); c.arc(0, 0, R * 0.22, 0, 6.28); c.stroke(); }
      else { poly(4, R * 0.64); c.beginPath(); c.arc(0, 0, R * 0.36, 0, 6.28); c.stroke(); }
    } else if (f.kind === 'mote') {
      const p = t;
      let px, py;
      if (f.fall) { px = f.cx + Math.cos(f.a0) * f.rr; py = f.cy - f.hgt * (1 - p); }
      else { const a = f.a0 + f.swirl * p * 1.8; px = f.cx + Math.cos(a) * f.rr * (1 - p * 0.25); py = f.cy - f.hgt * p - 10; }
      c.globalAlpha = Math.sin(p * Math.PI) * 0.95; c.fillStyle = f.color;
      c.beginPath(); c.arc(px, py, f.size, 0, 6.28); c.fill();
    } else if (f.kind === 'rainitem') {
      const q = clamp(f.life / f.fallDur, 0, 1);
      const fall = f.soft ? q : q * q;
      const x = f.x + (f.rkind === 'arrow' ? -14 * (1 - q) : 0);
      const y = f.y - f.startH * (1 - fall) + (f.rkind === 'arrow' ? 8 * (1 - q) : 0) - 12;
      const pre = clamp(f.life / 60, 0, 1);
      c.globalAlpha = f.life <= f.fallDur ? 0.95 * pre : Math.max(0, 1 - (f.life - f.fallDur) / 90) * 0.9;
      c.save(); c.translate(x, y); c.rotate(f.tilt || 0);
      const k = f.rkind; c.strokeStyle = f.color; c.fillStyle = f.color; c.lineWidth = 3; c.lineCap = 'round';
      if (k === 'arrow') { c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 12); c.stroke(); c.fillStyle = f.color2; c.beginPath(); c.moveTo(0, 14); c.lineTo(-4, 6); c.lineTo(4, 6); c.closePath(); c.fill(); }
      else if (k === 'plus') { c.lineWidth = 4; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.moveTo(0, -6); c.lineTo(0, 6); c.stroke(); }
      else if (k === 'star') { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; if (i === 0) c.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); else c.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } c.closePath(); c.fill(); }
      else if (k === 'petal' || k === 'leaf') { c.beginPath(); c.ellipse(0, 0, 7, 4, 0, 0, 6.28); c.fill(); }
      else if (k === 'bubble') { c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 6, 0, 6.28); c.stroke(); }
      else if (k === 'rune') { c.lineWidth = 2; c.strokeRect(-5, -5, 10, 10); c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, 5); c.stroke(); }
      else if (k === 'shard') { c.beginPath(); c.moveTo(0, -10); c.lineTo(3, 0); c.lineTo(0, 10); c.lineTo(-3, 0); c.closePath(); c.fill(); }
      else { c.beginPath(); c.arc(0, 0, 5, 0, 6.28); c.fill(); }
      c.restore();
    } else if (f.kind === 'drainorb') {
      const e = 1 - Math.pow(1 - t, 1.7);
      const cx = (f.x0 + f.x1) / 2 + f.side, cy = (f.y0 + f.y1) / 2 - f.arc;
      const u = 1 - e;
      const px = u * u * f.x0 + 2 * u * e * cx + e * e * f.x1;
      const py = u * u * f.y0 + 2 * u * e * cy + e * e * f.y1;
      c.globalAlpha = t < 0.1 ? t / 0.1 : (t > 0.88 ? (1 - t) / 0.12 : 0.95);
      c.fillStyle = f.color; c.beginPath(); c.arc(px, py, 6.5, 0, 6.28); c.fill();
      c.globalAlpha *= 0.6; c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(px, py, 2.8, 0, 6.28); c.fill();
    } else if (f.kind === 'chevron') {
      const e = 1 - Math.pow(1 - t, 2.2);
      const sc = f.r1 / 63;
      const d = 14 + 62 * e * sc;
      const px = f.x + Math.cos(f.ang) * d, py = f.y + Math.sin(f.ang) * d;
      c.translate(px, py); c.rotate(f.ang);
      c.globalAlpha = 0.9 * (1 - t); c.strokeStyle = f.color; c.lineWidth = 6 * (1 - t * 0.4); c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 22 * (0.7 + 0.8 * e) * sc, -0.75, 0.75); c.stroke();
      if (f.i === 1) { c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 22 * (0.7 + 0.8 * e) * sc * 0.86, -0.65, 0.65); c.stroke(); }
    } else if (f.kind === 'bolt') {
      const op = (t < 0.25 ? 1 : (0.55 + 0.45 * Math.sin(t * 60))) * (1 - t);
      c.globalAlpha = clamp(op, 0, 1) * 0.9; c.strokeStyle = f.color; c.lineWidth = f.w * 1.3; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); f.pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
      c.strokeStyle = f.color2; c.lineWidth = f.w * 0.45; c.stroke();
      c.fillStyle = f.color2; c.globalAlpha = clamp(op, 0, 1) * 0.6; c.beginPath(); c.arc(f.x, f.gy - 8, 16 * (0.7 + 0.6 * Math.min(1, t * 3)), 0, 6.28); c.fill();
    } else if (f.kind === 'blade') {
      const e = 1 - Math.pow(1 - t, 3);
      c.translate(f.x, f.y);
      c.rotate((f.angle || 0) - 0.4 * (1 - e)); c.scale(f.scale * (0.55 + 1.15 * e), f.scale * (0.55 + 1.15 * e));
      c.lineCap = 'round';
      if (f.soft) {
        c.globalAlpha = 0.45 * (1 - t); c.strokeStyle = f.color; c.lineWidth = 24 * (1 - t * 0.4);
        c.beginPath(); c.arc(0, 0, 34, -1.15, 1.15); c.stroke();
      } else {
        c.globalAlpha = 0.92 * (1 - t); c.strokeStyle = f.color; c.lineWidth = 15 * (1 - t * 0.45);
        c.beginPath(); c.arc(0, 0, 32, -1.08, 1.08); c.stroke();
        c.globalAlpha = 0.95 * (1 - t); c.strokeStyle = f.color2; c.lineWidth = 5 * (1 - t * 0.4);
        c.beginPath(); c.arc(0, 0, 32, -0.95, 0.95); c.stroke();
      }
    } else if (f.kind === 'star') {
      let px = f.x, py = f.y;
      if (f.moving === 'wave') {
        const e = 1 - Math.pow(1 - t, 1.6);
        const tq = Math.max(0, e - f.tq * 0.55);
        px = f.x0 + (f.x1 - f.x0) * tq + (Math.random() - 0.5) * 6; py = f.y0 + (f.y1 - f.y0) * tq - Math.sin(tq * Math.PI) * 14 + (Math.random() - 0.5) * 6;
      } else if (f.orbit) {
        const o = f.orbit, a = o.a0 + t * o.speed * 1.8;
        px = o.cx + Math.cos(a) * o.r; py = o.cy + Math.sin(a) * o.r * 0.5 - t * o.rise + 4;
      } else if (f.riseCol) {
        const o = f.riseCol; const ph = (t + (o.ph % 6.28) / 6.28) % 1;
        px = o.cx + Math.sin(ph * 10 + o.ph) * o.sway; py = o.cy - o.h * ph;
      } else if (f.rise) {
        py = f.y - f.rise * t - 8;
      }
      const tw = 0.55 + 0.45 * Math.sin(t * 26 + (f.rot || 0));
      const sc = f.size * (0.55 + 0.55 * tw) * (f.moving === 'wave' ? (1 - t * 0.5) : 1);
      c.globalAlpha = Math.sin(t * Math.PI) * (0.6 + 0.4 * tw);
      c.translate(px, py); c.rotate((f.rot || 0) + t * (f.spin || 1) * 2.4);
      c.fillStyle = f.color;
      const L = sc, W2 = sc * 0.2;
      c.beginPath(); c.moveTo(0, -L); c.quadraticCurveTo(W2, -W2, L, 0); c.quadraticCurveTo(W2, W2, 0, L); c.quadraticCurveTo(-W2, W2, -L, 0); c.quadraticCurveTo(-W2, -W2, 0, -L); c.closePath(); c.fill();
    } else if (f.kind === 'swordwave') {
      const e = 1 - Math.pow(1 - t, 1.6);
      const tq = Math.max(0, e - f.index * 0.09);
      const bx = f.x0 + (f.x1 - f.x0) * tq, by = f.y0 + (f.y1 - f.y0) * tq - Math.sin(tq * Math.PI) * 14 + (1 - f.index) * 4;
      const sc = f.size * (1.35 - f.index * 0.28) * (0.6 + 0.6 * Math.sin(Math.min(1, t * 1.4) * Math.PI));
      c.translate(bx, by); c.rotate(f.ang + 0.75 + (f.index - 1) * 0.15); c.scale(sc / 42, sc / 42);
      c.lineCap = 'round';
      c.globalAlpha = (f.mode === 'soft' ? 0.4 : 0.9) * Math.sin(Math.min(1, t * 1.08) * Math.PI);
      c.strokeStyle = f.color; c.lineWidth = f.mode === 'soft' ? 26 : 16;
      c.beginPath(); c.arc(0, 0, 30, -1.15, 1.15); c.stroke();
      if (f.mode === 'main') { c.globalAlpha *= 0.95; c.strokeStyle = '#FFFFFF'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 30, -1.0, 1.0); c.stroke(); }
    } else if (f.kind === 'fireball') {
      const e = 1 - Math.pow(1 - Math.min(1, t * 1.6), 2.2);
      const rr = f.r * (0.35 + 1.1 * e);
      const a = 1 - t;
      const fy = f.y - rr * 0.35 * e;
      const rg = c.createRadialGradient(f.x, fy, rr * 0.05, f.x, fy, rr * 1.5);
      rg.addColorStop(0, `rgba(255,255,255,${0.98 * a})`); rg.addColorStop(0.3, `rgba(255,236,160,${0.9 * a})`); rg.addColorStop(0.68, `rgba(255,140,40,${0.75 * a})`); rg.addColorStop(1, 'rgba(200,50,10,0)');
      c.globalAlpha = 1; c.fillStyle = rg;
      c.beginPath(); c.arc(f.x, fy, rr * 1.35, 0, 6.28); c.fill();
    } else if (f.kind === 'shard') {
      const rise = Math.min(1, t / 0.22), e = 1 - Math.pow(1 - rise, 3);
      const out = t > 0.62 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 1;
      const h = f.h * (0.2 + 0.8 * e); const w = f.w * (0.9 + 0.1 * e);
      c.translate(f.x, f.y); c.rotate(f.tilt || 0); c.globalAlpha = Math.min(1, t / 0.08) * out;
      const g = c.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(0.45, f.color); g.addColorStop(1, 'rgba(110,190,255,0.55)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, -h); c.lineTo(w, -h * 0.38); c.lineTo(w * 0.5, 0); c.lineTo(-w * 0.5, 0); c.lineTo(-w, -h * 0.38); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(0, -h); c.lineTo(0, 0); c.stroke();
    } else if (f.kind === 'frostDisc') {
      const inQ = Math.min(1, t / 0.2), outQ = t > 0.66 ? (1 - t) / 0.34 : 1;
      const rr = f.r * (0.75 + 0.45 * inQ);
      c.translate(f.x, f.y); c.scale(1, 0.5); c.rotate(t * 0.8);
      c.globalAlpha = 0.9 * inQ * outQ;
      const rg = c.createRadialGradient(0, 0, 2, 0, 0, rr);
      rg.addColorStop(0, 'rgba(240,253,255,0.85)'); rg.addColorStop(0.55, 'rgba(160,225,255,0.5)'); rg.addColorStop(1, 'rgba(120,200,255,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(0, 0, rr, 0, 6.28); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(rr * 0.14, 0); c.lineTo(rr * 0.95, 0); c.stroke(); for (const d of [0.38, 0.62, 0.82]) { c.beginPath(); c.moveTo(rr * d, 0); c.lineTo(rr * d + 8, -6); c.moveTo(rr * d, 0); c.lineTo(rr * d + 8, 6); c.stroke(); } c.restore(); }
      c.beginPath(); c.arc(0, 0, rr * 0.95, 0, 6.28); c.lineWidth = 3; c.stroke();
    } else if (f.kind === 'mist') {
      const e = 1 - Math.pow(1 - t, 1.8);
      const rr = f.size * (0.7 + 0.9 * e);
      const px = f.x + f.dx * e, py = f.y + f.dy * e;
      c.globalAlpha = Math.sin(t * Math.PI) * f.alpha;
      const rg = c.createRadialGradient(px, py, 1, px, py, rr);
      rg.addColorStop(0, f.color); rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(px, py, rr, 0, 6.28); c.fill();
    } else if (f.kind === 'glowdisc') {
      const e = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      const rr = f.r * (0.8 + 0.35 * e);
      c.save(); c.translate(f.x, f.y); c.scale(1, 0.5);
      const rg = c.createRadialGradient(0, 0, 1, 0, 0, rr);
      rg.addColorStop(0, f.color); rg.addColorStop(0.55, f.color); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = f.alpha * e * 0.75; c.fillStyle = rg; c.beginPath(); c.arc(0, 0, rr, 0, 6.28); c.fill(); c.restore();
    } else if (f.kind === 'scorch') {
      const inQ = Math.min(1, t / 0.12), outQ = t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.45) : 1;
      const rr = f.r * (1.1 + 0.2 * (1 - Math.pow(1 - t, 2)));
      c.globalAlpha = 0.9 * inQ * outQ;
      c.save(); c.translate(f.x, f.y); c.scale(1, 0.52);
      const rg = c.createRadialGradient(0, 0, 2, 0, 0, rr);
      rg.addColorStop(0, 'rgba(14,8,4,0.86)'); rg.addColorStop(0.55, 'rgba(34,18,8,0.62)'); rg.addColorStop(0.82, 'rgba(200,80,20,0.45)'); rg.addColorStop(1, 'rgba(80,30,10,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(0, 0, rr, 0, 6.28); c.fill(); c.restore();
    } else if (f.kind === 'lightning') {
      const op = clamp((t < 0.2 ? 1 : (0.72 + 0.28 * Math.sin(t * 60))) * (1 - Math.pow(t, 2.2)), 0, 1);
      if (!f.crack) { f.crack = f.pts.map(() => ({ x: 0, y: 0 })); f.crackAt = performance.now(); }
      if (performance.now() - f.crackAt > 55) { f.crack = f.pts.map((p, i) => i === 0 || i === f.pts.length - 1 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 8 }); f.crackAt = performance.now(); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); f.pts.forEach((p, i) => { const q = f.crack[i]; if (i === 0) c.moveTo(p.x + q.x, p.y + q.y); else c.lineTo(p.x + q.x, p.y + q.y); });
      // v0.2.9: canvas shadowBlur 는 소프트웨어 렌더링에서 매우 느리므로 다중 스트로크(넓은 외광→색→백색 코어)로 대체
      c.globalAlpha = op * 0.28; c.strokeStyle = f.color; c.lineWidth = f.w * 3.2; c.stroke();
      c.globalAlpha = op * 0.55; c.lineWidth = f.w * 1.9; c.stroke();
      c.globalAlpha = op; c.strokeStyle = f.color; c.lineWidth = f.w * 1.0; c.stroke();
      c.strokeStyle = f.color2; c.lineWidth = f.w * 0.4; c.stroke();
      c.globalAlpha = op * 0.55; c.fillStyle = f.color2;
      const ex = f.pts[f.pts.length - 1].x, ey = (f.gy || f.pts[f.pts.length - 1].y) - 4;
      c.beginPath(); c.ellipse(ex, ey, 20 * (0.7 + 0.7 * Math.min(1, t * 3)), 10 * (0.7 + 0.7 * Math.min(1, t * 3)), 0, 0, 6.28); c.fill();
    } else if (f.kind === 'ember') {
      const q = t;
      const px = f.x + f.drift * q + Math.sin(q * 9 + f.x) * 5, py = f.y - f.height * q;
      const tw = 0.5 + 0.5 * Math.sin(q * 34 + f.x);
      c.globalAlpha = Math.sin(q * Math.PI) * (0.55 + 0.45 * tw);
      const rr = f.size * (1 - q * 0.5) * (0.7 + 0.5 * tw);
      const rg = c.createRadialGradient(px, py, 0, px, py, rr * 2.2);
      rg.addColorStop(0, '#FFF3C4'); rg.addColorStop(0.4, f.color); rg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(px, py, rr * 2.2, 0, 6.28); c.fill();
    } else if (f.kind === 'leaf') {
      const a = f.a0 + f.swirl * t * 1.8;
      const px = f.cx + Math.cos(a) * f.rr * (1 - t * 0.25), py = f.cy + Math.sin(a) * f.rr * 0.5 * (1 - t * 0.25) - f.hgt * t;
      c.globalAlpha = Math.sin(t * Math.PI) * 0.9;
      c.save(); c.translate(px, py); c.rotate(a + t * 5);
      c.fillStyle = f.color; c.beginPath(); c.ellipse(0, 0, f.size, f.size * 0.48, 0, 0, 6.28); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-f.size, 0); c.lineTo(f.size, 0); c.stroke();
      c.restore();
    }
    c.restore();
  }

  _disposeWorld() {
    this.stage = null; this.units.clear(); this.fx = []; this.overlays = { move: [], attack: [], heal: [], area: [], telegraph: [], threat: [] };
    this.hover = null; this.path = []; this.cursor = null;
    this.layer = null; this.ambient = []; this.waterTiles = []; this.fireTiles = []; this.lamps = []; this.flags = [];
  }
  dispose() { this.stop(); }
  resize() { /* canvas 1280×720 고정 */ }
}
