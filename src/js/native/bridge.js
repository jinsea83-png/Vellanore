// 네이티브(Capacitor) 브리지 + 웹 폴백 — 하드웨어 뒤로가기 · 가로 고정 · 전체화면 · 백그라운드 오디오
import { audio } from '../audio.js';

let wakeLock = null;

function plugins() {
  try { return (window.Capacitor && window.Capacitor.Plugins) || {}; } catch (e) { return {}; }
}

export function isNative() {
  try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
}

export function initNative(app) {
  const P = plugins();
  // 상태바 오버레이 + 숨김 (몰입형 전체화면)
  try {
    if (P.StatusBar) {
      P.StatusBar.setOverlaysWebView && P.StatusBar.setOverlaysWebView({ overlay: true });
      P.StatusBar.hide && P.StatusBar.hide();
    }
  } catch (e) { /* ignore */ }
  // 가로 고정
  try { if (P.ScreenOrientation && P.ScreenOrientation.lock) P.ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {}); } catch (e) { /* ignore */ }

  // 하드웨어 뒤로가기 (상태 스택은 app.handleBack) — 누르는 즉시 BGM 정지 후 화면 전환, 게임이 유지되면 재개
  try {
    if (P.App && P.App.addListener) {
      P.App.addListener('backButton', () => {
        audio.stopAll();
        let stay = false;
        try { stay = app.handleBack() !== false; } catch (e) { /* ignore */ }
        setTimeout(() => { if (stay && !document.hidden && app.screen) audio.resume(); }, 260);
      });
      P.App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          audio.stopAll(); // 백그라운드 진입 즉시 종료처리 (타이머 정지 + 마스터 0 + suspend)
          if (app.saveAuto) app.saveAuto();
        } else {
          audio.resume(); // 설정 ON일 때만 재개
          if (app.screen === 'battle' && app.currentBattleUI && app.currentBattleUI.battle && !app.currentBattleUI.battle.ended) {
            app.currentBattleUI.openPause();
          }
        }
      });
    }
  } catch (e) { /* ignore */ }

  // 웹 폴백: popstate / Escape
  try {
    window.history.pushState({ v: 1 }, '');
    window.addEventListener('popstate', () => {
      app.handleBack();
      try { window.history.pushState({ v: 1 }, ''); } catch (e) { /* ignore */ }
    });
  } catch (e) { /* ignore */ }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { app.handleBack(); }
  });

  // 핀치·더블탭 확대 및 화면 이동 차단
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('gesturechange', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.name-input')) return; e.preventDefault(); });

  // ---------- BGM 라이프사이클 정지 (뒤로가기·백그라운드·종료) ----------
  // 1) 백그라운드/탭 숨김: 즉시 정지(타이머·마스터 0·suspend), 복귀 시 설정 ON일 때만 재개
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { audio.hardStop(false); if (app.saveAuto) app.saveAuto(); }
    else audio.resume();
  });
  // 2) 포커스 아웃(통화·다른 앱 전환 등): 즉시 정지, 복귀(focus/pageshow) 시 재개
  window.addEventListener('blur', () => { audio.hardStop(false); });
  window.addEventListener('focus', () => { if (!document.hidden) audio.resume(); });
  // 3) 완전 종료 성격(pagehide · beforeunload · freeze): BGM 루프/타이머/컨텍스트 종료
  window.addEventListener('pagehide', () => { audio.stopAll(); });
  window.addEventListener('beforeunload', () => { audio.stopAll(); });
  document.addEventListener('freeze', () => { audio.stopAll(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) audio.resume(); });
  document.addEventListener('resume', () => { if (!document.hidden) audio.resume(); });
}

export function exitApp() {
  try { audio.stopAll(); } catch (e) { /* ignore */ }
  const P = plugins();
  try {
    if (P.App && P.App.exitApp) { P.App.exitApp(); return; }
  } catch (e) { /* ignore */ }
  try { window.close(); } catch (e) { /* ignore */ }
}

export async function setScreenAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* ignore */ }
}
