// HD-2D / 2.5D 전장 렌더러 — Three.js WebGL2 아이소메트릭(정투영) 레이어
import * as THREE from '../../vendor/three.module.min.js';
import { assetUrl, lerp, tween, easeOut, easeInOut, clamp, ELEMENTS, sleep } from '../util.js';
import DATA from '../data_bundle.js';
import { CHAR_TERRAIN } from '../pathfind.js';

export const STEP = 0.46;
export const BASE_H = 0.34;

const TEX_FOR = {
  grass: 'assets/tex/tex_grass.webp', dirt: 'assets/tex/tex_dirt.webp', wheat: 'assets/tex/tex_wheat.webp',
  forest: 'assets/tex/tex_grass_dark.webp', stairs: 'assets/tex/tex_stone.webp', stone: 'assets/tex/tex_stone.webp',
  water: 'assets/tex/tex_water.webp', bridge: 'assets/tex/tex_bridge.webp', wall: 'assets/tex/tex_stone.webp',
  rock: 'assets/tex/tex_grass.webp', fire: 'assets/tex/tex_dirt.webp',
  float: 'assets/tex/tex_stone.webp', updraft: 'assets/tex/tex_water.webp', seal_pedestal: 'assets/tex/tex_stone.webp',
  dusk_veil: 'assets/tex/tex_dirt.webp', ice: 'assets/tex/tex_water.webp'
};
const SIDE_TEX_FOR = {
  stone: 'assets/tex/tex_stonewall.webp', stairs: 'assets/tex/tex_stonewall.webp', wall: 'assets/tex/tex_stonewall.webp',
  bridge: 'assets/tex/tex_grass.webp', float: 'assets/tex/tex_cliff_side.webp', seal_pedestal: 'assets/tex/tex_stonewall.webp',
  ice: 'assets/tex/tex_cliff_side.webp'
};
const isFlyUnit = (u) => !!u && (u.moveType === 'flying' || u.flyingTurns > 0 || (Array.isArray(u.statuses) && u.statuses.some(s => s.type === 'fly' && s.turns > 0)));
const PROP_MAP = { house: 'prop_house', warehouse: 'prop_warehouse', tree: 'prop_tree', tree2: 'prop_tree2', cart: 'prop_cart', bush: 'prop_bush', rock: 'prop_rock' };
const PROP_HEIGHT = { prop_tree: 1.78, prop_tree2: 2.3, prop_house: 1.85, prop_warehouse: 2.1, prop_cart: 0.95, prop_bush: 0.46, prop_rock: 0.78 };
const PROP_SHADOW = { prop_tree: 1.1, prop_tree2: 0.9, prop_house: 1.5, prop_warehouse: 1.7, prop_cart: 0.8, prop_bush: 0.45, prop_rock: 0.65 };

const HILITE_COLORS = {
  move: [74, 168, 255], attack: [255, 107, 74], heal: [64, 220, 130], area: [255, 190, 70],
  telegraph: [255, 205, 60], threat: [176, 124, 255], path: [255, 212, 92], hover: [255, 246, 224]
};

function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export class BattleScene {
  constructor(canvas) {
    this.canvas = canvas;
    // WebGL2/1 컨텍스트 확인 — 실패하면 예외를 던져 BattleUI가 Canvas2D 폴백으로 전환한다
    let testGl = null;
    try {
      testGl = canvas.getContext('webgl2', { antialias: true, alpha: true }) || canvas.getContext('webgl', { antialias: true, alpha: true });
    } catch (e) { testGl = null; }
    if (!testGl) throw new Error('WebGL을 사용할 수 없습니다');
    this.renderer = new THREE.WebGLRenderer({ canvas, context: testGl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    // v0.2.4: 투명(alpha) 캔버스는 매 프레임 완전 투명으로 명시적 클리어 — WebView 합성 잔상 방지
    this.renderer.autoClear = true;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(1280, 720, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
    this.dir = new THREE.Vector3(1, 1, 1).normalize();
    this.right = new THREE.Vector3(1, 0, -1).normalize();
    this.upCam = new THREE.Vector3().crossVectors(this.right, this.dir.clone().negate()).normalize();
    this.camTarget = new THREE.Vector3();
    this.camBase = new THREE.Vector3();
    this.clock = new THREE.Clock();
    this.loader = new THREE.TextureLoader();
    this.textures = {};
    this.mats = {};
    this.tileMeshes = [];
    this.tileTops = [];
    this.unitSprites = new Map();
    this.propSprites = [];
    this.particles = [];
    this.effects = [];
    this.overlays = {};
    this.overlayPool = [];
    this.pathDots = [];
    this.hoverMesh = null;
    this.cursorSprite = null;
    this.fireTiles = [];
    this.shakeAmp = 0; this.shakeUntil = 0; this.shakeSeed = 0;
    this.hitstopUntil = 0;      // v2.7: 스킬 명중 순간 짧은 히트스톱(프레임 정지)
    this._runeTexCache = {};
    this.shadowTex = makeCanvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      gr.addColorStop(0, 'rgba(10,14,26,0.62)'); gr.addColorStop(0.55, 'rgba(10,14,26,0.36)'); gr.addColorStop(1, 'rgba(10,14,26,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    this.glowTex = makeCanvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    this.ringTex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 86, 0, Math.PI * 2); g.stroke();
    });
    this.slashTex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(255,255,255,1)'; g.lineCap = 'round';
      g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 86, -1.15, 0.25); g.stroke();
      g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(128, 128, 58, -1.0, 0.1); g.stroke();
    });
    // v0.2.9: 강화 VFX용 텍스처 — 검기(초승달)·얼음 결정·별 반짝임·서리·스코치·나뭇잎
    this.bladeTex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.translate(128, 128);
      const band = (r0, r1, a0, a1, alpha) => {
        g.beginPath();
        g.arc(0, 0, r1, a0, a1, false);
        g.arc(0, 0, r0, a1, a0, true);
        g.closePath();
        g.fillStyle = `rgba(255,255,255,${alpha})`; g.fill();
      };
      band(74, 118, -1.18, 1.18, 0.55);
      band(82, 112, -1.10, 1.10, 0.9);
      band(92, 104, -1.0, 1.0, 1);
      // 끝단을 뾰족하게 깎는 보정: 양끝 삼각 테이퍼
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.moveTo(Math.cos(-1.18) * 118, Math.sin(-1.18) * 118); g.lineTo(Math.cos(-1.18) * 70, Math.sin(-1.18) * 70); g.lineTo(Math.cos(-0.93) * 118, Math.sin(-0.93) * 118); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(Math.cos(1.18) * 118, Math.sin(1.18) * 118); g.lineTo(Math.cos(1.18) * 70, Math.sin(1.18) * 70); g.lineTo(Math.cos(0.93) * 118, Math.sin(0.93) * 118); g.closePath(); g.fill();
    });
    this.shardTex = makeCanvasTex(128, 256, (g) => {
      g.clearRect(0, 0, 128, 256);
      g.beginPath(); g.moveTo(64, 6); g.lineTo(104, 92); g.lineTo(78, 250); g.lineTo(50, 250); g.lineTo(24, 92); g.closePath();
      const lg = g.createLinearGradient(0, 0, 128, 256);
      lg.addColorStop(0, 'rgba(255,255,255,0.98)'); lg.addColorStop(0.45, 'rgba(220,246,255,0.9)'); lg.addColorStop(1, 'rgba(140,206,255,0.55)');
      g.fillStyle = lg; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(64, 6); g.lineTo(64, 250); g.stroke();
      g.beginPath(); g.moveTo(64, 92); g.lineTo(104, 92); g.moveTo(64, 92); g.lineTo(24, 92); g.stroke();
    });
    this.starTex = makeCanvasTex(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128); g.translate(64, 64);
      const ray = (len, w, rot, a) => {
        g.save(); g.rotate(rot); g.fillStyle = `rgba(255,255,255,${a})`;
        g.beginPath(); g.moveTo(0, -len); g.quadraticCurveTo(w, -w, len, 0); g.quadraticCurveTo(w, w, 0, len); g.quadraticCurveTo(-w, w, -len, 0); g.quadraticCurveTo(-w, -w, 0, -len); g.closePath(); g.fill(); g.restore();
      };
      ray(60, 9, 0, 0.95); ray(42, 7, Math.PI / 4, 0.6); ray(24, 4, Math.PI / 8, 0.45);
    });
    this.frostTex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.translate(128, 128);
      const rg = g.createRadialGradient(0, 0, 8, 0, 0, 120);
      rg.addColorStop(0, 'rgba(235,252,255,0.82)'); rg.addColorStop(0.55, 'rgba(160,225,255,0.5)'); rg.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 120, 0, 6.28); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + 0.26;
        g.save(); g.rotate(a);
        g.beginPath(); g.moveTo(16, 0); g.lineTo(108, 0); g.stroke();
        for (const d of [42, 70, 92]) { g.beginPath(); g.moveTo(d, 0); g.lineTo(d + 16, -12); g.moveTo(d, 0); g.lineTo(d + 16, 12); g.stroke(); }
        g.restore();
      }
      g.beginPath(); g.arc(0, 0, 112, 0, 6.28); g.lineWidth = 4; g.stroke();
      g.beginPath(); g.arc(0, 0, 92, 0, 6.28); g.lineWidth = 2; g.stroke();
    });
    this.scorchTex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.translate(128, 128);
      const rg = g.createRadialGradient(0, 0, 8, 0, 0, 110);
      rg.addColorStop(0, 'rgba(14,8,4,0.86)'); rg.addColorStop(0.55, 'rgba(34,18,8,0.66)'); rg.addColorStop(0.82, 'rgba(150,60,18,0.42)'); rg.addColorStop(1, 'rgba(80,30,10,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 110, 0, 6.28); g.fill();
      g.strokeStyle = 'rgba(255,140,50,0.6)'; g.lineWidth = 3;
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.3; const r0 = 52 + (i % 3) * 8; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a + 0.2) * (r0 + 26), Math.sin(a + 0.2) * (r0 + 26)); g.stroke(); }
    });
    this.leafTex = makeCanvasTex(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128); g.translate(64, 64); g.rotate(-0.6);
      g.beginPath(); g.moveTo(-52, 0); g.quadraticCurveTo(-8, -34, 52, 0); g.quadraticCurveTo(-8, 34, -52, 0); g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
      g.strokeStyle = 'rgba(220,255,210,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-46, 0); g.lineTo(44, 0); g.stroke();
    });
    this.cursorTex = makeCanvasTex(128, 160, (g) => {
      // 떠 있는 황금 검 커서
      g.clearRect(0, 0, 128, 160);
      g.save(); g.translate(64, 80); g.rotate(-0.5);
      const grad = g.createLinearGradient(-8, 0, 8, 0);
      grad.addColorStop(0, '#FFF1B8'); grad.addColorStop(0.5, '#FFD45C'); grad.addColorStop(1, '#C98A1F');
      g.fillStyle = grad; g.strokeStyle = '#5A3A10'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, -64); g.lineTo(11, -34); g.lineTo(8, 30); g.lineTo(-8, 30); g.lineTo(-11, -34); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#C98A1F'; g.fillRect(-22, 30, 44, 10); g.strokeRect(-22, 30, 44, 10);
      g.fillStyle = '#8C5E1A'; g.fillRect(-5, 40, 10, 26); g.strokeRect(-5, 40, 10, 26);
      g.fillStyle = '#FFD45C'; g.beginPath(); g.arc(0, 70, 9, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    });
    this._highlightTexCache = {};
    this._tempV = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.running = false;
    this.unitAnims = new Map();
    this.time = 0;
    this.fxQuality = 1;
    // v0.2.9: 맵 회전(0/1/2/3 = 0°·90°·180°·270° 시계 방향) · prefers-reduced-motion · 이펙트 상한
    this.rot = 0; this.rotAngle = 0; this._rotTween = null; this.world = null;
    this._reducedMotion = false;
    try { this._reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { this._reducedMotion = false; }
    this.maxEffects = 640;
    // v2.1: 맵 줌/팬 (논리 1280×720 화면 기준 픽셀 단위)
    this.zoom = 1; this.panX = 0; this.panY = 0;
    this.minZoom = 0.7; this.maxZoom = 1.8;
    this.boardTarget = new THREE.Vector3();
    this.tileDecals = [];
    this._loop = this._loop.bind(this);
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
    if (!this.pxPerUnit) return;
    const b = this.viewToBase(fx, fy);
    this.zoom = clamp(z, this.minZoom, this.maxZoom);
    this.panX = fx - 640 - (b.x - 640) * this.zoom;
    this.panY = fy - 360 - (b.y - 360) * this.zoom;
    this._clampPan();
    this._applyView();
  }
  panBy(dx, dy) {
    if (!this.pxPerUnit) return;
    this.panX += dx; this.panY += dy;
    this._clampPan();
    this._applyView();
  }
  resetZoom() {
    this.zoom = 1; this.panX = 0; this.panY = 0;
    this._applyView();
  }
  _applyView() {
    if (!this.pxPerUnit || !this.camera) return;
    const p = this.pxPerUnit, z = this.zoom || 1;
    const target = this._viewTarget || (this._viewTarget = new THREE.Vector3());
    target.copy(this.boardTarget)
      .addScaledVector(this.right, -this.panX / (p * z))
      .addScaledVector(this.upCam, this.panY / (p * z));
    this.camTarget.copy(target);
    this.camBase.copy(target).addScaledVector(this.dir, 34);
    this.camera.left = -640 / (p * z); this.camera.right = 640 / (p * z);
    this.camera.top = 360 / (p * z); this.camera.bottom = -360 / (p * z);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
  }

  loadTex(path) {
    if (this.textures[path]) return Promise.resolve(this.textures[path]);
    return new Promise((resolve) => {
      this.loader.load(assetUrl(path), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = this.renderer.capabilities.getMaxAnisotropy ? this.renderer.capabilities.getMaxAnisotropy() : 4;
        t.needsUpdate = true;
        this.textures[path] = t; resolve(t);
      }, undefined, () => { this.textures[path] = null; resolve(null); });
    });
  }

  async load(stage) {
    const paths = new Set();
    for (const k of Object.keys(TEX_FOR)) paths.add(TEX_FOR[k]);
    for (const k of Object.keys(SIDE_TEX_FOR)) paths.add(SIDE_TEX_FOR[k]);
    paths.add('assets/tex/tex_cliff_side.webp');
    paths.add('assets/props/prop_chest_closed.webp'); paths.add('assets/props/prop_chest_open.webp');
    for (const id in DATA.enemies) { const e = DATA.enemies[id]; if (e.sprite) paths.add(`assets/units/${e.sprite}.webp`); }
    for (const id in DATA.classes.characters) { const c = DATA.classes.characters[id]; if (c.sprite) paths.add(`assets/units/${c.sprite}.webp`); }
    for (const p of (stage.props || [])) paths.add(`assets/props/${PROP_MAP[p.type] || 'prop_tree'}.webp`);
    for (const p of (stage.deco || [])) paths.add(`assets/props/${PROP_MAP[p.type] || 'prop_bush'}.webp`);
    await Promise.all(Array.from(paths).map(p => this.loadTex(p)));
  }

  // ---------- 월드 구축 ----------
  buildWorld(stage) {
    this.stage = stage;
    this._disposeWorld();
    const scene = this.scene;
    // v0.2.9: 맵 회전용 월드 그룹 — 타일·소품·유닛·오버레이·이펙트를 모두 이 그룹 아래 두고 지도 중심으로 회전시킨다.
    this.world = new THREE.Group();
    this.world.name = 'vellanor-world';
    scene.add(this.world);
    // 조명: 따뜻한 태양 방향광 + 하늘/땅 반구광
    this.hemi = new THREE.HemisphereLight(0xFFF6DC, 0x56704A, 1.0);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xFFE7B4, 1.85);
    this.sun = sun;
    const cx = stage.mapW / 2, cz = stage.mapH / 2;
    sun.position.set(cx - 7.5, 13, cz - 6.5);
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = Math.max(stage.mapW, stage.mapH) * 0.82 + 2.5;
    sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
    sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 42;
    sun.shadow.bias = -0.0009;
    sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target);

    // 지면(외부 초원)
    const gTex = this.textures['assets/tex/tex_grass.webp'];
    if (gTex) {
      const gt = gTex.clone(); gt.needsUpdate = true;
      gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(26, 26);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), new THREE.MeshLambertMaterial({ map: gt, color: 0xD3E3B9 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.36, cz);
      ground.receiveShadow = true;
      this.world.add(ground); this.ground = ground;
    }

    // 타일 재질 캐시 (지형별 3가지 미세 색 변주)
    const mats = {};
    const getMat = (terrId, kind, variant = 0) => {
      const key = terrId + '_' + kind + '_' + variant;
      if (mats[key]) return mats[key];
      let m;
      if (kind === 'top') {
        const tex = this.textures[TEX_FOR[terrId]];
        let color = 0xffffff;
        if (terrId === 'forest') color = 0xDCEAC6;
        if (terrId === 'stone' || terrId === 'stairs') color = 0xFFF5E2;
        if (terrId === 'wall') color = 0xE8DCC4;
        if (terrId === 'fire') color = 0xD8B8A4;
        if (terrId === 'float') color = 0xEDE8FA;
        if (terrId === 'dusk_veil') color = 0xB9A0D8;
        if (terrId === 'seal_pedestal') color = 0xFFE9A8;
        if (terrId === 'ice' || terrId === 'updraft') {
          const wt = tex.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
          m = new THREE.MeshLambertMaterial({ map: wt, transparent: true, opacity: terrId === 'ice' ? 0.95 : 0.8, color: terrId === 'ice' ? 0xD8F2FF : 0xC8ECFF, emissive: terrId === 'ice' ? 0x4A8FB8 : 0x2A7FA8, emissiveIntensity: 0.4 });
        } else if (terrId === 'water') {
          const wt = tex.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
          m = new THREE.MeshLambertMaterial({ map: wt, transparent: true, opacity: 0.92, color: 0xE6F6FF, emissive: 0x2A6FA8, emissiveIntensity: 0.5 });
          this.waterMat = m;
        } else {
          const tint = [0xffffff, 0xF3F7E6, 0xE9F1D8][variant] || 0xffffff;
          m = new THREE.MeshLambertMaterial({ map: tex, color: new THREE.Color(color).multiply(new THREE.Color(tint)) });
        }
      } else {
        const sidePath = SIDE_TEX_FOR[terrId] || 'assets/tex/tex_cliff_side.webp';
        const tex = this.textures[sidePath];
        let color = 0xffffff;
        if (terrId === 'forest') color = 0xCDDCB8;
        if (terrId === 'rock') color = 0xC9D2B8;
        m = new THREE.MeshLambertMaterial({ map: tex, color, side: THREE.DoubleSide });
      }
      mats[key] = m;
      return m;
    };
    this.mats = mats;

    const gridPositions = [];
    const W = stage.mapW, H = stage.mapH;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const terrId = CHAR_TERRAIN[stage.ground[y][x]] || 'grass';
        const terr = DATA.terrain[terrId] || DATA.terrain.grass;
        const elev = Number(stage.elev[y][x]) || 0;
        const isWater = terrId === 'water';
        const topY = elev * STEP - (isWater ? 0.1 : 0);
        const h = topY + BASE_H;
        const geo = new THREE.BoxGeometry(1, h, 1);
        const uv = geo.attributes.uv;
        const ox = ((x * 37 + y * 19) % 10) / 10 * 0.7;
        const oy = ((x * 17 + y * 41) % 10) / 10 * 0.7;
        for (let i = 0; i < 24; i++) {
          const u = uv.getX(i), v = uv.getY(i);
          if (i >= 8 && i < 12) {
            // top face: 랜덤 구역 크롭
            uv.setXY(i, u * 0.66 + ox, v * 0.66 + oy);
          } else if (i >= 12 && i < 16) {
            // bottom
          } else {
            // side face: 위쪽 고정(풀 이끼가 위에) + 높이에 비례해 늘림
            const k = h / 1.38;
            uv.setXY(i, u, 1 - (1 - v) * k);
          }
        }
        const sideMat = getMat(terrId, 'side');
        const topMat = getMat(terrId, 'top', (x * 3 + y * 5) % 3);
        const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
        mesh.position.set(x + 0.5, topY - h / 2, y + 0.5);
        mesh.castShadow = !isWater; mesh.receiveShadow = true;
        mesh.userData.tile = [x, y];
        this.world.add(mesh);
        this.tileMeshes.push(mesh);

        // 안개/그림자용 타일 상면 기준점 기록
        this.tileTops[y * W + x] = topY;

        // 그리드 라인 (+ 고저차 절벽 모서리 수직선으로 단차 강조)
        const y2 = topY + 0.012;
        const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
        for (let e = 0; e < 4; e++) {
          const a = c[e], b = c[(e + 1) % 4];
          gridPositions.push(a[0], y2, a[1], b[0], y2, b[1]);
          // 이웃 타일이 더 낮으면 그 차이만큼 수직 모서리 라인
          const dx = e === 1 ? 1 : (e === 3 ? -1 : 0);
          const dy = e === 0 ? -1 : (e === 2 ? 1 : 0);
          const nTileX = x + dx, nTileY = y + dy;
          const inb = nTileX >= 0 && nTileY >= 0 && nTileX < W && nTileY < H;
          const nElev = inb ? (Number(stage.elev[nTileY][nTileX]) || 0) : -1;
          if (nElev < elev) {
            gridPositions.push(a[0], topY + 0.012, a[1], a[0], Math.max(-BASE_H, nElev * STEP) + 0.012, a[1]);
          }
        }

        // 불타는 터 / 물 타일 기록
        if (terrId === 'fire') this.fireTiles.push({ x, y, topY: elev * STEP });
        // 계단: 단 차오르는 박스 추가
        if (terrId === 'stairs') this._addStairs(x, y, elev, topY);
      }
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3));
    this.gridLines = new THREE.LineSegments(gGeo, new THREE.LineBasicMaterial({ color: 0x1E3058, transparent: true, opacity: 0.22, depthWrite: false }));
    this.world.add(this.gridLines);

    // 수면 흐름 애니메이션: 물 타일 중 랜덤 uv 오프셋은 공유 재질이므로 텍스처 offset 사용
    if (this.waterMat && this.waterMat.map) {
      this.waterMat.map.wrapS = this.waterMat.map.wrapT = THREE.RepeatWrapping;
      this.waterMat.map.repeat.set(3.2, 3.2);
    }

    // 소품(나무·민가·창고·수레·바위) + 타일 바닥 디테일(들꽃·풀포기·조약돌)·바깥 풍경
    for (const p of (stage.props || [])) this._addProp(p.x, p.y, p.type);
    for (const p of (stage.deco || [])) this._addProp(p.x, p.y, p.type, true);
    this._addTileDecals(stage);
    // v0.3.0: 보물상자 스프라이트
    this._buildChests(stage);
    // 전장 바깥 풍경(숲·바위·풀숲) — 보드 주변을 채워 입체감을 높임
    this._addScenery(stage);

    // 불타는 창고 연출용 불꽃 위치 기반 점광
    if (this.fireTiles.length) {
      let fx = 0, fz = 0;
      for (const f of this.fireTiles) { fx += f.x + 0.5; fz += f.y + 0.5; }
      fx /= this.fireTiles.length; fz /= this.fireTiles.length;
      this.fireLight = new THREE.PointLight(0xFF8A3C, 2.2, 7.5, 1.6);
      this.fireLight.position.set(fx, 1.4, fz);
      this.world.add(this.fireLight);
    }

    // 하이라이트 재질/풀
    this.planeGeo = new THREE.PlaneGeometry(0.94, 0.94);
    this._initOverlays();
    this.hoverMesh = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({
      map: this._highlightTex('hover'), transparent: true, depthWrite: false, opacity: 0.9
    }));
    this.hoverMesh.rotation.x = -Math.PI / 2; this.hoverMesh.visible = false; this.hoverMesh.renderOrder = 8;
    this.world.add(this.hoverMesh);

    this.cursorSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.cursorTex, transparent: true, depthTest: false }));
    this.cursorSprite.scale.set(0.78, 0.98, 1); this.cursorSprite.visible = false; this.cursorSprite.renderOrder = 40;
    this.world.add(this.cursorSprite);

    this._fitCamera(stage);
    this._applyRotationTransform(this._rotAngleFor(this.rot || 0));
    this._refreshDepthOrder();
    // 부유 먼지/꽃잎
    this._initMotes();
  }

  // 지형 테마(대기 파티클 색·종류)
  _stageTheme(stage) {
    let fire = 0, forest = 0;
    for (let y = 0; y < stage.mapH; y++) for (let x = 0; x < stage.mapW; x++) {
      const c = stage.ground[y][x];
      if (c === 'F') fire++; else if (c === 'f') forest++;
    }
    if (fire >= 3) return 'fire';
    if (forest >= Math.max(8, stage.mapW * stage.mapH * 0.14)) return 'forest';
    return 'meadow';
  }

  // 타일 바닥 디테일 데칼 — 들꽃·풀포기·조약돌을 캔버스 텍스처로 만들어 가볍게 깔아 단조로움을 덜어낸다
  _addTileDecals(stage) {
    const makeDecal = (draw) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const g = c.getContext('2d'); draw(g);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0.95 });
    };
    const tuftMat = makeDecal((g) => {
      g.strokeStyle = '#4E8C3C'; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(32 + (i - 2) * 3, 54); g.quadraticCurveTo(32 + (i - 2) * 6, 40, 32 + (i - 2) * 9, 26 + (i % 3) * 5); g.stroke(); }
      g.strokeStyle = '#A8DC7C'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 52); g.lineTo(28, 30); g.stroke();
    });
    const flowerMat = makeDecal((g) => {
      const cols = ['#FFFFFF', '#FFF0A0', '#FFB3D1', '#A8D8FF', '#F0B8FF'];
      g.strokeStyle = '#4E8C3C'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const x = 16 + i * 11, y = 46 - (i % 2) * 8;
        g.beginPath(); g.moveTo(x, 54); g.lineTo(x, y); g.stroke();
        g.fillStyle = cols[i % cols.length];
        for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.4; g.beginPath(); g.arc(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 3, 0, 6.28); g.fill(); }
        g.fillStyle = '#FFC83C'; g.beginPath(); g.arc(x, y, 2.2, 0, 6.28); g.fill();
      }
    });
    const pebbleMat = makeDecal((g) => {
      g.fillStyle = 'rgba(120,114,102,0.9)'; g.beginPath(); g.ellipse(26, 38, 9, 6, 0.2, 0, 6.28); g.fill();
      g.beginPath(); g.ellipse(40, 42, 6, 4, -0.2, 0, 6.28); g.fill();
      g.fillStyle = 'rgba(210,206,192,0.9)'; g.beginPath(); g.ellipse(24, 36, 4.6, 2.8, 0.2, 0, 6.28); g.fill();
    });
    const rockMat = makeDecal((g) => {
      g.fillStyle = 'rgba(30,30,24,0.35)'; g.beginPath(); g.ellipse(34, 46, 16, 6, 0, 0, 6.28); g.fill();
      g.fillStyle = '#8B8F86'; g.beginPath(); g.moveTo(18, 42); g.lineTo(24, 24); g.lineTo(38, 18); g.lineTo(50, 30); g.lineTo(46, 44); g.closePath(); g.fill();
      g.fillStyle = '#B9BDB2'; g.beginPath(); g.moveTo(26, 25); g.lineTo(38, 20); g.lineTo(43, 31); g.lineTo(30, 34); g.closePath(); g.fill();
    });
    const mats = [tuftMat, flowerMat, pebbleMat, rockMat];
    const geo = new THREE.PlaneGeometry(0.62, 0.62);
    const W = stage.mapW, H = stage.mapH;
    let seed = 4321;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const propSet = new Set((stage.props || []).map(p => p.x + ',' + p.y));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const terrId = CHAR_TERRAIN[stage.ground[y][x]] || 'grass';
      if (!['grass', 'forest', 'dirt', 'stone', 'stairs'].includes(terrId)) continue;
      if (propSet.has(x + ',' + y)) continue;
      const r = rnd();
      let kind = -1;
      if (terrId === 'grass' || terrId === 'forest') kind = r < 0.34 ? 0 : r < 0.56 ? 1 : r < 0.7 ? 2 : r < 0.74 ? 3 : -1;
      else if (terrId === 'dirt') kind = r < 0.3 ? 2 : r < 0.42 ? 0 : -1;
      else kind = r < 0.25 ? 0 : -1;
      if (kind < 0) continue;
      const m = new THREE.Mesh(geo, mats[kind]);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rnd() * 6.28;
      const ox2 = (rnd() - 0.5) * 0.5, oz2 = (rnd() - 0.5) * 0.5;
      const topY = (Number(stage.elev[y][x]) || 0) * STEP;
      m.position.set(x + 0.5 + ox2, topY + 0.014, y + 0.5 + oz2);
      m.renderOrder = 2;
      this.world.add(m);
      this.tileDecals.push(m);
    }
  }

  _addScenery(stage) {
    const W = stage.mapW, H = stage.mapH;
    let seed = 1234;
    for (let i = 0; i < String(stage.id).length; i++) seed = (seed * 31 + String(stage.id).charCodeAt(i)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const kinds = ['prop_tree', 'prop_tree', 'prop_tree2', 'prop_bush', 'prop_bush', 'prop_rock', 'prop_tree'];
    const placedTarget = 34;
    let placed = 0, tries = 0;
    while (placed < placedTarget && tries++ < 520) {
      const x = Math.floor(-4 + rnd() * (W + 8)), y = Math.floor(-4 + rnd() * (H + 8));
      if (x >= -0.4 && x < W && y >= -0.4 && y < H) continue; // 보드 안쪽 제외
      const name = kinds[Math.floor(rnd() * kinds.length)];
      const tex = this.textures[`assets/props/${name}.webp`];
      if (!tex) continue;
      const h = (PROP_HEIGHT[name] || 1.5) * (0.85 + rnd() * 0.55);
      const aspect = tex.image ? tex.image.width / tex.image.height : 0.8;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.06, depthWrite: false, opacity: 0.97 });
      const sp = new THREE.Sprite(mat);
      sp.center.set(0.5, 0.05);
      sp.scale.set(h * aspect, h, 1);
      sp.position.set(x + 0.5 + (rnd() - 0.5) * 0.6, 0.0, y + 0.5 + (rnd() - 0.5) * 0.6);
      sp.userData.tile = [sp.position.x, sp.position.z];
      sp.renderOrder = 9 + this._rotDepth(sp.position.x, sp.position.z) * 0.1;
      this.world.add(sp);
      this.propSprites.push(sp);
      const sh = new THREE.Mesh(new THREE.CircleGeometry((PROP_SHADOW[name] || 0.8) * 0.5 * (h / (PROP_HEIGHT[name] || 1.5)), 16), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.6, color: 0x0a0e1a }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(sp.position.x + 0.08 * (h / 1.5), 0.012, sp.position.z + 0.06 * (h / 1.5));
      sh.renderOrder = 0;
      this.world.add(sh);
      this.propSprites.push(sh);
      placed++;
    }
  }

  _addStairs(x, y, elev, topY) {
    // 상승 방향: 이웃 중 고도가 더 높은 곳
    const st = this.stage;
    const el = (xx, yy) => (xx < 0 || yy < 0 || xx >= st.mapW || yy >= st.mapH) ? -99 : Number(st.elev[yy][xx]) || 0;
    let dir = null;
    if (el(x + 1, y) > elev) dir = [1, 0];
    else if (el(x - 1, y) > elev) dir = [-1, 0];
    else if (el(x, y + 1) > elev) dir = [0, 1];
    else if (el(x, y - 1) > elev) dir = [0, -1];
    if (!dir) return;
    const lowY = topY - STEP;
    const steps = 4;
    const mat = this.mats['stairs_top'] || this.mats['stone_top'];
    const sideMat = this.mats['stairs_side'] || this.mats['stone_side'];
    for (let i = 0; i < steps; i++) {
      const f = (i + 1) / steps;
      const stepTop = lowY + (topY - lowY) * f;
      const depth = 1 / steps;
      const geo = dir[0] !== 0 ? new THREE.BoxGeometry(depth, stepTop - lowY + BASE_H * 0.4, 0.98) : new THREE.BoxGeometry(0.98, stepTop - lowY + BASE_H * 0.4, depth);
      const m = new THREE.Mesh(geo, [sideMat, sideMat, mat, sideMat, sideMat, sideMat]);
      // 높은 쪽부터 쌓기: dir 방향으로 갈수록 높다
      const along = (i + 0.5) * depth; // 0..1, dir의 반대쪽 기준으로
      const posAlong = 0.5 + (along - 0.5) * dir[0];
      const posAlongZ = 0.5 + (along - 0.5) * dir[1];
      const cx = dir[0] !== 0 ? x + posAlong : x + 0.5;
      const cz = dir[1] !== 0 ? y + posAlongZ : y + 0.5;
      m.position.set(cx, stepTop - (stepTop - lowY + BASE_H * 0.4) / 2, cz);
      m.castShadow = true; m.receiveShadow = true;
      this.world.add(m);
    }
  }

  _addProp(x, y, type, isDeco) {
    const name = PROP_MAP[type] || (isDeco ? 'prop_bush' : 'prop_tree');
    const tex = this.textures[`assets/props/${name}.webp`];
    if (!tex) return;
    const elev = Number(this.stage.elev[y][x]) || 0;
    const topY = elev * STEP;
    const h = PROP_HEIGHT[name] || 1.5;
    const aspect = tex.image ? tex.image.width / tex.image.height : 0.8;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.06, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0.05);
    sp.scale.set(h * aspect, h, 1);
    sp.position.set(x + 0.5, topY + (isDeco ? 0.02 : 0.0), y + 0.5);
    sp.userData.prop = true;
    sp.userData.tile = [x, y];
    sp.renderOrder = 9 + this._rotDepth(x, y) * 0.1;
    this.world.add(sp);
    this.propSprites.push(sp);
    // 그림자
    const sh = new THREE.Mesh(new THREE.CircleGeometry((PROP_SHADOW[name] || 0.8) * 0.52, 20), new THREE.MeshBasicMaterial({
      map: this.shadowTex, transparent: true, depthWrite: false, opacity: isDeco ? 0.5 : 0.75, color: 0x0a0e1a
    }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x + 0.5 + 0.08, topY + 0.015, y + 0.5 + 0.06);
    sh.scale.set(1, 1, 1);
    sh.renderOrder = 2;
    this.world.add(sh);
    this.propSprites.push(sh);
  }

  // ---------- v0.3.0: 보물상자 (닫힘/열림 스프라이트) ----------
  _buildChests(stage) {
    this.chestSprites = [];
    for (const c of (stage.chests || [])) this._makeChest(c);
  }
  _makeChest(c) {
    const closedTex = this.textures['assets/props/prop_chest_closed.webp'];
    const openTex = this.textures['assets/props/prop_chest_open.webp'];
    const tex = c.opened ? openTex : closedTex;
    const mat = new THREE.SpriteMaterial({ map: tex || null, transparent: true, alphaTest: 0.05, depthWrite: false });
    if (!tex) mat.color = 0xFFD45C;
    const sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0.08);
    sp.userData.tile = [c.x, c.y];
    const topY = this._tileTop(c.x, c.y);
    sp.position.set(c.x + 0.5, topY + 0.02, c.y + 0.5);
    const h = 0.7;
    const aspect = tex && tex.image ? tex.image.width / tex.image.height : 1.0;
    sp.scale.set(h * aspect, h, 1);
    sp.renderOrder = 8.6 + this._rotDepth(c.x, c.y) * 0.1;
    this.world.add(sp);
    this.chestSprites.push({ id: c.id, x: c.x, y: c.y, sprite: sp, _closed: closedTex, _open: openTex, opened: !!c.opened });
  }
  setChests(chests) {
    if (!this.world) return;
    for (const cs of (this.chestSprites || [])) {
      this.world.remove(cs.sprite);
      try { cs.sprite.material.dispose(); } catch (e) { /* ignore */ }
    }
    this.chestSprites = [];
    for (const c of (chests || [])) this._makeChest(c);
    this._refreshDepthOrder();
  }
  setChestOpened(chestId, opened) {
    const cs = (this.chestSprites || []).find(x => x.id === chestId);
    if (!cs) return;
    cs.opened = !!opened;
    cs.sprite.material.map = opened ? cs._open : cs._closed;
    cs.sprite.material.needsUpdate = true;
  }

  _highlightTex(kind) {
    if (this._highlightTexCache[kind]) return this._highlightTexCache[kind];
    const col = HILITE_COLORS[kind] || HILITE_COLORS.move;
    const tex = makeCanvasTex(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      const [r, gg, b] = col;
      const rounded = (x, y, w, h, rr) => {
        g.beginPath();
        g.moveTo(x + rr, y); g.lineTo(x + w - rr, y); g.quadraticCurveTo(x + w, y, x + w, y + rr);
        g.lineTo(x + w, y + h - rr); g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        g.lineTo(x + rr, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rr);
        g.lineTo(x, y + rr); g.quadraticCurveTo(x, y, x + rr, y); g.closePath();
      };
      if (kind === 'threat') {
        // 위협 범위: 얇은 보라 테두리만 (채움 없음)
        g.strokeStyle = `rgba(${r},${gg},${b},0.9)`;
        g.lineWidth = 6; rounded(10, 10, 108, 108, 18); g.stroke();
        g.strokeStyle = `rgba(${Math.min(255, r + 50)},${Math.min(255, gg + 50)},${Math.min(255, b + 30)},0.35)`;
        g.lineWidth = 2; rounded(18, 18, 92, 92, 12); g.stroke();
      } else {
        g.fillStyle = `rgba(${r},${gg},${b},0.34)`; rounded(8, 8, 112, 112, 16); g.fill();
        g.fillStyle = `rgba(${r},${gg},${b},0.22)`; rounded(20, 20, 88, 88, 11); g.fill();
        g.strokeStyle = `rgba(${Math.min(255, r + 70)},${Math.min(255, gg + 70)},${Math.min(255, b + 60)},0.95)`;
        g.lineWidth = 7; rounded(8, 8, 112, 112, 16); g.stroke();
      }
    });
    this._highlightTexCache[kind] = tex;
    return tex;
  }

  _initOverlays() {
    this.overlayGroups = { move: [], attack: [], area: [], telegraph: [], threat: [], heal: [], hover: [] };
    this.overlayActive = { move: [], attack: [], area: [], telegraph: [], threat: [], heal: [] };
    for (const kind of ['move', 'attack', 'area', 'telegraph', 'threat', 'heal']) {
      const mat = new THREE.MeshBasicMaterial({ map: this._highlightTex(kind), transparent: true, depthWrite: false, opacity: 0.95 });
      for (let i = 0; i < 160; i++) {
        const m = new THREE.Mesh(this.planeGeo, mat);
        m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 6;
        this.world.add(m);
        this.overlayGroups[kind].push(m);
      }
    }
    // 경로 점
    this.pathDotMat = new THREE.MeshBasicMaterial({ map: this._highlightTex('path'), transparent: true, depthWrite: false, opacity: 0.95 });
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), this.pathDotMat);
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 7;
      this.world.add(m); this.pathDots.push(m);
    }
  }

  setOverlay(kind, tiles) {
    const pool = this.overlayGroups[kind];
    if (!pool) return;
    // 이전 표시 숨기기
    for (const m of pool) m.visible = false;
    let i = 0;
    for (const [x, y] of tiles) {
      if (i >= pool.length) break;
      const m = pool[i++];
      const topY = this.tileTops[y * this.stage.mapW + x] ?? 0;
      m.position.set(x + 0.5, topY + 0.022 + (kind === 'area' ? 0.006 : 0), y + 0.5);
      m.userData.tile = [x, y];
      m.renderOrder = 5 + this._rotDepth(x, y) * 0.1; // v0.2.9: 회전 후에도 깊이 정렬이 맞도록 타일별 순서 부여
      m.visible = true;
    }
  }

  clearOverlays() {
    for (const kind in this.overlayGroups) for (const m of this.overlayGroups[kind]) m.visible = false;
    this.clearPath();
  }

  setPath(tiles) {
    for (const d of this.pathDots) d.visible = false;
    let i = 0;
    for (const [x, y] of tiles) {
      if (i >= this.pathDots.length) break;
      const d = this.pathDots[i++];
      const topY = this.tileTops[y * this.stage.mapW + x] ?? 0;
      d.position.set(x + 0.5, topY + 0.03, y + 0.5);
      d.userData.tile = [x, y];
      d.renderOrder = 7.3 + this._rotDepth(x, y) * 0.01;
      d.visible = true;
    }
  }
  clearPath() { for (const d of this.pathDots) d.visible = false; }

  setHover(tile) {
    if (!tile) { this.hoverMesh.visible = false; return; }
    const [x, y] = tile;
    const topY = this.tileTops[y * this.stage.mapW + x] ?? 0;
    this.hoverMesh.position.set(x + 0.5, topY + 0.028, y + 0.5);
    this.hoverMesh.userData.tile = tile;
    this.hoverMesh.renderOrder = 7.4 + this._rotDepth(x, y) * 0.01;
    this.hoverMesh.visible = true;
  }

  setCursor(unit, tile) {
    if (!unit && !tile) { this.cursorSprite.visible = false; return; }
    let px, py, pz;
    if (tile) {
      const topY = this.tileTops[tile[1] * this.stage.mapW + tile[0]] ?? 0;
      px = tile[0] + 0.5; py = topY + 1.35; pz = tile[1] + 0.5;
    } else {
      const topY = this.tileTops[unit.y * this.stage.mapW + unit.x] ?? 0;
      px = unit.x + 0.5; py = topY + 1.95 + this._hoverOffset(unit); pz = unit.y + 0.5;
    }
    this.cursorSprite.position.set(px, py, pz);
    this.cursorSprite.visible = true;
  }

  // ---------- 카메라 ----------
  _fitCamera(stage) {
    const W = stage.mapW, H = stage.mapH;
    let maxElev = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) maxElev = Math.max(maxElev, Number(stage.elev[y][x]) || 0);
    const maxY = maxElev * STEP + 1.2;
    let minSx = 1e9, maxSx = -1e9, minSy = 1e9, maxSy = -1e9;
    for (const cx of [0, W]) for (const cz of [0, H]) for (const cy of [0, maxY]) {
      const P = this._tempV.set(cx, cy, cz);
      const sx = P.dot(this.right), sy = P.dot(this.upCam);
      minSx = Math.min(minSx, sx); maxSx = Math.max(maxSx, sx);
      minSy = Math.min(minSy, sy); maxSy = Math.max(maxSy, sy);
    }
    const widthU = Math.max(0.1, maxSx - minSx), heightU = Math.max(0.1, maxSy - minSy);
    // 전장 표시 영역 (HUD 가림 최소한으로 크게)
    const p = clamp(Math.min(1120 / widthU, 590 / heightU, 68), 24, 68);
    this.pxPerUnit = p;
    const cxScreen = 640, cyScreen = 344;
    // 보드 중심의 화면 투영이 (cxScreen, cyScreen)에 오도록 카메라 타깃 보정
    const C = new THREE.Vector3(W / 2, 0.3, H / 2);
    const target = new THREE.Vector3(0, 0, 0);
    // T = C + r*(dx/p) + u*(dy/p), dx=(cxScreen-640), dy=(360-cyScreen)
    target.copy(C)
      .addScaledVector(this.right, (cxScreen - 640) / p)
      .addScaledVector(this.upCam, (360 - cyScreen) / p);
    this.boardTarget.copy(target);
    this.camera.near = 0.1; this.camera.far = 120;
    this._applyView();
  }

  // ---------- v0.2.9: 맵 회전 (0/1/2/3 = 0°·90°·180°·270° 시계 방향) ----------
  _rotAngleFor(rot) { return -(((rot % 4) + 4) % 4) * Math.PI / 2; }
  // 피벗(지도 중심) 기준 y축 회전을 월드 그룹에 적용 — 모든 자식(타일·유닛·오버레이·이펙트)이 함께 회전한다.
  _applyRotationTransform(angle) {
    this.rotAngle = angle;
    if (!this.world || !this.stage) return;
    const cx = this.stage.mapW / 2, cz = this.stage.mapH / 2;
    const c = Math.cos(angle), s = Math.sin(angle);
    this.world.rotation.y = angle;
    this.world.position.set(cx - (cx * c + cz * s), 0, cz - (-cx * s + cz * c));
    this.world.updateMatrixWorld(true);
  }
  setRotation(rot, snap) {
    const r = ((Math.round(rot) % 4) + 4) % 4;
    this.rot = r;
    const target = this._rotAngleFor(r);
    if (this._rotTween) { cancelAnimationFrame(this._rotTween); this._rotTween = null; }
    this.panX = 0; this.panY = 0;
    if (snap || this._reducedMotion) { this._applyRotationTransform(target); this._refreshDepthOrder(); this._applyView(); return; }
    const from = this.rotAngle || 0, delta = target - from, t0 = performance.now(), dur = 180;
    const step = () => {
      if (!this.running && !this.world) { this._rotTween = null; return; }
      const p = clamp((performance.now() - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      this._applyRotationTransform(from + delta * e);
      if (p < 1) this._rotTween = requestAnimationFrame(step);
      else { this._rotTween = null; this._applyRotationTransform(target); this._refreshDepthOrder(); this._applyView(); }
    };
    this._rotTween = requestAnimationFrame(step);
  }
  // 회전 깊이 키 — 화면(카메라)에 가까운 타일일수록 큰 값 (로컬 x+y → 회전 후 x'+z'의 단조 증가 함수)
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
  _refreshDepthOrder() {
    if (!this.stage) return;
    for (const p of (this.propSprites || [])) {
      const xy = p.userData && p.userData.tile;
      if (xy && p.isSprite) p.renderOrder = 9 + this._rotDepth(xy[0], xy[1]) * 0.1;
    }
    for (const [, rec] of this.unitSprites) {
      const u = rec.unit;
      if (u) rec.sprite.renderOrder = 9.05 + this._rotDepth(u.x, u.y) * 0.1;
    }
    for (const cs of (this.chestSprites || [])) {
      cs.sprite.renderOrder = 8.6 + this._rotDepth(cs.x, cs.y) * 0.1;
    }
    if (this.overlayGroups) for (const kind in this.overlayGroups) for (const m of this.overlayGroups[kind]) {
      if (m.visible && m.userData && m.userData.tile) m.renderOrder = 5 + this._rotDepth(m.userData.tile[0], m.userData.tile[1]) * 0.1;
    }
    for (const d of (this.pathDots || [])) if (d.visible && d.userData && d.userData.tile) d.renderOrder = 7.3 + this._rotDepth(d.userData.tile[0], d.userData.tile[1]) * 0.01;
    if (this.hoverMesh && this.hoverMesh.visible && this.hoverMesh.userData.tile) this.hoverMesh.renderOrder = 7.4 + this._rotDepth(this.hoverMesh.userData.tile[0], this.hoverMesh.userData.tile[1]) * 0.01;
  }
  // 논리 월드 좌표 → 회전 반영 씬 좌표
  _rotatedPoint(wx, wy, wz, out) {
    const v = out || this._tempV;
    const cx = this.stage ? this.stage.mapW / 2 : 0, cz = this.stage ? this.stage.mapH / 2 : 0;
    const a = this.rotAngle || 0, c = Math.cos(a), s = Math.sin(a);
    const dx = wx - cx, dz = wz - cz;
    v.set(cx + dx * c + dz * s, wy, cz - dx * s + dz * c);
    return v;
  }

  worldToScreen(wx, wy, wz) {
    const v = this._rotatedPoint(wx, wy, wz, this._tempV).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * 1280, y: (-v.y * 0.5 + 0.5) * 720 };
  }

  // 화면(논리 1280×720) → 타일 픽킹
  pickAt(logicalX, logicalY) {
    const ndcX = (logicalX / 1280) * 2 - 1;
    const ndcY = -(logicalY / 720) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    // 유닛 스프라이트 우선
    const sprites = [];
    for (const [, us] of this.unitSprites) if (us.sprite.visible) sprites.push(us.sprite);
    const hitS = this.raycaster.intersectObjects(sprites, false);
    if (hitS.length) {
      const uid = hitS[0].object.userData.uid;
      const us = this.unitSprites.get(uid);
      if (us && us.unit) return { tile: [us.unit.x, us.unit.y], unit: us.unit };
    }
    const hits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (hits.length) {
      const t = hits[0].object.userData.tile;
      return { tile: [t[0], t[1]], unit: null };
    }
    return null;
  }

  // ---------- 유닛 스프라이트 ----------
  _unitHeight(u) {
    let h = 1.72;
    if (u.isBoss) h = 2.25;
    else if (u.isMid) h = 1.98;
    else if (u.size) h = 1.72 * u.size;
    if (isFlyUnit(u)) h *= 0.9;
    return h;
  }
  _hoverOffset(u) {
    if (!isFlyUnit(u)) return 0;
    return 0.42 + Math.sin(this.time * 2.2 + (u.x * 1.7 + u.y * 2.3)) * 0.07;
  }

  addUnit(unit) {
    if (this.unitSprites.has(unit.uid)) return this.unitSprites.get(unit.uid);
    const path = `assets/units/${unit.sprite}.webp`;
    const tex = this.textures[path];
    const mat = new THREE.SpriteMaterial({ map: tex || null, transparent: true, alphaTest: 0.05, depthWrite: false });
    if (!tex) {
      // 텍스처 누락 시 대비(색 사각형) — 정상 빌드에서는 발생하지 않음
      mat.color = unit.team === 'ally' ? 0x5FB4E8 : 0xE0563E;
    }
    const sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0.05);
    sp.userData.uid = unit.uid;
    sp.userData.unitRef = unit;
    const h = this._unitHeight(unit);
    const aspect = tex && tex.image ? tex.image.width / tex.image.height : 0.75;
    sp.scale.set(h * aspect, h, 1);
    sp.renderOrder = 10;
    this.world.add(sp);
    // 그림자(발밑) — 비행 유닛은 고도에 따라 오프셋·확대
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.40, 22), new THREE.MeshBasicMaterial({
      map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.85, color: 0x0a0e1a
    }));
    sh.rotation.x = -Math.PI / 2; sh.renderOrder = 3;
    this.world.add(sh);
    const rec = { sprite: sp, shadow: sh, unit, baseH: h, aspect, flash: 0, dead: false, offset: new THREE.Vector3() };
    this.unitSprites.set(unit.uid, rec);
    this._placeUnit(unit.uid);
    return rec;
  }

  _tileTop(x, y) { return this.tileTops[y * this.stage.mapW + x] ?? 0; }

  _placeUnit(uid) {
    const rec = this.unitSprites.get(uid);
    if (!rec) return;
    const u = rec.unit;
    const topY = this._tileTop(u.x, u.y);
    const fly = isFlyUnit(u);
    const hover = this._hoverOffset(u);
    rec.sprite.position.set(u.x + 0.5 + rec.offset.x, topY + 0.02 + (fly ? hover : 0) + rec.offset.y, u.y + 0.5 + rec.offset.z);
    rec.sprite.renderOrder = 9.05 + this._rotDepth(u.x, u.y) * 0.1; // v0.2.9: 회전 깊이 정렬(유닛/소품 교차 가림)
    // 그림자: 비행 고도에 따라 오프셋(태양 반대 방향) + 확대 + 옅어짐
    const f = fly ? clamp(hover / 0.55, 0, 1.2) : 0;
    rec.shadow.position.set(u.x + 0.5 + f * 0.16, topY + 0.018, u.y + 0.5 + f * 0.12);
    const sc = 1 - f * 0.28;
    rec.shadow.scale.set(sc * (u.isBoss ? 1.35 : 1), sc * (u.isBoss ? 1.35 : 1), 1);
    rec.shadow.material.opacity = Math.max(0.25, 0.82 - f * 0.45);
    if (!u.alive) {
      rec.shadow.material.opacity = 0.18;
    }
    rec.sprite.visible = !rec.hidden;
  }

  removeUnit(unit) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec) return;
    this.world.remove(rec.sprite); this.world.remove(rec.shadow);
    rec.sprite.material.dispose();
    this.unitSprites.delete(unit.uid);
  }

  syncUnits(units) {
    for (const u of units) {
      if (this.unitSprites.has(u.uid)) { this.unitSprites.get(u.uid).unit = u; this._placeUnit(u.uid); }
      else if (u.alive) this.addUnit(u);
    }
    // 스프라이트가 있지만 유닛이 없는 경우 제거
    for (const [uid, rec] of Array.from(this.unitSprites)) {
      if (!units.find(u => u.uid === uid)) this.removeUnit(rec.unit);
    }
  }

  // v0.2.4: 한 유닛의 좌표 확정을 스프라이트에 즉시 반영(오프셋 0). 이동 직후 잔상 방지용.
  refreshUnit(unit) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec) return;
    rec.unit = unit;
    rec.offset.set(0, 0, 0);
    this._placeUnit(unit.uid);
  }

  async animateSpawn(unit) {
    if (this.unitSprites.has(unit.uid)) {
      const rec = this.unitSprites.get(unit.uid);
      rec.hidden = false; rec.dead = false; rec.sprite.visible = true;
      this._placeUnit(unit.uid);
    } else this.addUnit(unit);
    const rec = this.unitSprites.get(unit.uid);
    if (!rec) return;
    const h = rec.baseH;
    await tween(260, (t) => {
      rec.sprite.scale.set(h * rec.aspect * (0.4 + 0.6 * t), h * (0.4 + 0.6 * t), 1);
    });
    // 합류 연출 링
    this.ringBurst(unit.x, unit.y, '#FFE28A', 1.4);
    await sleep(60);
  }

  async animateMove(unit, path, onStep) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec || !path.length) return;
    const per = 0.135;
    try {
      for (let i = 0; i < path.length; i++) {
        const [nx, ny] = path[i];
        // 스텝 시작 좌표 = 직전 스텝에서 확정된 현재 유닛 좌표(첫 스텝은 출발 타일)
        const fromX = unit.x, fromY = unit.y;
        const fx = fromX + 0.5, fz = fromY + 0.5, tx = nx + 0.5, tz = ny + 0.5;
        const fTop = this._tileTop(fromX, fromY), tTop = this._tileTop(nx, ny);
        const fly = unit.moveType === 'flying';
        await tween(per * 1000, (t) => {
          rec.offset.set(lerp(fx, tx, t) - (fromX + 0.5), 0, lerp(fz, tz, t) - (fromY + 0.5));
          const hop = fly ? Math.sin(t * Math.PI) * 0.12 : Math.sin(t * Math.PI) * 0.22;
          rec.offset.y = lerp(fTop, tTop, t) - fTop + hop;
          rec.unit.x = fromX; rec.unit.y = fromY;
          const ux = lerp(fx, tx, t), uz = lerp(fz, tz, t);
          const baseY = lerp(fTop, tTop, t) + 0.02 + (fly ? this._hoverOffset(unit) : 0) + hop;
          rec.sprite.position.set(ux, baseY, uz);
          const f = fly ? 1 : 0;
          rec.shadow.position.set(ux + f * 0.16, lerp(fTop, tTop, t) + 0.018, uz + f * 0.12);
        }, easeInOut);
        // v0.2.4(이동 잔상 핫픽스): 스텝이 끝난 시점에 유닛 좌표를 그 타일로 확정하고 스프라이트를 즉시 고정한다.
        //  - 이전에는 스텝마다 출발 좌표(unit.x/y)를 그대로 읽어 2스텝째부터 경로가 출발 타일 기준으로 되감겼고,
        //  - 루프 뒤 _placeUnit()이 아직 갱신 전인 출발 타일 좌표를 읽어 스프라이트를 출발 타일로 되돌려 놓았다.
        //    (doMove가 unit.x/y를 도착 타일로 바꾸는 건 onMove가 끝난 뒤이며, 이후 syncUnits가 불릴 때까지
        //     스프라이트가 출발 타일에 남아 "이동 잔상만 남은" 것처럼 보였다)
        unit.x = nx; unit.y = ny; rec.unit.x = nx; rec.unit.y = ny;
        rec.offset.set(0, 0, 0);
        this._placeUnit(unit.uid);
        if (onStep) onStep(nx, ny);
      }
    } finally {
      // 연출이 중간에 끊겨도 오프셋을 남기지 않고, 확정된 유닛 좌표에 스프라이트를 맞춘다
      rec.offset.set(0, 0, 0);
      this._placeUnit(unit.uid);
    }
  }

  async animateLunge(unit, target) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec || !target) return;
    const dx = target.x - unit.x, dz = target.y - unit.y;
    const len = Math.hypot(dx, dz) || 1;
    const maxMove = Math.min(0.42, len * 0.32);
    const ox = dx / len * maxMove, oz = dz / len * maxMove;
    await tween(130, (t) => { rec.offset.set(ox * t, 0, oz * t); this._placeUnit(unit.uid); });
    await sleep(40);
    await tween(150, (t) => { rec.offset.set(ox * (1 - t), 0, oz * (1 - t)); this._placeUnit(unit.uid); });
    rec.offset.set(0, 0, 0); this._placeUnit(unit.uid);
  }

  async animateHit(unit) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec) return;
    rec.flash = 0.26;
    const origX = rec.offset.x, origZ = rec.offset.z;
    await tween(200, (t) => {
      const s = Math.sin(t * Math.PI * 5) * 0.07 * (1 - t);
      rec.offset.x = origX + s; rec.offset.z = origZ;
      this._placeUnit(unit.uid);
    });
    rec.offset.x = origX; rec.offset.z = origZ;
    this._placeUnit(unit.uid);
  }

  async animateDeath(unit) {
    const rec = this.unitSprites.get(unit.uid);
    if (!rec) return;
    const baseScaleX = rec.sprite.scale.x, baseScaleY = rec.sprite.scale.y;
    await tween(380, (t) => {
      rec.sprite.scale.set(baseScaleX * (1 - 0.35 * t), baseScaleY * (1 - 0.55 * t), 1);
      rec.sprite.material.opacity = 1 - t;
      rec.sprite.material.transparent = true;
      rec.shadow.material.opacity = 0.18 * (1 - t);
    });
    rec.sprite.visible = false; rec.shadow.visible = false; rec.dead = true;
  }

  // ---------- 이펙트 ----------
  _makeGlowSprite(color, size) {
    const mat = new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95 });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(size, size, 1);
    sp.renderOrder = 20;
    return sp;
  }

  ringBurst(x, y, color, radius = 1.2) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: this.ringTex, color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9
    }));
    m.rotation.x = -Math.PI / 2;
    const topY = this._tileTop(x, y);
    m.position.set(x + 0.5, topY + 0.05, y + 0.5);
    this.world.add(m);
    const fx = { mesh: m, life: 0, dur: 420, update: (dt, p) => {
      const s = 0.45 + radius * p; m.scale.set(s, s, 1);
      m.material.opacity = 0.9 * (1 - p);
    }, dispose: () => { this.world.remove(m); m.geometry.dispose(); m.material.dispose(); } };
    this._pushFx(fx);
  }

  spawnParticles(x, y, z, color, count = 18, spread = 1.0, speed = 2.2, size = 0.34, gravity = -3.2) {
    count = Math.round(count * (this.fxQuality === 0 ? 0.45 : this.fxQuality === 1 ? 0.75 : 1));
    for (let i = 0; i < count; i++) {
      const sp = this._makeGlowSprite(color, size * (0.6 + Math.random() * 0.7));
      const ang = Math.random() * Math.PI * 2, el = Math.random() * Math.PI * 0.6;
      const vx = Math.cos(ang) * Math.cos(el) * speed * (0.4 + Math.random() * 0.8);
      const vz = Math.sin(ang) * Math.cos(el) * speed * (0.4 + Math.random() * 0.8);
      const vy = Math.sin(el) * speed * (0.5 + Math.random() * 0.6) + 0.6;
      sp.position.set(x + (Math.random() - 0.5) * spread * 0.4, y, z + (Math.random() - 0.5) * spread * 0.4);
      this.world.add(sp);
      const fx = { sprite: sp, life: 0, dur: 420 + Math.random() * 260, vx, vy, vz, gravity, update: (dt, p) => {
        const t = fx.life / 1000;
        sp.position.x += vx * dt; sp.position.z += vz * dt;
        sp.position.y += (vy + gravity * t) * dt;
        sp.material.opacity = 0.95 * (1 - p);
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
  }

  async flashAt(x, y, color, size = 2.2, dur = 260) {
    const topY = this._tileTop(x, y);
    const sp = this._makeGlowSprite(color, size);
    sp.position.set(x + 0.5, topY + 0.55, y + 0.5);
    this.world.add(sp);
    await tween(dur, (t) => {
      const s = size * (0.5 + 0.9 * t);
      sp.scale.set(s, s, 1);
      sp.material.opacity = 0.95 * (1 - t);
    });
    this.world.remove(sp); sp.material.dispose();
  }

  async slashAt(x, y, color, angle = 0, dur = 220) {
    const topY = this._tileTop(x, y);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.slashTex, color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
    m.position.set(x + 0.5, topY + 0.75, y + 0.5);
    m.material.rotation = angle;
    m.scale.set(1.5, 1.5, 1);
    m.renderOrder = 30;
    this.world.add(m);
    await tween(dur, (t) => {
      const s = 0.6 + 1.15 * easeOut(t);
      m.scale.set(s, s, 1);
      m.material.opacity = 1 - t;
    });
    this.world.remove(m); m.material.dispose();
  }

  async projectile(fromX, fromY, toX, toY, color, size = 0.55, dur = 240) {
    const fTop = this._tileTop(fromX, fromY), tTop = this._tileTop(toX, toY);
    const sp = this._makeGlowSprite(color, size);
    const sx = fromX + 0.5, sz = fromY + 0.5, sy = fTop + 0.85;
    const ex = toX + 0.5, ez = toY + 0.5, ey = tTop + 0.75;
    sp.position.set(sx, sy, sz);
    this.world.add(sp);
    // 궤적 잔상
    const trail = [];
    await tween(dur, (t) => {
      const arc = Math.sin(t * Math.PI) * 0.45;
      sp.position.set(lerp(sx, ex, t), lerp(sy, ey, t) + arc, lerp(sz, ez, t));
    }, easeInOut);
    this.world.remove(sp); sp.material.dispose();
  }

  async beam(fromX, fromY, toX, toY, color, dur = 260) {
    // 직선 스킬용: 발광 구체를 경로 위에 나열해 궤적 연출
    const fTop = this._tileTop(fromX, fromY), tTop = this._tileTop(toX, toY);
    const dx = toX - fromX, dz = toY - fromY;
    const len = Math.hypot(dx, dz) || 1;
    const parts = [];
    for (let i = 0; i <= Math.round(len * 3); i++) {
      const t = i / Math.max(1, Math.round(len * 3));
      const sp = this._makeGlowSprite(color, 0.5);
      sp.position.set(fromX + 0.5 + dx * t, lerp(fTop, tTop, t) + 0.7, fromY + 0.5 + dz * t);
      sp.material.opacity = 0;
      this.world.add(sp); parts.push(sp);
    }
    await tween(dur, (t) => {
      for (let i = 0; i < parts.length; i++) {
        const local = clamp(t * parts.length * 1.4 - i, 0, 1);
        parts[i].material.opacity = Math.sin(local * Math.PI) * 0.95;
      }
    });
    for (const p of parts) { this.world.remove(p); p.material.dispose(); }
  }

  async healBurst(x, y, color = '#FFE08A') {
    const topY = this._tileTop(x, y);
    this.ringBurst(x, y, color, 1.05);
    for (let i = 0; i < 12 * Math.max(0.4, this.fxQuality === 0 ? 0.5 : 1); i++) {
      const sp = this._makeGlowSprite(i % 2 ? color : '#7CF2A8', 0.2 + Math.random() * 0.16);
      sp.position.set(x + 0.5 + (Math.random() - 0.5) * 0.7, topY + 0.1 + Math.random() * 0.2, y + 0.5 + (Math.random() - 0.5) * 0.7);
      this.world.add(sp);
      const delay = Math.random() * 260, rise = 0.9 + Math.random() * 0.5;
      const fx = { sprite: sp, life: 0, dur: 620, update: (dt, p) => {
        fx.life += dt * 1000;
        const tt = clamp((fx.life - delay) / 500, 0, 1);
        sp.position.y += rise * dt;
        sp.material.opacity = tt > 0 ? Math.sin(tt * Math.PI) * 0.95 : 0;
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
    await sleep(180);
  }

  shake(amp = 0.08, ms = 240) {
    // prefers-reduced-motion: 화면 흔들림을 최소화(0.25배·짧게)
    if (this._reducedMotion) { amp *= 0.25; ms = Math.min(ms, 120); }
    this.shakeAmp = amp; this.shakeUntil = performance.now() + ms;
  }

  // ---------- v0.2.7: 스킬별 고유 VFX 프리미티브 (WebGL) ----------
  //  모든 스킬 레시피(src/js/skillfx_data.js)가 아래 프리미티브를 조합해 스킬마다 다른 연출을 만든다.
  hitStop(ms = 40) {
    // prefers-reduced-motion: 히트스톱 최소화
    this.hitstopUntil = Math.max(this.hitstopUntil || 0, performance.now() + (this._reducedMotion ? Math.min(ms, 16) : ms));
  }
  _fxQ() {
    const q = this.fxQuality === 0 ? 0.5 : this.fxQuality === 1 ? 0.82 : 1;
    return this._reducedMotion ? q * 0.4 : q; // prefers-reduced-motion: 파티클 밀도 축소
  }
  // v0.2.9: 이펙트 상한 — 폭주 시 가장 오래된 이펙트부터 정리(dispose)해 메모리·성능을 보호한다.
  _pushFx(fx) {
    this.effects.push(fx);
    while (this.effects.length > this.maxEffects) {
      const old = this.effects.shift();
      try { if (old && old.dispose) old.dispose(); } catch (e) { /* ignore */ }
    }
    return fx;
  }

  _fxAngle(from, to) {
    const a = this.worldToScreen(from.x + 0.5, this._tileTop(from.x, from.y) + 0.7, from.y + 0.5);
    const b = this.worldToScreen(to.x + 0.5, this._tileTop(to.x, to.y) + 0.7, to.y + 0.5);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  // 지연(delay) 후 dur 동안 update(q, dt) 를 매 프레임 호출하는 이펙트 등록
  _fxAdd(dur, delay, update, dispose) {
    const fx = { life: -(delay || 0), dur: Math.max(16, dur), update: (dt) => { if (fx.life < 0) return; const q = clamp(fx.life / fx.dur, 0, 1); update(q, dt); }, dispose: dispose || (() => {}) };
    this._pushFx(fx);
    return fx;
  }

  fxRing(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color: new THREE.Color(o.c1 || '#FFE08A'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x + 0.5, topY + (o.z ?? 0.06), y + 0.5); m.renderOrder = 4;
    this.world.add(m);
    const r0 = o.r0 ?? 0.35, r1 = o.r1 ?? 1.15, dur = o.dur || 380;
    this._fxAdd(dur, o.delay || 0, (q) => {
      const e = 1 - Math.pow(1 - q, 2.2);
      const s = (r0 + (r1 - r0) * e) * 1.5;
      m.scale.set(s, s, 1);
      m.material.opacity = 0.95 * (1 - q) * (q < 0.1 ? q / 0.1 : 1);
    }, () => { this.world.remove(m); m.geometry.dispose(); m.material.dispose(); });
    // v0.2.9: 고리 아래 은은한 지면 글로우를 깔아 입체감 강화
    if (o.glow !== false) this._fxGroundGlow(x, y, { c1: o.c1 || '#FFE08A', r: Math.max(0.8, r1 * 1.05), dur: dur + 60, delay: o.delay || 0, alpha: 0.3 });
  }


  fxBurst(x, y, o = {}) {
    const topY = this._tileTop(x, y); const z = o.z ?? 0.6; const delay = o.delay || 0;
    const n = Math.max(2, Math.round((o.n ?? 14) * this._fxQ()));
    const mode = o.mode || 'radial';
    const speed = o.speed ?? 2.2, up = o.up ?? 0.9, spread = o.spread ?? 0.35, size = o.size ?? 0.3, grav = o.grav ?? -3.2;
    for (let i = 0; i < n; i++) {
      const col = i % 2 ? (o.c2 || o.c1 || '#FFE08A') : (o.c1 || '#FFE08A');
      const sp = this._makeGlowSprite(col, size * (0.6 + Math.random() * 0.7));
      sp.renderOrder = 22;
      let vx, vy, vz, px, py, pz;
      const ang = Math.random() * Math.PI * 2, elv = Math.random() * Math.PI * 0.55;
      if (mode === 'fountain') {
        px = x + 0.5 + (Math.random() - 0.5) * spread * 1.6; pz = y + 0.5 + (Math.random() - 0.5) * spread * 1.6; py = topY + z;
        vx = Math.cos(ang) * speed * 0.35 * Math.random(); vz = Math.sin(ang) * speed * 0.35 * Math.random();
        vy = up * (0.9 + Math.random() * 0.7) + speed * 0.3;
      } else if (mode === 'spiral') {
        px = x + 0.5 + Math.cos(ang) * 0.18; pz = y + 0.5 + Math.sin(ang) * 0.18; py = topY + z + Math.random() * 0.3;
        const tan = ang + Math.PI / 2, rsp = speed * (0.7 + Math.random() * 0.5);
        vx = Math.cos(ang) * speed * 0.4 + Math.cos(tan) * rsp * 0.8; vz = Math.sin(ang) * speed * 0.4 + Math.sin(tan) * rsp * 0.8;
        vy = up * (0.8 + Math.random() * 0.6);
      } else if (mode === 'implode') {
        const r0 = 0.7 + Math.random() * 0.5, a2 = Math.random() * Math.PI * 2;
        px = x + 0.5 + Math.cos(a2) * r0; pz = y + 0.5 + Math.sin(a2) * r0; py = topY + z + 0.2 + Math.random() * 0.4;
        vx = -Math.cos(a2) * speed * (0.9 + Math.random() * 0.5); vz = -Math.sin(a2) * speed * (0.9 + Math.random() * 0.5);
        vy = (topY + z - py) * 1.6;
      } else {
        px = x + 0.5 + (Math.random() - 0.5) * spread; pz = y + 0.5 + (Math.random() - 0.5) * spread; py = topY + z;
        vx = Math.cos(ang) * Math.cos(elv) * speed * (0.4 + Math.random() * 0.8);
        vz = Math.sin(ang) * Math.cos(elv) * speed * (0.4 + Math.random() * 0.8);
        vy = Math.sin(elv) * speed * (0.5 + Math.random() * 0.6) + up * 0.55;
      }
      sp.position.set(px, py, pz);
      this.world.add(sp);
      const dur = (o.dur || 480) * (0.75 + Math.random() * 0.5);
      const fx = { life: -delay - (o.delay ? Math.random() * 40 : 0), dur, update: (dt) => {
        if (fx.life < 0) return;
        const t = fx.life / 1000;
        sp.position.x += vx * dt; sp.position.z += vz * dt; sp.position.y += (vy + grav * t) * dt;
        sp.material.opacity = 0.95 * (1 - clamp(fx.life / dur, 0, 1));
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
  }


  fxStreak(from, to, o = {}) {
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + 0.78;
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + 0.78;
    const ang = this._fxAngle(from, to);
    const len = Math.hypot(ex - sx, ez - sz) + (o.len ?? 0.45);
    const main = this._makeGlowSprite(o.c1 || '#FFFFFF', 1); const core = this._makeGlowSprite(o.c2 || '#FFFFFF', 1);
    main.material.rotation = -ang; core.material.rotation = -ang; main.renderOrder = 28; core.renderOrder = 29;
    const mx = (sx + ex) / 2, mz = (sz + ez) / 2, my = (sy + ey) / 2;
    main.position.set(mx, my, mz); core.position.set(mx, my, mz);
    main.material.opacity = 0; core.material.opacity = 0;
    this.world.add(main); this.world.add(core);
    const width = o.width ?? 0.22, dur = o.dur || 200;
    this._fxAdd(dur, o.delay || 0, (q) => {
      const grow = 0.35 + 0.65 * Math.min(1, q * 2.2);
      main.scale.set(len * grow, width * 1.9, 1); core.scale.set(len * grow * 0.86, width * 0.75, 1);
      const op = q < 0.15 ? q / 0.15 : (1 - (q - 0.15) / 0.85);
      main.material.opacity = 0.9 * op; core.material.opacity = 0.85 * op;
    }, () => { this.world.remove(main); main.material.dispose(); this.world.remove(core); core.material.dispose(); });
  }

  fxProj(from, to, o = {}) {
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + 0.85;
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + 0.75;
    const kind = o.kind || 'orb'; const size = o.size ?? 0.5; const dur = o.dur || 250, delay = o.delay || 0;
    const arc = o.arc ?? 0.45; const trailOn = o.trail !== false;
    const ang = this._fxAngle(from, to);
    const lead = this._makeGlowSprite(o.c1 || '#FFE08A', 1); const core = this._makeGlowSprite(o.c2 || '#FFFFFF', 1);
    lead.renderOrder = 34; core.renderOrder = 35; lead.material.opacity = 0; core.material.opacity = 0;
    let wMul = 1, hMul = 1, spin = 0;
    if (kind === 'arrow') { wMul = 2.3; hMul = 0.42; }
    else if (kind === 'bolt') { wMul = 1.25; hMul = 0.85; }
    else if (kind === 'drop') { wMul = 0.8; hMul = 1.25; }
    else if (kind === 'star') { wMul = 1.2; hMul = 1.2; }
    else if (kind === 'spear') { wMul = 3.0; hMul = 0.4; }
    else if (kind === 'chunk') { wMul = 1.3; hMul = 1.3; }
    else if (kind === 'leaf') { wMul = 1.1; hMul = 0.7; spin = 5; }
    else if (kind === 'rune') { wMul = 1.1; hMul = 1.1; }
    else if (kind === 'skull') { wMul = 1.15; hMul = 1.15; }
    else if (kind === 'fireball') { wMul = 1.5; hMul = 1.5; }
    else if (kind === 'ice') { wMul = 0.85; hMul = 1.55; }
    else if (kind === 'light') { wMul = 1.35; hMul = 1.35; }
    if (kind === 'arrow' || kind === 'spear') { lead.material.rotation = -ang; core.material.rotation = -ang; }
    this.world.add(lead); this.world.add(core);
    let trailT = 0, ti = 0;
    const trailCol = o.c1 || '#FFE08A', trailCol2 = o.c2 || '#FFFFFF';
    this._fxAdd(dur, delay, (q, dt) => {
      const bx = sx + (ex - sx) * q, bz = sz + (ez - sz) * q;
      const by = sy + (ey - sy) * q + Math.sin(q * Math.PI) * arc;
      lead.position.set(bx, by, bz); core.position.set(bx, by, bz);
      lead.scale.set(size * wMul, size * hMul, 1); core.scale.set(size * wMul * 0.55, size * hMul * 0.55, 1);
      const fade = q > 0.9 ? (1 - q) / 0.1 : 1;
      lead.material.opacity = 0.95 * fade; core.material.opacity = 0.9 * fade;
      if (spin) { lead.material.rotation += spin * dt; core.material.rotation = lead.material.rotation; }
      if (trailOn) {
        trailT += dt * 1000;
        const stepMs = (kind === 'arrow' || kind === 'spear') ? 26 : 18;
        while (trailT > stepMs && q < 0.95) {
          trailT -= stepMs; ti++;
          const ts = this._makeGlowSprite(ti % 2 ? trailCol2 : trailCol, size * (kind === 'arrow' || kind === 'spear' ? 0.28 : 0.55));
          ts.position.set(bx + (Math.random() - 0.5) * 0.06, by + (Math.random() - 0.5) * 0.06, bz + (Math.random() - 0.5) * 0.06);
          ts.material.opacity = 0.8; ts.renderOrder = 33; this.world.add(ts);
          const base = ts.scale.x;
          const tf = { life: 0, dur: 240 + Math.random() * 120, update: () => { const p = clamp(tf.life / tf.dur, 0, 1); ts.material.opacity = 0.8 * (1 - p); ts.scale.set(base * (1 - p * 0.5), base * (1 - p * 0.5), 1); }, dispose: () => { this.world.remove(ts); ts.material.dispose(); } };
          this._pushFx(tf);
        }
      }
    }, () => { this.world.remove(lead); lead.material.dispose(); this.world.remove(core); core.material.dispose(); });
  }

  fxBeam(from, to, o = {}) {
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + 0.75;
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + 0.75;
    const kind = o.kind || 'beam'; const dur = o.dur || 280, delay = o.delay || 0;
    const c1 = o.c1 || '#FFE08A', c2 = o.c2 || '#FFFFFF'; const width = o.width ?? 0.3;
    const len = Math.hypot(ex - sx, ez - sz) || 1;
    const n = Math.max(6, Math.round(len * 6));
    const list = [];
    for (let i = 0; i <= n; i++) {
      const sp = this._makeGlowSprite(i % 3 === 0 ? c2 : c1, 0.1);
      sp.userData.t = i / n; sp.material.opacity = 0; sp.renderOrder = 25;
      this.world.add(sp); list.push(sp);
    }
    const px = -(ez - sz) / len, pz = (ex - sx) / len;
    this._fxAdd(dur, delay, (q) => {
      for (let i = 0; i < list.length; i++) {
        const sp = list[i], t = sp.userData.t;
        let ox = 0, oz = 0, oy = 0, size = width * 1.3, op;
        if (kind === 'zigzag') {
          const ph = (i + 1) % 2 ? 0.36 : -0.36;
          ox = px * ph * (0.5 + 0.5 * Math.sin(i * 1.7 + q * 18)); oz = pz * ph * (0.5 + 0.5 * Math.cos(i * 2.1 + q * 14));
          size = width * (i % 2 ? 1.05 : 1.5); op = (0.75 + 0.25 * Math.sin(q * 24 + i * 2.2)) * (q > 0.6 ? Math.max(0, (1 - q) / 0.4) : 1);
        } else if (kind === 'wave') {
          const wv = Math.sin(t * len * 5.5 - q * 7) * 0.22 * Math.sin(t * Math.PI);
          ox = px * wv; oz = pz * wv; oy = Math.abs(Math.sin(t * len * 4 - q * 6)) * 0.14;
          size = width * (1.0 + 0.4 * Math.sin(t * 9 + q * 6)); op = Math.sin(clamp(q * 1.15 - t * 0.35, 0, 1) * Math.PI) * 0.85;
        } else {
          const local = clamp(q * list.length * 1.4 - i, 0, 1);
          size = width * 1.55; op = Math.sin(local * Math.PI) * 0.95;
        }
        sp.position.set(sx + (ex - sx) * t + ox, sy + (ey - sy) * t + oy, sz + (ez - sz) * t + oz);
        sp.scale.set(size, size, 1);
        sp.material.opacity = clamp(op, 0, 1);
      }
    }, () => { for (const sp of list) { this.world.remove(sp); sp.material.dispose(); } });
  }


  _runeTexture(glyph) {
    const key = glyph || 'circle';
    if (this._runeTexCache[key]) return this._runeTexCache[key];
    const tex = makeCanvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.translate(128, 128);
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.fillStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, 112, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 96, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110); g.stroke(); }
      const poly = (n, r, rot = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n; if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); };
      g.lineWidth = 5;
      if (key === 'hex') { poly(6, 82); poly(6, 82, Math.PI / 6); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.stroke(); }
      else if (key === 'star') { poly(5, 84); g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; if (i === 0) g.moveTo(Math.cos(a) * 84, Math.sin(a) * 84); else g.lineTo(Math.cos(a) * 84, Math.sin(a) * 84); } g.stroke(); }
      else if (key === 'tri') { poly(3, 86); poly(3, 86, Math.PI); g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.stroke(); }
      else if (key === 'cross') { g.lineWidth = 8; g.beginPath(); g.moveTo(0, -86); g.lineTo(0, 86); g.moveTo(-86, 0); g.lineTo(86, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.stroke(); }
      else if (key === 'eye') { g.beginPath(); g.ellipse(0, 0, 78, 44, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(-40, -44); g.lineTo(-14, -14); g.moveTo(40, -44); g.lineTo(14, -14); g.moveTo(-40, 44); g.lineTo(-14, 14); g.moveTo(40, 44); g.lineTo(14, 14); g.stroke(); }
      else { g.lineWidth = 4; poly(4, 72); g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill(); }
    });
    this._runeTexCache[key] = tex; return tex;
  }


  fxAura(x, y, o = {}) {
    const topY = this._tileTop(x, y); const n = Math.max(3, Math.round((o.n ?? 14) * this._fxQ()));
    const r = o.r ?? 0.55, height = o.height ?? 1.4, dur = o.dur || 620, delay = o.delay || 0, mode = o.mode || 'rise';
    for (let i = 0; i < n; i++) {
      const col = i % 2 ? (o.c2 || o.c1 || '#FFE08A') : (o.c1 || '#FFE08A');
      const sp = this._makeGlowSprite(col, 0.16 + Math.random() * 0.14);
      sp.renderOrder = 23; sp.material.opacity = 0; this.world.add(sp);
      const a0 = Math.random() * Math.PI * 2, rr = r * (0.45 + Math.random() * 0.6);
      const life = dur * (0.65 + Math.random() * 0.4), start = delay + (i / n) * dur * 0.55 + Math.random() * 40;
      const swirl = (mode === 'swirl' ? 2.6 : 0.4) * (Math.random() < 0.5 ? 1 : -1);
      const hgt = height * (0.55 + Math.random() * 0.5);
      const fx = { life: -start, dur: life, update: () => {
        if (fx.life < 0) return;
        const p = clamp(fx.life / life, 0, 1);
        if (mode === 'fall') sp.position.set(x + 0.5 + Math.cos(a0) * rr, topY + hgt * (1 - p) + 0.1, y + 0.5 + Math.sin(a0) * rr);
        else { const a = a0 + swirl * p * 1.8; sp.position.set(x + 0.5 + Math.cos(a) * rr * (1 - p * 0.25), topY + 0.15 + hgt * p, y + 0.5 + Math.sin(a) * rr * (1 - p * 0.25)); }
        sp.material.opacity = Math.sin(p * Math.PI) * 0.95;
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
  }

  fxRain(x, y, o = {}) {
    const n = Math.max(2, Math.round((o.n ?? 10) * this._fxQ()));
    const r = o.r ?? 0.9, dur = o.dur || 560, delay = o.delay || 0, kind = o.kind || 'arrow';
    const c1 = o.c1 || '#E8F2FF', c2 = o.c2 || '#FFFFFF';
    for (let i = 0; i < n; i++) {
      const baseTop = this._tileTop(x, y);
      const ox = x + 0.5 + (Math.random() - 0.5) * 2 * r + (Math.random() - 0.5) * 0.5;
      const oz = y + 0.5 + (Math.random() - 0.5) * 2 * r + (Math.random() - 0.5) * 0.5;
      const sp = this._makeGlowSprite(i % 2 ? c1 : c2, 0.2);
      let w = 0.26, h = 0.26, tilt = 0;
      if (kind === 'arrow') { w = 0.13; h = 0.62; tilt = -0.42; }
      else if (kind === 'star') { w = 0.3; h = 0.3; }
      else if (kind === 'snow') { w = 0.22; h = 0.22; }
      else if (kind === 'petal') { w = 0.3; h = 0.18; tilt = Math.random() * 2; }
      else if (kind === 'shard') { w = 0.12; h = 0.52; tilt = 0.2; }
      else if (kind === 'leaf') { w = 0.32; h = 0.18; tilt = Math.random() * 2; }
      else if (kind === 'plus') { w = 0.28; h = 0.28; }
      else if (kind === 'bubble') { w = 0.24; h = 0.24; }
      else if (kind === 'rune') { w = 0.26; h = 0.26; }
      else if (kind === 'orb') { w = 0.32; h = 0.32; }
      sp.material.rotation = tilt; sp.renderOrder = 24; sp.material.opacity = 0; this.world.add(sp);
      const startH = 2.4 + r + Math.random() * 0.5;
      const soft = kind === 'petal' || kind === 'leaf' || kind === 'rune' || kind === 'plus';
      const fallDur = soft ? 340 : 210;
      const st0 = delay + (i / n) * Math.max(60, dur - fallDur) + Math.random() * 40;
      const fx = { life: -st0, dur: fallDur + 90, update: () => {
        if (fx.life < 0) return;
        const t = fx.life, q = clamp(t / fallDur, 0, 1);
        const fall = soft ? q : q * q;
        sp.position.set(ox + (kind === 'arrow' ? -0.22 * (1 - q) : 0), baseTop + startH * (1 - fall) + 0.05, oz + (kind === 'arrow' ? 0.14 * (1 - q) : 0));
        sp.scale.set(w * 1.7, h * 1.7, 1);
        const pre = clamp(t / 60, 0, 1);
        sp.material.opacity = t <= fallDur ? 0.95 * pre : Math.max(0, 1 - (t - fallDur) / 90) * 0.9;
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
  }

  fxDrain(from, to, o = {}) {
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + 0.7;
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + 0.8;
    const n = Math.max(1, Math.round((o.n ?? 5) * this._fxQ()));
    const dur = o.dur || 460, delay = o.delay || 0;
    for (let i = 0; i < n; i++) {
      const sp = this._makeGlowSprite(i % 2 ? (o.c2 || '#FFFFFF') : (o.c1 || '#FF4D7A'), 0.34);
      sp.renderOrder = 33; sp.material.opacity = 0; this.world.add(sp);
      const st0 = delay + i * Math.round(dur * 0.35 / Math.max(1, n));
      const arc = 0.45 + Math.random() * 0.5, side = (Math.random() - 0.5) * 0.7;
      const fx = { life: -st0, dur, update: () => {
        if (fx.life < 0) return;
        const q = clamp(fx.life / dur, 0, 1), e = 1 - Math.pow(1 - q, 1.7);
        sp.position.set(sx + (ex - sx) * e + side * Math.sin(q * Math.PI), sy + (ey - sy) * e + Math.sin(q * Math.PI) * arc, sz + (ez - sz) * e + side * 0.4 * Math.sin(q * Math.PI));
        sp.material.opacity = q < 0.1 ? q / 0.1 : (q > 0.88 ? (1 - q) / 0.12 : 0.95);
      }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
      this._pushFx(fx);
    }
  }

  fxWave(x, y, o = {}, dirFrom, dirTo) {
    const topY = this._tileTop(x, y); const kind = o.kind || 'rings'; const dur = o.dur || 380, delay = o.delay || 0;
    const r1 = o.r1 ?? 1.5; const c1 = o.c1 || '#FFE08A', c2 = o.c2 || '#FFFFFF';
    if (kind === 'chevron') {
      const ang = dirFrom && dirTo ? this._fxAngle(dirFrom, dirTo) : (o.dirAngle ?? 0);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.slashTex, color: new THREE.Color(i === 1 ? c2 : c1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0 }));
        sp.material.rotation = -ang + 0.45;
        sp.position.set(x + 0.5, topY + 0.7, y + 0.5); sp.renderOrder = 29; this.world.add(sp);
        const sc = r1 * (0.75 + i * 0.12);
        this._fxAdd(dur * 0.8, delay + i * 70, (q) => {
          const e = 1 - Math.pow(1 - q, 2.2);
          const s = sc * (0.7 + 0.8 * e);
          sp.position.set(x + 0.5 + Math.cos(ang) * 0.7 * (0.25 + 0.65 * e * r1), topY + 0.7, y + 0.5 + Math.sin(ang) * 0.7 * (0.25 + 0.65 * e * r1));
          sp.scale.set(s, s, 1);
          sp.material.opacity = 0.9 * (1 - q);
        }, () => { this.world.remove(sp); sp.material.dispose(); });
      }
      return;
    }
    const count = kind === 'pulse' ? 1 : kind === 'swirl' ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color: new THREE.Color(i % 2 ? c2 : c1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      m.rotation.x = -Math.PI / 2; m.position.set(x + 0.5, topY + 0.07 + i * 0.015, y + 0.5); m.renderOrder = 4; this.world.add(m);
      const d0 = i * (kind === 'swirl' ? 60 : 90), rr = r1 * (1 - i * 0.14);
      this._fxAdd(dur * (kind === 'pulse' ? 0.7 : 1), delay + d0, (q) => {
        const e = 1 - Math.pow(1 - q, 2.4);
        const s = 0.5 + (rr * 1.5 - 0.5) * e;
        m.scale.set(s, s * (kind === 'swirl' ? (0.65 + 0.35 * Math.sin(q * 6 + i)) : 1), 1);
        m.rotation.z = (kind === 'swirl' ? 2.4 : 0.5) * q * Math.PI * (i % 2 ? -1 : 1);
        m.material.opacity = 0.9 * (1 - q);
      }, () => { this.world.remove(m); m.geometry.dispose(); m.material.dispose(); });
    }
  }


  // ---------- v0.2.9: 화려화된 스킬 VFX 프리미티브 (WebGL) ----------
  _fxSpriteTex(tex, color, size, blending) {
    const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(color), transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: blending === false ? THREE.NormalBlending : THREE.AdditiveBlending });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(size, size, 1); sp.renderOrder = 24;
    this.world.add(sp);
    return sp;
  }
  _fxGroundPlane(tex, color, x, y, z, size, order, opacity, blending) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color || '#FFFFFF'), transparent: true, depthWrite: false, opacity: opacity ?? 0, blending: blending === false ? THREE.NormalBlending : THREE.AdditiveBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + 0.5, this._tileTop(x, y) + z, y + 0.5);
    m.scale.set(size, size, 1);
    m.renderOrder = order ?? 4;
    this.world.add(m);
    return m;
  }
  _fxGroundGlow(x, y, o = {}) {
    const p = this._fxGroundPlane(this.glowTex, o.c1 || '#FFE08A', x, y, o.z ?? 0.05, 0.1, 4.5, 0);
    const r = o.r ?? 1.3, dur = o.dur || 600, delay = o.delay || 0;
    this._fxAdd(dur, delay, (q) => {
      const e = Math.sin(Math.min(1, q * 1.15) * Math.PI);
      const s = r * (0.8 + 0.35 * e);
      p.scale.set(s, s, 1);
      p.material.opacity = (o.alpha ?? 0.6) * e;
    }, () => { this.world.remove(p); p.geometry.dispose(); p.material.dispose(); });
    return p;
  }

  fxSlash(x, y, o = {}) {
    const topY = this._tileTop(x, y); const z = o.z ?? 0.75; const baseAngle = o.angle || 0;
    const mk = (tex, color, rotOff, order) => {
      const sp = this._fxSpriteTex(tex, color, 0.1, true);
      sp.material.rotation = baseAngle + rotOff; sp.position.set(x + 0.5, topY + z, y + 0.5); sp.renderOrder = order;
      return sp;
    };
    const soft = mk(this.slashTex, o.c1 || '#DCEBFF', -0.18, 29);
    const main = mk(this.bladeTex, o.c1 || '#DCEBFF', 0, 30);
    const core = mk(this.bladeTex, o.c2 || '#FFFFFF', 0, 31);
    const scale = o.scale ?? 1.4, dur = o.dur || 220;
    const sparks = [];
    for (let i = 0; i < 4; i++) {
      const sp = this._fxSpriteTex(this.starTex, o.c2 || '#FFFFFF', 0.1, true);
      sp.renderOrder = 32; sp.position.set(x + 0.5, topY + z, y + 0.5); sparks.push(sp);
    }
    this._fxAdd(dur, o.delay || 0, (q) => {
      const e = 1 - Math.pow(1 - q, 3);
      const s = scale * (0.55 + 1.15 * e);
      soft.scale.set(s * 1.5, s * 1.5, 1); main.scale.set(s * 1.75, s * 1.75, 1); core.scale.set(s * 1.15, s * 1.15, 1);
      soft.material.rotation = baseAngle - 0.5 * (1 - e) - 0.15; main.material.rotation = baseAngle - 0.4 * (1 - e); core.material.rotation = main.material.rotation + 0.05;
      soft.material.opacity = 0.5 * (1 - q); main.material.opacity = 0.95 * (1 - q); core.material.opacity = 0.95 * (1 - q);
      for (let i = 0; i < sparks.length; i++) {
        const a = baseAngle + (i - 1.5) * 0.5;
        const rr = scale * 0.55 * e * (0.7 + 0.15 * i);
        sparks[i].position.set(x + 0.5 + Math.cos(a) * rr, topY + z + Math.sin(a) * rr * 0.7, y + 0.5 + 0.18 * Math.sin(a));
        const ss = scale * (0.28 + 0.25 * Math.sin(Math.min(1, q * 2) * Math.PI)) * (0.8 + 0.1 * i);
        sparks[i].scale.set(ss, ss, 1);
        sparks[i].material.opacity = Math.max(0, 1 - q * 1.15);
        sparks[i].material.rotation = q * 2 + i;
      }
    }, () => { for (const sp of [soft, main, core, ...sparks]) { this.world.remove(sp); sp.material.dispose(); } });
  }

  fxCombo(x, y, o = {}) {
    const hits = o.hits ?? 3, dur = o.dur || 240, baseDelay = o.delay || 0;
    const c1 = o.c1 || '#DCEBFF', c2 = o.c2 || '#FFFFFF';
    const scale = o.scale ?? 1.35;
    const topY = this._tileTop(x, y);
    for (let i = 0; i < hits; i++) {
      const ang = (o.angle || 0) + (i % 2 ? 0.9 : -0.7) + i * 0.35;
      this.fxSlash(x, y, { angle: ang, scale: scale * (0.92 + (i === hits - 1 ? 0.3 : 0)), c1, c2, dur: dur * 0.9, delay: baseDelay + i * 70, z: 0.72 + i * 0.03 });
      this.fxBurst(x, y, { n: 6, speed: 2.6, up: 0.7, size: 0.2, dur: 300, c1, c2, delay: baseDelay + i * 70 + 20, mode: 'radial' });
    }
    const star = this._fxSpriteTex(this.starTex, c2, 0.1, true); star.position.set(x + 0.5, topY + 0.78, y + 0.5); star.renderOrder = 33;
    this._fxAdd(300, baseDelay + (hits - 1) * 70, (q) => {
      const s = scale * 1.9 * (0.4 + 0.8 * Math.sin(Math.min(1, q * 1.4) * Math.PI));
      star.scale.set(s, s, 1); star.material.opacity = Math.sin(q * Math.PI) * 0.95; star.material.rotation = q * 1.6;
    }, () => { this.world.remove(star); star.material.dispose(); });
  }

  fxSwordWave(from, to, o = {}) {
    if (!from || !to) return;
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + (o.z ?? 0.8);
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + (o.z ?? 0.8);
    const ang = o.angle ?? this._fxAngle(from, to);
    const dur = o.dur || 300, delay = o.delay || 0, size = o.size ?? 1.35;
    const c1 = o.c1 || '#DCEBFF', c2 = o.c2 || '#FFFFFF';
    const blades = [];
    for (let i = 0; i < 3; i++) {
      const sp = this._fxSpriteTex(this.bladeTex, i === 1 ? c2 : c1, 0.1, true);
      sp.material.rotation = -ang + 0.9; sp.renderOrder = 30 + i;
      blades.push(sp);
    }
    const trail = [];
    for (let i = 0; i < 8; i++) { const sp = this._fxSpriteTex(this.starTex, i % 2 ? c2 : c1, 0.1, true); sp.renderOrder = 29; trail.push(sp); }
    this._fxAdd(dur, delay, (q) => {
      const e = 1 - Math.pow(1 - q, 1.6);
      for (let i = 0; i < blades.length; i++) {
        const tq = Math.max(0, e - i * 0.09);
        blades[i].position.set(sx + (ex - sx) * tq, sy + (ey - sy) * tq + Math.sin(q * Math.PI) * 0.22 + (1 - i) * 0.06, sz + (ez - sz) * tq);
        const ss = size * (1.55 - i * 0.28) * (0.6 + 0.6 * Math.sin(Math.min(1, q * 1.4) * Math.PI));
        blades[i].scale.set(ss * 1.35, ss, 1);
        blades[i].material.opacity = (i === 0 ? 0.55 : 0.95) * Math.sin(Math.min(1, q * 1.08) * Math.PI);
        blades[i].material.rotation = -ang + 0.75 + (i - 1) * 0.15;
      }
      for (let i = 0; i < trail.length; i++) {
        const tq = Math.max(0, e - (i + 1) * 0.055);
        trail[i].position.set(sx + (ex - sx) * tq + (Math.random() - 0.5) * 0.16, sy + (ey - sy) * tq + Math.sin(tq * Math.PI) * 0.22 + (Math.random() - 0.5) * 0.2, sz + (ez - sz) * tq + (Math.random() - 0.5) * 0.16);
        const ss = size * 0.24 * (1 - i / trail.length) * (0.7 + 0.5 * Math.sin(q * Math.PI));
        trail[i].scale.set(ss, ss, 1); trail[i].material.opacity = Math.sin(Math.min(1, q * 1.1) * Math.PI) * 0.8 * (1 - i / trail.length);
        trail[i].material.rotation = q * 4 + i;
      }
    }, () => { for (const sp of [...blades, ...trail]) { this.world.remove(sp); sp.material.dispose(); } });
  }

  fxFireball(x, y, o = {}) {
    const topY = this._tileTop(x, y); const size = o.size ?? 1.6, dur = o.dur || 560, delay = o.delay || 0;
    const c1 = o.c1 || '#FF6B2C', c2 = o.c2 || '#FFD45C', c3 = o.c3 || '#FFF3C4';
    const core = this._makeGlowSprite(c3, 0.1), mid = this._makeGlowSprite(c2, 0.1), outerGlow = this._makeGlowSprite(c1, 0.1);
    core.renderOrder = 30; mid.renderOrder = 29; outerGlow.renderOrder = 28;
    for (const sp of [core, mid, outerGlow]) { sp.position.set(x + 0.5, topY + 0.65, y + 0.5); this.world.add(sp); }
    this.fxRing(x, y, { c1: c2, c2: c3, r0: 0.3, r1: size * 1.35, dur: dur * 0.8, delay });
    this.fxRing(x, y, { c1, r0: 0.55, r1: size * 1.75, dur: dur * 0.95, delay: delay + 50 });
    this.fxBurst(x, y, { n: 16, speed: 2.6, up: 1.5, size: 0.26, dur: dur * 0.85, c1, c2, mode: 'fountain', delay });
    this.fxBurst(x, y, { n: 12, speed: 3.0, up: 0.7, size: 0.22, dur: dur * 0.7, c1: c2, c2: c3, mode: 'radial', delay: delay + 40 });
    this.fxEmbers(x, y, { n: 12, r: size * 0.55, height: 1.8, dur: dur + 300, c1, c2, delay: delay + 60 });
    this.fxMist(x, y, { n: 5, c1: '#6A5148', r: size * 0.5, dur: dur + 260, delay: delay + 120, rise: 0.7, size: 0.9 });
    this._fxGroundGlow(x, y, { c1, r: size * 1.35, dur, delay, alpha: 0.55 });
    this._fxAdd(dur, delay, (q) => {
      const e2 = 1 - Math.pow(1 - Math.min(1, q * 1.6), 2.2);
      const s1 = size * (0.4 + 1.15 * e2);
      core.scale.set(s1 * 0.55, s1 * 0.55, 1); core.material.opacity = 0.98 * Math.pow(1 - q, 1.6);
      mid.scale.set(s1 * 0.95, s1 * 0.95, 1); mid.material.opacity = 0.9 * (1 - q) * (0.7 + 0.3 * Math.sin(q * 30));
      outerGlow.scale.set(s1 * 1.5, s1 * 1.5, 1); outerGlow.material.opacity = 0.75 * (1 - q) * e2;
    }, () => { for (const sp of [core, mid, outerGlow]) { this.world.remove(sp); sp.material.dispose(); } });
  }

  fxShards(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const n = Math.max(3, Math.round((o.n ?? 7) * this._fxQ() * 1.3));
    const dur = o.dur || 620, delay = o.delay || 0, size = o.size ?? 1.0;
    const c1 = o.c1 || '#DFF8FF', c2 = o.c2 || '#7FD3FF';
    this.fxRing(x, y, { c1: c2, c2: c1, r0: 0.3, r1: 1.15 * size, dur: 420, delay });
    this._fxGroundGlow(x, y, { c1: c2, r: 1.2 * size, dur: dur * 0.9, delay, alpha: 0.38 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const rr = 0.10 + Math.random() * 0.34;
      const px = x + 0.5 + Math.cos(a) * rr, pz = y + 0.5 + Math.sin(a) * rr;
      const hgt = (0.75 + Math.random() * 0.65) * size;
      const wid = (0.26 + Math.random() * 0.12) * size;
      const sp = this._fxSpriteTex(this.shardTex, i % 3 === 0 ? c1 : c2, 0.1, true);
      sp.renderOrder = 26; sp.material.rotation = (Math.random() - 0.5) * 0.5;
      sp.position.set(px, topY + 0.02, pz);
      const st0 = delay + i * 26 + Math.random() * 40;
      const life = dur * (0.8 + Math.random() * 0.35);
      this._fxAdd(life, st0, (q) => {
        const rise = Math.min(1, q / 0.22);
        const e = 1 - Math.pow(1 - rise, 3);
        const out = q > 0.62 ? Math.max(0, 1 - (q - 0.62) / 0.38) : 1;
        const sh = hgt * (0.2 + 0.8 * e) * (0.9 + 0.1 * Math.sin(q * 26 + i));
        sp.scale.set(wid * (0.9 + 0.1 * e), sh, 1);
        sp.position.set(px, topY + 0.02 + sh * 0.48, pz);
        sp.material.opacity = (0.85 + 0.15 * Math.sin(q * 30 + i)) * Math.min(1, q / 0.08) * out;
      }, () => { this.world.remove(sp); sp.material.dispose(); });
      if (i % 2 === 0) this.fxBurst(x, y, { n: 4, speed: 2.0, up: 0.9, size: 0.14, dur: 340, c1, c2: '#FFFFFF', delay: st0 + Math.round(life * 0.55) });
    }
    this.fxSparkle(x, y, { n: 6, r: 0.5 * size, c1, c2: '#FFFFFF', dur: dur * 0.9, delay: delay + 60 });
  }

  fxFrost(x, y, o = {}) {
    const dur = o.dur || 560, delay = o.delay || 0, r = o.r ?? 1.0;
    const c1 = o.c1 || '#CFF4FF', c2 = o.c2 || '#7FD3FF';
    const disc = this._fxGroundPlane(this.frostTex, c1, x, y, 0.07, 1, 3.0, 0);
    this._fxAdd(dur, delay, (q) => {
      const inQ = Math.min(1, q / 0.2), outQ = q > 0.66 ? (1 - q) / 0.34 : 1;
      const s = r * 2.1 * (0.75 + 0.45 * inQ);
      disc.scale.set(s, s, 1); disc.rotation.z = q * 0.8;
      disc.material.opacity = 0.9 * inQ * outQ;
    }, () => { this.world.remove(disc); disc.geometry.dispose(); disc.material.dispose(); });
    this.fxRing(x, y, { c1, c2: '#FFFFFF', r0: 0.35, r1: 1.15 * r, dur: dur * 0.85, delay });
    this.fxRing(x, y, { c1: c2, r0: 0.5, r1: 1.5 * r, dur: dur, delay: delay + 70 });
    this.fxRain(x, y, { n: 10, r: r * 0.75, dur: dur * 0.9, kind: 'snow', c1, c2: '#FFFFFF', delay: delay + 40 });
    this.fxSparkle(x, y, { n: 6, r: r * 0.6, c1, c2: '#FFFFFF', dur: dur, delay: delay + 48 });
    this.fxMist(x, y, { n: 4, c1, c2: '#FFFFFF', r: r * 0.6, dur: dur + 200, delay: delay + 60, alpha: 0.24, rise: 0.5 });
  }

  fxMist(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const n = Math.max(2, Math.round((o.n ?? 6) * this._fxQ() * 1.2));
    const dur = o.dur || 620, delay = o.delay || 0, r = o.r ?? 0.55, rise = o.rise ?? 0.9;
    const c1 = o.c1 || '#BFE9FF', c2 = o.c2 || '#FFFFFF';
    for (let i = 0; i < n; i++) {
      const sp = this._fxSpriteTex(this.glowTex, i % 2 ? c2 : c1, 0.1, false);
      sp.renderOrder = 23;
      const a = Math.random() * Math.PI * 2, rr = r * (0.3 + Math.random() * 0.7);
      const px = x + 0.5 + Math.cos(a) * rr, pz = y + 0.5 + Math.sin(a) * rr;
      const sz = (o.size ?? 0.8) * (0.7 + Math.random() * 0.6);
      const life = dur * (0.75 + Math.random() * 0.35);
      const dx = Math.cos(a) * rr * 0.4, dz = Math.sin(a) * rr * 0.4;
      this._fxAdd(life, delay + Math.random() * 80, (q) => {
        const e = 1 - Math.pow(1 - q, 1.8);
        sp.position.set(px + dx * e, topY + 0.15 + rise * e, pz + dz * e);
        const s = sz * (0.7 + 0.9 * e);
        sp.scale.set(s, s * 0.8, 1);
        sp.material.opacity = Math.sin(q * Math.PI) * (o.alpha ?? 0.32);
      }, () => { this.world.remove(sp); sp.material.dispose(); });
    }
  }

  fxLightning(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const dur = o.dur || 300, delay = o.delay || 0, width = o.width ?? 0.24;
    const c1 = o.c1 || '#BFE4FF', c2 = o.c2 || '#FFFFFF';
    const branches = o.branches ?? 3, skyH = o.height ?? 4.2;
    const rnd = (a) => (Math.random() - 0.5) * a;
    const buildBolt = (startX, startZ, startY, endX, endY, endZ, segs, jit) => {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; const taper = Math.sin(t * Math.PI);
        pts.push({ x: startX + (endX - startX) * t + rnd(jit) * taper, y: startY + (endY - startY) * t, z: startZ + (endZ - startZ) * t + rnd(jit) * taper });
      }
      return pts;
    };
    const bolts = [];
    const mainPts = buildBolt(x + 0.5 + rnd(0.5), y + 0.5 + rnd(0.5), topY + skyH, x + 0.5, topY + 0.05, y + 0.5, 10, 0.7);
    bolts.push({ pts: mainPts, w: width });
    for (let b = 0; b < branches; b++) {
      const anchor = 2 + Math.floor(Math.random() * 5);
      const a = mainPts[anchor];
      const dir = Math.random() < 0.5 ? -1 : 1;
      const bp = []; const len = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i <= len; i++) {
        const t = i / len;
        bp.push({ x: a.x + dir * t * (0.7 + Math.random() * 0.5), y: a.y - t * (0.55 + Math.random() * 0.4), z: a.z + rnd(0.8) });
      }
      bolts.push({ pts: bp, w: width * 0.55 });
    }
    const sprites = [];
    for (const b of bolts) {
      const per = 4;
      for (let i = 0; i < b.pts.length - 1; i++) {
        const p0 = b.pts[i], p1 = b.pts[i + 1];
        for (let k = 0; k < per; k++) {
          const t = k / per;
          const outer = this._fxSpriteTex(this.glowTex, c1, b.w * 2.4, true); outer.renderOrder = 31;
          const core = this._fxSpriteTex(this.glowTex, c2, b.w * 1.05, true); core.renderOrder = 32;
          outer.position.set(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.z + (p1.z - p0.z) * t);
          core.position.copy(outer.position);
          sprites.push({ outer, core, ph: Math.random() * 6.28 });
        }
      }
    }
    const groundFlash = this._makeGlowSprite(c2, 0.1); groundFlash.renderOrder = 33; groundFlash.position.set(x + 0.5, topY + 0.35, y + 0.5); this.world.add(groundFlash);
    this.fxRing(x, y, { c1: c2, c2: c1, r0: 0.35, r1: 1.5, dur: 420, delay: delay + 20 });
    this.fxBurst(x, y, { n: 10, speed: 2.8, up: 1.2, size: 0.2, dur: 380, c1, c2, delay: delay + 30, mode: 'radial' });
    if (o.scorch !== false) this.fxScorch(x, y, { dur: Math.max(dur * 2.2, 520), delay: delay + 30 });
    this._fxAdd(dur, delay, (q) => {
      const fl = (q < 0.18) ? 1 : (0.55 + 0.45 * Math.sin(q * 70 + x + y)) * (1 - q);
      for (const s of sprites) {
        const f = clamp(fl * (0.72 + 0.28 * Math.sin(q * 46 + s.ph)), 0, 1);
        s.outer.material.opacity = f * 0.75; s.core.material.opacity = f;
      }
      const gs = 1.6 * (0.6 + 0.7 * Math.min(1, q * 4));
      groundFlash.scale.set(gs, gs * 0.6, 1); groundFlash.material.opacity = clamp(fl * 0.9, 0, 1) * 0.85;
    }, () => {
      for (const s of sprites) { this.world.remove(s.outer); s.outer.material.dispose(); this.world.remove(s.core); s.core.material.dispose(); }
      this.world.remove(groundFlash); groundFlash.material.dispose();
    });
  }

  fxArc(from, to, o = {}) {
    if (!from || !to) return;
    const fTop = this._tileTop(from.x, from.y), tTop = this._tileTop(to.x, to.y);
    const sx = from.x + 0.5, sz = from.y + 0.5, sy = fTop + (o.z ?? 0.8);
    const ex = to.x + 0.5, ez = to.y + 0.5, ey = tTop + (o.z ?? 0.8);
    const n = o.n ?? 3, dur = o.dur || 240, delay = o.delay || 0, width = o.width ?? 0.18;
    const c1 = o.c1 || '#BFE4FF', c2 = o.c2 || '#FFFFFF';
    for (let a = 0; a < n; a++) {
      const sprites = [];
      const segs = 7; const pts = [];
      const side = (Math.random() - 0.5) * 0.9;
      const arc = 0.3 + Math.random() * 0.5;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; const bump = Math.sin(t * Math.PI);
        pts.push({ x: sx + (ex - sx) * t + (Math.random() - 0.5) * 0.35 * bump + side * bump * 0.3, y: sy + (ey - sy) * t + arc * bump + (Math.random() - 0.5) * 0.3 * bump, z: sz + (ez - sz) * t + (Math.random() - 0.5) * 0.35 * bump });
      }
      for (let i = 0; i < segs; i++) {
        for (let k = 0; k < 4; k++) {
          const t = k / 4; const p0 = pts[i], p1 = pts[i + 1];
          const outer = this._fxSpriteTex(this.glowTex, c1, width * 2.6, true); outer.renderOrder = 31;
          const core = this._fxSpriteTex(this.glowTex, c2, width * 1.1, true); core.renderOrder = 32;
          outer.position.set(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.z + (p1.z - p0.z) * t);
          core.position.copy(outer.position);
          sprites.push({ outer, core, ph: Math.random() * 6.28 });
        }
      }
      this._fxAdd(dur, delay + a * 35, (q) => {
        const fl = clamp((q < 0.25 ? 1 : (0.5 + 0.5 * Math.sin(q * 60))) * (1 - q), 0, 1);
        for (const s of sprites) { const f = clamp(fl * (0.7 + 0.3 * Math.sin(q * 44 + s.ph)), 0, 1); s.outer.material.opacity = f * 0.75; s.core.material.opacity = f; }
      }, () => { for (const s of sprites) { this.world.remove(s.outer); s.outer.material.dispose(); this.world.remove(s.core); s.core.material.dispose(); } });
    }
  }

  fxScorch(x, y, o = {}) {
    const dur = o.dur || 700, delay = o.delay || 0;
    const m = this._fxGroundPlane(this.scorchTex, '#FFFFFF', x, y, 0.065, 1, 3.1, 0);
    this._fxAdd(dur, delay, (q) => {
      const inQ = Math.min(1, q / 0.12), outQ = q > 0.55 ? Math.max(0, 1 - (q - 0.55) / 0.45) : 1;
      const s = 1.25 + 0.25 * (1 - Math.pow(1 - q, 2));
      m.scale.set(s, s, 1); m.material.opacity = 0.9 * inQ * outQ;
    }, () => { this.world.remove(m); m.geometry.dispose(); m.material.dispose(); });
    this.fxBurst(x, y, { n: 5, speed: 1.1, up: 1.2, size: 0.16, dur: dur * 0.8, c1: o.c1 || '#FF8A3C', c2: '#FFD45C', delay: delay + 40, mode: 'fountain' });
  }

  fxCircle(x, y, o = {}) {
    const topY = this._tileTop(x, y); const r = o.r ?? 0.75, dur = o.dur || 600, delay = o.delay || 0, spin = o.spin ?? 1;
    const c1 = o.c1 || '#FFD45C', c2 = o.c2 || '#FFFFFF';
    this._fxGroundGlow(x, y, { c1, r: r * 1.75, dur, delay, alpha: 0.5 });
    const outerPlane = this._fxGroundPlane(this._runeTexture(o.glyph), c1, x, y, 0.08, 1, 3.2, 0);
    const innerPlane = this._fxGroundPlane(this._runeTexture(o.glyph), c2, x, y, 0.085, 1, 3.4, 0);
    const motes = [];
    for (let i = 0; i < 8; i++) { const sp = this._fxSpriteTex(this.starTex, i % 2 ? c2 : c1, 0.1, true); sp.renderOrder = 12; motes.push(sp); }
    this._fxAdd(dur, delay, (q) => {
      const inQ = Math.min(1, q / 0.16), outQ = q > 0.70 ? (1 - q) / 0.30 : 1;
      const s = r * 2.0 * (1.28 - 0.28 * inQ);
      outerPlane.scale.set(s * 1.08, s * 1.08, 1); outerPlane.rotation.z = spin * q * Math.PI * 2;
      innerPlane.scale.set(s * 0.78, s * 0.78, 1); innerPlane.rotation.z = -spin * q * Math.PI * 2 * 0.7 + 0.4;
      outerPlane.material.opacity = 0.95 * inQ * outQ; innerPlane.material.opacity = 0.85 * inQ * outQ * (0.75 + 0.25 * Math.sin(q * 24));
      for (let i = 0; i < motes.length; i++) {
        const a = i * 0.785 + q * 2.4 * spin;
        const rr = r * (0.75 + 0.25 * Math.sin(q * 9 + i));
        motes[i].position.set(x + 0.5 + Math.cos(a) * rr, topY + 0.12 + q * 0.9 + 0.15 * Math.sin(q * 6 + i), y + 0.5 + Math.sin(a) * rr);
        const ss = 0.2 * (0.6 + 0.4 * Math.sin(q * 10 + i));
        motes[i].scale.set(ss, ss, 1); motes[i].material.opacity = Math.sin(Math.min(1, q * 1.2) * Math.PI) * outQ * 0.9;
        motes[i].material.rotation = q * 2 + i;
      }
    }, () => {
      this.world.remove(outerPlane); outerPlane.geometry.dispose(); outerPlane.material.dispose();
      this.world.remove(innerPlane); innerPlane.geometry.dispose(); innerPlane.material.dispose();
      for (const sp of motes) { this.world.remove(sp); sp.material.dispose(); }
    });
  }
  fxRune(x, y, o = {}) { return this.fxCircle(x, y, o); }

  fxPillar(x, y, o = {}) {
    const topY = this._tileTop(x, y); const width = o.width ?? 0.8, height = o.height ?? 2.4, dur = o.dur || 420, delay = o.delay || 0;
    const c1 = o.c1 || '#FFE08A', c2 = o.c2 || '#FFFFFF';
    const layers = [
      { sp: this._makeGlowSprite(c1, 1), w: 2.1, h: 1.0, op: 0.55, order: 21 },
      { sp: this._makeGlowSprite(c1, 1), w: 1.35, h: 1.0, op: 0.78, order: 22 },
      { sp: this._makeGlowSprite(c2, 1), w: 0.7, h: 0.94, op: 0.95, order: 23 },
    ];
    for (const L of layers) { L.sp.renderOrder = L.order; L.sp.material.opacity = 0; this.world.add(L.sp); }
    const streaks = [];
    for (let i = 0; i < 6; i++) { const sp = this._fxSpriteTex(this.starTex, c2, 0.1, true); sp.renderOrder = 24; streaks.push(sp); }
    this._fxGroundGlow(x, y, { c1, r: width * 1.5, dur: dur + 120, delay, alpha: 0.5 });
    this._fxAdd(dur, delay, (q) => {
      const rise = Math.min(1, q / 0.22);
      const e = 1 - Math.pow(1 - rise, 3);
      const fade = q > 0.55 ? Math.max(0, 1 - (q - 0.55) / 0.45) : 1;
      const h = height * (0.35 + 0.65 * rise) * (0.92 + 0.08 * Math.sin(q * 30));
      for (const L of layers) {
        const w = width * L.w * (0.85 + 0.2 * Math.sin(q * 22 + x + L.w));
        L.sp.scale.set(w * 1.38, h * L.h * 1.25, 1);
        L.sp.position.set(x + 0.5, topY + 0.1 + h * (L.h * 0.5), y + 0.5);
        L.sp.material.opacity = L.op * fade * e;
      }
      for (let i = 0; i < streaks.length; i++) {
        const ph = ((i / streaks.length) + q * 0.9) % 1;
        const a = i * 1.3 + x;
        const rr = width * 0.42 * (0.5 + 0.5 * Math.sin(q * 12 + i));
        streaks[i].position.set(x + 0.5 + Math.cos(a) * rr, topY + 0.15 + h * ph, y + 0.5 + Math.sin(a) * rr);
        const ss = 0.22 * (0.6 + 0.4 * Math.sin(ph * Math.PI));
        streaks[i].scale.set(ss, ss, 1); streaks[i].material.opacity = Math.sin(ph * Math.PI) * 0.9 * fade * e;
        streaks[i].material.rotation = q * 3 + i;
      }
    }, () => {
      for (const L of layers) { this.world.remove(L.sp); L.sp.material.dispose(); }
      for (const sp of streaks) { this.world.remove(sp); sp.material.dispose(); }
    });
  }

  fxFlash(x, y, o = {}) {
    const topY = this._tileTop(x, y); const z = o.z ?? 0.55;
    const outer = this._makeGlowSprite(o.c1 || '#FFE08A', 0.1); const inner = this._makeGlowSprite(o.c2 || '#FFFFFF', 0.1);
    const star = this._fxSpriteTex(this.starTex, o.c2 || '#FFFFFF', 0.1, true);
    outer.renderOrder = 26; inner.renderOrder = 27; star.renderOrder = 28;
    outer.material.opacity = 0; inner.material.opacity = 0;
    outer.position.set(x + 0.5, topY + z, y + 0.5); inner.position.copy(outer.position); star.position.copy(outer.position);
    this.world.add(outer); this.world.add(inner);
    const size = o.size ?? 2.0, dur = o.dur || 260, delay = o.delay || 0;
    this._fxAdd(dur, delay, (q) => {
      const e = 1 - Math.pow(1 - q, 2.5);
      const s = size * (0.45 + 0.95 * e);
      outer.scale.set(s, s, 1); inner.scale.set(s * 0.5, s * 0.5, 1); star.scale.set(s * 1.25, s * 1.25, 1);
      outer.material.opacity = 0.95 * (1 - q); inner.material.opacity = 0.9 * (1 - q) * (1 - q); star.material.opacity = 0.9 * (1 - q) * (1 - q * 0.5);
      star.material.rotation = q * 0.9;
    }, () => { this.world.remove(outer); outer.material.dispose(); this.world.remove(inner); inner.material.dispose(); this.world.remove(star); star.material.dispose(); });
    this.fxRing(x, y, { c1: o.c1 || '#FFE08A', r0: 0.25, r1: Math.max(0.9, size * 0.5), dur: Math.min(dur, 320), delay });
  }

  fxAuraPulse(x, y, o = {}) {
    const topY = this._tileTop(x, y); const dur = o.dur || 700, delay = o.delay || 0, r = o.r ?? 0.9, height = o.height ?? 2.2;
    const c1 = o.c1 || '#FFE9A8', c2 = o.c2 || '#7BF29A';
    const pillarA = this._makeGlowSprite(c1, 0.1), pillarB = this._makeGlowSprite(c2, 0.1);
    pillarA.renderOrder = 21; pillarB.renderOrder = 22;
    for (const sp of [pillarA, pillarB]) { sp.material.opacity = 0; sp.position.set(x + 0.5, topY + height * 0.45, y + 0.5); this.world.add(sp); }
    this.fxRing(x, y, { c1, c2, r0: 0.3, r1: r * 1.3, dur: dur * 0.8, delay });
    this.fxRing(x, y, { c1: c2, c2: '#FFFFFF', r0: 0.45, r1: r * 1.65, dur: dur * 0.95, delay: delay + 90 });
    this._fxGroundGlow(x, y, { c1, r: r * 1.5, dur, delay, alpha: 0.55 });
    this.fxSparkle(x, y, { n: 10, r: r * 0.55, c1, c2: '#FFFFFF', dur: dur * 1.05, delay: delay + 40, rise: height * 0.75 });
    if (o.leaves) this.fxLeaves(x, y, { n: 8, r: r * 0.7, c1: '#7BD86A', c2, dur: dur * 1.1, delay: delay + 20 });
    this._fxAdd(dur, delay, (q) => {
      const rise = Math.min(1, q / 0.25), e = 1 - Math.pow(1 - rise, 3);
      const fade = q > 0.52 ? Math.max(0, 1 - (q - 0.52) / 0.48) : 1;
      const h = height * (0.45 + 0.55 * e) * (0.95 + 0.05 * Math.sin(q * 26));
      const w = r * (1.1 + 0.2 * Math.sin(q * 18));
      pillarA.scale.set(w * 1.5, h, 1); pillarB.scale.set(w * 0.7, h * 0.92, 1);
      pillarA.position.y = topY + 0.1 + h * 0.5; pillarB.position.y = pillarA.position.y;
      pillarA.material.opacity = 0.5 * fade * e; pillarB.material.opacity = 0.7 * fade * e;
    }, () => { for (const sp of [pillarA, pillarB]) { this.world.remove(sp); sp.material.dispose(); } });
  }

  fxSparkle(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const n = Math.max(2, Math.round((o.n ?? 8) * this._fxQ() * 1.3));
    const dur = o.dur || 700, delay = o.delay || 0, r = o.r ?? 0.5, rise = o.rise ?? 1.0;
    const c1 = o.c1 || '#FFE27A', c2 = o.c2 || '#FFFFFF';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.2 + Math.random() * 0.8);
      const px = x + 0.5 + Math.cos(a) * rr, pz = y + 0.5 + Math.sin(a) * rr;
      const sp = this._fxSpriteTex(this.starTex, i % 2 ? c1 : c2, 0.1, true);
      sp.renderOrder = 27;
      const sz = (o.size ?? 0.32) * (0.6 + Math.random() * 0.7);
      const life = dur * (0.7 + Math.random() * 0.4);
      const st0 = delay + Math.random() * 120;
      this._fxAdd(life, st0, (q) => {
        sp.position.set(px, topY + 0.35 + rise * q + 0.12 * Math.sin(q * 8 + i), pz);
        const tw = 0.55 + 0.45 * Math.sin(q * 26 + i * 1.7);
        sp.scale.set(sz * (0.6 + 0.6 * tw), sz * (0.6 + 0.6 * tw), 1);
        sp.material.opacity = Math.sin(q * Math.PI) * (0.55 + 0.45 * tw);
        sp.material.rotation = q * 2.4 + i;
      }, () => { this.world.remove(sp); sp.material.dispose(); });
    }
  }

  fxEmbers(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const n = Math.max(3, Math.round((o.n ?? 12) * this._fxQ() * 1.3));
    const dur = o.dur || 900, delay = o.delay || 0, r = o.r ?? 0.5, height = o.height ?? 1.8;
    const c1 = o.c1 || '#FF7A2C', c2 = o.c2 || '#FFD45C';
    this._fxGroundGlow(x, y, { c1, r: r * 1.5, dur: dur * 0.7, delay, alpha: 0.34 });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = r * (0.15 + Math.random() * 0.85);
      const px = x + 0.5 + Math.cos(a) * rr, pz = y + 0.5 + Math.sin(a) * rr;
      const sp = this._fxSpriteTex(this.glowTex, i % 2 ? c2 : c1, 0.1, true);
      sp.renderOrder = 24;
      const sz = (o.size ?? 0.2) * (0.5 + Math.random() * 0.7);
      const life = dur * (0.65 + Math.random() * 0.45);
      const st0 = delay + Math.random() * dur * 0.35;
      const drift = (Math.random() - 0.5) * 0.7;
      this._fxAdd(life, st0, (q) => {
        sp.position.set(px + drift * q + Math.sin(q * 9 + i) * 0.12, topY + 0.12 + height * q, pz + Math.cos(q * 7 + i) * 0.1);
        const tw = 0.5 + 0.5 * Math.sin(q * 34 + i * 2.1);
        const s = sz * (1 - q * 0.5) * (0.7 + 0.5 * tw);
        sp.scale.set(s, s, 1);
        sp.material.opacity = Math.sin(q * Math.PI) * (0.55 + 0.45 * tw);
      }, () => { this.world.remove(sp); sp.material.dispose(); });
    }
  }

  fxLeaves(x, y, o = {}) {
    const topY = this._tileTop(x, y);
    const n = Math.max(3, Math.round((o.n ?? 8) * this._fxQ() * 1.3));
    const dur = o.dur || 900, delay = o.delay || 0, r = o.r ?? 0.65, height = o.height ?? 1.6;
    const c1 = o.c1 || '#7BD86A', c2 = o.c2 || '#B7F0C8';
    for (let i = 0; i < n; i++) {
      const sp = this._fxSpriteTex(this.leafTex, i % 2 ? c1 : c2, 0.1, true);
      sp.renderOrder = 25;
      const sz = (o.size ?? 0.34) * (0.6 + Math.random() * 0.7);
      const a0 = Math.random() * Math.PI * 2, rr = r * (0.35 + Math.random() * 0.7);
      const swirl = (o.swirl ?? 2.2) * (Math.random() < 0.5 ? 1 : -1);
      const life = dur * (0.7 + Math.random() * 0.4);
      const st0 = delay + Math.random() * dur * 0.3;
      this._fxAdd(life, st0, (q) => {
        const a = a0 + swirl * q * 1.8;
        sp.position.set(x + 0.5 + Math.cos(a) * rr * (1 - q * 0.25), topY + 0.2 + height * q + Math.sin(q * 6 + i) * 0.1, y + 0.5 + Math.sin(a) * rr * (1 - q * 0.25));
        sp.scale.set(sz * 1.4, sz, 1);
        sp.material.opacity = Math.sin(q * Math.PI) * 0.9;
        sp.material.rotation = a + q * 5;
      }, () => { this.world.remove(sp); sp.material.dispose(); });
    }
  }

  fxBolt(x, y, o = {}) { return this.fxLightning(x, y, { ...o, branches: o.branches ?? 2, scorch: o.scorch ?? false }); }

  _initMotes() {
    this.motes = [];
    const theme = this._stageTheme(this.stage || { ground: [], mapW: 1, mapH: 1 });
    this.ambientTheme = theme;
    const defs = {
      meadow: { n: 30, cols: ['#FFE9B0', '#FFF6DC', '#FFD6E4', '#FFF1BF'], size: [0.06, 0.16], vy: [0.03, 0.09], vx: [0.08, 0.22] },
      forest: { n: 30, cols: ['#F4FF9A', '#FFF7C4', '#E0A05A', '#FFF2A8'], size: [0.07, 0.17], vy: [-0.04, 0.07], vx: [0.05, 0.18] },
      fire:   { n: 34, cols: ['#FF8A2C', '#FFD45C', '#FFB24A', '#B8B8BE'], size: [0.07, 0.2], vy: [0.12, 0.3], vx: [0.05, 0.2] }
    }[theme] || { n: 26, cols: ['#FFE9B0', '#FFF6DC'], size: [0.07, 0.15], vy: [0.03, 0.07], vx: [0.08, 0.18] };
    const n = defs.n;
    const W = this.stage.mapW, H = this.stage.mapH;
    for (let i = 0; i < n; i++) {
      const col = defs.cols[i % defs.cols.length];
      const sp = this._makeGlowSprite(col, defs.size[0] + Math.random() * (defs.size[1] - defs.size[0]));
      sp.position.set(Math.random() * W, 0.4 + Math.random() * 2.8, Math.random() * H);
      sp.material.opacity = 0.25 + Math.random() * 0.35;
      this.world.add(sp);
      this.motes.push({
        sp, vx: defs.vx[0] + Math.random() * (defs.vx[1] - defs.vx[0]), vy: defs.vy[0] + Math.random() * (defs.vy[1] - defs.vy[0]),
        ph: Math.random() * 6.28, base: sp.material.opacity
      });
    }
  }

  // ---------- 루프 ----------
  start() {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    requestAnimationFrame(this._loop);
  }
  stop() { this.running = false; }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    // v2.7: 히트스톱(스킬 명중 순간 수십 ms 프레임 정지) — 정지 중에는 업데이트 없이 현재 프레임만 유지
    const nowMs = performance.now();
    if (this.hitstopUntil && nowMs < this.hitstopUntil) { this.renderer.render(this.scene, this.camera); return; }
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    // 물결 흐름
    if (this.waterMat && this.waterMat.map) {
      this.waterMat.map.offset.x += dt * 0.035;
      this.waterMat.map.offset.y += dt * 0.018;
    }
    // 불꽃
    if (this.fireTiles.length) {
      if (this.fireLight) this.fireLight.intensity = 2.0 + Math.sin(this.time * 9) * 0.35 + Math.sin(this.time * 23) * 0.18;
      if (this.fxQuality > 0 && Math.random() < dt * 26 * (this.fxQuality === 2 ? 1.4 : 0.8)) {
        const f = this.fireTiles[Math.floor(Math.random() * this.fireTiles.length)];
        const sp = this._makeGlowSprite(Math.random() < 0.5 ? '#FF8A2C' : '#FFD45C', 0.28 + Math.random() * 0.3);
        sp.position.set(f.x + 0.15 + Math.random() * 0.7, f.topY + 0.15, f.y + 0.15 + Math.random() * 0.7);
        this.world.add(sp);
        const vy = 0.9 + Math.random() * 0.8, vx = (Math.random() - 0.5) * 0.3;
        const fx = { sprite: sp, life: 0, dur: 620 + Math.random() * 300, update: (d, p) => {
          sp.position.y += vy * d; sp.position.x += vx * d;
          sp.material.opacity = 0.85 * (1 - p);
          sp.scale.setScalar((0.3 + Math.random() * 0.3) * (1 - p * 0.5));
        }, dispose: () => { this.world.remove(sp); sp.material.dispose(); } };
        this._pushFx(fx);
      }
    }
    // 부유 먼지/꽃잎/반딧불/불티 (테마별)
    if (this.motes) for (const m of this.motes) {
      m.sp.position.x += m.vx * dt; m.sp.position.z += Math.sin(this.time * 0.9 + m.ph) * m.vx * 0.4 * dt;
      m.sp.position.y += (m.vy + Math.sin(this.time * 1.3 + m.ph) * 0.05) * dt;
      const tw = 0.65 + 0.35 * Math.sin(this.time * 2.2 + m.ph);
      m.sp.material.opacity = m.base * tw;
      if (this.ambientTheme === 'fire' && m.sp.position.y > 4.4) m.sp.position.y = 0.3;
      if (this.ambientTheme !== 'fire' && m.sp.position.y > 3.6) m.sp.position.y = 0.4;
      if (m.sp.position.x > this.stage.mapW + 1) m.sp.position.x = -1;
      if (m.sp.position.x < -1) m.sp.position.x = this.stage.mapW + 1;
      if (m.sp.position.z > this.stage.mapH + 1) m.sp.position.z = -1;
    }
    // 유닛: 숨쉬기 · 비행 부유 · 피격 플래시
    for (const [uid, rec] of this.unitSprites) {
      const u = rec.unit;
      if (!rec.sprite.visible) continue;
      if (rec.flash > 0) {
        rec.flash -= dt;
        const k = Math.max(0, rec.flash / 0.26);
        rec.sprite.material.color.setRGB(1 + k * 1.2, 1 + k * 0.25, 1 + k * 0.15);
      } else if (!rec.flashDone) {
        rec.sprite.material.color.setRGB(1, 1, 1); rec.flashDone = true;
      }
      if (rec.flash > 0) rec.flashDone = false;
      // 숨쉬기
      const breathe = 1 + Math.sin(this.time * 2.4 + (u.x + u.y) * 1.1) * 0.022;
      rec.sprite.scale.y = rec.baseH * breathe;
      if (u.moveType === 'flying') {
        const hov = this._hoverOffset(u);
        rec.sprite.position.y = this._tileTop(u.x, u.y) + 0.02 + hov + rec.offset.y;
      }
    }
    // 이펙트 업데이트
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life += dt * 1000;
      const p = clamp(fx.life / fx.dur, 0, 1);
      fx.update(dt, p);
      if (p >= 1) { fx.dispose(); this.effects.splice(i, 1); }
    }
    // 카메라 셰이크
    if (this.shakeUntil > performance.now()) {
      const a = this.shakeAmp * ((this.shakeUntil - performance.now()) / 240);
      const t = this.time * 55;
      this.camera.position.copy(this.camBase)
        .addScaledVector(this.right, Math.sin(t * 1.3) * a)
        .addScaledVector(this.upCam, Math.cos(t * 1.7) * a);
      this.camera.lookAt(this.camTarget);
    } else if (this.shakeAmp > 0) {
      this.shakeAmp = 0;
      this.camera.position.copy(this.camBase); this.camera.lookAt(this.camTarget);
    }
    // 커서 부유
    if (this.cursorSprite && this.cursorSprite.visible) {
      this.cursorSprite.position.y += Math.sin(this.time * 3.2) * 0.0022;
    }
  }

  resize() {
    this.renderer.setSize(1280, 720, false);
  }

  _disposeWorld() {
    // 이전 월드 오브젝트 정리 (전장 재시작 대비)
    if (!this.world) this.world = new THREE.Group(); // 초기 호출 안전용(씬에는 붙이지 않음)
    for (const m of this.tileMeshes) this.world.remove(m);
    this.tileMeshes = []; this.tileTops = [];
    for (const [, rec] of this.unitSprites) { this.world.remove(rec.sprite); this.world.remove(rec.shadow); }
    this.unitSprites.clear();
    for (const p of this.propSprites) this.world.remove(p);
    this.propSprites = [];
    for (const cs of (this.chestSprites || [])) { try { this.world.remove(cs.sprite); cs.sprite.material.dispose(); } catch (e) { /* ignore */ } }
    this.chestSprites = [];
    for (const f of this.effects) f.dispose();
    this.effects = [];
    if (this.gridLines) { this.world.remove(this.gridLines); this.gridLines = null; }
    if (this.ground) { this.world.remove(this.ground); this.ground = null; }
    if (this.sun) { this.scene.remove(this.sun); this.scene.remove(this.sun.target); this.sun = null; }
    if (this.hemi) { this.scene.remove(this.hemi); this.hemi = null; }
    if (this.fireLight) { this.world.remove(this.fireLight); this.fireLight = null; }
    if (this.overlayGroups) {
      for (const kind in this.overlayGroups) for (const m of this.overlayGroups[kind]) this.world.remove(m);
      this.overlayGroups = null;
    }
    if (this.pathDots) { for (const d of this.pathDots) this.world.remove(d); this.pathDots = []; }
    if (this.hoverMesh) { this.world.remove(this.hoverMesh); this.hoverMesh = null; }
    if (this.cursorSprite) { this.world.remove(this.cursorSprite); this.cursorSprite = null; }
    if (this.motes) { for (const m of this.motes) this.world.remove(m.sp); this.motes = []; }
    if (this.tileDecals) { for (const d of this.tileDecals) this.world.remove(d); this.tileDecals = []; }
    this.fireTiles = [];
    // v0.2.9: 월드 그룹 자체를 씬에서 분리(다음 buildWorld 에서 새로 만든다)
    if (this.world && this.world.parent === this.scene) this.scene.remove(this.world);
    this.world = null;
  }

  dispose() {
    this.stop();
    if (this._rotTween) { cancelAnimationFrame(this._rotTween); this._rotTween = null; }
    this._disposeWorld();
    try { this.renderer.dispose(); } catch (e) { /* ignore */ }
    // v0.3.0: WebGL 컨텍스트 반환(장시간 세션에서 컨텍스트 고갈 방지)
    try { if (this.renderer && this.renderer.forceContextLoss) this.renderer.forceContextLoss(); } catch (e) { /* ignore */ }
  }
}
