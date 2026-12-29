// 《벨라노어 연대기 (VELLANOR)》 오디오 엔진 — v2.2
// · BGM 5곡: 오케스트라 MP3 (title · journey · battle · boss · ending) — HTMLAudioElement · loop · 0.65~0.7초 크로스페이드
// · SFX(타격·스킬·UI 효과음): Web Audio API 프로시저럴 합성 그대로 유지 (파일 0개)
// · 'event'(패배) 트랙과 MP3 로드/재생 실패 시 폴백은 v2.1 프로시저럴 신스 유지
import { assetUrl } from './util.js';
import { SKILL_FX } from './skillfx_data.js';

// ---------- 파일 BGM 트랙 (v2.2 오케스트라 5곡, src/assets/audio/*.mp3) ----------
const FILE_TRACKS = {
  title: 'assets/audio/title.mp3',     // 타이틀 화면
  journey: 'assets/audio/journey.mp3', // 마을 · 대화 · 월드맵 · 편성
  battle: 'assets/audio/battle.mp3',   // 일반 전투
  boss: 'assets/audio/boss.mp3',       // 보스 전투
  ending: 'assets/audio/ending.mp3'    // 엔딩 · 에필로그
};
const BGM_TRIM = 0.9;          // 파일 BGM 최대 음량 = 마스터(0..1) × BGM(0..1) × 0.9 (SFX 여유)
const FADE_IN_MS = 700;        // 트랙 페이드인 0.7초
const FADE_OUT_MS = 650;       // 트랙 페이드아웃 0.65초 (전환 시 겹치는 크로스페이드)
const FADE_STEP_MS = 30;

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (name) => {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  if (!m) return 60;
  return 12 * (Number(m[2]) + 1) + NOTE[m[1]];
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function chordNotes(rootName, type) {
  const r = midi(rootName + '4');
  const iv = type === 'm' ? [0, 3, 7] : type === 'm7' ? [0, 3, 7, 10] : type === 'maj7' ? [0, 4, 7, 11] : type === 'sus' ? [0, 5, 7] : [0, 4, 7];
  return iv.map(i => r + i);
}

// ---------- 프로시저럴 신스 트랙 (v2.1 유지: 'event' 패배 전용 + MP3 실패 시 폴백) ----------
const SYNTH_TRACKS = {
  title: {
    bpm: 92, wave: 'triangle', padWave: 'sine', leadGain: 0.16, padGain: 0.075, bassGain: 0.11, drum: false,
    chords: [['D', 'maj'], ['B', 'm'], ['G', 'maj'], ['A', 'maj'], ['D', 'maj'], ['F#', 'm'], ['G', 'maj'], ['A', 'sus']],
    lead: [
      ['A4', 0, 'D5', 0, 'E5', 'F#5', 0, 'A5'],
      ['F#5', 0, 'D5', 0, 'E5', 0, 'D5', 0],
      ['B4', 0, 'D5', 0, 'G5', 'F#5', 0, 'D5'],
      ['E5', 0, 'A4', 0, 'C#5', 0, 'E5', 0],
      ['F#5', 0, 'A5', 0, 'D6', 0, 'A5', 'F#5'],
      ['A5', 0, 'F#5', 0, 'E5', 0, 'F#5', 0],
      ['G5', 0, 'B5', 0, 'A5', 'G5', 0, 'D5'],
      ['E5', 0, 0, 'E5', 'A5', 0, 0, 0]
    ],
    arp: true
  },
  journey: {
    bpm: 84, wave: 'sine', padWave: 'triangle', leadGain: 0.15, padGain: 0.06, bassGain: 0.1, drum: false,
    chords: [['G', 'maj'], ['D', 'maj'], ['E', 'm'], ['C', 'maj'], ['G', 'maj'], ['D', 'maj'], ['C', 'maj'], ['D', 'maj']],
    lead: [
      ['D5', 0, 'G5', 'F#5', 'E5', 0, 'D5', 0],
      ['B4', 0, 'D5', 'E5', 'D5', 0, 0, 0],
      ['E5', 0, 'G5', 'F#5', 'E5', 'B4', 0, 0],
      ['C5', 0, 'E5', 'G5', 'E5', 0, 'D5', 0],
      ['D5', 0, 'G5', 'A5', 'B5', 0, 'A5', 0],
      ['F#5', 0, 'E5', 'D5', 'A4', 0, 0, 0],
      ['G5', 0, 'E5', 'C5', 'E5', 0, 'D5', 0],
      ['E5', 0, 'D5', 'C5', 'D5', 0, 0, 0]
    ],
    arp: true
  },
  battle: {
    bpm: 126, wave: 'square', padWave: 'triangle', leadGain: 0.085, padGain: 0.055, bassGain: 0.14, drum: true,
    chords: [['A', 'm'], ['A', 'm'], ['F', 'maj'], ['G', 'maj'], ['A', 'm'], ['C', 'maj'], ['D', 'm'], ['E', 'maj']],
    lead: [
      ['A4', 0, 'A4', 'C5', 'E5', 0, 'D5', 'C5'],
      ['B4', 0, 'C5', 'B4', 'A4', 0, 0, 0],
      ['F5', 0, 'E5', 'C5', 'A4', 0, 'C5', 0],
      ['G5', 0, 'F5', 'D5', 'B4', 0, 'D5', 0],
      ['A5', 0, 'E5', 'C5', 'E5', 'A4', 0, 0],
      ['G5', 0, 'E5', 'C5', 'G4', 0, 'C5', 0],
      ['F5', 0, 'D5', 'A4', 'D5', 'F5', 0, 0],
      ['E5', 0, 'D5', 'B4', 'G#4', 0, 'B4', 0]
    ],
    arp: false
  },
  boss: {
    bpm: 146, wave: 'sawtooth', padWave: 'triangle', leadGain: 0.07, padGain: 0.06, bassGain: 0.16, drum: true,
    chords: [['E', 'm'], ['C', 'maj'], ['D', 'maj'], ['B', 'maj'], ['E', 'm'], ['C', 'maj'], ['A', 'm'], ['B', 'maj']],
    lead: [
      ['E5', 0, 'E5', 'G5', 'F#5', 0, 'E5', 0],
      ['C5', 0, 'E5', 'G5', 'E5', 0, 'D5', 0],
      ['F#5', 0, 'A5', 'G5', 'F#5', 0, 'D5', 0],
      ['B4', 0, 'D#5', 'F#5', 'B5', 0, 0, 0],
      ['B5', 0, 'G5', 'E5', 'B4', 0, 'E5', 0],
      ['G5', 0, 'E5', 'C5', 'G5', 0, 'A5', 0],
      ['A5', 0, 'G5', 'E5', 'C5', 'A4', 0, 0],
      ['B4', 0, 'D#5', 'F#5', 'B5', 0, 'A5', 0]
    ],
    arp: false
  },
  ending: {
    bpm: 76, wave: 'sine', padWave: 'sine', leadGain: 0.17, padGain: 0.085, bassGain: 0.1, drum: false,
    chords: [['C', 'maj'], ['A', 'm'], ['F', 'maj'], ['G', 'maj'], ['C', 'maj'], ['E', 'm'], ['F', 'maj'], ['G', 'sus']],
    lead: [
      ['E5', 0, 'G5', 0, 'C6', 0, 'B5', 'G5'],
      ['A5', 0, 'E5', 0, 'C5', 0, 'E5', 0],
      ['F5', 0, 'A5', 0, 'G5', 'F5', 0, 'C5'],
      ['D5', 0, 'E5', 0, 'D5', 0, 0, 0],
      ['E5', 0, 'G5', 0, 'C6', 0, 'D6', 0],
      ['B5', 0, 'G5', 0, 'E5', 0, 0, 0],
      ['F5', 0, 'A5', 0, 'C6', 0, 'A5', 0],
      ['G5', 0, 'D5', 0, 'G5', 0, 0, 0]
    ],
    arp: true
  },
  event: {
    bpm: 80, wave: 'triangle', padWave: 'sine', leadGain: 0.16, padGain: 0.09, bassGain: 0.1, drum: false,
    chords: [['F', 'maj'], ['C', 'maj'], ['D', 'm'], ['A#', 'maj'], ['F', 'maj'], ['C', 'maj'], ['A#', 'maj'], ['C', 'sus']],
    lead: [
      ['C5', 0, 'F5', 0, 'A5', 'G5', 0, 'F5'],
      ['E5', 0, 'G5', 0, 'C5', 0, 0, 0],
      ['D5', 0, 'F5', 0, 'A5', 0, 'F5', 0],
      ['D5', 0, 'F5', 'G5', 'A5', 0, 0, 0],
      ['C6', 0, 'A5', 0, 'F5', 0, 'G5', 0],
      ['E5', 0, 'G5', 0, 'C5', 0, 'E5', 0],
      ['F5', 0, 'D5', 0, 'A#4', 0, 'D5', 0],
      ['C5', 0, 'E5', 0, 'G5', 0, 0, 0]
    ],
    arp: true
  }
};

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null; this.bgmBus = null; this.sfxBus = null;
    this.settings = { bgm: 7, sfx: 8, master: 10 };
    this.current = null;        // 논리적 현재 BGM 이름
    this.lastBgm = null;        // 라이프사이클 정지 후 재개용 마지막 BGM
    this.muted = false;
    this.suspended = false;
    this.noiseBuf = null;
    this.lastPlay = {};
    this.timer = null;          // 프로시저럴 신스('event'·폴백) 스케줄러
    this.step = 0;
    this.nextTime = 0;
    // 파일 BGM(HTMLAudioElement) 상태
    this.mode = null;           // 'file' | 'synth' | null
    this.activeName = null;     // 현재 재생/페이드인 중인 파일 트랙
    this._elMap = {};           // name → HTMLAudioElement (첫 재생 시 지연 생성)
    this._fade = new Map();     // el → 페이드 계수(0..1)
    this._fadeTimer = new Map();// el → setInterval id
    this.failed = new Set();    // MP3 로드/재생 실패 → 프로시저럴 폴백
    this.needsGesture = false;  // 자동재생 잠금으로 play()가 보류됨 (첫 제스처에서 재개)
  }

  // 설정상 소리가 켜져 있는지 (복귀 시 자동 재개 판단)
  isAudioEnabled() {
    return !this.muted && (this.settings.master ?? 10) > 0 && ((this.settings.bgm ?? 7) > 0 || (this.settings.sfx ?? 8) > 0);
  }

  _isFile(name) {
    return !!FILE_TRACKS[name] && !this.failed.has(name);
  }

  // 첫 사용자 제스처(터치/클릭/키) — SFX용 AudioContext 생성 + 자동재생 잠금 해제
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          const comp = this.ctx.createDynamicsCompressor();
          this.master.connect(comp); comp.connect(this.ctx.destination);
          this.bgmBus = this.ctx.createGain(); this.bgmBus.connect(this.master);
          this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
          // 노이즈 버퍼 (SFX · 신스 드럼)
          const len = this.ctx.sampleRate * 1.0;
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          this.applyVolumes();
        }
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.suspended) { try { this.ctx.resume().catch(() => {}); } catch (e) { /* ignore */ } }
    if (this.suspended) return; // 백그라운드/정지 중에는 BGM을 시작하지 않는다
    // 자동재생 잠금으로 보류된 BGM을 첫 제스처에서 시작/재개
    const want = this.current || this.lastBgm;
    if (!want) return;
    if (this._isFile(want)) {
      const el = this._elMap[want];
      if (!el) { this.current = want; this._startFile(want); }
      else if (el.paused) { this.current = want; this._resumeEl(want, el); }
    } else if (!this.timer) {
      this.current = want; this._startSynth(want);
    }
  }

  setSettings(s) {
    this.settings = { ...this.settings, ...s };
    this.applyVolumes();
  }

  applyVolumes() {
    if (this.ctx) {
      const m = (this.muted || this.suspended) ? 0 : (this.settings.master ?? 10) / 10;
      this.master.gain.value = m;
      this.bgmBus.gain.value = (this.settings.bgm ?? 7) / 10 * 0.85;
      this.sfxBus.gain.value = (this.settings.sfx ?? 8) / 10;
    }
    for (const n in this._elMap) this._applyElVolume(this._elMap[n]);
  }

  // 파일 BGM 실효 음량 = 마스터(0..1) × BGM(0..1) × 0.9, 0이면 muted
  _bgmVolume() {
    if (this.muted || this.suspended) return 0;
    const m = Math.max(0, Math.min(1, (this.settings.master ?? 10) / 10));
    const b = Math.max(0, Math.min(1, (this.settings.bgm ?? 7) / 10));
    return m * b * BGM_TRIM;
  }

  _applyElVolume(el) {
    try {
      const f = this._fade.get(el) ?? 0;
      const v = Math.max(0, Math.min(1, this._bgmVolume() * f));
      el.volume = v;
      el.muted = v <= 0.0005;
    } catch (e) { /* ignore */ }
  }

  // ---------- 파일 BGM 요소 (지연 생성 · loop) ----------
  _getEl(name) {
    let el = this._elMap[name];
    if (el) return el;
    try {
      el = new window.Audio();
      el.preload = 'auto';
      el.loop = true;
      el.playsInline = true;
      try { el.setAttribute('playsinline', ''); } catch (e) { /* ignore */ }
      el.addEventListener('error', () => { if (this._elMap[name] === el) this._markFailed(name); });
      el.addEventListener('ended', () => {
        // loop=true라 보통 도달하지 않지만, 안전하게 처음부터 다시 재생
        if (this.current === name && this.activeName === name && !this.suspended) {
          try { el.currentTime = 0; this._playEl(name, el); } catch (e) { /* ignore */ }
        }
      });
      this._fade.set(el, 0);
      this._elMap[name] = el;
      el.src = assetUrl(FILE_TRACKS[name]);
      return el;
    } catch (e) { return null; }
  }

  _playEl(name, el) {
    try {
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { this.needsGesture = false; })
          .catch((err) => { if (this.current === name) this._onPlayError(name, err); });
      } else {
        this.needsGesture = false;
      }
    } catch (e) { this._onPlayError(name, e); }
  }

  _onPlayError(name, err) {
    const nm = (err && err.name) || '';
    if (nm === 'AbortError') return;                       // pause() 등 정상 중단
    if (nm === 'NotAllowedError') { this.needsGesture = true; return; } // 첫 제스처(unlock)에서 재개
    this._markFailed(name);                                // 디코딩·파일 오류 → 프로시저럴 폴백
  }

  // MP3 로드/재생 실패 → v2.1 프로시저럴 트랙으로 안전 폴백 (콘솔 에러 없이 계속)
  _markFailed(name) {
    if (this.failed.has(name)) return;
    this.failed.add(name);
    if (this.current !== name) return;
    const el = this._elMap[name];
    if (el) {
      this._cancelFade(el); this._setFade(el, 0);
      try { el.pause(); } catch (e) { /* ignore */ }
    }
    if (this.activeName === name) this.activeName = null;
    if (!this.suspended) this._startSynth(name);
  }

  // ---------- 페이드 ----------
  _setFade(el, v) { this._fade.set(el, Math.max(0, Math.min(1, v))); }

  _cancelFade(el) {
    const t = this._fadeTimer.get(el);
    if (t) { clearInterval(t); this._fadeTimer.delete(el); }
  }

  _fadeIn(el, from = 0) {
    this._cancelFade(el);
    const t0 = nowMs();
    this._setFade(el, from); this._applyElVolume(el);
    const iv = setInterval(() => {
      if (this.suspended || el.paused) return; // 재생이 실제로 시작된 뒤에만 진행
      const p = Math.min(1, (nowMs() - t0) / FADE_IN_MS);
      this._setFade(el, from + (1 - from) * p);
      this._applyElVolume(el);
      if (p >= 1) { clearInterval(iv); this._fadeTimer.delete(el); }
    }, FADE_STEP_MS);
    this._fadeTimer.set(el, iv);
  }

  _fadeOutAndPause(el) {
    this._cancelFade(el);
    const from = this._fade.get(el) ?? 1;
    const t0 = nowMs();
    const iv = setInterval(() => {
      const p = Math.min(1, (nowMs() - t0) / FADE_OUT_MS);
      this._setFade(el, from * (1 - p));
      this._applyElVolume(el);
      if (p >= 1 || this.suspended) {
        clearInterval(iv); this._fadeTimer.delete(el);
        this._setFade(el, 0);
        try { el.pause(); } catch (e) { /* ignore */ }
        try { el.currentTime = 0; } catch (e) { /* ignore */ }
      }
    }, FADE_STEP_MS);
    this._fadeTimer.set(el, iv);
  }

  // ---------- BGM 제어 ----------
  playBgm(name) {
    const isFile = this._isFile(name);
    if (!isFile && !SYNTH_TRACKS[name]) { this.stopBgm(); return; }
    this.lastBgm = name;
    if (this.current === name && !this.suspended) {
      if (isFile) {
        const el = this._elMap[name];
        if (el && !el.paused) return; // 이미 재생 중
        if (el && this.needsGesture && this.activeName === name) return; // 첫 제스처 대기 중
      } else if (this.timer) return;
    }
    this.current = name;
    if (this.suspended) return; // 백그라운드/정지 중에는 시작하지 않음 — resume()이 시작
    if (isFile) this._startFile(name); else this._startSynth(name);
  }

  _startFile(name) {
    this._stopSynth();
    // 다른 파일 트랙은 0.65초 페이드아웃 후 정지 (겹치는 크로스페이드)
    for (const n in this._elMap) {
      const e = this._elMap[n];
      if (n !== name && !e.paused) this._fadeOutAndPause(e);
    }
    const el = this._getEl(name);
    if (!el) { this._markFailed(name); return; }
    this._cancelFade(el);
    try { el.currentTime = 0; } catch (e) { /* ignore */ }
    this.activeName = name;
    this.mode = 'file';
    this._setFade(el, 0);
    this._applyElVolume(el);
    this._playEl(name, el);
    this._fadeIn(el, 0);
  }

  // 일시정지된 같은 트랙을 그 지점에서 이어서 재개 (페이드인)
  _resumeEl(name, el) {
    this._cancelFade(el);
    this.activeName = name;
    this.mode = 'file';
    this._setFade(el, 0);
    this._applyElVolume(el);
    this._playEl(name, el);
    this._fadeIn(el, 0);
  }

  _stopSynth() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  _startSynth(name) {
    // 재생 중인 파일 트랙은 페이드아웃 후 정지
    for (const n in this._elMap) {
      const e = this._elMap[n];
      if (!e.paused) this._fadeOutAndPause(e);
    }
    this.activeName = null;
    this.mode = 'synth';
    this._stopSynth();
    const tr = SYNTH_TRACKS[name];
    if (!tr || !this.ctx || this.suspended) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this._schedule(tr), 40);
  }

  stopBgm() {
    this.current = null;
    this._stopSynth();
    for (const n in this._elMap) {
      const e = this._elMap[n];
      this._cancelFade(e); this._setFade(e, 0);
      try { e.pause(); } catch (err) { /* ignore */ }
      try { e.currentTime = 0; } catch (err) { /* ignore */ }
    }
    this.activeName = null;
    this.mode = null;
  }

  // 즉시 정지: 모든 BGM 요소 pause(페이드 없음) + 신스 타이머 정지 + 마스터 게인 0 + AudioContext suspend
  // full=false(백그라운드·포커스 아웃): 재생 위치·lastBgm을 기억해 복귀 시 이어서 재개 / full=true(종료·pagehide): current=null
  hardStop(full = false) {
    this.suspended = true;
    this._stopSynth();
    if (this.current) this.lastBgm = this.current;
    for (const n in this._elMap) {
      const e = this._elMap[n];
      this._cancelFade(e);
      this._setFade(e, 0);
      try { e.pause(); } catch (err) { /* ignore */ }
      this._applyElVolume(e);
    }
    if (this.master) { try { this.master.gain.cancelScheduledValues(0); this.master.gain.value = 0; } catch (e) { /* ignore */ } }
    if (this.ctx && this.ctx.state === 'running') { try { this.ctx.suspend().catch(() => {}); } catch (e) { /* ignore */ } }
    if (full) { this.current = null; }
  }

  // 완전 종료(뒤로가기 종료 · pagehide · beforeunload · 앱 비활성)
  stopAll() {
    if (this.current) this.lastBgm = this.current;
    this.current = null;
    this.hardStop(true);
  }

  suspend() {
    this.hardStop(false);
  }

  // 복귀: 설정상 소리가 켜져 있을 때만 재개 (꺼져 있으면 계속 정지·음소거 유지)
  resume() {
    if (!this.isAudioEnabled()) { this.hardStop(false); return; }
    this.suspended = false;
    this.applyVolumes();
    if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume().catch(() => {}); } catch (e) { /* ignore */ } }
    const want = this.current || this.lastBgm;
    if (!want) return;
    this.current = want;
    if (this._isFile(want)) {
      const el = this._elMap[want];
      if (el && !el.paused && this.activeName === want) return; // 이미 재생 중
      if (el && this.activeName === want) this._resumeEl(want, el); // 일시정지 지점에서 이어서
      else this._startFile(want);
    } else if (!this.timer) {
      this._startSynth(want);
    }
  }

  // QA·디버그용 상태 스냅샷
  getState() {
    const elements = {};
    for (const n in this._elMap) {
      const e = this._elMap[n];
      elements[n] = {
        paused: e.paused, loop: e.loop, volume: +Number(e.volume).toFixed(3), muted: !!e.muted,
        currentTime: +Number(e.currentTime || 0).toFixed(2),
        duration: isFinite(e.duration) ? +Number(e.duration).toFixed(2) : null,
        readyState: e.readyState, networkState: e.networkState,
        error: e.error ? e.error.code : null,
        fade: +Number(this._fade.get(e) ?? 0).toFixed(3),
        srcKind: String(e.src || '').startsWith('data:') ? 'data' : 'url',
        srcLen: String(e.src || '').length
      };
    }
    return {
      current: this.current, lastBgm: this.lastBgm, mode: this.mode, activeName: this.activeName,
      suspended: this.suspended, needsGesture: !!this.needsGesture, failed: Array.from(this.failed),
      timer: !!this.timer, ctxState: this.ctx ? this.ctx.state : null,
      masterGain: this.master ? +Number(this.master.gain.value).toFixed(2) : null,
      effectiveVolume: +Number(this._bgmVolume()).toFixed(3),
      fadesActive: this._fadeTimer.size,
      settings: { ...this.settings },
      elements
    };
  }

  // ---------- 프로시저럴 신스 스케줄러 ('event' 전용 · 폴백) ----------
  _schedule(tr) {
    if (!this.ctx) return;
    const stepDur = (60 / tr.bpm) / 2; // 8분음표
    while (this.nextTime < this.ctx.currentTime + 0.28) {
      this._playStep(tr, this.step, this.nextTime, stepDur);
      this.step++;
      this.nextTime += stepDur;
    }
  }

  _playStep(tr, step, t, stepDur) {
    const inLoop = step % 64;
    const bar = Math.floor(inLoop / 8) % 8;
    const s8 = inLoop % 8;
    const chord = chordNotes(tr.chords[bar][0], tr.chords[bar][1]);
    // 리드 멜로디
    const n = tr.lead[bar][s8];
    if (n) this._tone(tr.wave, hz(midi(n)), stepDur * 1.7, tr.leadGain, t, 0.012, 0.18);
    // 패드 (마디 시작마다)
    if (s8 === 0) {
      for (const c of chord) this._tone(tr.padWave, hz(c), stepDur * 7.6, tr.padGain, t, 0.12, 0.5);
    }
    // 베이스
    if (s8 === 0 || s8 === 4) {
      this._tone('triangle', hz(chord[0] - 12), stepDur * (s8 === 0 ? 3.4 : 2.2), tr.bassGain, t, 0.01, 0.2);
    }
    // 아르페지오 (하프/첼레스타)
    if (tr.arp) {
      const arpIdx = [0, 1, 2, 1, 0, 1, 2, 1][s8];
      this._tone('sine', hz(chord[arpIdx] + 12), stepDur * 0.9, 0.045, t, 0.005, 0.25);
    }
    // 드럼
    if (tr.drum) {
      if (s8 === 0 || s8 === 4) this._drum('kick', t, 0.2);
      if (s8 === 2 || s8 === 6) this._drum('snare', t, 0.11);
      if (s8 % 2 === 1) this._drum('hat', t, 0.03);
    }
  }

  _tone(wave, freq, dur, gain, when, attack = 0.01, release = 0.15) {
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = wave; o.frequency.value = freq;
      const a = when, d = Math.max(0.05, dur);
      g.gain.setValueAtTime(0.0001, a);
      g.gain.linearRampToValueAtTime(gain, a + attack);
      g.gain.exponentialRampToValueAtTime(0.0008, a + d + release * 0.3);
      o.connect(g); g.connect(this.bgmBus);
      o.start(a); o.stop(a + d + release);
    } catch (e) { /* ignore */ }
  }

  _drum(kind, when, gain) {
    try {
      if (kind === 'kick') {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(120, when); o.frequency.exponentialRampToValueAtTime(45, when + 0.12);
        g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.16);
        o.connect(g); g.connect(this.bgmBus); o.start(when); o.stop(when + 0.2);
      } else {
        const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter(); f.type = kind === 'snare' ? 'bandpass' : 'highpass';
        f.frequency.value = kind === 'snare' ? 1800 : 6000;
        const g = this.ctx.createGain();
        const d = kind === 'snare' ? 0.12 : 0.04;
        g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.001, when + d);
        src.connect(f); f.connect(g); g.connect(this.bgmBus);
        src.start(when); src.stop(when + d + 0.02);
      }
    } catch (e) { /* ignore */ }
  }

  // ---------- SFX (v2.1 프로시저럴 합성 그대로 유지) ----------
  sfx(name, opts = {}) {
    if (!this.ctx || this.suspended || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.lastPlay[name] && now - this.lastPlay[name] < 0.04) return;
    this.lastPlay[name] = now;
    try {
      const S = (fn) => fn(now);
      switch (name) {
        case 'ui_move': S(t => this._sfxTone('sine', 660, 0.05, 0.05, t)); break;
        case 'ui_ok': S(t => { this._sfxTone('triangle', 660, 0.07, 0.09, t); this._sfxTone('triangle', 990, 0.09, 0.08, t + 0.06); }); break;
        case 'ui_cancel': S(t => { this._sfxTone('triangle', 440, 0.08, 0.08, t); this._sfxTone('triangle', 330, 0.1, 0.07, t + 0.06); }); break;
        case 'page': S(t => this._sfxNoise(0.06, 2400, 0.05, t)); break;
        case 'select': S(t => this._sfxTone('sine', 880, 0.05, 0.06, t)); break;
        case 'step': S(t => this._sfxNoise(0.045, 500, 0.05, t)); break;
        case 'error': S(t => { this._sfxTone('square', 200, 0.1, 0.06, t); this._sfxTone('square', 160, 0.12, 0.06, t + 0.09); }); break;
        case 'bell': S(t => { this._sfxTone('sine', 784, 1.1, 0.13, t); this._sfxTone('sine', 1175, 0.9, 0.07, t + 0.02); this._sfxTone('sine', 1568, 0.8, 0.04, t + 0.03); }); break;
        case 'slash': case 'blunt': case 'hit': S(t => { this._sfxNoise(0.09, name === 'blunt' ? 380 : 1600, 0.16, t); this._sfxTone('triangle', name === 'blunt' ? 110 : 220, 0.1, 0.12, t); }); break;
        case 'crit': S(t => { this._sfxNoise(0.14, 2200, 0.2, t); this._sfxTone('sawtooth', 180, 0.16, 0.12, t); this._sfxTone('sine', 1320, 0.12, 0.08, t + 0.02); }); break;
        case 'miss': S(t => this._sfxNoise(0.12, 900, 0.06, t)); break;
        case 'arrow': S(t => { this._sfxNoise(0.07, 3200, 0.09, t); this._sfxTone('sine', 1400, 0.07, 0.04, t, 'down'); }); break;
        case 'heal': S(t => { [523, 659, 784, 1047].forEach((f, i) => this._sfxTone('sine', f, 0.28, 0.075, t + i * 0.07)); }); break;
        case 'magic_fire': S(t => { this._sfxNoise(0.3, 700, 0.18, t); this._sfxTone('sawtooth', 300, 0.22, 0.08, t, 'down'); }); break;
        case 'magic_water': S(t => { this._sfxTone('sine', 500, 0.2, 0.1, t, 'up'); this._sfxNoise(0.18, 1400, 0.08, t); }); break;
        case 'magic_wind': S(t => { this._sfxNoise(0.26, 2600, 0.12, t); this._sfxTone('sine', 900, 0.2, 0.05, t, 'up'); }); break;
        case 'magic_earth': S(t => { this._sfxTone('square', 90, 0.25, 0.12, t); this._sfxNoise(0.2, 280, 0.14, t); }); break;
        case 'magic_light': S(t => { [784, 988, 1175, 1568].forEach((f, i) => this._sfxTone('sine', f, 0.3, 0.07, t + i * 0.04)); }); break;
        case 'magic_dark': S(t => { this._sfxTone('sawtooth', 140, 0.35, 0.09, t, 'down'); this._sfxTone('sine', 70, 0.4, 0.1, t); }); break;
        case 'levelup': S(t => { [523, 659, 784, 1047, 1319].forEach((f, i) => this._sfxTone('triangle', f, 0.24, 0.09, t + i * 0.08)); }); break;
        case 'victory': S(t => { [523, 659, 784, 1047].forEach((f, i) => this._sfxTone('triangle', f, 0.3, 0.1, t + i * 0.12)); this._sfxTone('sine', 1568, 0.7, 0.08, t + 0.5); }); break;
        case 'defeat': S(t => { [392, 349, 294, 220].forEach((f, i) => this._sfxTone('triangle', f, 0.4, 0.09, t + i * 0.16)); }); break;
        case 'join': S(t => { [659, 784, 988, 1319].forEach((f, i) => this._sfxTone('sine', f, 0.25, 0.09, t + i * 0.09)); }); break;
        case 'item': S(t => { this._sfxTone('sine', 988, 0.09, 0.08, t); this._sfxTone('sine', 1319, 0.12, 0.08, t + 0.07); }); break;
        case 'flare': S(t => { this._sfxNoise(0.4, 1200, 0.16, t); this._sfxTone('sawtooth', 220, 0.35, 0.1, t, 'up'); this._sfxTone('sine', 880, 0.5, 0.06, t + 0.2); }); break;
        case 'transform': S(t => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this._sfxTone('triangle', f, 0.3, 0.08, t + i * 0.06)); }); break;
        default: S(t => this._sfxTone('sine', 600, 0.05, 0.05, t)); break;
      }
    } catch (e) { /* ignore */ }
  }

  // ---------- v0.2.7: 스킬별 고유 SFX (레이어드 합성 · SKILL_FX[id].sfx) ----------
  //  각 스킬은 cast(시전) / hit(명중) 레이어 배열을 따로 가지며, 스킬마다 파형·주파수·노이즈 대역·타이밍이 모두 다르다.
  sfxSkill(id) {
    const r = SKILL_FX[id];
    if (!r || !r.sfx || !r.sfx.cast) return;
    this._playLayers(r.sfx.cast, 'sk:' + id);
  }

  sfxSkillHit(id, crit) {
    const r = SKILL_FX[id];
    if (!r || !r.sfx || !r.sfx.hit) return;
    this._playLayers(r.sfx.hit, 'skh:' + id, crit);
  }

  _playLayers(layers, key, crit) {
    if (!this.ctx || this.suspended || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.008;
    if (key && this.lastPlay[key] && now - this.lastPlay[key] < 0.03) return;
    if (key) this.lastPlay[key] = now;
    try { for (const L of layers) this._skillLayer(L, now, crit); } catch (e) { /* ignore */ }
  }

  _skillLayer(L, now, crit) {
    const k = L[0]; const gm = crit ? 1.15 : 1;
    if (k === 'tone') {
      const [, w, f, f2, d, g, t, a] = L;
      const o = this.ctx.createOscillator(), gn = this.ctx.createGain();
      o.type = w; const when = now + (t || 0);
      if (f2) { o.frequency.setValueAtTime(Math.max(20, f), when); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), when + d); }
      else o.frequency.setValueAtTime(f, when);
      gn.gain.setValueAtTime(0.0001, when);
      gn.gain.linearRampToValueAtTime(g * gm, when + (a || 0.008));
      gn.gain.exponentialRampToValueAtTime(0.0008, when + d + 0.06);
      o.connect(gn); gn.connect(this.sfxBus);
      o.start(when); o.stop(when + d + 0.1);
    } else if (k === 'noise') {
      const [, type, f, f2, q, d, g, t] = L;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter(); flt.type = type || 'bandpass'; flt.Q.value = q || 1;
      const when = now + (t || 0);
      if (f2) { flt.frequency.setValueAtTime(Math.max(30, f), when); flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), when + d); }
      else flt.frequency.setValueAtTime(Math.max(30, f), when);
      const gn = this.ctx.createGain();
      gn.gain.setValueAtTime(0.0001, when);
      gn.gain.linearRampToValueAtTime(g * gm, when + 0.005);
      gn.gain.exponentialRampToValueAtTime(0.0008, when + d + 0.04);
      src.connect(flt); flt.connect(gn); gn.connect(this.sfxBus);
      src.start(when, Math.random() * 0.5); src.stop(when + d + 0.08);
    } else if (k === 'arp') {
      const [, w, notes, step, d, g, t] = L;
      for (let i = 0; i < notes.length; i++) this._skillLayer(['tone', w, notes[i], 0, d, g, (t || 0) + i * step, 0.006], now, crit);
    } else if (k === 'bell') {
      const [, f, d, g, t] = L;
      this._skillLayer(['tone', 'sine', f, 0, d, g, t, 0.004], now, crit);
      this._skillLayer(['tone', 'sine', f * 2.76, 0, d * 0.55, g * 0.32, t, 0.004], now, crit);
      this._skillLayer(['tone', 'sine', f * 5.4, 0, d * 0.3, g * 0.14, t, 0.003], now, crit);
    } else if (k === 'pluck') {
      const [, f, d, g, t] = L;
      this._skillLayer(['tone', 'triangle', f * 1.06, f, d, g, t, 0.003], now, crit);
      this._skillLayer(['tone', 'sine', f * 2, f * 1.4, d * 0.7, g * 0.4, t, 0.003], now, crit);
    } else if (k === 'thump') {
      const [, f0, f1, d, g, t] = L;
      this._skillLayer(['tone', 'sine', f0, f1, d, g, t, 0.002], now, crit);
      this._skillLayer(['noise', 'lowpass', f0 * 2.4, f1 * 2, 0.8, d * 0.7, g * 0.45, t], now, crit);
    } else if (k === 'shimmer') {
      const [, notes, d, g, t, jitter] = L;
      for (let i = 0; i < notes.length; i++) {
        const j = jitter ? (1 + jitter * ((i % 3) - 1)) : 1;
        this._skillLayer(['tone', 'sine', notes[i] * j, 0, d * 0.32, g, (t || 0) + i * (d / notes.length), 0.01], now, crit);
      }
    }
  }

  _sfxTone(wave, freq, dur, gain, when, dir) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave;
    if (dir === 'up') { o.frequency.setValueAtTime(freq * 0.7, when); o.frequency.exponentialRampToValueAtTime(freq * 1.4, when + dur); }
    else if (dir === 'down') { o.frequency.setValueAtTime(freq, when); o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.5), when + dur); }
    else o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur + 0.05);
    o.connect(g); g.connect(this.sfxBus);
    o.start(when); o.stop(when + dur + 0.08);
  }

  _sfxNoise(dur, freq, gain, when) {
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur + 0.03);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(when); src.stop(when + dur + 0.05);
  }
}

export const audio = new AudioEngine();
