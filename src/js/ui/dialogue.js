// 대화·이벤트 연출 시스템 — 타이핑 · 스킵 · 오토 · 로그 · 표정 7종 · 스탠딩 초상화
import { $, h, assetUrl, clamp, escapeHtml, pickJosa } from '../util.js';
import { openModal, closeModal, toast } from './modal.js';
import { TEXT_SIZE_MULT } from '../save.js';
import { t, tDialogue, getLang, applyI18n } from '../i18n.js';

const SPEAKER_PORTRAIT = {
  '리에나': 'riena', '니아': 'nia', '세라': 'sera', '아엘': 'ael', '촌장': 'elder', '카르논': 'karnon',
  '레오날드': 'leonard', '에른': 'ern', '시엘': 'ciel',
  '{PLAYER}': 'arren'
};

// v0.3.0: 조건부 대사 — 합류 여부(requireRecruited / requireNotRecruited) · 호감도(requireBond)에 따라 줄을 건너뛴다.
export function lineVisible(line, save) {
  const s = save || {};
  const rec = s.recruited || [];
  if (line.requireRecruited && !rec.includes(line.requireRecruited)) return false;
  if (line.requireNotRecruited && rec.includes(line.requireNotRecruited)) return false;
  if (line.requireBond) {
    const bonds = (s.ngPlusState && s.ngPlusState.companionBonds) || {};
    for (const k in line.requireBond) if ((bonds[k] || 0) < line.requireBond[k]) return false;
  }
  return true;
}
const EMOTION_LABEL = { normal: '기본', happy: '기쁨', surprised: '놀람', angry: '분노', sad: '슬픔', resolve: '결의', flustered: '당황' };
// 타자기 출력 간격(ms/자): 느림 ~75ms · 보통 ~35ms · 빠름 ~12ms · 즉시 0ms
const CHAR_MS = [75, 35, 12, 0];
// 지문(나레이션) 화자 — 이름표·배지 없이 본문만 출력
const NARRATION_SPEAKERS = ['나레이션', '내레이션', 'narrator', 'narration', 'ナレーション', '地の文', ''];

export function isNarrationSpeaker(sp) {
  const s = String(sp === undefined || sp === null ? '' : sp).trim().toLowerCase();
  return NARRATION_SPEAKERS.includes(s);
}

let ctrl = null;
export function getDialogueController() { return ctrl; }

export function dialogueFontSize(app) {
  const mult = TEXT_SIZE_MULT[app.settings.textSize] || TEXT_SIZE_MULT.normal;
  return 24 * mult;
}

// 한 페이지에 들어갈 글자 수 — 대화 상자 본문 영역(폭 1112px, 4줄) 기준으로 분할
function splitPages(text, fontSize) {
  const charsPerLine = Math.max(12, Math.floor(1104 / (fontSize * 1.0)));
  const lines = 4;
  const max = charsPerLine * lines;
  if (text.length <= max) return [text];
  const pages = [];
  let rest = text;
  while (rest.length > max) {
    let cut = -1;
    for (let i = max; i >= max * 0.55; i--) {
      if (/[.!?…。！？]/.test(rest[i - 1])) { cut = i; break; }
    }
    if (cut < 0) for (let i = max; i >= max * 0.55; i--) { if (rest[i - 1] === ' ') { cut = i; break; } }
    if (cut < 0) cut = max;
    pages.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pages.push(rest);
  return pages;
}

export function playDialogue(app, sceneId) {
  return new Promise((resolve) => {
    const scene = app.data.dialogues[sceneId];
    const screenEl = $('#screen-dialogue');
    const bgEl = $('#dlg-bg');
    const placeText = $('#dlg-place-text');
    const nameEl = $('#dlg-name');
    const boxEl = $('#dlg-box');
    const textEl = $('#dlg-text');
    const nextEl = $('#dlg-next');
    const choicesEl = $('#dlg-choices');
    const logBtn = $('#dlg-log'), autoBtn = $('#dlg-auto'), skipBtn = $('#dlg-skip');
    const logModal = $('#dlg-log-modal');
    const logList = $('#dlg-log-list');
    const slots = { left: null, right: null, center: null };
    const slotEls = { left: $('#dlg-por-left'), right: $('#dlg-por-right'), center: $('#dlg-por-center') };
    const slotWrap = { left: $('.dlg-slot-left'), right: $('.dlg-slot-right'), center: $('.dlg-slot-center') };

    app.showScreen('dialogue');
    const lines = (scene.lines || []).filter(l => lineVisible(l, app.save));
    let idx = 0, pageIdx = 0, pages = [''];
    let typing = false, typeTimer = null, typeDone = null;
    let autoOn = false, autoTimer = null;
    let skipping = false;
    let finished = false;
    let lastSlot = null;
    let waitingChoice = false;

    const fontSize = () => dialogueFontSize(app);
    document.documentElement.style.setProperty('--text-size', String(TEXT_SIZE_MULT[app.settings.textSize] || TEXT_SIZE_MULT.normal));
    applyI18n(screenEl);
    const noteEl = $('#dlg-lang-note');
    if (noteEl) {
      // v0.3.2: zh-TW는 대화 본문도 번역 제공하므로 안내를 숨긴다(ko·en·ja 기존 동작 유지).
      const noNote = getLang() === 'ko' || getLang() === 'zh-TW';
      noteEl.hidden = noNote;
      noteEl.textContent = noNote ? '' : t('※ 대화 본문은 한국어로 제공됩니다 (UI만 선택 언어로 전환)');
    }

    // 배경 전환
    function setBg(bg, instant) {
      if (!bg) return;
      const url = assetUrl(`assets/bg/${bg}.webp`);
      if (bgEl.dataset.bg === bg) return;
      bgEl.dataset.bg = bg;
      if (instant) { bgEl.src = url; return; }
      bgEl.style.opacity = '0';
      setTimeout(() => { bgEl.src = url; bgEl.style.opacity = '1'; }, 160);
    }
    bgEl.style.transition = 'opacity 0.35s ease';

    // 씬 시작
    if (scene.bgm) app.audio.playBgm(scene.bgm);
    placeText.textContent = scene.place ? t(scene.place) : '';
    setBg(scene.bg, true);
    for (const k of ['left', 'right', 'center']) { slots[k] = null; slotWrap[k].classList.remove('show', 'dim'); }
    app.dialogueController = {
      back: () => {
        if (!logModal.hidden) { closeLog(); return true; }
        if (waitingChoice) return true;
        if (!skipping) advance();
        return true;
      },
      isOpen: () => true
    };

    function updateSkipButton() {
      const seen = app.save && app.save.seenScenes && app.save.seenScenes[sceneId];
      skipBtn.classList.toggle('locked', !seen);
    }
    updateSkipButton();

    function addLog(speaker, text, narration) {
      app.dialogueLog = app.dialogueLog || [];
      app.dialogueLog.push({ speaker: narration ? '' : speaker, text, scene: sceneId });
      if (app.dialogueLog.length > 200) app.dialogueLog.shift();
    }

    function speakerName(line) {
      let s = line.speaker || '';
      if (s === '{PLAYER}') s = (app.save && app.save.name) || t('아렌');
      return s;
    }

    function lineText(line) {
      const nm = (app.save && app.save.name) || t('아렌');
      // v0.3.2: zh-TW는 대화 원문(한국어 키)을 번체 중국어로 치환한다. ko·en·ja는 원문 그대로.
      const raw = tDialogue(line.text || '');
      // '{PLAYER}은/는' 처럼 조사 선택 표기가 붙으면 이름의 받침 유무로 맞는 조사를 고른다(아렌→은, 리아→는).
      return String(raw)
        .replace(/\{PLAYER\}(은\/는|이\/가|을\/를|과\/와|아\/야|으로\/로)/g, (m, pair) => nm + pickJosa(nm, pair))
        .replace(/\{PLAYER\}/g, nm);
    }

    function portraitKey(line) {
      if (line.portrait) return line.portrait;
      const sp = line.speaker;
      if (SPEAKER_PORTRAIT[sp]) return SPEAKER_PORTRAIT[sp];
      return null;
    }

    function setPortrait(key, emotion, isSpeaker) {
      if (!key) {
        for (const k of ['left', 'right', 'center']) if (slots[k]) slotWrap[k].classList.add('dim');
        return;
      }
      let slot = null;
      for (const k of ['left', 'right', 'center']) if (slots[k] === key) slot = k;
      if (!slot) {
        if (!slots.center && slots.left && slots.right) slot = 'center';
        else if (!slots.left) slot = 'left';
        else if (!slots.right) slot = 'right';
        else {
          // 마지막 발화자가 아닌 슬롯 교체
          const alt = lastSlot === 'left' ? 'right' : 'left';
          slot = slots[alt] ? alt : (!slots.left ? 'left' : 'right');
        }
        slots[slot] = key;
      }
      const img = slotEls[slot];
      const emo = emotion || 'normal';
      const url = assetUrl(`assets/portraits/${key}_${emo}.webp`);
      const urlNormal = assetUrl(`assets/portraits/${key}_normal.webp`);
      slotWrap[slot].classList.add('show');
      if (img.dataset.src !== url) {
        img.dataset.src = url;
        img.onerror = () => { if (img.dataset.src !== urlNormal) { img.dataset.src = urlNormal; img.src = urlNormal; } };
        img.src = url;
      }
      slotWrap[slot].dataset.char = key;
      for (const k of ['left', 'right', 'center']) {
        if (!slots[k]) { slotWrap[k].classList.remove('show'); continue; }
        slotWrap[k].classList.toggle('dim', k !== slot);
      }
      if (isSpeaker) {
        slotWrap[slot].classList.remove('pop'); void slotWrap[slot].offsetWidth; slotWrap[slot].classList.add('pop');
        lastSlot = slot;
      }
    }

    function startTyping(text, instant) {
      clearInterval(typeTimer); typing = true; typeDone = false;
      textEl.textContent = '';
      nextEl.style.visibility = 'hidden';
      if (instant || app.settings.textSpeed === 3 || skipping) {
        textEl.textContent = text; typing = false; typeDone = true; nextEl.style.visibility = 'visible';
        afterLineShown(); return;
      }
      const dt = CHAR_MS[app.settings.textSpeed ?? 1] || 35;
      if (dt <= 0) { textEl.textContent = text; typing = false; typeDone = true; nextEl.style.visibility = 'visible'; afterLineShown(); return; }
      let i = 0;
      typeTimer = setInterval(() => {
        i += 1;
        textEl.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typeTimer); typing = false; typeDone = true; nextEl.style.visibility = 'visible'; afterLineShown(); }
      }, dt);
      typeDone = false;
    }

    function afterLineShown() {
      if (skipping) { scheduleSkip(); return; }
      if (autoOn && !waitingChoice) scheduleAuto();
    }

    function scheduleSkip() {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (skipping && !waitingChoice) advance(); }, 40);
    }
    // v2.5: AUTO — 한 대사가 타이핑 완료된 뒤 짧은 호흡만 두고 바로 다음 대사로 넘어간다.
    // 예전에는 글자 수에 비례(1.2초 + 글자당 40ms, 최대 2.4초)해 대기했으나, 이제 표시 완료 후
    // 0.34~0.52초의 짧은 호흡만 둔다. 대기 시작점은 타이핑 완료 시점(afterLineShown)이라
    // '대화 글자 속도'가 느리면 타이핑 자체가 길어지고, 호흡 길이는 '대화 오토 속도' 설정에 연동된다.
    const AUTO_BREATH_MS = [520, 420, 340]; // 0 느림 · 1 보통 · 2 빠름
    function scheduleAuto() {
      clearTimeout(autoTimer);
      const wait = AUTO_BREATH_MS[app.settings.autoSpeed ?? 1] || AUTO_BREATH_MS[1];
      autoTimer = setTimeout(() => { if (autoOn && !waitingChoice && !typing) advance(); }, wait);
    }

    function showLine() {
      clearTimeout(autoTimer);
      choicesEl.classList.remove('show'); choicesEl.innerHTML = '';
      if (idx >= lines.length) { finish(); return; }
      const line = lines[idx];
      if (line.bg) setBg(line.bg, skipping);
      if (line.bgm) app.audio.playBgm(line.bgm);
      if (line.sfx && !skipping) {
        app.audio.sfx(line.sfx);
        if (line.sfx === 'bell' || line.shake) shakeStage(line.shake || 3);
      } else if (line.shake && !skipping) shakeStage(line.shake);
      const nm = speakerName(line);
      const isNarration = isNarrationSpeaker(line.speaker);
      // 지문(나레이션): 이름표·배지 DOM 자체를 숨기고 본문만 출력
      if (isNarration) { nameEl.hidden = true; nameEl.textContent = ''; nameEl.classList.add('narration'); }
      else { nameEl.hidden = false; nameEl.textContent = t(nm); nameEl.classList.remove('narration'); }
      boxEl.classList.toggle('narration', isNarration);
      const pk = portraitKey(line);
      setPortrait(pk, line.emotion, !isNarration);
      const text = lineText(line);
      addLog(nm, text, isNarration);
      pages = splitPages(text, fontSize());
      pageIdx = 0;
      startTyping(pages[0], skipping);
      if (line.choices && line.choices.length) showChoices(line);
      if (app.settings.textSpeed === 3 && !skipping && autoOn) scheduleAuto();
    }

    function showChoices(line) {
      waitingChoice = true;
      choicesEl.innerHTML = '';
      for (const c of line.choices) {
        const b = h('button', { class: 'btn btn-gold dlg-choice', text: tDialogue(c.text), 'data-interactive': '1' });
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          waitingChoice = false;
          if (c.flag && app.save) app.save.flags[c.flag] = true;
          if (c.bond && app.save) app.save.flags.bond = (app.save.flags.bond || 0) + c.bond;
          if (c.set && app.save) { for (const k in c.set) app.save.flags[k] = c.set[k]; }
          choicesEl.classList.remove('show'); choicesEl.innerHTML = '';
          addLog(t('선택'), tDialogue(c.text));
          advance();
        });
        choicesEl.appendChild(b);
      }
      choicesEl.classList.add('show');
    }

    function advance() {
      if (finished || waitingChoice) return;
      if (choicesEl.classList.contains('show')) return;
      if (typing) {
        if (app.settings.textSpeed === 3) { /* already instant */ }
        // 현재 페이지 전체 표시
        clearInterval(typeTimer); typing = false;
        textEl.textContent = pages[pageIdx] || '';
        nextEl.style.visibility = 'visible';
        afterLineShown();
        return;
      }
      if (pageIdx < pages.length - 1) {
        pageIdx += 1;
        startTyping(pages[pageIdx], skipping);
        return;
      }
      if (skipping) { app.audio.sfx('page'); }
      idx += 1;
      showLine();
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(typeTimer); clearTimeout(autoTimer);
      logModal.hidden = true;
      app.dialogueController = null;
      if (app.save) {
        app.save.seenScenes = app.save.seenScenes || {};
        app.save.seenScenes[sceneId] = true;
      }
      if (app.saveAuto) app.saveAuto();
      resolve(scene.end || { type: 'worldmap' });
    }

    function openLog() {
      logList.innerHTML = '';
      const rows = (app.dialogueLog || []).slice(-200);
      for (const r of rows) {
        logList.appendChild(h('div', { class: 'dlg-log-row' }, r.speaker ? [h('b', { text: t(r.speaker) }), document.createTextNode(r.text)] : [document.createTextNode(r.text)]));
      }
      logModal.hidden = false;
      logList.scrollTop = logList.scrollHeight;
    }
    function closeLog() { logModal.hidden = true; }

    // 이벤트 핸들러 (중복 등록 방지: 화면 전환 시 정리)
    const onBoxTap = (e) => { if (e.target.closest('button')) return; advance(); };
    const onLog = (e) => { e.stopPropagation(); openLog(); app.audio.sfx('page'); };
    const onAuto = (e) => {
      e.stopPropagation();
      autoOn = !autoOn; autoBtn.classList.toggle('on', autoOn);
      if (autoOn && !typing && !waitingChoice) scheduleAuto();
      else clearTimeout(autoTimer);
      app.audio.sfx('select');
    };
    const onSkip = (e) => {
      e.stopPropagation();
      const seen = app.save && app.save.seenScenes && app.save.seenScenes[sceneId];
      if (!seen) { toast(t('처음 읽는 이야기는 건너뛸 수 없어요.'), 'warn'); app.audio.sfx('error'); return; }
      skipping = !skipping; skipBtn.classList.toggle('on', skipping);
      if (skipping) {
        autoOn = false; autoBtn.classList.remove('on'); clearTimeout(autoTimer);
        if (typing) { clearInterval(typeTimer); typing = false; textEl.textContent = pages[pageIdx] || ''; nextEl.style.visibility = 'visible'; }
        scheduleSkip();
      } else clearTimeout(autoTimer);
      app.audio.sfx('select');
    };
    const onLogClose = (e) => { e.stopPropagation(); closeLog(); };
    const onLogScrim = (e) => { if (e.target.dataset.close) closeLog(); };

    $('#dlg-box').addEventListener('click', onBoxTap);
    screenEl.addEventListener('click', onScreenTap);
    function onScreenTap(e) {
      if (e.target.closest('#dlg-box') || e.target.closest('button') || e.target.closest('.modal-layer')) return;
      advance();
    }
    logBtn.addEventListener('click', onLog);
    autoBtn.addEventListener('click', onAuto);
    skipBtn.addEventListener('click', onSkip);
    $('#dlg-log-close').addEventListener('click', onLogClose);
    logModal.querySelector('.modal-scrim').addEventListener('click', onLogScrim);

    function cleanup() {
      clearInterval(typeTimer); clearTimeout(autoTimer);
      $('#dlg-box').removeEventListener('click', onBoxTap);
      screenEl.removeEventListener('click', onScreenTap);
      logBtn.removeEventListener('click', onLog);
      autoBtn.removeEventListener('click', onAuto);
      skipBtn.removeEventListener('click', onSkip);
      $('#dlg-log-close').removeEventListener('click', onLogClose);
      logModal.querySelector('.modal-scrim').removeEventListener('click', onLogScrim);
      autoBtn.classList.remove('on'); skipBtn.classList.remove('on');
      bgEl.style.opacity = '1';
    }
    const oldResolve = resolve;
    resolve = (v) => { cleanup(); oldResolve(v); };

    showLine();
  });
}

function shakeStage(amp = 3) {
  const stage = $('#stage');
  if (!stage || stage.dataset.shaking === '1') return;
  stage.dataset.shaking = '1';
  const base = stage.style.transform;
  let i = 0;
  const id = setInterval(() => {
    i++;
    const a = amp * (1 - i / 8);
    const dx = (Math.random() - 0.5) * 2 * a, dy = (Math.random() - 0.5) * 2 * a;
    stage.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(var(--stage-rot, 0deg)) scale(var(--stage-scale, 1))`;
    if (i >= 8) {
      clearInterval(id);
      stage.style.transform = base;
      stage.dataset.shaking = '0';
    }
  }, 28);
}
