#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《벨라노어 연대기 (VELLANOR)》 — Android(Capacitor 7) 프로젝트 후처리 스크립트
`npx cap add android` 직후 실행:
 1) AndroidManifest.xml : MainActivity 가로 고정(sensorLandscape) · configChanges · keepScreenOn · hardwareAccelerated
 2) values/styles.xml    : 몰입형 전체화면(상태바/내비바 투명, 노치 shortEdges, windowBackground #15233F)
 3) values/strings.xml   : 앱 이름 '벨라노어 연대기' / 패키지 com.vellanor.chronicle
 4) 앱 아이콘            : resources/icon.png → mipmap-* (ic_launcher / round / foreground + adaptive-icon)
사용:
  python3 tools/android-configure.py [프로젝트 루트 경로]
  python3 tools/android-configure.py --mock-test      # 임시 가짜 android/ 트리로 모의 검증
"""
import os, re, sys, shutil, tempfile, pathlib
import xml.etree.ElementTree as ET

APP_NAME = '벨라노어 연대기'
PKG = 'com.vellanor.chronicle'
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
ICON = ROOT / 'resources' / 'icon.png'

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
    styles.write_text(s, encoding='utf-8')
    print('[ok] values/styles.xml — 몰입형 전체화면 / 노치 shortEdges')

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
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.NoActionBar">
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
    global ROOT, ANDROID, RES, MANIFEST, ICON
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='vellanor-android-mock-'))
    try:
        ROOT = tmp
        ANDROID = tmp / 'android'
        RES = ANDROID / 'app' / 'src' / 'main' / 'res'
        MANIFEST = ANDROID / 'app' / 'src' / 'main' / 'AndroidManifest.xml'
        ICON = tmp / 'resources' / 'icon.png'
        (RES / 'values').mkdir(parents=True, exist_ok=True)
        MANIFEST.parent.mkdir(parents=True, exist_ok=True)
        ICON.parent.mkdir(parents=True, exist_ok=True)
        MANIFEST.write_text(MOCK_MANIFEST, encoding='utf-8')
        (RES / 'values' / 'styles.xml').write_text(MOCK_STYLES, encoding='utf-8')
        (RES / 'values' / 'strings.xml').write_text(MOCK_STRINGS, encoding='utf-8')
        # 실제 아이콘 복사(없으면 더미)
        real_icon = pathlib.Path(__file__).resolve().parent.parent / 'resources' / 'icon.png'
        if real_icon.exists():
            shutil.copyfile(real_icon, ICON)
        else:
            from PIL import Image
            Image.new('RGBA', (1024, 1024), (21, 35, 63, 255)).save(ICON)
        patch_manifest(); patch_styles(); patch_strings(); make_icons()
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
        print('MOCK TEST PASSED — AndroidManifest(sensorLandscape) · styles(전체화면/노치) · strings · mipmap 아이콘 15개 · XML 파싱 OK')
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
    make_icons()
    print('완료 — 이제 `cd android && ./gradlew assembleDebug` 로 APK를 빌드할 수 있습니다.')
