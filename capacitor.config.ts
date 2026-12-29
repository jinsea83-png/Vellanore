import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 《벨라노어 연대기 (VELLANOR)》 — Android APK 패키징 설정 (Capacitor 7)
 * - 저장소 루트에 복사해 사용: vellanor/capacitor.config.ts
 * - 웹 실행본(dist/)을 그대로 WebView가 로드한다. 서버 불필요(오프라인).
 * - 가로 고정: ① AndroidManifest.xml MainActivity android:screenOrientation="sensorLandscape"
 *              (tools/android-configure.py 가 자동 패치)
 *              ② 런타임 ScreenOrientation.lock({ orientation: 'landscape' }) (src/js/native/bridge.js)
 *              ③ 첫 프레임부터 가로 렌더: 세로 상태면 JS가 #stage를 rotate(90deg)+scale로 강제 가로 렌더
 *              (회전 안내 오버레이 없음 · 갤럭시 폴드 정사각형 화면에서도 갇히지 않음)
 */
const config: CapacitorConfig = {
  appId: 'com.vellanor.chronicle',
  appName: '벨라노어 연대기',
  webDir: 'dist',
  backgroundColor: '#8AA5BE', // v2.7: 풀블리드 스플래시 상단 하늘색과 이어지는 배경(로딩 중 흰 깜빡임 방지)
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false, // 개발 빌드에서만 true로 오버라이드
    captureInput: true,
    adjustMarginsForEdgeToEdge: 'force', // 몰입형 전체화면·노치(Safe Area) 대응
    backgroundColor: '#8AA5BE',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT', // 어두운 배경 위 밝은 아이콘
    },
    SplashScreen: {
      // v2.7: Android 12+ 시스템 스플래시는 배경 단색(#8AA5BE)만 최소로 보여 주고(아이콘 drawable 은 투명 → 원형 마크 없음),
      // 곧바로 인앱 풀블리드 스플래시(#app-splash, resources/splash.png 16:9)로 이어져 타이틀 화면으로 부드럽게 페이드 전환한다.
      launchShowDuration: 120,      // 500 → 120ms (시스템 스플래시 최소 유지)
      launchAutoHide: true,
      launchFadeOutDuration: 120,   // 종료 페이드 아웃(ms) — 인앱 스플래시로 곧바로 넘김
      backgroundColor: '#8AA5BEFF',
      androidScaleType: 'CENTER_CROP',
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
    Preferences: {
      group: 'vellanor_prefs',
    },
    ScreenOrientation: {
      // AndroidManifest sensorLandscape + bridge.js 런타임 lock('landscape') 이중 고정
      orientation: 'landscape',
    },
  },
};

export default config;
