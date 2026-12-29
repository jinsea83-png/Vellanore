// 《벨라노어 연대기 (VELLANOR)》 v0.2.7 — 스킬별 고유 VFX · SFX 정의
//  · 47개 스킬(플레이어 5직업 + 상위직업 + 적) 각각에 이름·컨셉에 맞는 전용 이펙트 레시피와 전용 효과음 레이어를 1:1로 정의한다.
//  · 속성별 공용 템플릿 없음 — 두 스킬이 같은 레시피/같은 효과음을 공유하지 않는다(레시피·SFX 모두 47/47 고유).
//
// ── VFX 스텝 형식 (skillfx.js 러너가 장면(WebGL scene / Canvas2D fallback)의 fx* 프리미티브로 실행) ──
//   { k:'ring'   | 'burst' | 'flash' | 'slash' | 'streak' | 'proj' | 'beam' | 'pillar' | 'rune' | 'aura' | 'rain' | 'drain' | 'wave' | 'bolt', ... }
//   공통: at ('c' 시전자 타일 | 't' 대상 타일 | 'all' 대상 전원 | 'last' 마지막 대상), delay(ms), dur(ms), c1/c2(색)
//   ring   : r0, r1, dur
//   burst  : n, speed, up, spread, size, grav, dur, mode('radial'|'fountain'|'spiral'|'implode'), z
//   flash  : size, dur, z
//   slash  : angle(rad), scale, dur, z
//   streak : from/to (타일 키), width, dur
//   proj   : from/to, kind('orb'|'bolt'|'arrow'|'drop'|'star'|'spear'|'chunk'|'leaf'|'rune'|'skull'), size, dur, arc, trail
//   beam   : from/to, kind('beam'|'zigzag'|'wave'|'sweep'), width, dur
//   pillar : width, height, dur
//   rune   : glyph('circle'|'star'|'hex'|'cross'|'tri'|'eye'), r, dur, spin
//   aura   : n, r, height, dur, mode('rise'|'swirl'|'fall')
//   rain   : n, r, dur, kind('arrow'|'star'|'snow'|'petal'|'shard'|'leaf'|'orb'|'plus'|'bubble'|'rune')
//   drain  : from/to, n, dur
//   wave   : dir('c2t'|'t2c'|angle), kind('chevron'|'rings'|'swirl'|'pulse'), r1, dur
//   bolt   : width, dur, n
//   최상위: lunge(근접 돌진), await(시전 연출 후 대기 ms), hitstop(명중 순간 정지 ms), shake{amp,ms},
//           hits[](명중 시 피격자 타일에 적용할 스텝 — onActHit), vfx/sfx(리포트용 설명)
//
// ── SFX 레이어 DSL (audio.js AudioEngine._playLayers 가 해석) ──
//   ['tone', wave, f, f2, dur, gain, t, attack]       순음/스윕 (f2>0 이면 f→f2 지수 스윕)
//   ['noise', type, f, f2, q, dur, gain, t]           필터드 노이즈 (bandpass|lowpass|highpass, f→f2 스윕)
//   ['arp', wave, [f...], step, dur, gain, t]         아르페지오/화음 순차
//   ['bell', f, dur, gain, t]                         비인하모닉 벨
//   ['pluck', f, dur, gain, t]                        현(플럭) — 활시위·하프
//   ['thump', f0, f1, dur, gain, t]                   저역 쿵 (임팩트)
//   ['shimmer', [f...], dur, gain, t, jitter]         고역 반짝임 시퀀스

const T = (w, f, f2, d, g, t = 0, a = 0.008) => ['tone', w, f, f2 || 0, d, g, t, a];
const N = (type, f, f2, q, d, g, t = 0) => ['noise', type, f, f2 || 0, q || 1, d, g, t];
const A = (w, notes, step, d, g, t = 0) => ['arp', w, notes, step, d, g, t];
const B = (f, d, g, t = 0) => ['bell', f, d, g, t];
const P = (f, d, g, t = 0) => ['pluck', f, d, g, t];
const K = (f0, f1, d, g, t = 0) => ['thump', f0, f1, d, g, t];
const SH = (notes, d, g, t = 0, j = 0) => ['shimmer', notes, d, g, t, j];

export const SKILL_FX = {
  // ─────────────────────────── 견습 기사 (아렌) ───────────────────────────
  slash: {
    name: '베기', lunge: true, await: 230, hitstop: 40,
    steps: [
      { k: 'slash', at: 't', c1: '#DCEBFF', c2: '#FFFFFF', angle: -0.55, scale: 1.55, dur: 210 },
      { k: 'slash', at: 't', c1: '#9ED0FF', c2: '#EAF6FF', angle: 0.65, scale: 1.3, dur: 230, delay: 55 },
      { k: 'burst', at: 't', c1: '#DCEBFF', c2: '#FFFFFF', n: 7, speed: 1.7, up: 0.7, size: 0.2, dur: 300, delay: 70 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', angle: 0.2, scale: 0.9, dur: 140 },
      { k: 'burst', at: 't', c1: '#EAF6FF', c2: '#DCEBFF', n: 6, speed: 1.9, up: 0.5, size: 0.18, dur: 260 },
    ],
    vfx: '은청색 교차 검기 2연(×자 베기) + 작은 강철 불꽃',
    sfx: {
      cast: [N('highpass', 3200, 5200, 0.9, 0.10, 0.085, 0), T('sawtooth', 1300, 700, 0.09, 0.05, 0), T('sine', 2400, 1800, 0.06, 0.035, 0.02)],
      hit: [N('bandpass', 2600, 0, 1.2, 0.06, 0.10, 0), T('triangle', 320, 180, 0.07, 0.07, 0)],
    },
  },
  shield_bash: {
    name: '방패 밀치기', lunge: true, await: 240, hitstop: 60, shake: { amp: 0.05, ms: 180 },
    steps: [
      { k: 'wave', at: 'c', dir: 'c2t', kind: 'chevron', c1: '#FFE9A8', c2: '#FFFFFF', r1: 1.5, dur: 300, delay: 70 },
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.4, r1: 1.25, dur: 380, delay: 60 },
      { k: 'flash', at: 't', c1: '#FFF3C4', c2: '#FFFFFF', size: 1.5, dur: 200, delay: 60 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#DCEBFF', n: 11, speed: 2.3, up: 0.9, size: 0.24, dur: 380, delay: 60 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FFF3C4', c2: '#FFD45C', n: 8, speed: 2.0, up: 0.6, size: 0.2, dur: 260 },
      { k: 'slash', at: 't', c1: '#FFFFFF', angle: 1.57, scale: 0.85, dur: 130 },
    ],
    vfx: '전방으로 밀려나는 금빛 방패 충격파(셰브런) + 대상 타격 별섬광',
    sfx: {
      cast: [K(110, 48, 0.18, 0.14, 0.02), N('lowpass', 900, 300, 0.8, 0.12, 0.10, 0), T('triangle', 180, 90, 0.12, 0.07, 0.01)],
      hit: [N('bandpass', 1100, 500, 1.1, 0.07, 0.10, 0), T('square', 140, 60, 0.08, 0.05, 0)],
    },
  },
  guard_stance: {
    name: '수호 태세', lunge: false, await: 210,
    steps: [
      { k: 'rune', at: 'c', glyph: 'hex', c1: '#FFD45C', c2: '#9ED0FF', r: 0.8, dur: 700 },
      { k: 'ring', at: 'c', c1: '#FFD45C', c2: '#9ED0FF', r0: 0.4, r1: 1.3, dur: 480 },
      { k: 'aura', at: 'c', c1: '#FFD45C', c2: '#9ED0FF', n: 14, r: 0.6, height: 1.5, dur: 640, mode: 'rise' },
      { k: 'flash', at: 'c', c1: '#FFD45C', c2: '#FFF3C4', size: 1.2, dur: 300, delay: 80 },
    ],
    vfx: '금빛 육각 수호 룬 + 발밑 확산 고리 + 상승하는 금·청 기운',
    sfx: {
      cast: [A('triangle', [196, 246.9, 293.7], 0.045, 0.3, 0.06, 0), T('sine', 98, 0, 0.4, 0.08, 0), B(783.9, 0.5, 0.05, 0.12), N('lowpass', 400, 900, 0.7, 0.3, 0.04, 0.05)],
    },
  },
  holy_slash: {
    name: '이단 베기', lunge: true, await: 240, hitstop: 55,
    steps: [
      { k: 'beam', from: 'c', to: 't', kind: 'beam', c1: '#FFD45C', c2: '#FFFFFF', width: 0.3, dur: 220, delay: 40 },
      { k: 'slash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', angle: -0.5, scale: 1.7, dur: 230 },
      { k: 'flash', at: 't', c1: '#FFE27A', c2: '#FFFFFF', size: 2.0, dur: 240, delay: 50 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFF3C4', n: 14, speed: 1.8, up: 1.5, size: 0.24, dur: 420, mode: 'fountain', delay: 50 },
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.4, r1: 1.3, dur: 380, delay: 60 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FFF3C4', c2: '#FFD45C', n: 8, speed: 2.0, up: 1.0, size: 0.2, dur: 260 },
      { k: 'slash', at: 't', c1: '#FFFFFF', angle: -0.3, scale: 0.95, dur: 130 },
    ],
    vfx: '빛줄기 궤적 + 금빛 대형 참격 + 솟는 성광 입자',
    sfx: {
      cast: [A('sine', [659.3, 784, 987.8, 1318.5], 0.035, 0.26, 0.055, 0), N('highpass', 4200, 6200, 0.8, 0.12, 0.07, 0), B(1568, 0.4, 0.05, 0.14)],
      hit: [B(1318.5, 0.22, 0.06, 0), N('bandpass', 3000, 0, 1.4, 0.05, 0.08, 0)],
    },
  },
  provoke: {
    name: '도발', lunge: false, await: 230,
    steps: [
      { k: 'wave', at: 't', kind: 'rings', c1: '#FF5A3C', c2: '#FFD45C', r1: 1.5, dur: 420 },
      { k: 'rune', at: 't', glyph: 'tri', c1: '#FF7A4A', c2: '#FFD45C', r: 0.7, dur: 520, delay: 60 },
      { k: 'burst', at: 't', c1: '#FF5A3C', c2: '#FFB15C', n: 12, speed: 2.0, up: 1.1, size: 0.24, dur: 380, delay: 40 },
      { k: 'flash', at: 't', c1: '#FF6A4A', c2: '#FFD45C', size: 1.5, dur: 220, delay: 30 },
      { k: 'wave', at: 't', dir: 't2c', kind: 'chevron', c1: '#FF9A4A', c2: '#FFD45C', r1: 1.3, dur: 320, delay: 120 },
    ],
    vfx: '주황·적색 도발 파문 고리 + 삼각 주의 룬 + 시전자를 향해 꺾이는 도발 화살표',
    sfx: {
      cast: [T('sawtooth', 196, 262, 0.12, 0.08, 0), T('sawtooth', 262, 330, 0.14, 0.08, 0.11), N('bandpass', 700, 420, 1.0, 0.22, 0.07, 0.02), K(90, 60, 0.12, 0.06, 0.02)],
    },
  },

  // ─────────────────────────── 견습 사제 (리에나) ───────────────────────────
  heal_prayer: {
    name: '치유의 기도', lunge: false, await: 220,
    steps: [
      { k: 'pillar', at: 't', c1: '#FFE9A8', c2: '#FFFFFF', width: 0.7, height: 2.2, dur: 520 },
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#7BF29A', r0: 0.4, r1: 1.1, dur: 460 },
      { k: 'aura', at: 't', c1: '#FFE9A8', c2: '#7BF29A', n: 16, r: 0.55, height: 1.5, dur: 700, mode: 'rise' },
      { k: 'rain', at: 't', kind: 'plus', c1: '#FFE27A', c2: '#FFFFFF', n: 8, r: 0.6, dur: 560, delay: 60 },
    ],
    vfx: '금백색 은은한 빛기둥 + 흩날리는 치유 십자(+) 입자',
    sfx: {
      cast: [A('sine', [523.3, 659.3, 784, 1046.5], 0.07, 0.3, 0.06, 0), T('triangle', 261.6, 0, 0.5, 0.05, 0.05), B(1046.5, 0.5, 0.04, 0.24)],
    },
  },
  light_bolt: {
    name: '빛의 화살', lunge: false, await: 250, hitstop: 35,
    steps: [
      { k: 'ring', at: 'c', c1: '#FFE27A', c2: '#FFFFFF', r0: 0.35, r1: 0.85, dur: 300 },
      { k: 'proj', from: 'c', to: 't', kind: 'bolt', c1: '#FFE27A', c2: '#FFFFFF', size: 0.5, dur: 250, arc: 0.25, trail: true },
      { k: 'flash', at: 't', c1: '#FFE27A', c2: '#FFFFFF', size: 1.9, dur: 220, delay: 230 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFF3C4', n: 10, speed: 2.0, up: 0.8, size: 0.22, dur: 340, delay: 230 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FFE27A', c2: '#FFFFFF', n: 8, speed: 2.1, up: 0.7, size: 0.2, dur: 240 },
      { k: 'flash', at: 't', c1: '#FFD45C', c2: '#FFF6D8', size: 1.2, dur: 160 },
    ],
    vfx: '금백색 성광 탄환 궤적 + 명중 섬광 별빛',
    sfx: {
      cast: [T('sine', 880, 1760, 0.2, 0.07, 0), SH([1318.5, 1568, 1975.5], 0.3, 0.05, 0.02, 0.01), B(1318.5, 0.35, 0.06, 0.16)],
      hit: [B(1760, 0.18, 0.06, 0), N('highpass', 5000, 0, 1, 0.05, 0.07, 0)],
    },
  },
  bless: {
    name: '축복', lunge: false, await: 220,
    steps: [
      { k: 'rune', at: 't', glyph: 'star', c1: '#FFD45C', c2: '#FFFFFF', r: 0.75, dur: 640, delay: 40 },
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFE9A8', r0: 0.4, r1: 1.15, dur: 520, delay: 40 },
      { k: 'aura', at: 't', c1: '#FFE9A8', c2: '#FFD45C', n: 16, r: 0.55, height: 1.5, dur: 680, mode: 'rise' },
      { k: 'rain', at: 't', kind: 'star', c1: '#FFE27A', c2: '#FFFFFF', n: 6, r: 0.5, dur: 600, delay: 80 },
      { k: 'flash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', size: 1.3, dur: 300, delay: 100 },
    ],
    vfx: '별 모양 축복 룬 + 내려앉는 금빛 별가루 + 감싸는 성광',
    sfx: {
      cast: [A('triangle', [392, 493.9, 587.3, 784, 987.8], 0.055, 0.3, 0.055, 0), B(1174.7, 0.6, 0.05, 0.1), T('sine', 196, 0, 0.6, 0.05, 0)],
    },
  },
  cleanse: {
    name: '정화', lunge: false, await: 220,
    steps: [
      { k: 'ring', at: 't', c1: '#FFFFFF', c2: '#BFF3FF', r0: 0.35, r1: 1.5, dur: 420 },
      { k: 'ring', at: 't', c1: '#BFF3FF', c2: '#FFFFFF', r0: 0.35, r1: 1.1, dur: 460, delay: 90 },
      { k: 'burst', at: 't', c1: '#8A4FD8', c2: '#C79BFF', n: 10, speed: 2.3, up: 0.5, size: 0.26, dur: 420, delay: 40 },
      { k: 'burst', at: 't', c1: '#FFFFFF', c2: '#BFF3FF', n: 12, speed: 1.2, up: 1.6, size: 0.22, dur: 520, mode: 'fountain' },
      { k: 'aura', at: 't', c1: '#FFFFFF', c2: '#BFF3FF', n: 10, r: 0.5, height: 1.4, dur: 560, mode: 'rise', delay: 60 },
    ],
    vfx: '백청색 정화 파동 이중 고리 + 밀려나는 보랏빛 저주 입자 + 맑은 빛가루',
    sfx: {
      cast: [N('bandpass', 800, 3200, 0.9, 0.32, 0.08, 0), A('sine', [1046.5, 1318.5, 1568, 2093], 0.04, 0.22, 0.05, 0.05), B(2093, 0.5, 0.04, 0.12)],
    },
  },
  guard_light: {
    name: '수호의 빛', lunge: false, await: 210,
    steps: [
      { k: 'rune', at: 't', glyph: 'hex', c1: '#FFD45C', c2: '#FFFFFF', r: 0.85, dur: 700 },
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFF3C4', r0: 0.4, r1: 1.25, dur: 520, delay: 30 },
      { k: 'pillar', at: 't', c1: '#FFD45C', c2: '#FFFFFF', width: 0.55, height: 1.8, dur: 460, delay: 60 },
      { k: 'aura', at: 't', c1: '#FFF3C4', c2: '#FFD45C', n: 14, r: 0.6, height: 1.4, dur: 660, mode: 'swirl', delay: 30 },
      { k: 'flash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', size: 1.2, dur: 320, delay: 120 },
    ],
    vfx: '육각 방패 룬 + 감싸는 빛기둥 + 소용돌이치는 수호 성광',
    sfx: {
      cast: [T('sine', 329.6, 0, 0.5, 0.06, 0), T('sine', 493.9, 0, 0.5, 0.05, 0.03), T('sine', 659.3, 0, 0.45, 0.04, 0.06), SH([987.8, 1318.5], 0.4, 0.045, 0.08, 0.01)],
    },
  },

  // ─────────────────────────── 견습 마법사 (세라) ───────────────────────────
  fire_bolt: {
    name: '불꽃 탄', lunge: false, await: 250, hitstop: 40,
    steps: [
      { k: 'ring', at: 'c', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.35, r1: 0.85, dur: 300 },
      { k: 'proj', from: 'c', to: 't', kind: 'orb', c1: '#FF7A2C', c2: '#FFD45C', size: 0.55, dur: 260, arc: 0.3, trail: true },
      { k: 'ring', at: 't', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.4, r1: 1.2, dur: 380, delay: 230 },
      { k: 'flash', at: 't', c1: '#FF7A2C', c2: '#FFE27A', size: 2.1, dur: 260, delay: 240 },
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 16, speed: 2.4, up: 1.0, size: 0.26, dur: 440, delay: 240 },
      { k: 'burst', at: 't', c1: '#FFB15C', c2: '#FF7A2C', n: 8, speed: 1.2, up: 1.8, size: 0.22, dur: 460, mode: 'fountain', delay: 250 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 10, speed: 2.2, up: 0.9, size: 0.22, dur: 250 },
      { k: 'flash', at: 't', c1: '#FF7A2C', c2: '#FFE27A', size: 1.4, dur: 160 },
    ],
    vfx: '주황 화염구 투사체 + 명중 폭염 섬광·불티 분출',
    sfx: {
      cast: [N('lowpass', 1200, 240, 0.9, 0.3, 0.12, 0), T('sawtooth', 220, 110, 0.25, 0.06, 0), SH([1760, 2093, 1568], 0.2, 0.035, 0.1, 0.03)],
      hit: [N('lowpass', 800, 200, 1.0, 0.16, 0.12, 0), K(140, 60, 0.14, 0.08, 0)],
    },
  },
  water_arrow: {
    name: '물의 화살', lunge: false, await: 250, hitstop: 35,
    steps: [
      { k: 'ring', at: 'c', c1: '#2E9BE6', c2: '#9FE0FF', r0: 0.35, r1: 0.85, dur: 300 },
      { k: 'proj', from: 'c', to: 't', kind: 'drop', c1: '#2E9BE6', c2: '#9FE0FF', size: 0.48, dur: 260, arc: 0.55, trail: true },
      { k: 'ring', at: 't', c1: '#2E9BE6', c2: '#9FE0FF', r0: 0.4, r1: 1.15, dur: 380, delay: 230 },
      { k: 'flash', at: 't', c1: '#7FD3FF', c2: '#FFFFFF', size: 1.7, dur: 220, delay: 235 },
      { k: 'burst', at: 't', c1: '#2E9BE6', c2: '#9FE0FF', n: 14, speed: 2.2, up: 0.9, size: 0.24, dur: 420, delay: 235 },
      { k: 'burst', at: 't', c1: '#7CFFD8', c2: '#9FE0FF', n: 6, speed: 1.2, up: 1.5, size: 0.2, dur: 420, mode: 'fountain', delay: 250 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#2E9BE6', c2: '#9FE0FF', n: 8, speed: 2.0, up: 0.8, size: 0.2, dur: 240 },
      { k: 'ring', at: 't', c1: '#BFF3FF', c2: '#FFFFFF', r0: 0.3, r1: 0.9, dur: 260 },
    ],
    vfx: '물방울 화살 투사체 + 명중 물보라·동심 물결 고리',
    sfx: {
      cast: [T('sine', 420, 880, 0.22, 0.07, 0), N('bandpass', 1400, 700, 1.0, 0.2, 0.07, 0.03), SH([880, 1174.7], 0.2, 0.035, 0.08, 0.02)],
      hit: [N('bandpass', 900, 400, 1.2, 0.1, 0.09, 0), T('sine', 660, 330, 0.08, 0.05, 0)],
    },
  },
  wind_blade: {
    name: '바람 칼날', lunge: false, await: 280, hitstop: 35,
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.9, dur: 300 },
      { k: 'beam', from: 'c', to: 'last', kind: 'wave', c1: '#4FCF8E', c2: '#B7F0C8', width: 0.3, dur: 280 },
      { k: 'slash', at: 'all', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.4, scale: 1.2, dur: 220, delay: 120 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 8, speed: 2.0, up: 0.8, size: 0.2, dur: 320, delay: 140 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.3, scale: 1.0, dur: 140 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 6, speed: 1.8, up: 0.7, size: 0.18, dur: 240 },
    ],
    vfx: '직선 2칸을 쓸고 가는 초록 바람 칼날 물결 + 낙엽 같은 바람 입자',
    sfx: {
      cast: [N('bandpass', 2200, 4200, 0.8, 0.22, 0.10, 0), T('sine', 1200, 2000, 0.18, 0.04, 0), N('highpass', 5000, 7000, 0.9, 0.12, 0.05, 0.12)],
      hit: [N('highpass', 3800, 0, 1.0, 0.06, 0.09, 0)],
    },
  },
  healing_wave: {
    name: '치유의 물결', lunge: false, await: 220,
    steps: [
      { k: 'ring', at: 't', c1: '#2E9BE6', c2: '#9FE0FF', r0: 0.4, r1: 1.3, dur: 480 },
      { k: 'ring', at: 't', c1: '#7CFFD8', c2: '#9FE0FF', r0: 0.3, r1: 1.0, dur: 520, delay: 100 },
      { k: 'aura', at: 't', c1: '#7FD3FF', c2: '#7CFFD8', n: 16, r: 0.55, height: 1.5, dur: 700, mode: 'swirl', delay: 40 },
      { k: 'rain', at: 't', kind: 'bubble', c1: '#9FE0FF', c2: '#7CFFD8', n: 8, r: 0.55, dur: 560, delay: 60 },
      { k: 'flash', at: 't', c1: '#7FD3FF', c2: '#FFFFFF', size: 1.2, dur: 300, delay: 80 },
    ],
    vfx: '청록 물결 이중 고리 + 소용돌이 치며 솟는 물방울·거품',
    sfx: {
      cast: [T('sine', 392, 784, 0.3, 0.07, 0), A('sine', [587.3, 784, 880, 1174.7], 0.06, 0.24, 0.045, 0.06), N('bandpass', 1100, 1600, 1.1, 0.3, 0.05, 0.02)],
    },
  },
  fire_burst: {
    name: '화염 폭발', lunge: false, await: 300, hitstop: 60, shake: { amp: 0.07, ms: 260 },
    steps: [
      { k: 'ring', at: 'c', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.35, r1: 0.95, dur: 300 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#FF6B2C', c2: '#FFD45C', r1: 1.8, dur: 380, delay: 20 },
      { k: 'pillar', at: 't', c1: '#FF6B2C', c2: '#FFD45C', width: 0.9, height: 2.0, dur: 380, delay: 20 },
      { k: 'flash', at: 't', c1: '#FF6B2C', c2: '#FFE27A', size: 2.6, dur: 300, delay: 20 },
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 22, speed: 2.8, up: 1.2, size: 0.3, dur: 520, delay: 20 },
      { k: 'burst', at: 't', c1: '#FFB15C', c2: '#FF5A3C', n: 10, speed: 1.4, up: 2.0, size: 0.26, dur: 520, mode: 'fountain', delay: 60 },
      { k: 'ring', at: 't', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.5, r1: 1.9, dur: 420, delay: 30 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 12, speed: 2.5, up: 1.0, size: 0.24, dur: 280 },
      { k: 'flash', at: 't', c1: '#FF7A2C', c2: '#FFE27A', size: 1.5, dur: 180 },
    ],
    vfx: '반경 1칸을 덮는 화염 기둥·충격 고리·대형 폭염 섬광과 불티',
    sfx: {
      cast: [K(150, 40, 0.3, 0.16, 0.02), N('lowpass', 1400, 120, 0.8, 0.42, 0.16, 0), SH([1174.7, 880, 659.3, 493.9], 0.25, 0.04, 0.08, 0.05), T('sawtooth', 180, 60, 0.3, 0.07, 0.02)],
      hit: [N('lowpass', 600, 150, 1.0, 0.2, 0.13, 0), K(120, 50, 0.16, 0.1, 0)],
    },
  },

  // ─────────────────────────── 견습 궁수 (니아) ───────────────────────────
  aimed_shot: {
    name: '견제 사격', lunge: false, await: 250, hitstop: 30,
    steps: [
      { k: 'ring', at: 'c', c1: '#CFE6FF', c2: '#FFFFFF', r0: 0.25, r1: 0.5, dur: 220 },
      { k: 'proj', from: 'c', to: 't', kind: 'arrow', c1: '#E8F2FF', c2: '#FFFFFF', size: 0.5, dur: 230, arc: 0.12, trail: true },
      { k: 'flash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', size: 1.2, dur: 180, delay: 225 },
      { k: 'burst', at: 't', c1: '#E8F2FF', c2: '#FFFFFF', n: 6, speed: 1.5, up: 0.5, size: 0.18, dur: 260, delay: 225 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', angle: 0.1, scale: 0.7, dur: 120 },
      { k: 'burst', at: 't', c1: '#FFFFFF', c2: '#E8F2FF', n: 5, speed: 1.6, up: 0.4, size: 0.16, dur: 220 },
    ],
    vfx: '저완만한 궤적의 은백색 단발 화살 + 작은 명중 섬광',
    sfx: {
      cast: [P(240, 0.12, 0.10, 0), N('highpass', 4600, 6800, 1.2, 0.16, 0.07, 0.01), T('sine', 1900, 1200, 0.08, 0.03, 0.03)],
      hit: [N('bandpass', 2200, 1400, 1.4, 0.05, 0.09, 0)],
    },
  },
  sharp_arrow: {
    name: '날카로운 화살', lunge: false, await: 250, hitstop: 35,
    steps: [
      { k: 'burst', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', n: 6, speed: 1.5, up: 0.6, size: 0.2, dur: 260 },
      { k: 'proj', from: 'c', to: 't', kind: 'arrow', c1: '#4FCF8E', c2: '#B7F0C8', size: 0.55, dur: 230, arc: 0.15, trail: true },
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.5, scale: 1.2, dur: 200, delay: 220 },
      { k: 'flash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', size: 1.5, dur: 200, delay: 220 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 10, speed: 2.1, up: 0.8, size: 0.2, dur: 320, delay: 225 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: -0.4, scale: 0.9, dur: 130 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 6, speed: 1.8, up: 0.6, size: 0.18, dur: 240 },
    ],
    vfx: '바람을 두른 초록 화살 궤적 + 명중 초록 칼날 섬광',
    sfx: {
      cast: [P(300, 0.12, 0.09, 0), N('bandpass', 3000, 5200, 1.0, 0.18, 0.09, 0.01), T('sine', 1500, 2300, 0.12, 0.04, 0.03)],
      hit: [N('highpass', 4200, 0, 1.1, 0.06, 0.09, 0)],
    },
  },
  double_shot: {
    name: '두 발 사격', lunge: false, await: 300, hitstop: 30,
    steps: [
      { k: 'proj', from: 'c', to: 't', kind: 'arrow', c1: '#E8F2FF', c2: '#FFFFFF', size: 0.5, dur: 200, arc: 0.1, trail: true },
      { k: 'proj', from: 'c', to: 't', kind: 'arrow', c1: '#CFE6FF', c2: '#FFFFFF', size: 0.5, dur: 200, arc: 0.2, trail: true, delay: 110 },
      { k: 'flash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', size: 1.0, dur: 150, delay: 200 },
      { k: 'flash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', size: 1.0, dur: 150, delay: 310 },
      { k: 'burst', at: 't', c1: '#E8F2FF', c2: '#FFFFFF', n: 5, speed: 1.6, up: 0.5, size: 0.16, dur: 220, delay: 200 },
      { k: 'burst', at: 't', c1: '#CFE6FF', c2: '#FFFFFF', n: 5, speed: 1.6, up: 0.5, size: 0.16, dur: 220, delay: 310 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', angle: -0.2, scale: 0.7, dur: 110 },
      { k: 'burst', at: 't', c1: '#FFFFFF', c2: '#E8F2FF', n: 5, speed: 1.7, up: 0.4, size: 0.16, dur: 220 },
    ],
    vfx: '0.11초 간격으로 연달아 날아가는 화살 2발 + 각각의 명중 섬광',
    sfx: {
      cast: [P(250, 0.11, 0.10, 0), P(300, 0.11, 0.09, 0.11), N('highpass', 4400, 6400, 1.1, 0.1, 0.06, 0.01), N('highpass', 5000, 7000, 1.1, 0.1, 0.06, 0.12)],
      hit: [N('bandpass', 2400, 0, 1.3, 0.05, 0.08, 0)],
    },
  },
  wind_pierce: {
    name: '바람 관통', lunge: false, await: 280, hitstop: 40,
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.9, dur: 280 },
      { k: 'beam', from: 'c', to: 'last', kind: 'beam', c1: '#4FCF8E', c2: '#B7F0C8', width: 0.26, dur: 260 },
      { k: 'slash', at: 'all', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.15, scale: 1.0, dur: 200, delay: 120 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 8, speed: 1.9, up: 0.7, size: 0.18, dur: 300, delay: 130 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.15, scale: 1.0, dur: 140 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 6, speed: 1.8, up: 0.6, size: 0.18, dur: 240 },
    ],
    vfx: '일직선 2칸을 꿰뚫는 가느다란 초록 바람 화살 광선',
    sfx: {
      cast: [P(260, 0.1, 0.07, 0), N('bandpass', 2600, 5200, 1.4, 0.24, 0.10, 0.02), T('sine', 1600, 2600, 0.2, 0.045, 0.02)],
      hit: [N('highpass', 4500, 6000, 1.2, 0.06, 0.08, 0)],
    },
  },

  // ─────────────────────────── 창공 기사 (아엘) ───────────────────────────
  sky_charge: {
    name: '창공 돌격', lunge: true, await: 250, hitstop: 55, shake: { amp: 0.04, ms: 160 },
    steps: [
      { k: 'wave', at: 'c', kind: 'rings', c1: '#4FCF8E', c2: '#B7F0C8', r1: 1.2, dur: 300 },
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: -0.9, scale: 1.7, dur: 240, delay: 20 },
      { k: 'slash', at: 't', c1: '#4FCF8E', c2: '#DFFFE8', angle: 0.5, scale: 1.4, dur: 240, delay: 90 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 14, speed: 2.2, up: 1.0, size: 0.22, dur: 360, delay: 60 },
      { k: 'ring', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.4, r1: 1.3, dur: 360, delay: 80 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#4FCF8E', c2: '#FFFFFF', angle: 0.2, scale: 1.0, dur: 130 },
      { k: 'burst', at: 't', c1: '#B7F0C8', c2: '#4FCF8E', n: 8, speed: 2.0, up: 0.8, size: 0.18, dur: 250 },
    ],
    vfx: '돌풍 고리를 남기며 파고드는 초록 십자 창격 + 깃털 바람 입자',
    sfx: {
      cast: [N('bandpass', 1600, 3600, 0.9, 0.26, 0.10, 0), T('sine', 700, 1400, 0.22, 0.05, 0.02), N('highpass', 4200, 2500, 0.8, 0.12, 0.07, 0.13)],
      hit: [N('bandpass', 3000, 1800, 1.3, 0.06, 0.09, 0), T('triangle', 260, 180, 0.06, 0.06, 0)],
    },
  },
  gust_lance: {
    name: '돌풍 창격', lunge: false, await: 260, hitstop: 40,
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.85, dur: 280 },
      { k: 'streak', from: 'c', to: 'last', c1: '#4FCF8E', c2: '#DFFFE8', width: 0.24, dur: 220 },
      { k: 'wave', at: 'c', dir: 'c2last', kind: 'chevron', c1: '#B7F0C8', c2: '#4FCF8E', r1: 1.4, dur: 300, delay: 40 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 8, speed: 1.9, up: 0.8, size: 0.2, dur: 300, delay: 100 },
      { k: 'ring', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 1.0, dur: 320, delay: 120 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#4FCF8E', c2: '#FFFFFF', angle: 0.0, scale: 0.9, dur: 130 },
      { k: 'burst', at: 't', c1: '#B7F0C8', c2: '#4FCF8E', n: 7, speed: 1.9, up: 0.7, size: 0.18, dur: 240 },
    ],
    vfx: '직선을 가르는 초록 창 궤적(스트리크) + 전방 돌풍 셰브런',
    sfx: {
      cast: [N('bandpass', 1400, 3000, 1.1, 0.2, 0.09, 0), T('sawtooth', 520, 1040, 0.16, 0.045, 0), P(340, 0.08, 0.07, 0)],
      hit: [N('bandpass', 2600, 1200, 1.2, 0.06, 0.09, 0)],
    },
  },
  sky_guard: {
    name: '하늘의 수호', lunge: false, await: 210,
    steps: [
      { k: 'rune', at: 'c', glyph: 'tri', c1: '#5CE6D0', c2: '#B7F0C8', r: 0.8, dur: 660, delay: 30 },
      { k: 'ring', at: 'c', c1: '#5CE6D0', c2: '#B7F0C8', r0: 0.4, r1: 1.25, dur: 500 },
      { k: 'aura', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', n: 16, r: 0.6, height: 1.5, dur: 680, mode: 'swirl', delay: 30 },
      { k: 'rain', at: 'c', kind: 'leaf', c1: '#4FCF8E', c2: '#DFFFE8', n: 6, r: 0.5, dur: 560, delay: 80 },
      { k: 'flash', at: 'c', c1: '#5CE6D0', c2: '#FFFFFF', size: 1.1, dur: 280, delay: 100 },
    ],
    vfx: '청록 삼각 룬 + 감도는 바람 소용돌이 + 떠도는 깃잎',
    sfx: {
      cast: [T('sine', 440, 660, 0.35, 0.06, 0), SH([1318.5, 1568, 1174.7], 0.35, 0.045, 0.05, 0.012), N('bandpass', 1800, 2600, 2.0, 0.4, 0.05, 0), B(880, 0.45, 0.045, 0.1)],
    },
  },

  // ─────────────────────────── 상위 직업 스킬 ───────────────────────────
  holy_judgment: {
    name: '심판의 검', lunge: true, await: 260, hitstop: 80, shake: { amp: 0.07, ms: 240 },
    steps: [
      { k: 'ring', at: 'c', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.35, r1: 1.0, dur: 320 },
      { k: 'rune', at: 't', glyph: 'star', c1: '#FFD45C', c2: '#FFFFFF', r: 0.9, dur: 680, delay: 30 },
      { k: 'pillar', at: 't', c1: '#FFD45C', c2: '#FFF6D8', width: 0.9, height: 3.0, dur: 460, delay: 40 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#FFD45C', c2: '#FFF3C4', r1: 1.7, dur: 420, delay: 60 },
      { k: 'slash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', angle: -0.7, scale: 1.9, dur: 260, delay: 60 },
      { k: 'flash', at: 't', c1: '#FFE27A', c2: '#FFFFFF', size: 2.4, dur: 300, delay: 60 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFF3C4', n: 18, speed: 1.6, up: 1.6, size: 0.26, dur: 520, mode: 'fountain', delay: 80 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFFFFF', n: 10, speed: 2.2, up: 1.0, size: 0.22, dur: 280 },
      { k: 'flash', at: 't', c1: '#FFE27A', c2: '#FFFFFF', size: 1.5, dur: 180 },
    ],
    vfx: '별 룬 위로 내리꽂히는 거대 성광 기둥 + 십자 참격 + 확산 성광 고리',
    sfx: {
      cast: [B(523.3, 0.9, 0.09, 0), A('sine', [659.3, 784, 987.8, 1318.5], 0.05, 0.3, 0.055, 0.1), N('highpass', 3600, 6000, 0.8, 0.3, 0.08, 0.02), T('triangle', 261.6, 523.3, 0.3, 0.06, 0)],
      hit: [B(1046.5, 0.3, 0.07, 0), K(120, 50, 0.16, 0.1, 0)],
    },
  },
  drain_slash: {
    name: '흡혈 베기', lunge: true, await: 240, hitstop: 50,
    steps: [
      { k: 'slash', at: 't', c1: '#B05CFF', c2: '#FF4D7A', angle: -0.5, scale: 1.6, dur: 220 },
      { k: 'slash', at: 't', c1: '#7A2FD0', c2: '#C79BFF', angle: 0.6, scale: 1.3, dur: 220, delay: 50 },
      { k: 'flash', at: 't', c1: '#B05CFF', c2: '#FF4D7A', size: 1.6, dur: 220, delay: 60 },
      { k: 'burst', at: 't', c1: '#C23A5A', c2: '#8A4FD8', n: 12, speed: 2.2, up: 0.8, size: 0.22, dur: 360, delay: 50 },
      { k: 'drain', from: 't', to: 'c', c1: '#FF4D7A', c2: '#C79BFF', n: 5, dur: 460, delay: 180 },
      { k: 'ring', at: 'c', c1: '#B05CFF', c2: '#FF4D7A', r0: 0.35, r1: 0.9, dur: 360, delay: 420 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#C79BFF', c2: '#FF4D7A', angle: 0.25, scale: 0.9, dur: 130 },
      { k: 'burst', at: 't', c1: '#FF4D7A', c2: '#8A4FD8', n: 8, speed: 2.0, up: 0.7, size: 0.2, dur: 250 },
    ],
    vfx: '보랏빛-핏빛 참격 + 대상에게서 시전자로 되돌아오는 흡혈 구슬 5개',
    sfx: {
      cast: [N('bandpass', 700, 300, 0.9, 0.24, 0.11, 0), T('sawtooth', 150, 75, 0.4, 0.07, 0.02), T('sine', 660, 330, 0.3, 0.05, 0.14)],
      hit: [K(90, 55, 0.14, 0.1, 0), N('bandpass', 420, 0, 1.2, 0.09, 0.1, 0)],
    },
  },
  fire_pillar: {
    name: '불기둥', lunge: false, await: 300, hitstop: 55, shake: { amp: 0.06, ms: 240 },
    steps: [
      { k: 'ring', at: 'c', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.35, r1: 0.95, dur: 300 },
      { k: 'pillar', at: 't', c1: '#FF6B2C', c2: '#FFD45C', width: 0.95, height: 3.0, dur: 480, delay: 20 },
      { k: 'pillar', at: 'all', c1: '#FF7A2C', c2: '#FFB15C', width: 0.7, height: 2.2, dur: 420, delay: 80 },
      { k: 'flash', at: 't', c1: '#FF6B2C', c2: '#FFE27A', size: 2.2, dur: 280, delay: 20 },
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 18, speed: 1.4, up: 2.2, size: 0.28, dur: 520, mode: 'fountain', delay: 20 },
      { k: 'burst', at: 'all', c1: '#FF7A2C', c2: '#FFB15C', n: 8, speed: 1.2, up: 1.6, size: 0.22, dur: 460, mode: 'fountain', delay: 90 },
      { k: 'ring', at: 't', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.5, r1: 1.7, dur: 420, delay: 60 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 10, speed: 2.0, up: 1.2, size: 0.24, dur: 260 },
      { k: 'pillar', at: 't', c1: '#FF7A2C', c2: '#FFD45C', width: 0.6, height: 1.4, dur: 220 },
    ],
    vfx: '대상·십자 범위에 솟구치는 화염 기둥(높이 3)과 용솟음 불티',
    sfx: {
      cast: [N('lowpass', 500, 2200, 0.8, 0.45, 0.15, 0), T('sawtooth', 90, 260, 0.4, 0.07, 0), SH([1318.5, 987.8, 784], 0.25, 0.04, 0.1, 0.04)],
      hit: [N('lowpass', 900, 200, 1.0, 0.2, 0.12, 0), K(130, 50, 0.15, 0.09, 0)],
    },
  },
  water_blessing: {
    name: '물의 축복', lunge: false, await: 240,
    steps: [
      { k: 'ring', at: 't', c1: '#2E9BE6', c2: '#9FE0FF', r0: 0.4, r1: 2.0, dur: 520 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#2E9BE6', c2: '#7CFFD8', r1: 1.8, dur: 520, delay: 40 },
      { k: 'pillar', at: 'all', c1: '#2E9BE6', c2: '#BFF3FF', width: 0.55, height: 1.7, dur: 460, delay: 50 },
      { k: 'aura', at: 'all', c1: '#7FD3FF', c2: '#7CFFD8', n: 10, r: 0.55, height: 1.4, dur: 680, mode: 'swirl', delay: 40 },
      { k: 'rain', at: 'all', kind: 'bubble', c1: '#9FE0FF', c2: '#7CFFD8', n: 6, r: 0.6, dur: 560, delay: 70 },
      { k: 'flash', at: 't', c1: '#7FD3FF', c2: '#FFFFFF', size: 1.5, dur: 320, delay: 80 },
    ],
    vfx: '넓게 퍼지는 청록 물결 고리 + 아군 전원에게 솟는 물기둥·거품',
    sfx: {
      cast: [T('sine', 349.2, 698.5, 0.35, 0.065, 0), A('sine', [523.3, 698.5, 784, 1046.5], 0.065, 0.26, 0.045, 0.06), N('bandpass', 1000, 1800, 1.0, 0.4, 0.055, 0.02), B(1396.9, 0.5, 0.04, 0.2)],
    },
  },
  mass_heal: {
    name: '집단 치유', lunge: false, await: 240,
    steps: [
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.4, r1: 2.0, dur: 520 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#FFD45C', c2: '#FFF3C4', r1: 1.9, dur: 520, delay: 40 },
      { k: 'pillar', at: 'all', c1: '#FFE9A8', c2: '#FFFFFF', width: 0.6, height: 2.0, dur: 480, delay: 40 },
      { k: 'aura', at: 'all', c1: '#FFE9A8', c2: '#7BF29A', n: 12, r: 0.55, height: 1.5, dur: 700, mode: 'rise', delay: 40 },
      { k: 'rain', at: 'all', kind: 'plus', c1: '#FFE27A', c2: '#FFFFFF', n: 6, r: 0.7, dur: 580, delay: 70 },
      { k: 'flash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', size: 1.7, dur: 320, delay: 60 },
    ],
    vfx: '금빛 대확산 고리 + 아군 전원에게 내리쬐는 치유 기둥과 십자 빛가루',
    sfx: {
      cast: [A('sine', [523.3, 659.3, 784, 1046.5], 0.06, 0.28, 0.055, 0), A('triangle', [784, 1046.5, 1318.5], 0.07, 0.28, 0.045, 0.24), T('sine', 261.6, 0, 0.6, 0.05, 0), B(1568, 0.6, 0.045, 0.3)],
    },
  },
  rune_mark: {
    name: '룬 각인', lunge: false, await: 260, hitstop: 35,
    steps: [
      { k: 'rune', at: 'c', glyph: 'circle', c1: '#FFD45C', c2: '#FFF3C4', r: 0.7, dur: 320 },
      { k: 'proj', from: 'c', to: 't', kind: 'rune', c1: '#FFD45C', c2: '#FFFFFF', size: 0.5, dur: 230, arc: 0.2, trail: true },
      { k: 'rune', at: 't', glyph: 'eye', c1: '#FFD45C', c2: '#FFFFFF', r: 0.95, dur: 640, delay: 220 },
      { k: 'rain', at: 't', kind: 'rune', c1: '#FFE27A', c2: '#FFD45C', n: 6, r: 0.45, dur: 520, delay: 230 },
      { k: 'flash', at: 't', c1: '#FFE27A', c2: '#FFFFFF', size: 1.6, dur: 220, delay: 220 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFF3C4', n: 10, speed: 1.9, up: 0.9, size: 0.2, dur: 320, delay: 220 },
    ],
    hits: [
      { k: 'ring', at: 't', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.3, r1: 1.1, dur: 260 },
      { k: 'burst', at: 't', c1: '#FFD45C', c2: '#FFF3C4', n: 8, speed: 1.9, up: 0.8, size: 0.18, dur: 240 },
    ],
    vfx: '금빛 룬 구체 투사체 → 대상 발밑에 각인되는 눈 문양 룬 + 떨어지는 룬 조각',
    sfx: {
      cast: [B(880, 0.4, 0.06, 0), T('sine', 1320, 660, 0.2, 0.04, 0), N('bandpass', 2400, 3200, 2.5, 0.2, 0.05, 0.24), SH([1174.7, 1568], 0.25, 0.04, 0.26, 0.01)],
      hit: [B(1318.5, 0.2, 0.06, 0), N('bandpass', 2800, 0, 1.5, 0.05, 0.08, 0)],
    },
  },
  pierce_shot: {
    name: '관통 화살', lunge: false, await: 280, hitstop: 45,
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.9, dur: 280 },
      { k: 'streak', from: 'c', to: 'last', c1: '#B7F0C8', c2: '#FFFFFF', width: 0.16, dur: 220 },
      { k: 'beam', from: 'c', to: 'last', kind: 'beam', c1: '#4FCF8E', c2: '#B7F0C8', width: 0.24, dur: 260, delay: 10 },
      { k: 'slash', at: 'all', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.1, scale: 1.15, dur: 200, delay: 100 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 9, speed: 2.1, up: 0.7, size: 0.2, dur: 320, delay: 100 },
      { k: 'ring', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 1.05, dur: 320, delay: 120 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.1, scale: 0.95, dur: 130 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 8, speed: 2.0, up: 0.7, size: 0.18, dur: 250 },
    ],
    vfx: '직선 3칸을 한 번에 꿰뚫는 초록 광궤와 긴 화살 스트리크',
    sfx: {
      cast: [P(280, 0.12, 0.09, 0), N('bandpass', 2400, 4600, 1.6, 0.28, 0.10, 0.02), T('sine', 1400, 2800, 0.24, 0.045, 0.02), N('highpass', 5000, 6500, 1.2, 0.1, 0.06, 0.16)],
      hit: [N('highpass', 4200, 5500, 1.2, 0.06, 0.09, 0)],
    },
  },
  arrow_rain: {
    name: '화살비', lunge: false, await: 300, hitstop: 40, shake: { amp: 0.05, ms: 220 },
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.95, dur: 300 },
      { k: 'rain', at: 'all', kind: 'arrow', c1: '#4FCF8E', c2: '#B7F0C8', n: 10, r: 1.0, dur: 560, delay: 60 },
      { k: 'rain', at: 't', kind: 'arrow', c1: '#E8F2FF', c2: '#FFFFFF', n: 6, r: 1.1, dur: 620, delay: 110 },
      { k: 'ring', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.4, r1: 1.15, dur: 380, delay: 120 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 8, speed: 2.0, up: 0.8, size: 0.2, dur: 320, delay: 140 },
      { k: 'flash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', size: 1.6, dur: 240, delay: 160 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: 0.2, scale: 0.9, dur: 130 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#E8F2FF', n: 8, speed: 2.0, up: 0.7, size: 0.18, dur: 250 },
    ],
    vfx: '반경 1칸에 쏟아지는 화살 16발과 바닥 먼지 고리',
    sfx: {
      cast: [N('highpass', 5000, 7000, 1.0, 0.08, 0.07, 0), N('bandpass', 3200, 2400, 1.2, 0.12, 0.08, 0.1), N('bandpass', 2800, 2000, 1.2, 0.12, 0.08, 0.2), N('bandpass', 2400, 1600, 1.2, 0.14, 0.09, 0.3), K(110, 60, 0.12, 0.07, 0.34)],
      hit: [N('bandpass', 2000, 1000, 1.3, 0.06, 0.09, 0), P(290, 0.06, 0.06, 0)],
    },
  },
  tempest_lance: {
    name: '폭풍 창격', lunge: false, await: 300, hitstop: 55, shake: { amp: 0.07, ms: 240 },
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#FFFFFF', r0: 0.35, r1: 0.95, dur: 300 },
      { k: 'beam', from: 'c', to: 'last', kind: 'wave', c1: '#5CE6D0', c2: '#B7F0C8', width: 0.22, dur: 300, delay: 30 },
      { k: 'beam', from: 'c', to: 'last', kind: 'zigzag', c1: '#4FCF8E', c2: '#FFFFFF', width: 0.3, dur: 300 },
      { k: 'bolt', at: 'all', c1: '#B7F0C8', c2: '#FFFFFF', width: 0.26, dur: 260, delay: 100 },
      { k: 'burst', at: 'all', c1: '#4FCF8E', c2: '#B7F0C8', n: 12, speed: 2.4, up: 1.0, size: 0.22, dur: 360, delay: 100 },
      { k: 'ring', at: 'all', c1: '#4FCF8E', c2: '#FFFFFF', r0: 0.4, r1: 1.25, dur: 340, delay: 120 },
      { k: 'flash', at: 'all', c1: '#B7F0C8', c2: '#FFFFFF', size: 1.4, dur: 220, delay: 100 },
    ],
    hits: [
      { k: 'bolt', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', width: 0.22, dur: 200 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 9, speed: 2.2, up: 0.9, size: 0.2, dur: 250 },
    ],
    vfx: '직선을 쓸어버리는 청록 폭풍 물결 + 지그재그 번개 광궤 + 낙뢰',
    sfx: {
      cast: [K(90, 55, 0.2, 0.1, 0.02), N('lowpass', 3000, 400, 0.9, 0.4, 0.13, 0), N('bandpass', 1500, 3000, 1.0, 0.3, 0.08, 0.06), SH([1174.7, 987.8, 1318.5], 0.25, 0.04, 0.08, 0.06)],
      hit: [N('lowpass', 1200, 300, 1.0, 0.12, 0.11, 0), K(100, 50, 0.14, 0.09, 0)],
    },
  },
  dawn_lance: {
    name: '섬광 창격', lunge: false, await: 260, hitstop: 60, shake: { amp: 0.05, ms: 200 },
    steps: [
      { k: 'ring', at: 'c', c1: '#FFD45C', c2: '#FFFFFF', r0: 0.35, r1: 1.1, dur: 320 },
      { k: 'streak', from: 'c', to: 't', c1: '#FFFFFF', c2: '#FFD45C', width: 0.3, dur: 200 },
      { k: 'beam', from: 'c', to: 't', kind: 'beam', c1: '#FFE27A', c2: '#FFFFFF', width: 0.3, dur: 240, delay: 20 },
      { k: 'flash', at: 'c', c1: '#FFE27A', c2: '#FFFFFF', size: 1.8, dur: 260, delay: 20 },
      { k: 'flash', at: 't', c1: '#FFF6D8', c2: '#FFFFFF', size: 2.4, dur: 260, delay: 140 },
      { k: 'slash', at: 't', c1: '#FFD45C', c2: '#FFFFFF', angle: -0.6, scale: 1.6, dur: 220, delay: 150 },
      { k: 'burst', at: 't', c1: '#FFE27A', c2: '#FFFFFF', n: 16, speed: 2.6, up: 1.0, size: 0.24, dur: 380, delay: 150 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#FFD45C', c2: '#FFF3C4', r1: 1.5, dur: 380, delay: 150 },
    ],
    hits: [
      { k: 'flash', at: 't', c1: '#FFF6D8', c2: '#FFFFFF', size: 1.4, dur: 170 },
      { k: 'burst', at: 't', c1: '#FFE27A', c2: '#FFFFFF', n: 10, speed: 2.4, up: 0.9, size: 0.2, dur: 260 },
    ],
    vfx: '백금색 섬광 창 궤적 + 시전자·대상 양쪽에서 터지는 새벽빛 별섬광',
    sfx: {
      cast: [A('sine', [784, 987.8, 1318.5, 1568, 2093], 0.03, 0.22, 0.05, 0), N('highpass', 4500, 7500, 0.8, 0.24, 0.09, 0), T('sine', 1046.5, 2093, 0.24, 0.05, 0)],
      hit: [B(2093, 0.22, 0.06, 0), N('highpass', 5500, 0, 1.0, 0.05, 0.08, 0)],
    },
  },

  // ─────────────────────────── 적 전용 스킬 ───────────────────────────
  club_smash: {
    name: '몽둥이 치기', lunge: true, await: 240, hitstop: 70, shake: { amp: 0.08, ms: 240 },
    steps: [
      { k: 'wave', at: 't', dir: 'c2t', kind: 'chevron', c1: '#E9C48A', c2: '#8A5A2E', r1: 1.4, dur: 220, delay: 20 },
      { k: 'ring', at: 't', c1: '#C98F4E', c2: '#EFCB92', r0: 0.5, r1: 1.5, dur: 420, delay: 10 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#C98F4E', c2: '#8A5A2E', r1: 1.5, dur: 360, delay: 10 },
      { k: 'flash', at: 't', c1: '#EFCB92', c2: '#FFFFFF', size: 1.6, dur: 200, delay: 20 },
      { k: 'burst', at: 't', c1: '#C98F4E', c2: '#EFCB92', n: 18, speed: 2.4, up: 1.3, size: 0.3, dur: 520, delay: 20 },
      { k: 'burst', at: 't', c1: '#8A5A2E', c2: '#C98F4E', n: 8, speed: 1.3, up: 1.4, size: 0.26, dur: 480, mode: 'fountain', delay: 40 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#EFCB92', c2: '#8A5A2E', n: 10, speed: 2.2, up: 1.0, size: 0.24, dur: 280 },
      { k: 'flash', at: 't', c1: '#EFCB92', c2: '#FFFFFF', size: 1.2, dur: 150 },
    ],
    vfx: '흙먼지 완충 고리 + 튀어 오르는 돌·흙 파편 덩어리',
    sfx: {
      cast: [K(100, 42, 0.22, 0.16, 0), N('lowpass', 520, 160, 1.0, 0.18, 0.14, 0), P(120, 0.14, 0.09, 0)],
      hit: [K(120, 50, 0.16, 0.12, 0), N('bandpass', 300, 0, 1.0, 0.08, 0.1, 0)],
    },
  },
  spear_thrust: {
    name: '찌르기', lunge: true, await: 230, hitstop: 35,
    steps: [
      { k: 'ring', at: 'c', c1: '#DCEBFF', c2: '#FFFFFF', r0: 0.3, r1: 0.7, dur: 240 },
      { k: 'streak', from: 'c', to: 't', c1: '#FFFFFF', c2: '#BBD4F5', width: 0.2, dur: 150 },
      { k: 'flash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', size: 1.0, dur: 170, delay: 140 },
      { k: 'burst', at: 't', c1: '#DCEBFF', c2: '#FFFFFF', n: 7, speed: 1.8, up: 0.5, size: 0.18, dur: 260, delay: 140 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#DCEBFF', angle: 0.0, scale: 0.8, dur: 110 },
      { k: 'burst', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', n: 5, speed: 1.7, up: 0.4, size: 0.16, dur: 220 },
    ],
    vfx: '가늘고 긴 창끝 스트리크 한 줄 + 작은 꿰뚫림 섬광',
    sfx: {
      cast: [N('bandpass', 3600, 2400, 1.6, 0.12, 0.10, 0), T('sine', 1800, 900, 0.08, 0.04, 0), P(360, 0.06, 0.05, 0)],
      hit: [N('bandpass', 3000, 2200, 1.8, 0.05, 0.10, 0), T('triangle', 600, 400, 0.05, 0.05, 0)],
    },
  },
  cult_arrow: {
    name: '저주 화살', lunge: false, await: 250, hitstop: 35,
    steps: [
      { k: 'ring', at: 'c', c1: '#8A4FD8', c2: '#3B1E6E', r0: 0.35, r1: 0.8, dur: 280 },
      { k: 'proj', from: 'c', to: 't', kind: 'arrow', c1: '#8A4FD8', c2: '#FF4D7A', size: 0.55, dur: 240, arc: 0.3, trail: true },
      { k: 'ring', at: 't', c1: '#8A4FD8', c2: '#3B1E6E', r0: 0.4, r1: 1.1, dur: 360, delay: 220 },
      { k: 'flash', at: 't', c1: '#A05CFF', c2: '#FF4D7A', size: 1.7, dur: 220, delay: 230 },
      { k: 'burst', at: 't', c1: '#8A4FD8', c2: '#3B1E6E', n: 12, speed: 2.2, up: 0.8, size: 0.22, dur: 360, delay: 230 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#C79BFF', c2: '#8A4FD8', angle: 0.3, scale: 0.85, dur: 130 },
      { k: 'burst', at: 't', c1: '#8A4FD8', c2: '#C79BFF', n: 7, speed: 2.0, up: 0.7, size: 0.18, dur: 240 },
    ],
    vfx: '보랏빛 저주 화살 궤적 + 어둠 연기 같은 명중 파동',
    sfx: {
      cast: [P(190, 0.14, 0.09, 0), T('sine', 520, 260, 0.25, 0.05, 0.02), N('bandpass', 600, 380, 1.2, 0.24, 0.08, 0.03)],
      hit: [T('sine', 220, 160, 0.12, 0.07, 0), N('bandpass', 500, 0, 1.2, 0.08, 0.09, 0)],
    },
  },
  axe_chop: {
    name: '도끼 베기', lunge: true, await: 240, hitstop: 60, shake: { amp: 0.06, ms: 200 },
    steps: [
      { k: 'slash', at: 't', c1: '#FFB15C', c2: '#FFFFFF', angle: -0.9, scale: 1.75, dur: 230 },
      { k: 'slash', at: 't', c1: '#FF7A2C', c2: '#FFD9A0', angle: 0.2, scale: 1.35, dur: 230, delay: 50 },
      { k: 'flash', at: 't', c1: '#FFD9A0', c2: '#FFFFFF', size: 1.5, dur: 200, delay: 30 },
      { k: 'ring', at: 't', c1: '#FF9A4A', c2: '#FFD9A0', r0: 0.4, r1: 1.3, dur: 360, delay: 40 },
      { k: 'burst', at: 't', c1: '#FFB15C', c2: '#FF7A2C', n: 14, speed: 2.3, up: 1.0, size: 0.24, dur: 380, delay: 40 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#FFD9A0', angle: -0.4, scale: 0.9, dur: 120 },
      { k: 'burst', at: 't', c1: '#FFD9A0', c2: '#FF7A2C', n: 9, speed: 2.1, up: 0.8, size: 0.2, dur: 250 },
    ],
    vfx: '묵직하게 내려긋는 주황-적동색 큰 참격 + 톱니 불꽃·파편',
    sfx: {
      cast: [N('bandpass', 1400, 600, 0.9, 0.2, 0.12, 0), T('sawtooth', 260, 120, 0.14, 0.06, 0), N('lowpass', 600, 300, 1.0, 0.1, 0.08, 0.06)],
      hit: [K(130, 60, 0.13, 0.12, 0), N('bandpass', 900, 500, 1.0, 0.08, 0.11, 0)],
    },
  },
  bite: {
    name: '물어뜯기', lunge: true, await: 210, hitstop: 35,
    steps: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#FFE2E2', angle: 1.2, scale: 1.1, dur: 150 },
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#FFD0D0', angle: 1.9, scale: 1.0, dur: 150, delay: 40 },
      { k: 'flash', at: 't', c1: '#FFE8E8', c2: '#FFFFFF', size: 1.0, dur: 150, delay: 20 },
      { k: 'burst', at: 't', c1: '#FF8A8A', c2: '#FFFFFF', n: 7, speed: 1.5, up: 0.5, size: 0.16, dur: 260, delay: 30 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#FFD0D0', angle: 1.5, scale: 0.8, dur: 110 },
      { k: 'burst', at: 't', c1: '#FF9A9A', c2: '#FFFFFF', n: 5, speed: 1.6, up: 0.4, size: 0.15, dur: 220 },
    ],
    vfx: '짧은 흰 송곳니 두 번의 끊어 베기 + 흰-분홍 스파크',
    sfx: {
      cast: [N('bandpass', 1700, 900, 1.6, 0.07, 0.13, 0), N('bandpass', 1500, 800, 1.6, 0.08, 0.12, 0.07), T('sawtooth', 140, 90, 0.12, 0.06, 0.02)],
      hit: [N('bandpass', 1200, 0, 1.6, 0.05, 0.11, 0), K(170, 90, 0.06, 0.07, 0)],
    },
  },
  claw_strike: {
    name: '검은발톱', lunge: true, await: 240, hitstop: 45,
    steps: [
      { k: 'slash', at: 't', c1: '#C24AFF', c2: '#FF4D7A', angle: 1.15, scale: 1.35, dur: 190 },
      { k: 'slash', at: 't', c1: '#8A2FD0', c2: '#C79BFF', angle: 1.35, scale: 1.35, dur: 190, delay: 45 },
      { k: 'slash', at: 't', c1: '#FF4D7A', c2: '#FFFFFF', angle: 1.55, scale: 1.35, dur: 190, delay: 90 },
      { k: 'flash', at: 't', c1: '#B05CFF', c2: '#FF4D7A', size: 1.3, dur: 180, delay: 40 },
      { k: 'burst', at: 't', c1: '#C24AFF', c2: '#2A1640', n: 10, speed: 2.0, up: 0.8, size: 0.2, dur: 300, delay: 70 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FF7AB0', c2: '#FFFFFF', angle: 1.3, scale: 0.9, dur: 110 },
      { k: 'burst', at: 't', c1: '#C79BFF', c2: '#C24AFF', n: 5, speed: 1.8, up: 0.6, size: 0.16, dur: 220 },
    ],
    vfx: '평행한 보랏빛-핏빛 할퀴기 3줄 + 어두운 잔불꽃',
    sfx: {
      cast: [N('bandpass', 2200, 1100, 1.8, 0.05, 0.11, 0), N('bandpass', 2000, 1000, 1.8, 0.05, 0.11, 0.055), N('bandpass', 1800, 900, 1.8, 0.06, 0.12, 0.11), T('sawtooth', 120, 80, 0.16, 0.05, 0.02)],
      hit: [N('bandpass', 1700, 0, 1.7, 0.05, 0.1, 0), T('sawtooth', 160, 100, 0.06, 0.05, 0)],
    },
  },
  whirlwind: {
    name: '회오리 베기', lunge: false, await: 280, hitstop: 45, shake: { amp: 0.05, ms: 220 },
    steps: [
      { k: 'ring', at: 'c', c1: '#EAF6FF', c2: '#9ED0FF', r0: 0.4, r1: 1.7, dur: 380 },
      { k: 'slash', at: 'c', c1: '#EAF6FF', c2: '#FFFFFF', angle: 0.0, scale: 1.9, dur: 240 },
      { k: 'slash', at: 'c', c1: '#9ED0FF', c2: '#EAF6FF', angle: 2.094, scale: 1.9, dur: 240, delay: 70 },
      { k: 'slash', at: 'c', c1: '#EAF6FF', c2: '#FFFFFF', angle: 4.189, scale: 1.9, dur: 240, delay: 140 },
      { k: 'wave', at: 'c', kind: 'rings', c1: '#DCEBFF', c2: '#9ED0FF', r1: 1.7, dur: 400, delay: 60 },
      { k: 'aura', at: 'c', c1: '#EAF6FF', c2: '#9ED0FF', n: 10, r: 0.7, height: 1.2, dur: 500, mode: 'swirl' },
      { k: 'burst', at: 'all', c1: '#EAF6FF', c2: '#9ED0FF', n: 8, speed: 2.0, up: 0.8, size: 0.2, dur: 320, delay: 90 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#EAF6FF', angle: 0.8, scale: 0.9, dur: 110 },
      { k: 'burst', at: 't', c1: '#EAF6FF', c2: '#9ED0FF', n: 6, speed: 1.9, up: 0.6, size: 0.18, dur: 240 },
    ],
    vfx: '시전자 주위를 360° 도는 은청색 회오리 참격 3연 + 확산 고리',
    sfx: {
      cast: [N('bandpass', 2000, 3600, 1.0, 0.14, 0.09, 0), N('bandpass', 2400, 4200, 1.0, 0.14, 0.09, 0.11), N('bandpass', 2800, 4800, 1.0, 0.14, 0.09, 0.22), T('sine', 700, 1000, 0.3, 0.045, 0.02), SH([1174.7, 1568], 0.25, 0.035, 0.15, 0.02)],
      hit: [N('bandpass', 3000, 0, 1.2, 0.06, 0.09, 0)],
    },
  },
  dark_bolt: {
    name: '어둠 화살', lunge: false, await: 250, hitstop: 40,
    steps: [
      { k: 'ring', at: 'c', c1: '#7A3FD0', c2: '#2A1640', r0: 0.35, r1: 0.85, dur: 300 },
      { k: 'proj', from: 'c', to: 't', kind: 'orb', c1: '#7A3FD0', c2: '#2A1640', size: 0.6, dur: 260, arc: 0.25, trail: true },
      { k: 'ring', at: 't', c1: '#7A3FD0', c2: '#2A1640', r0: 0.4, r1: 1.25, dur: 380, delay: 235 },
      { k: 'flash', at: 't', c1: '#8A4FD8', c2: '#C79BFF', size: 2.0, dur: 240, delay: 240 },
      { k: 'burst', at: 't', c1: '#8A4FD8', c2: '#2A1640', n: 16, speed: 3.0, up: 0.8, size: 0.24, dur: 380, mode: 'implode', delay: 240 },
      { k: 'burst', at: 't', c1: '#C79BFF', c2: '#5A2AA8', n: 8, speed: 1.8, up: 1.0, size: 0.2, dur: 360, delay: 300 },
    ],
    hits: [
      { k: 'flash', at: 't', c1: '#8A4FD8', c2: '#2A1640', size: 1.3, dur: 170 },
      { k: 'burst', at: 't', c1: '#8A4FD8', c2: '#C79BFF', n: 9, speed: 2.2, up: 0.8, size: 0.2, dur: 250 },
    ],
    vfx: '흑보라 구체 투사체 + 명중 시 안으로 빨려드는 어둠 입자와 보랏빛 파열',
    sfx: {
      cast: [T('sine', 520, 130, 0.34, 0.09, 0), N('bandpass', 420, 220, 1.4, 0.26, 0.08, 0.02), A('sine', [440, 415.3, 311.1], 0.06, 0.2, 0.04, 0.05)],
      hit: [T('sine', 180, 70, 0.16, 0.1, 0), N('lowpass', 500, 0, 0.9, 0.12, 0.09, 0)],
    },
  },
  dark_heal: {
    name: '어둠의 치유', lunge: false, await: 220,
    steps: [
      { k: 'ring', at: 't', c1: '#8A4FD8', c2: '#FF7AD0', r0: 0.4, r1: 1.15, dur: 460 },
      { k: 'ring', at: 't', c1: '#FF7AD0', c2: '#C79BFF', r0: 0.3, r1: 0.9, dur: 500, delay: 100 },
      { k: 'aura', at: 't', c1: '#C79BFF', c2: '#FF7AD0', n: 14, r: 0.55, height: 1.5, dur: 700, mode: 'swirl', delay: 40 },
      { k: 'rain', at: 't', kind: 'petal', c1: '#C79BFF', c2: '#2A1640', n: 7, r: 0.55, dur: 560, delay: 60 },
      { k: 'flash', at: 't', c1: '#B05CFF', c2: '#FF7AD0', size: 1.2, dur: 300, delay: 80 },
    ],
    vfx: '보랏빛 이중 고리 + 소용돌이치는 자줏빛 치유 연기 + 어두운 꽃잎',
    sfx: {
      cast: [T('sine', 220, 330, 0.36, 0.075, 0), A('sine', [440, 523.3, 659.3, 880], 0.07, 0.24, 0.04, 0.05), N('bandpass', 500, 900, 1.2, 0.34, 0.045, 0.03), B(659.3, 0.5, 0.045, 0.22)],
    },
  },
  curse_weaken: {
    name: '쇠약의 저주', lunge: false, await: 240,
    steps: [
      { k: 'rune', at: 't', glyph: 'eye', c1: '#8A4FD8', c2: '#C79BFF', r: 0.85, dur: 620 },
      { k: 'ring', at: 't', c1: '#5A2AA8', c2: '#C79BFF', r0: 0.4, r1: 1.2, dur: 440, delay: 40 },
      { k: 'aura', at: 't', c1: '#8A4FD8', c2: '#2A1640', n: 12, r: 0.55, height: 1.5, dur: 640, mode: 'fall' },
      { k: 'burst', at: 't', c1: '#7A3FD0', c2: '#C79BFF', n: 10, speed: 2.0, up: 0.6, size: 0.2, dur: 420, mode: 'implode' },
      { k: 'flash', at: 't', c1: '#8A4FD8', c2: '#C79BFF', size: 1.4, dur: 240, delay: 80 },
    ],
    vfx: '대상 발밑에 새겨지는 눈 룬 + 아래로 가라앉는 어둠 입자 + 흡수되는 저주 구',
    sfx: {
      cast: [A('sawtooth', [311.1, 293.7, 261.6], 0.08, 0.26, 0.05, 0), N('bandpass', 360, 180, 1.3, 0.34, 0.08, 0.02), T('sine', 150, 90, 0.36, 0.06, 0.04)],
    },
  },
  halberd_cleave: {
    name: '미늘창 일격', lunge: true, await: 250, hitstop: 55, shake: { amp: 0.05, ms: 200 },
    steps: [
      { k: 'slash', at: 't', c1: '#DCEBFF', c2: '#FFFFFF', angle: -0.8, scale: 1.85, dur: 230 },
      { k: 'slash', at: 't', c1: '#9ED0FF', c2: '#EAF6FF', angle: 0.9, scale: 1.5, dur: 240, delay: 80 },
      { k: 'flash', at: 't', c1: '#EAF6FF', c2: '#FFFFFF', size: 1.5, dur: 190, delay: 30 },
      { k: 'ring', at: 't', c1: '#CFE6FF', c2: '#FFFFFF', r0: 0.4, r1: 1.35, dur: 360, delay: 30 },
      { k: 'burst', at: 't', c1: '#DCEBFF', c2: '#9ED0FF', n: 13, speed: 2.3, up: 0.9, size: 0.22, dur: 340, delay: 50 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFFFFF', c2: '#CFE6FF', angle: 0.3, scale: 1.0, dur: 130 },
      { k: 'burst', at: 't', c1: '#DCEBFF', c2: '#9ED0FF', n: 8, speed: 2.0, up: 0.7, size: 0.18, dur: 250 },
    ],
    vfx: '크게 두 번 교차하는 강철빛 미늘창 궤적 + 넓은 충격 고리',
    sfx: {
      cast: [N('bandpass', 1700, 900, 0.9, 0.2, 0.11, 0), N('bandpass', 1500, 2600, 1.0, 0.16, 0.07, 0.08), T('triangle', 420, 210, 0.16, 0.05, 0)],
      hit: [N('bandpass', 1900, 0, 1.2, 0.07, 0.1, 0), T('triangle', 360, 240, 0.08, 0.06, 0)],
    },
  },
  sky_dive: {
    name: '창공 급강하', lunge: true, await: 250, hitstop: 60, shake: { amp: 0.07, ms: 220 },
    steps: [
      { k: 'ring', at: 'c', c1: '#4FCF8E', c2: '#B7F0C8', r0: 0.35, r1: 0.9, dur: 260 },
      { k: 'proj', from: 'c', to: 't', kind: 'spear', c1: '#B7F0C8', c2: '#4FCF8E', size: 0.7, dur: 140, arc: -0.15, trail: true },
      { k: 'slash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', angle: -1.0, scale: 1.8, dur: 220, delay: 130 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#4FCF8E', c2: '#B7F0C8', r1: 1.6, dur: 380, delay: 140 },
      { k: 'flash', at: 't', c1: '#B7F0C8', c2: '#FFFFFF', size: 1.7, dur: 220, delay: 140 },
      { k: 'burst', at: 't', c1: '#4FCF8E', c2: '#B7F0C8', n: 14, speed: 2.4, up: 1.1, size: 0.22, dur: 380, delay: 140 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#4FCF8E', c2: '#FFFFFF', angle: -0.5, scale: 1.0, dur: 130 },
      { k: 'burst', at: 't', c1: '#B7F0C8', c2: '#4FCF8E', n: 9, speed: 2.2, up: 0.9, size: 0.2, dur: 250 },
    ],
    vfx: '하늘에서 곧장 내리꽂히는 급강하 창 궤적(음의 포물선) + 착지 충격 고리',
    sfx: {
      cast: [T('sine', 1100, 320, 0.22, 0.07, 0), N('bandpass', 3200, 900, 1.0, 0.2, 0.10, 0.02), P(240, 0.08, 0.06, 0)],
      hit: [K(120, 55, 0.14, 0.11, 0), N('bandpass', 1800, 700, 1.1, 0.09, 0.1, 0)],
    },
  },
  ember_slash: {
    name: '잿불 베기', lunge: true, await: 240, hitstop: 50,
    steps: [
      { k: 'slash', at: 't', c1: '#FFB15C', c2: '#FFE9A8', angle: -0.6, scale: 1.6, dur: 220 },
      { k: 'slash', at: 't', c1: '#FF6B2C', c2: '#FFD9A0', angle: 0.7, scale: 1.3, dur: 220, delay: 55 },
      { k: 'flash', at: 't', c1: '#FF7A2C', c2: '#FFE9A8', size: 1.6, dur: 220, delay: 20 },
      { k: 'ring', at: 't', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.4, r1: 1.2, dur: 360, delay: 40 },
      { k: 'burst', at: 't', c1: '#FF7A2C', c2: '#FFD45C', n: 14, speed: 1.4, up: 1.5, size: 0.24, dur: 480, mode: 'fountain', delay: 40 },
      { k: 'burst', at: 't', c1: '#FFB15C', c2: '#FF5A3C', n: 10, speed: 2.4, up: 0.8, size: 0.22, dur: 360, delay: 30 },
    ],
    hits: [
      { k: 'slash', at: 't', c1: '#FFE9A8', c2: '#FF7A2C', angle: 0.2, scale: 0.9, dur: 130 },
      { k: 'burst', at: 't', c1: '#FF7A2C', c2: '#FFD45C', n: 8, speed: 2.2, up: 1.0, size: 0.2, dur: 260 },
    ],
    vfx: '잿빛-주황 잔불 참격 + 위로 피어오르는 불티 분수',
    sfx: {
      cast: [N('bandpass', 2400, 800, 0.9, 0.2, 0.11, 0), N('lowpass', 900, 300, 1.0, 0.2, 0.07, 0.03), T('sawtooth', 300, 140, 0.14, 0.05, 0), SH([1760, 1318.5, 1975.5], 0.2, 0.03, 0.08, 0.05)],
      hit: [N('lowpass', 700, 200, 1.0, 0.14, 0.11, 0), N('highpass', 4000, 0, 1.0, 0.06, 0.07, 0)],
    },
  },
  flame_wave: {
    name: '불길 휘몰이', lunge: false, await: 300, hitstop: 55, shake: { amp: 0.07, ms: 260 },
    steps: [
      { k: 'ring', at: 'c', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.35, r1: 0.95, dur: 300 },
      { k: 'wave', at: 'c', kind: 'rings', c1: '#FF6B2C', c2: '#FFD45C', r1: 1.9, dur: 420 },
      { k: 'wave', at: 't', kind: 'rings', c1: '#FF7A2C', c2: '#FFB15C', r1: 1.9, dur: 460, delay: 90 },
      { k: 'pillar', at: 'all', c1: '#FF7A2C', c2: '#FFD45C', width: 0.8, height: 2.4, dur: 440, delay: 60 },
      { k: 'flash', at: 't', c1: '#FF6B2C', c2: '#FFE27A', size: 2.4, dur: 300, delay: 50 },
      { k: 'burst', at: 'all', c1: '#FF6B2C', c2: '#FFD45C', n: 12, speed: 2.6, up: 1.2, size: 0.26, dur: 460, delay: 70 },
      { k: 'burst', at: 't', c1: '#FFB15C', c2: '#FF5A3C', n: 10, speed: 1.4, up: 2.0, size: 0.24, dur: 480, mode: 'fountain', delay: 90 },
      { k: 'ring', at: 't', c1: '#FF6B2C', c2: '#FFD45C', r0: 0.5, r1: 1.8, dur: 440, delay: 60 },
    ],
    hits: [
      { k: 'burst', at: 't', c1: '#FF6B2C', c2: '#FFD45C', n: 10, speed: 2.4, up: 1.0, size: 0.22, dur: 270 },
      { k: 'flash', at: 't', c1: '#FF7A2C', c2: '#FFE27A', size: 1.5, dur: 180 },
    ],
    vfx: '시전자에서 밀려가듯 번지는 이중 화염 파문과 들불 기둥',
    sfx: {
      cast: [N('lowpass', 300, 1800, 0.8, 0.5, 0.15, 0), N('lowpass', 1800, 400, 0.9, 0.35, 0.1, 0.15), T('sawtooth', 110, 220, 0.4, 0.06, 0), SH([1174.7, 880, 1318.5], 0.25, 0.04, 0.12, 0.05)],
      hit: [N('lowpass', 800, 200, 1.0, 0.18, 0.12, 0), K(120, 50, 0.15, 0.09, 0)],
    },
  },
  ember_roar: {
    name: '잿빛 포효', lunge: false, await: 220, shake: { amp: 0.08, ms: 320 },
    steps: [
      { k: 'wave', at: 'c', kind: 'rings', c1: '#FF6B2C', c2: '#FFD45C', r1: 1.9, dur: 520 },
      { k: 'ring', at: 'c', c1: '#FF6B2C', c2: '#FFB15C', r0: 0.4, r1: 1.5, dur: 460, delay: 30 },
      { k: 'flash', at: 'c', c1: '#FF7A2C', c2: '#FFE27A', size: 1.9, dur: 320, delay: 20 },
      { k: 'burst', at: 'c', c1: '#FF7A2C', c2: '#FFD45C', n: 18, speed: 1.6, up: 1.8, size: 0.26, dur: 620, mode: 'fountain', delay: 30 },
      { k: 'aura', at: 'c', c1: '#FF7A2C', c2: '#FFB15C', n: 14, r: 0.65, height: 1.6, dur: 680, mode: 'rise', delay: 30 },
    ],
    vfx: '시전자 중심으로 퍼지는 적황색 포효 충격 고리 + 치솟는 잿불',
    sfx: {
      cast: [T('sawtooth', 140, 70, 0.4, 0.1, 0), N('lowpass', 700, 350, 1.1, 0.45, 0.12, 0.02), N('bandpass', 1200, 600, 1.0, 0.3, 0.07, 0.12), K(90, 45, 0.24, 0.1, 0.05), B(440, 0.5, 0.04, 0.2)],
    },
  },
};

export default SKILL_FX;
