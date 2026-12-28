# 《벨라노어 연대기 (VELLANOR)》 — Android APK 패키징 가이드 (설계)

> 정식 타이틀 확정(2026-12-28) · 이 문서는 2단계 구현 착수 시 저장소에 그대로 반영하는 패키징 설정 메모다. 상세 설계는 `design_doc.md` 2.4~2.5절.

## 1. 파일 배치

| 이 패키지의 파일 | 저장소 위치 | 설명 |
|---|---|---|
| `packaging/capacitor.config.ts` | `vellanor/capacitor.config.ts` | Capacitor 7 설정 (appId `com.vellanor.chronicle`, appName `벨라노어 연대기`, webDir `dist`) |
| `packaging/.github/workflows/android-apk.yml` | `vellanor/.github/workflows/android-apk.yml` | GitHub Actions: 웹 빌드 → `cap sync` → debug/release APK → 아티팩트·Release 첨부 |
| `packaging/ANDROID.md` | `vellanor/docs/ANDROID.md` | 이 문서 |

## 2. 최초 1회 셋업 (의뢰자 저장소에서)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android \
            @capacitor/app @capacitor/preferences @capacitor/status-bar
# 선택: @capacitor/splash-screen @capacitor/screen-orientation @capacitor/haptics
npm run build                 # dist/ 생성
npx cap add android           # android/ 프로젝트 생성 → 저장소에 커밋
npx cap sync android
```

## 3. 네이티브 설정 체크리스트 (5항목 확정)

- [ ] **가로 고정**: `android/app/src/main/AndroidManifest.xml`의 `<activity>`에 `android:screenOrientation="sensorLandscape"`, `android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|screenLayout|uiMode|density"`. `<application android:enableOnBackInvokedCallback="false">`
- [ ] **몰입형 전체화면·노치**: `MainActivity.onCreate`에서 `WindowCompat.setDecorFitsSystemWindows(window,false)` → `WindowInsetsControllerCompat.hide(systemBars())` + `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` → `layoutInDisplayCutoutMode = LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`. CSS `env(safe-area-inset-*)` + Capacitor `adjustMarginsForEdgeToEdge:'force'`
- [ ] **하드웨어 뒤로가기**: `@capacitor/app` `App.addListener('backButton', handler)` — 상태 스택: 전투 중→일시정지/설정 팝업, 모달→닫기, 하위 메뉴→이전 화면, 타이틀→종료 확인 팝업(`App.exitApp()`). 웹은 `popstate` 폴백
- [ ] **오프라인 로컬 저장**: `@capacitor/preferences`(기본, 키 `vellanor.save.v1.slot1..3`, `vellanor.settings.v1`, `vellanor.meta.v1`, `vellanor.autosave.v1`) / 대용량 IndexedDB(선택) / SQLite(선택) / 웹 `localStorage` 폴백. `version:1` 스키마 + `migrate()` + `.bak` 복구 + 원자적 저장
- [ ] **최소 권한·최적화**: 필수 권한 없음(INTERNET 제거 권장, 햅틱 사용 시에만 `VIBRATE` 선택), `android:allowBackup="false"`, `usesCleartextTraffic="false"`, `hardwareAccelerated="true"`, `minSdk 24 / target 35 / compile 35`, `versionCode=${{ github.run_number }}`, WebView 하드웨어 가속·`domStorageEnabled`·오디오 포커스(`AudioManager`), `appStateChange` 시 BGM/타이머 정지·자동 저장, 복귀 시 일시정지 팝업

## 4. MainActivity.java 골자

```java
package com.vellanor.chronicle;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    c.hide(WindowInsetsCompat.Type.systemBars());
    c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      getWindow().getAttributes().layoutInDisplayCutoutMode =
          WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    }
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
  }
}
```

## 5. GitHub Secrets (선택 — 서명된 릴리스 APK)

| Secret | 내용 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | 릴리스 키스토어 파일을 base64 인코딩한 값 |
| `ANDROID_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `ANDROID_KEY_ALIAS` | 키 별칭 |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호 |

- 위 Secrets가 없으면 워크플로우는 **debug APK만** 생성한다(직접 설치·플레이테스트용).
- 태그(`v0.2.0` 등) 푸시 시 생성된 APK가 GitHub Release에 자동 첨부된다.

## 6. 아이콘·스플래시

- 앱 아이콘 원본: `03_app_icon.png`(1024×1024) → `mipmap-xxxhdpi 192 / xxhdpi 144 / xhdpi 96 / hdpi 72 / mdpi 48` + Adaptive Icon(배경 `#15233F`).
- 런치 스플래시: 네이비 `#15233F` 배경 + 중앙 앱 아이콘(가로 크롭 왜곡 방지). `02_loading_splash.png`는 인게임 로딩 화면 전용.
- `strings.xml`: `app_name` = `벨라노어 연대기`.
