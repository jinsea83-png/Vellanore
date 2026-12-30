#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《벨라노어 연대기 (VELLANOR)》 — Android(Capacitor 7) 프로젝트 후처리 스크립트
`npx cap add android` 직후 실행:
 1) AndroidManifest.xml : MainActivity 가로 고정(sensorLandscape) · configChanges · keepScreenOn · hardwareAccelerated
 2) values/styles.xml    : 몰입형 전체화면(상태바/내비바 투명, 노치 shortEdges, windowBackground #15233F)
 3) values/strings.xml   : 앱 이름 '벨라노어 연대기' / 패키지 com.vellanor.chronicle
 4) 앱 아이콘            : resources/icon.png → mipmap-* (ic_launcher / round / foreground + adaptive-icon)
 5) 스플래시(v2.7)       : resources/splash.png(2560×1440 16:9 풀블리드 마스터) → drawable-land-*/splash.png(16:9 전체 아트)
                           + drawable/splash.png(정사각 폴백) + drawable-port-*/splash.png(9:16 폴백)
                           resources/splash_icon.png(완전 투명) → drawable-*/splash_icon.png — Android 12+ 시스템 스플래시는
                           배경 단색(#8AA5BE)만 최소 표시(원형 아이콘 마크 없음) → 곧바로 인앱 풀블리드 스플래시(#app-splash)로 전환
                           AppTheme.NoActionBarLaunch(Theme.SplashScreen) 에 windowSplashScreenBackground ·
                           windowSplashScreenAnimatedIcon(@drawable/splash_icon) · postSplashScreenTheme 설정
                           (windowSplashScreenIconBackgroundColor 원형 배경은 사용하지 않는다)
사용:
  python3 tools/android-configure.py [프로젝트 루트 경로]
  python3 tools/android-configure.py --mock-test      # 임시 가짜 android/ 트리로 모의 검증
"""
import os, re, sys, shutil, tempfile, pathlib
import xml.etree.ElementTree as ET

APP_NAME = '벨라노어 연대기'
PKG = 'com.vellanor.chronicle'
# v0.2.9: 앱 버전 — package.json 의 version / androidVersionCode 에서 읽고, 없으면 아래 기본값 사용
APP_VERSION_NAME = '0.3.3'
APP_VERSION_CODE = 15
PUBLISH_ROOT = pathlib.Path(__file__).resolve().parent.parent

def _load_version():
    global APP_VERSION_NAME, APP_VERSION_CODE
    try:
        import json
        pj = json.loads((PUBLISH_ROOT / 'package.json').read_text(encoding='utf-8'))
        if pj.get('version'): APP_VERSION_NAME = str(pj['version'])
        if pj.get('androidVersionCode') is not None: APP_VERSION_CODE = int(pj['androidVersionCode'])
    except Exception:
        pass

_load_version()
BG = '#15233F'
BG_DARK = '#0E1A30'

def resolve_root(argv):
    for a in argv:
        if a.startswith('-'): continue
        return pathlib.Path(a).resolve()
    return pathlib.Path(__file__).resolve().parent.parent

ROOT = resolve_root(sys.argv[1:])
ANDROID = ROOT / 'android'
RES = ANDROID / 'app' / 'src' / 'main' / 'res'
MANIFEST = ANDROID / 'app' / 'src' / 'main' / 'AndroidManifest.xml'
GRADLE = ANDROID / 'app' / 'build.gradle'
ICON = ROOT / 'resources' / 'icon.png'
SPLASH = ROOT / 'resources' / 'splash.png'            # v2.6: 2732×2732 정사각 스플래시 마스터
SPLASH_ICON = ROOT / 'resources' / 'splash_icon.png'  # v2.6: Android 12+ windowSplashScreenAnimatedIcon (1024, 투명 여백 크레스트)
SPLASH_BG = '#8AA5BE'                                  # v2.7: 새 풀블리드 아트 상단 하늘색과 이어지는 시스템 스플래시 배경색
# 밀도별 픽셀 크기(16:9 가로·9:16 세로 크롭, 정사각 폴백). Capacitor 7 템플릿의 drawable-{land,port}-* 폴더 규격과 호환.
SPLASH_LAND = {'mdpi': (480, 270), 'hdpi': (800, 450), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 900), 'xxxhdpi': (1920, 1080)}
SPLASH_PORT = {'mdpi': (270, 480), 'hdpi': (450, 800), 'xhdpi': (720, 1280), 'xxhdpi': (900, 1600), 'xxxhdpi': (1080, 1920)}
SPLASH_SQUARE = (720, 720)
SPLASH_ICON_SIZES = {'mdpi': 288, 'hdpi': 432, 'xhdpi': 576, 'xxhdpi': 864, 'xxxhdpi': 1152}  # 288dp × 밀도

def must(p, msg=''):
    if not p.exists():
        print(f'[ERROR] {p} 없음. {msg}')
        sys.exit(1)

def patch_manifest():
    must(MANIFEST, '먼저 `npx cap add android`를 실행하세요.')
    s = MANIFEST.read_text(encoding='utf-8')
    def fix_activity(m):
        tag = m.group(0)
        if 'screenOrientation=' in tag:
            tag = re.sub(r'android:screenOrientation="[^"]*"', 'android:screenOrientation="sensorLandscape"', tag)
        else:
            tag = tag.replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"', 1)
        cc = 'orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|density|fontScale'
        if 'configChanges=' in tag:
            tag = re.sub(r'android:configChanges="[^"]*"', f'android:configChanges="{cc}"', tag)
        else:
            tag = tag.replace('<activity', f'<activity\n            android:configChanges="{cc}"', 1)
        return tag
    s = re.sub(r'<activity\b[^>]*android:name="\.MainActivity"[^>]*>', fix_activity, s, flags=re.S)
    if 'android:keepScreenOn' not in s:
        s = re.sub(r'<activity\b', '<activity\n            android:keepScreenOn="true"', s, count=1)
    # application: 하드웨어 가속(WebGL 실패 시에도 Canvas2D 폴백이 동작하도록 기본값 유지)
    if 'android:hardwareAccelerated' not in s:
        s = re.sub(r'<application\b', '<application\n        android:hardwareAccelerated="true"', s, count=1)
    # 보안: allowBackup=false · debuggable 제거
    s = patch_release_manifest(s)
    MANIFEST.write_text(s, encoding='utf-8')
    print('[ok] AndroidManifest.xml — sensorLandscape / configChanges / keepScreenOn')

def patch_styles():
    styles = RES / 'values' / 'styles.xml'
    if not styles.exists():
        print('[warn] styles.xml 없음 — 건너뜀')
        return
    s = styles.read_text(encoding='utf-8')
    items = f'''
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:statusBarColor">{BG_DARK}</item>
        <item name="android:navigationBarColor">{BG_DARK}</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowBackground">{BG}</item>
'''
    def add_items(m):
        block = m.group(0)
        if 'windowFullscreen' in block:
            return block
        return block.replace('</style>', items + '    </style>')
    if re.search(r'<style name="AppTheme\.NoActionBar"[^>]*>.*?</style>', s, flags=re.S):
        s = re.sub(r'<style name="AppTheme\.NoActionBar"[^>]*>.*?</style>', add_items, s, flags=re.S)
    else:
        s = s.replace('</resources>', f'''
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:statusBarColor">{BG_DARK}</item>
        <item name="android:navigationBarColor">{BG_DARK}</item>
        <item name="android:windowBackground">{BG}</item>
    </style>
</resources>''')
    # v2.6: Android 12+ 스플래시(Theme.SplashScreen) — 딥네이비 배경 + 크레스트 심볼로 기본 둥근 앱 아이콘 덩어리를 대체
    s = patch_launch_style(s)
    styles.write_text(s, encoding='utf-8')
    print('[ok] values/styles.xml — 몰입형 전체화면 / 노치 shortEdges / Android 12+ 스플래시(windowSplashScreen*)')

SPLASH_STYLE_ITEMS = {
    'windowSplashScreenBackground': SPLASH_BG,
    'windowSplashScreenAnimatedIcon': '@drawable/splash_icon',
    'postSplashScreenTheme': '@style/AppTheme.NoActionBar',
}
# v2.7: 더 이상 쓰지 않는 항목(원형 아이콘 배경) — 기존 styles.xml 에 있으면 제거한다
SPLASH_STYLE_REMOVED = ['windowSplashScreenIconBackgroundColor']

def patch_launch_style(s):
    """AppTheme.NoActionBarLaunch(parent=Theme.SplashScreen)에 Android 12+ 스플래시 항목을 설정한다.
    - windowSplashScreenBackground: 딥네이비 단색(스플래시 마스터 가장자리와 같은 #15233F)
    - windowSplashScreenAnimatedIcon: 투명 여백이 있는 크레스트 메달리온(@drawable/splash_icon)
      → 지정하지 않으면 OS가 기본 런처 아이콘(둥근 사각 앱 아이콘 덩어리)을 중앙에 띄운다.
    - windowSplashScreenIconBackgroundColor: 아이콘 뒤 배경도 #15233F
    - postSplashScreenTheme: 스플래시 종료 후 AppTheme.NoActionBar 로 전환
    기존 android:background=@drawable/splash 는 Android 11 이하(레거시 경로) 폴백용으로 유지한다."""
    def set_item(block, name, val):
        pat = rf'<item name="{re.escape(name)}">.*?</item>'
        new = f'<item name="{name}">{val}</item>'
        if re.search(pat, block, flags=re.S):
            return re.sub(pat, new, block, count=1, flags=re.S)
        return block.replace('</style>', f'    {new}\n    </style>')

    for nm in SPLASH_STYLE_REMOVED:
        s = re.sub(rf'\s*<item name="{re.escape(nm)}">.*?</item>', '', s, flags=re.S)

    m = re.search(r'<style name="AppTheme\.NoActionBarLaunch"[^>]*>.*?</style>', s, flags=re.S)
    if m:
        block = m.group(0)
        head = block.split('>')[0]
        if 'parent=' in head:
            block = re.sub(r'parent="[^"]*"', 'parent="Theme.SplashScreen"', block, count=1)
        else:
            block = block.replace('name="AppTheme.NoActionBarLaunch"', 'name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen"', 1)
        if 'android:background' not in block:
            block = block.replace('</style>', '        <item name="android:background">@drawable/splash</item>\n    </style>')
        for k, v in SPLASH_STYLE_ITEMS.items():
            block = set_item(block, k, v)
        return s[:m.start()] + block + s[m.end():]
    launch = ['    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">',
              '        <item name="android:background">@drawable/splash</item>']
    launch += [f'        <item name="{k}">{v}</item>' for k, v in SPLASH_STYLE_ITEMS.items()]
    launch.append('    </style>')
    return s.replace('</resources>', '\n' + '\n'.join(launch) + '\n</resources>')

def patch_build_gradle():
    # v0.2.9: versionName / versionCode 명시 주입 — Capacitor android/ 템플릿의 build.gradle 을 패치한다
    if not GRADLE.exists():
        print('[warn] android/app/build.gradle 없음 — 버전 주입 건너뜀')
        return
    s = GRADLE.read_text(encoding='utf-8')
    orig = s
    if re.search(r'versionName\s+"[^"]*"', s):
        s = re.sub(r'versionName\s+"[^"]*"', f'versionName "{APP_VERSION_NAME}"', s)
    if re.search(r'versionCode\s+\d+', s):
        s = re.sub(r'versionCode\s+\d+', f'versionCode {APP_VERSION_CODE}', s)
    if s != orig:
        GRADLE.write_text(s, encoding='utf-8')
    print(f'[ok] build.gradle — versionName "{APP_VERSION_NAME}" / versionCode {APP_VERSION_CODE}')


def patch_strings():
    p = RES / 'values' / 'strings.xml'
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n', encoding='utf-8')
    s = p.read_text(encoding='utf-8')
    def setstr(s, name, val):
        if f'name="{name}"' in s:
            return re.sub(rf'<string name="{name}">.*?</string>', f'<string name="{name}">{val}</string>', s, flags=re.S)
        return s.replace('</resources>', f'    <string name="{name}">{val}</string>\n</resources>')
    s = setstr(s, 'app_name', APP_NAME)
    s = setstr(s, 'title_activity_main', APP_NAME)
    s = setstr(s, 'package_name', PKG)
    s = setstr(s, 'custom_url_scheme', PKG)
    p.write_text(s, encoding='utf-8')
    print('[ok] values/strings.xml — 앱 이름/패키지')

def round_icon(img):
    from PIL import Image, ImageDraw
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse((0, 0, img.size[0] - 1, img.size[1] - 1), fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out

def make_icons():
    from PIL import Image
    must(ICON, 'resources/icon.png (1024×1024) 파일이 필요합니다.')
    src = Image.open(ICON).convert('RGBA')
    densities = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for d, size in densities.items():
        folder = RES / f'mipmap-{d}'
        folder.mkdir(parents=True, exist_ok=True)
        ic = src.resize((size, size), Image.LANCZOS)
        ic.save(folder / 'ic_launcher.png')
        round_icon(ic).save(folder / 'ic_launcher_round.png')
        fg_size = int(round(size * 108 / 48))
        fg = Image.new('RGBA', (fg_size, fg_size), (0, 0, 0, 0))
        inner = int(fg_size * 0.66)
        im = src.resize((inner, inner), Image.LANCZOS)
        off = (fg_size - inner) // 2
        fg.paste(im, (off, off), im)
        fg.save(folder / 'ic_launcher_foreground.png')
    anydpi = RES / 'mipmap-anydpi-v26'
    anydpi.mkdir(parents=True, exist_ok=True)
    adaptive = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
'''
    (anydpi / 'ic_launcher.xml').write_text(adaptive, encoding='utf-8')
    (anydpi / 'ic_launcher_round.xml').write_text(adaptive, encoding='utf-8')
    colors = RES / 'values' / 'ic_launcher_background.xml'
    colors.write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{BG}</color>
</resources>
''', encoding='utf-8')
    print('[ok] 앱 아이콘 — mipmap-* (ic_launcher / round / foreground / adaptive)')

def _save_splash_png(im, path):
    """스플래시 PNG 는 256색 팔레트(PNG-8)로 저장해 APK 용량을 줄인다(금빛 글로우·네이비 그라데이션 육안 차이 거의 없음)."""
    from PIL import Image
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        q = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
        q.save(path, optimize=True)
    except Exception:
        im.save(path, optimize=True)

def make_splashes():
    """v2.7: resources/splash.png(2560×1440 16:9 풀블리드 마스터) → Android 스플래시 드로어블.
    아트 전체가 네 끝까지 채워진 16:9 일러스트이고 로고·4인·성은 중앙 안전영역에 있어,
      · 가로(16:9)  → drawable-land-*/splash.png 5종 = 마스터 전체를 그대로 리사이즈(크롭 없음, 풀블리드)
      · 세로(9:16)  → drawable-port-*/splash.png 5종 = 중앙 9:16 밴드 크롭(레거시/세로 폴백)
      · 정사각 폴백 → drawable/splash.png (720×720) = 중앙 정사각 크롭
    어느 크롭에서도 로고·캐릭터·성이 잘리지 않는다(CENTER_CROP)."""
    from PIL import Image
    must(SPLASH, 'resources/splash.png (2560×1440 16:9 풀블리드 마스터) 파일이 필요합니다.')
    src = Image.open(SPLASH).convert('RGB')
    w, h = src.size
    pw = int(round(h * 9 / 16)); px = (w - pw) // 2
    port = src.crop((px, 0, px + pw, h))
    sq = min(w, h); sx = (w - sq) // 2; sy = (h - sq) // 2
    square = src.crop((sx, sy, sx + sq, sy + sq))
    for d, size in SPLASH_LAND.items():
        _save_splash_png(src.resize(size, Image.LANCZOS), RES / f'drawable-land-{d}' / 'splash.png')
    for d, size in SPLASH_PORT.items():
        _save_splash_png(port.resize(size, Image.LANCZOS), RES / f'drawable-port-{d}' / 'splash.png')
    _save_splash_png(square.resize(SPLASH_SQUARE, Image.LANCZOS), RES / 'drawable' / 'splash.png')
    print('[ok] 스플래시 — drawable/splash.png(정사각 폴백) · drawable-land-*/splash.png 5(16:9 풀블리드) · drawable-port-*/splash.png 5(9:16)')

def make_splash_icons():
    """v2.7: Android 12+ windowSplashScreenAnimatedIcon — resources/splash_icon.png(완전 투명 1024×1024) →
    drawable-*/splash_icon.png. 시스템 스플래시에 원형 앱 아이콘/마크가 크게 뜨지 않도록 아이콘을 투명으로 두고,
    배경 단색만 잠깐 보인 뒤 곧바로 인앱 풀블리드 스플래시(#app-splash)로 이어진다."""
    from PIL import Image
    must(SPLASH_ICON, 'resources/splash_icon.png (1024×1024 투명) 파일이 필요합니다.')
    src = Image.open(SPLASH_ICON).convert('RGBA')
    for d, size in SPLASH_ICON_SIZES.items():
        folder = RES / f'drawable-{d}'
        folder.mkdir(parents=True, exist_ok=True)
        src.resize((size, size), Image.LANCZOS).save(folder / 'splash_icon.png', optimize=True)
    print('[ok] Android 12+ 스플래시 아이콘 — drawable-*/splash_icon.png 5 (투명 · 원형 마크 없음)')


RELEASE_GRADLE_BLOCK = """    // 릴리스 서명: 환경변수 4종(RELEASE_STORE_FILE / RELEASE_STORE_PASSWORD / RELEASE_KEY_ALIAS / RELEASE_KEY_PASSWORD)이
    // 모두 있을 때만 적용한다. 없으면 서명 설정을 비워 두어 debug 빌드·무서명 release 빌드가 깨지지 않는다.
    // 키스토어 파일·비밀번호는 저장소에 커밋하지 않는다(CI 시크릿/로컬 환경변수로만 주입).
    def releaseStoreFile = System.getenv("RELEASE_STORE_FILE")
    def releaseStorePassword = System.getenv("RELEASE_STORE_PASSWORD")
    def releaseKeyAlias = System.getenv("RELEASE_KEY_ALIAS")
    def releaseKeyPassword = System.getenv("RELEASE_KEY_PASSWORD")
    def hasReleaseSigning = releaseStoreFile && releaseStorePassword && releaseKeyAlias && releaseKeyPassword && new File(releaseStoreFile).exists()
    signingConfigs {
        release {
            if (hasReleaseSigning) {
                storeFile new File(releaseStoreFile)
                storePassword releaseStorePassword
                keyAlias releaseKeyAlias
                keyPassword releaseKeyPassword
            }
        }
    }
    buildTypes {
        release {
            debuggable false
            minifyEnabled false
            shrinkResources false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
            if (hasReleaseSigning) {
                signingConfig signingConfigs.release
            }
        }
    }
"""

def patch_release_manifest(s):
    """보안: allowBackup=false 강제 · debuggable 속성 제거."""
    if 'android:allowBackup=' in s:
        s = re.sub(r'android:allowBackup="[^"]*"', 'android:allowBackup="false"', s)
    else:
        s = re.sub(r'<application\b', '<application\n        android:allowBackup="false"', s, count=1)
    s = re.sub(r'\s*android:debuggable="[^"]*"', '', s)
    return s

def patch_release_gradle():
    """build.gradle: release 서명(환경변수) · debuggable false · minify/shrink false."""
    if not GRADLE.exists():
        print('[warn] android/app/build.gradle 없음 — 릴리스 서명 설정 건너뜀')
        return
    s = GRADLE.read_text(encoding='utf-8')
    if 'hasReleaseSigning' in s:
        return
    m = re.search(r'    buildTypes \{\n        release \{\n(?:.*?\n)*?        \}\n    \}\n', s)
    if not m:
        print('[warn] buildTypes.release 블록을 찾지 못해 릴리스 서명 설정을 건너뜀')
        return
    s = s[:m.start()] + RELEASE_GRADLE_BLOCK + s[m.end():]
    GRADLE.write_text(s, encoding='utf-8')
    print('[ok] build.gradle — release 서명(환경변수) · debuggable false · minifyEnabled/shrinkResources false')

# ---------------- 모의 검증 ----------------
MOCK_MANIFEST = '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:theme="@style/AppTheme.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:exported="true"
            android:label="@string/title_activity_main"
            android:theme="@style/AppTheme.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
'''
MOCK_STYLES = '''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
    </style>
</resources>
'''
MOCK_STRINGS = '''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">app</string>
    <string name="title_activity_main">app</string>
    <string name="package_name">io.ionic.starter</string>
    <string name="custom_url_scheme">io.ionic.starter</string>
</resources>
'''

def mock_test():
    global ROOT, ANDROID, RES, MANIFEST, ICON, SPLASH, SPLASH_ICON, GRADLE
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='vellanor-android-mock-'))
    try:
        ROOT = tmp
        ANDROID = tmp / 'android'
        RES = ANDROID / 'app' / 'src' / 'main' / 'res'
        MANIFEST = ANDROID / 'app' / 'src' / 'main' / 'AndroidManifest.xml'
        GRADLE = ANDROID / 'app' / 'build.gradle'
        GRADLE.parent.mkdir(parents=True, exist_ok=True)
        GRADLE.write_text('android {\n    defaultConfig {\n        versionName "1.0"\n        versionCode 1\n    }\n}\n', encoding='utf-8')
        ICON = tmp / 'resources' / 'icon.png'
        SPLASH = tmp / 'resources' / 'splash.png'
        SPLASH_ICON = tmp / 'resources' / 'splash_icon.png'
        (RES / 'values').mkdir(parents=True, exist_ok=True)
        MANIFEST.parent.mkdir(parents=True, exist_ok=True)
        ICON.parent.mkdir(parents=True, exist_ok=True)
        MANIFEST.write_text(MOCK_MANIFEST, encoding='utf-8')
        (RES / 'values' / 'styles.xml').write_text(MOCK_STYLES, encoding='utf-8')
        (RES / 'values' / 'strings.xml').write_text(MOCK_STRINGS, encoding='utf-8')
        # 실제 아이콘 복사(없으면 더미)
        res_dir = pathlib.Path(__file__).resolve().parent.parent / 'resources'
        real_icon = res_dir / 'icon.png'
        if real_icon.exists():
            shutil.copyfile(real_icon, ICON)
        else:
            from PIL import Image
            Image.new('RGBA', (1024, 1024), (21, 35, 63, 255)).save(ICON)
        real_splash = res_dir / 'splash.png'
        if real_splash.exists():
            shutil.copyfile(real_splash, SPLASH)
        else:
            from PIL import Image
            Image.new('RGB', (2560, 1440), (21, 35, 63)).save(SPLASH)
        real_sicon = res_dir / 'splash_icon.png'
        if real_sicon.exists():
            shutil.copyfile(real_sicon, SPLASH_ICON)
        else:
            from PIL import Image
            Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)).save(SPLASH_ICON)
        patch_manifest(); patch_styles(); patch_strings(); patch_build_gradle(); make_icons(); make_splashes(); make_splash_icons()
        # ---- 검증 ----
        m = MANIFEST.read_text(encoding='utf-8')
        assert 'android:screenOrientation="sensorLandscape"' in m, 'sensorLandscape 누락'
        assert 'android:keepScreenOn="true"' in m, 'keepScreenOn 누락'
        assert 'android:hardwareAccelerated="true"' in m, 'hardwareAccelerated 누락'
        assert 'orientation|keyboardHidden' in m and 'density|fontScale' in m, 'configChanges 누락'
        st = (RES / 'values' / 'styles.xml').read_text(encoding='utf-8')
        assert 'windowFullscreen' in st and BG in st and 'shortEdges' in st, 'styles 누락'
        sr = (RES / 'values' / 'strings.xml').read_text(encoding='utf-8')
        assert APP_NAME in sr and PKG in sr, 'strings 누락'
        for p in [MANIFEST, RES / 'values' / 'styles.xml', RES / 'values' / 'strings.xml',
                  RES / 'values' / 'ic_launcher_background.xml',
                  RES / 'mipmap-anydpi-v26' / 'ic_launcher.xml', RES / 'mipmap-anydpi-v26' / 'ic_launcher_round.xml']:
            ET.parse(p)  # XML 파싱 검증
        for d, size in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
            for name in ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']:
                assert (RES / f'mipmap-{d}' / name).exists(), f'mipmap-{d}/{name} 누락'
        from PIL import Image
        assert Image.open(RES / 'mipmap-xxxhdpi' / 'ic_launcher.png').size == (192, 192)
        # v2.6: Android 12+ 스플래시 테마 + 드로어블(가로 5 · 세로 5 · 정사각 1 · 아이콘 5) 검증
        assert 'windowSplashScreenBackground' in st and SPLASH_BG in st, 'windowSplashScreenBackground 누락'
        assert 'windowSplashScreenAnimatedIcon' in st and '@drawable/splash_icon' in st, 'windowSplashScreenAnimatedIcon 누락'
        assert 'windowSplashScreenIconBackgroundColor' not in st, 'v2.7: windowSplashScreenIconBackgroundColor(원형 배경)가 남아 있음'
        assert 'postSplashScreenTheme' in st and '@style/AppTheme.NoActionBar' in st, 'postSplashScreenTheme 누락'
        assert 'AppTheme.NoActionBarLaunch' in st and 'Theme.SplashScreen' in st, 'launch 테마 누락'
        assert 'android:background' in st and '@drawable/splash' in st, '레거시 스플래시 background 누락'
        # idempotency — 두 번째 실행에서도 항목이 중복 삽입되지 않는다
        patch_manifest(); patch_styles(); patch_strings(); patch_build_gradle(); make_icons(); make_splashes(); make_splash_icons()
        gs = GRADLE.read_text(encoding='utf-8')
        assert 'versionName "' + APP_VERSION_NAME + '"' in gs, 'versionName 주입 실패'
        assert 'versionCode ' + str(APP_VERSION_CODE) in gs, 'versionCode 주입 실패'
        assert gs.count('versionCode') == 1 and gs.count('versionName') == 1, '버전 항목 중복'
        st2 = (RES / 'values' / 'styles.xml').read_text(encoding='utf-8')
        ET.parse(RES / 'values' / 'styles.xml')
        for k in SPLASH_STYLE_ITEMS:
            assert st2.count(f'name="{k}"') == 1, f'{k} 중복 삽입'
        assert st2.count('windowSplashScreenAnimatedIcon') == 1
        for d, size in SPLASH_LAND.items():
            assert Image.open(RES / f'drawable-land-{d}' / 'splash.png').size == size, f'drawable-land-{d} 크기 불일치'
        for d, size in SPLASH_PORT.items():
            assert Image.open(RES / f'drawable-port-{d}' / 'splash.png').size == size, f'drawable-port-{d} 크기 불일치'
        assert Image.open(RES / 'drawable' / 'splash.png').size == SPLASH_SQUARE, 'drawable/splash.png 크기 불일치'
        for d, size in SPLASH_ICON_SIZES.items():
            ic = Image.open(RES / f'drawable-{d}' / 'splash_icon.png')
            assert ic.size == (size, size), f'drawable-{d}/splash_icon.png 크기 불일치'
            assert ic.convert('RGBA').getextrema()[3][1] == 0, f'drawable-{d}/splash_icon.png 가 투명이 아님(원형 마크 제거 규칙)'
        # v2.7: 가로 스플래시는 마스터 전체(16:9 풀블리드) — 좌우/상하 크롭 없음
        assert Image.open(SPLASH).size[0] * 9 == Image.open(SPLASH).size[1] * 16, 'splash 마스터가 16:9 가 아님'
        print('MOCK TEST PASSED — AndroidManifest(sensorLandscape) · styles(전체화면/노치/Android12+ 최소 스플래시: 투명 아이콘·원형 배경 없음) · strings · mipmap 아이콘 15개 · '
              '스플래시 11종(가로 5 = 16:9 풀블리드·세로 5·정사각 1) · splash_icon 5종(투명) · XML 파싱 OK')
        # v2.2: 오디오 BGM 에셋 포함 여부 (src/assets/audio · dist/assets/audio 5곡)
        for d in ['src', 'dist']:
            ad = pathlib.Path(__file__).resolve().parent.parent / d / 'assets' / 'audio'
            names = sorted(p.name for p in ad.glob('*.mp3')) if ad.exists() else []
            assert names == ['battle.mp3', 'boss.mp3', 'ending.mp3', 'journey.mp3', 'title.mp3'], f'{d}/assets/audio 누락: {names}'
            total = sum((ad / n).stat().st_size for n in names)
            print(f'AUDIO ASSETS OK — {d}/assets/audio: {len(names)} tracks ({total / 1024 / 1024:.2f} MB)')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__':
    if '--mock-test' in sys.argv:
        mock_test()
        sys.exit(0)
    if not ANDROID.exists():
        print('[ERROR] android/ 폴더가 없습니다. 먼저 `npx cap add android` 를 실행하세요.')
        sys.exit(1)
    patch_manifest()
    patch_styles()
    patch_strings()
    patch_build_gradle()
    patch_release_gradle()
    make_icons()
    make_splashes()
    make_splash_icons()
    print('완료 — 이제 `cd android && ./gradlew assembleDebug` 로 APK를 빌드할 수 있습니다.')
