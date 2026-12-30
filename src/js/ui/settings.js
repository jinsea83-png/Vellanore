// 설정(⚙) 팝업 — 메인 화면에 펼치지 않고 팝업으로만 표시
import { h, $ } from '../util.js';
import { openModal, closeModal, toast } from './modal.js';
import { saveSettings } from '../save.js';
import { t, LANGS, setLang } from '../i18n.js';

function sliderRow(label, desc, value, onInput) {
  const val = h('span', { class: 'slider-val', text: String(value) });
  const input = h('input', { type: 'range', class: 'vol', min: '0', max: '10', step: '1', value: String(value) });
  input.addEventListener('input', () => { val.textContent = input.value; onInput(Number(input.value)); });
  return h('div', { class: 'set-row' }, [
    h('div', {}, [h('div', { class: 'set-label', text: label }), desc ? h('div', { class: 'set-desc', text: desc }) : null]),
    h('div', { class: 'set-ctl slider-wrap' }, [input, val])
  ]);
}

function segRow(label, desc, options, value, onPick, uiKey) {
  const wrap = h('div', { class: 'seg' + (uiKey === 'set-lang' ? ' seg-lang' : '') });
  for (const opt of options) {
    const b = h('button', { class: 'seg-btn' + (opt.value === value ? ' on' : ''), 'data-ui': uiKey ? uiKey + '-' + opt.value : null, 'data-interactive': '1', text: opt.label });
    b.addEventListener('click', () => {
      for (const c of wrap.children) c.classList.remove('on');
      b.classList.add('on');
      onPick(opt.value);
    });
    wrap.appendChild(b);
  }
  return h('div', { class: 'set-row' }, [
    h('div', {}, [h('div', { class: 'set-label', text: label }), desc ? h('div', { class: 'set-desc', text: desc }) : null]),
    h('div', { class: 'set-ctl' }, [wrap])
  ]);
}

export function openSettings(app, opts = {}) {
  const s = app.settings;
  const apply = () => {
    saveSettings(s);
    app.audio.setSettings({ bgm: s.bgm, sfx: s.sfx, master: s.master });
    if (app.onSettingsChanged) app.onSettingsChanged(s);
  };
  const list = h('div', { class: 'settings-list' }, [
    segRow(t('언어'), t('UI 표시 언어 (즉시 반영)'), LANGS.map(l => ({ value: l.id, label: l.label })), s.lang, (v) => {
      s.lang = v; setLang(v); apply();
      if (app.onLanguageChanged) app.onLanguageChanged();
      closeModal();
      openSettings(app, opts);
    }, 'set-lang'),
    segRow(t('대화 글씨 크기'), t('대화 본문 글씨 크기 (보통 = 기본 1.5배)'), [{ value: 'small', label: t('작게') }, { value: 'normal', label: t('보통') }, { value: 'large', label: t('크게') }], s.textSize, (v) => {
      s.textSize = v; apply();
      document.documentElement.style.setProperty('--text-size', String(({ small: 1.17, normal: 1.5, large: 1.78 })[v] || 1.5));
    }, 'set-textsize'),
    segRow(t('대화 글자 속도'), t('타이핑 출력 속도 — 느림 75ms · 보통 35ms · 빠름 12ms · 즉시 0ms'), [{ value: 0, label: t('느림') }, { value: 1, label: t('보통') }, { value: 2, label: t('빠름') }, { value: 3, label: t('즉시') }], s.textSpeed, (v) => { s.textSpeed = v; apply(); }, 'set-textspeed'),
    segRow(t('대화 오토 속도'), t('타이핑 완료 후 다음 대사까지의 호흡 (느림 0.52초 · 보통 0.42초 · 빠름 0.34초)'), [{ value: 0, label: t('느림') }, { value: 1, label: t('보통') }, { value: 2, label: t('빠름') }], s.autoSpeed, (v) => { s.autoSpeed = v; apply(); }, 'set-autospeed'),
    sliderRow(t('마스터 볼륨'), t('전체 소리 크기'), s.master, (v) => { s.master = v; apply(); }),
    sliderRow(t('BGM 볼륨'), t('배경 음악 크기'), s.bgm, (v) => { s.bgm = v; apply(); }),
    sliderRow(t('효과음 볼륨'), t('전투·UI 효과음 크기'), s.sfx, (v) => { s.sfx = v; apply(); app.audio.sfx('select'); }),
    segRow(t('이펙트 품질'), t('파티클 밀도'), [{ value: 2, label: t('높음') }, { value: 1, label: t('보통') }, { value: 0, label: t('낮음') }], s.fxQuality, (v) => { s.fxQuality = v; apply(); }, 'set-fxquality'),
    segRow(t('적 위협 범위 표시'), t('선택한 아군이 당할 수 있는 타일 표시'), [{ value: true, label: t('켜기') }, { value: false, label: t('끄기') }], s.showThreat, (v) => { s.showThreat = v; apply(); }, 'set-threat'),
    segRow(t('진동(햅틱)'), t('Android 진동 피드백'), [{ value: true, label: t('켜기') }, { value: false, label: t('끄기') }], s.haptics, (v) => { s.haptics = v; apply(); }, 'set-haptics'),
    segRow(t('전투 중 화면 켜짐'), t('전투 중 화면이 꺼지지 않음'), [{ value: true, label: t('켜기') }, { value: false, label: t('끄기') }], s.keepAwake, (v) => { s.keepAwake = v; apply(); }, 'set-keepawake')
  ]);

  const panel = h('div', { class: 'panel settings-panel', 'data-ui': 'settings-panel', 'data-anchor': 'C' }, [
    h('div', { class: 'panel-header' }, [h('span', { text: t('설정') }),
      h('button', { class: 'icon-btn modal-close', 'data-ui': 'settings-close', 'data-interactive': '1', text: '✕', onclick: () => closeModal() })]),
    h('div', { class: 'modal-body', style: { bottom: opts.inBattle ? '82px' : '74px' } }, [
      h('div', { class: 'settings-cols' }, [
        list
      ])
    ]),
    h('div', { class: 'settings-foot' }, opts.inBattle ? [
      h('button', { class: 'btn btn-gold', style: { width: '200px' }, 'data-ui': 'settings-resume', 'data-interactive': '1', text: t('계속하기'), onclick: () => { closeModal(); if (opts.onResume) opts.onResume(); } }),
      h('button', { class: 'btn btn-navy', style: { width: '200px' }, 'data-ui': 'settings-restart', 'data-interactive': '1', text: t('전투 재시작'), onclick: () => { closeModal(); if (opts.onRestart) opts.onRestart(); } }),
      h('button', { class: 'btn btn-navy', style: { width: '180px' }, 'data-ui': 'settings-title', 'data-interactive': '1', text: t('타이틀로'), onclick: () => { closeModal(); if (opts.onTitle) opts.onTitle(); } })
    ] : [
      h('button', { class: 'btn btn-gold', style: { width: '240px' }, 'data-ui': 'settings-close-btn', 'data-interactive': '1', text: t('닫기'), onclick: () => closeModal() })
    ])
  ]);
  return openModal(panel, { onClose: opts.onClose, layerClass: 'settings-layer' });
}
