# 《벨라노어 연대기》 2단계 플레이 테스트 — UI 겹침 전수조사 · 렌더링/회전/오디오 검증 리포트

- 일시: 2026-12-28 · 빌드: `dist/index.html` + `vellanor-playtest-standalone.html` (v0.2.0)
- 도구: Playwright(headless Chromium, SwiftShader WebGL) · Python 3.12 · Pillow/numpy(스크린샷 밝기 분산 검사)
- 원자료: `qa/audit_results.json`, `qa/nowebgl_results.json`, `qa/rotation_fallback_results.json`, `qa/standalone_results.json`
- 스크린샷: `qa/screenshots/` (총 94장 — 4뷰포트 감사 64장, WebGL 비활성 23장, 회전·폴백·단독 HTML 7장)

## 1. 최종 결론

| 검증 축 | 기준 | 결과 |
|---|---|---|
| UI 겹침 (4뷰포트 × 16화면 = 64 스냅샷) | 0건 | **0건** |
| 화면(스테이지) 밖 잘림 | 0건 | **0건** |
| 텍스트 넘침/잘림 | 0건 | **0건** |
| 작은 터치 타깃(< 44 logical px, 인터랙티브) | 0건 | **0건** |
| 콘솔 에러 · pageerror | 0건 | **0건** |
| WebGL 완전 차단 시 전 화면 | 빈/검은 화면 0 | **0건 (2D 폴백 동작)** |
| 강제 가로 회전(세로 뷰포트) 타일 탭 정확도 | 일치 | **PASS** |
| 단독 HTML(file://) WebGL ON/OFF | 실행·이동 성공 | **PASS** |
| BGM 라이프사이클 정지/재개 | 즉시 정지 | **PASS** |
| Android 설정 모의 검증 | 통과 | **PASS** |

## 2. 뷰포트별 요약

| 뷰포트 | 스냅샷 | 검사 요소 합 | 겹침 | 화면 밖 | 텍스트 넘침 | 작은 터치타깃 |
| --- | --- | --- | --- | --- | --- | --- |
| ref-1280x720 | 16 | 139 | 0 | 0 | 0 | 0 |
| tab-1280x800 | 16 | 139 | 0 | 0 | 0 | 0 |
| phone-844x390 | 16 | 139 | 0 | 0 | 0 | 0 |
| phone-932x430 | 16 | 139 | 0 | 0 | 0 | 0 |


검사 방법(`qa_audit.py`):
- `[data-ui]` 가 붙은 모든 보이는 DOM 요소를 대상(모달이 열려 있으면 최상위 모달 레이어만 검사; 모달 뒤 화면은 비활성 취급).
- 부모-자식 관계 제외, `[data-overlap-ok]`(초상화 슬롯·턴 순서 초상화처럼 의도적 겹침) 제외한 모든 쌍의 사각형 교집합이 1px² 초과면 위반.
- `#stage` 경계(스케일 반영) 밖으로 1.5px 이상 나가면 잘림, 텍스트 Range 사각형이 요소 상자를 벗어나면 넘침(`text-overflow: ellipsis` 의도 제외).
- 인터랙티브 요소(`data-interactive` 또는 BUTTON)의 논리 크기 44px 미만 경고.
- 16개 화면 상태: title, settings, slots_new, name_difficulty, slots_load, worldmap, worldmap_locked, party, party_class_modal, equip_picker, dialogue, dialogue_log, battle_1-3, battle_magic, result_victory, ending.

### 대표 상태별 상세 (1280×720 · 844×390)

| 뷰포트 | 상태 | 검사 범위 | 요소 수 | 겹침 | 화면 밖 | 넘침 | 작은 터치 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ref-1280x720 | title | screen:title | 5 | 0 | 0 | 0 | 0 |
| ref-1280x720 | settings | modal | 2 | 0 | 0 | 0 | 0 |
| ref-1280x720 | slots_new | modal | 8 | 0 | 0 | 0 | 0 |
| ref-1280x720 | name_difficulty | modal | 6 | 0 | 0 | 0 | 0 |
| ref-1280x720 | slots_load | modal | 11 | 0 | 0 | 0 | 0 |
| ref-1280x720 | worldmap | screen:worldmap | 14 | 0 | 0 | 0 | 0 |
| ref-1280x720 | worldmap_locked | screen:worldmap | 10 | 0 | 0 | 0 | 0 |
| ref-1280x720 | party | screen:party | 22 | 0 | 0 | 0 | 0 |
| ref-1280x720 | party_class_modal | modal | 2 | 0 | 0 | 0 | 0 |
| ref-1280x720 | equip_picker | modal | 2 | 0 | 0 | 0 | 0 |
| ref-1280x720 | dialogue | screen:dialogue | 8 | 0 | 0 | 0 | 0 |
| ref-1280x720 | dialogue_log | dlg-log | 2 | 0 | 0 | 0 | 0 |
| ref-1280x720 | battle_1-3 | screen:battle | 20 | 0 | 0 | 0 | 0 |
| ref-1280x720 | battle_magic | screen:battle | 23 | 0 | 0 | 0 | 0 |
| ref-1280x720 | result_victory | modal | 2 | 0 | 0 | 0 | 0 |
| ref-1280x720 | ending | screen:ending | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | title | screen:title | 5 | 0 | 0 | 0 | 0 |
| phone-844x390 | settings | modal | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | slots_new | modal | 8 | 0 | 0 | 0 | 0 |
| phone-844x390 | name_difficulty | modal | 6 | 0 | 0 | 0 | 0 |
| phone-844x390 | slots_load | modal | 11 | 0 | 0 | 0 | 0 |
| phone-844x390 | worldmap | screen:worldmap | 14 | 0 | 0 | 0 | 0 |
| phone-844x390 | worldmap_locked | screen:worldmap | 10 | 0 | 0 | 0 | 0 |
| phone-844x390 | party | screen:party | 22 | 0 | 0 | 0 | 0 |
| phone-844x390 | party_class_modal | modal | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | equip_picker | modal | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | dialogue | screen:dialogue | 8 | 0 | 0 | 0 | 0 |
| phone-844x390 | dialogue_log | dlg-log | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | battle_1-3 | screen:battle | 20 | 0 | 0 | 0 | 0 |
| phone-844x390 | battle_magic | screen:battle | 23 | 0 | 0 | 0 | 0 |
| phone-844x390 | result_victory | modal | 2 | 0 | 0 | 0 | 0 |
| phone-844x390 | ending | screen:ending | 2 | 0 | 0 | 0 | 0 |

(1280×800 · 932×430 포함 전체 64스냅샷 모두 위 4개 지표 0)

## 3. 작업 중 발견·수정한 UI 문제 (전수조사로 잡힌 것들)

1. **타이틀 버튼 좌표 어긋남** — 시안 01의 버튼이 배경 이미지 스케일(블리드) 때문에 DOM 버튼과 어긋나던 문제 → 타이틀·로딩·월드맵 배경을 정확히 1280×720 `bg-fit`(+장식용 블러 블리드 `bg-blur`)으로 분리, 버튼 좌표를 시안 실측값(좌 300/529/762, 상 646, 210×56)으로 재배치.
2. **월드맵 노드 이중 표시** — 배경 이미지에 구워진 제1~4장 메달리온이 DOM 노드보다 커서 뒤로 삐져나옴 → 배경 스케일 교정 + 노드 좌표/크기 실측 보정(제1장 270,545/104 · 제2장 453,471/92 · 제3장 374,331/92 · 제4장 600,311/92), `진행 중` 배지가 구워진 `ACTIVE`를 완전히 덮도록 위치 조정.
3. **모달 패널 비중앙 배치** — settings/slots/diff/class/result/picker 모달이 `left:50%` 미지정으로 좌상단에 붙던 문제 → 공통 중앙 정렬 규칙 추가.
4. **새 게임 시작 시 슬롯 모달이 남아 화면을 가림** → `closeAllModals()` 로 정리.
5. **월드맵 스테이지 버튼 터치 높이 32px** → 44px로 확대(카드 레이아웃 재배치로 겹침 0 유지).
6. **전투 프롬프트/토스트가 상태카드와 2px 겹침**(phone 스타일에서 상태카드 폭 372px) → 상태카드 폭 360 고정, 프롬프트·토스트를 하단 중앙 여백(384~780)으로 이동·`overflow:hidden` + 문구 축약.
7. **보스 바가 턴 순서 바와 겹침** → 보스 바 `left:540, top:62, width:380` 으로 이동.
8. **편성 화면 이동력 성장표 텍스트가 패널 밖으로 넘침** → 2줄(메인 + 성장표 서브라인)로 분리, 14.5px/13.5px.
9. **하위 패널 닫기 버튼 40px** → 44px.
10. **아이콘 글리프** — `⚔` 가 글꼴에서 가위 모양으로 대체 렌더 → `‡` 로 교체.
11. **1-1 NPC 니아와 출격 니아 중복 배치** → NPC id 를 출격 편성에서 제외.

## 4. WebGL 완전 차단 검증 (인앱 뷰어 대응)

조건: Chromium `--disable-webgl --disable-webgl2` + `addInitScript` 로 `HTMLCanvasElement.prototype.getContext` 가 `webgl/webgl2/experimental-webgl` 에 대해 `null` 반환, `WebGLRenderingContext/WebGL2RenderingContext` 제거(갤럭시 폴드 인앱 HTML 뷰어와 동일한 "WebGL 아예 불가" 조건).

| 뷰포트 | 캡처 수 | 빈/검은 화면 | 콘솔 에러 | 전투 렌더러 |
|---|---|---|---|---|
| 1280×720 | 12 | 0 | 0 | `using2D=true`, `isFallback2D=true` (Canvas2D 폴백) |
| 844×390 | 10 | 0 | 0 | 동일 |

- 캡처 목록(모두 `qa/screenshots/nowebgl_*`): 타이틀, 설정, 월드맵, 대화 이벤트(초상화 2인+대사), 편성(아렌), 편성(세라 — 중앙 캐릭터 일러스트 정상), 전직 확인 모달, 전투 1-1(고저차·석조 단지·아군/적군·이동 타일), 전투 1-2(시냇물·다리·비행 하피·아군 아엘), 전투 1-3(보스 카르논·보스 바·불길·민가), 승리 결과, 엔딩 예고. (844×390 은 1-3·결과·엔딩 추가)
- 빈 화면 자동 판정: 각 스크린샷 160×90 축소 후 픽셀 표준편차 47.4~79.0(전 화면 정상 범위), 검은 픽셀(최대 채널 <24) 비율 0.0~0.001.
- 직접 눈검수(read_file) 캡처: `nowebgl_1280x720_battle_1-1.png`, `nowebgl_1280x720_battle_1-2.png`, `nowebgl_1280x720_battle_1-3.png`, `nowebgl_1280x720_party_sera.png`, `nowebgl_1280x720_dialogue.png`, `nowebgl_844x390_battle_1-3.png` — 검은 캔버스·빈 화면 0건.
- 폴백 트리거: ① `BattleScene` 생성 시 `getContext('webgl2'/'webgl')` null → 예외 → `try/catch` 에서 `FallbackScene2D`(Canvas2D) 생성 ② 실행 중 `webglcontextlost` → `switchTo2D()` ③ `window.__VELLANOR_FORCE_2D__` / 설정 "2D 모드 강제".
- 편성·전직 화면 중앙 캐릭터는 `<img>`(초상화 WebP)라 WebGL 과 무관하게 항상 표시됨.

### nowebgl 캡처 상세

| 뷰포트 | 화면 | 파일 | std | darkFrac | 판정 |
| --- | --- | --- | --- | --- | --- |
| 1280x720 | title | nowebgl_1280x720_title.png | 54.9 | 0.0 | 빈 화면 아님 |
| 1280x720 | settings | nowebgl_1280x720_settings.png | 79.0 | 0.0 | 빈 화면 아님 |
| 1280x720 | worldmap | nowebgl_1280x720_worldmap.png | 56.6 | 0.0 | 빈 화면 아님 |
| 1280x720 | dialogue | nowebgl_1280x720_dialogue.png | 64.1 | 0.001 | 빈 화면 아님 |
| 1280x720 | party | nowebgl_1280x720_party.png | 71.3 | 0.0 | 빈 화면 아님 |
| 1280x720 | party_sera | nowebgl_1280x720_party_sera.png | 71.8 | 0.0 | 빈 화면 아님 |
| 1280x720 | class_modal | nowebgl_1280x720_class_modal.png | 72.0 | 0.0 | 빈 화면 아님 |
| 1280x720 | battle_1-1 | nowebgl_1280x720_battle_1-1.png | 47.4 | 0.0 | 빈 화면 아님 |
| 1280x720 | battle_1-2 | nowebgl_1280x720_battle_1-2.png | 49.5 | 0.0 | 빈 화면 아님 |
| 1280x720 | battle_1-3 | nowebgl_1280x720_battle_1-3.png | 48.9 | 0.0 | 빈 화면 아님 |
| 1280x720 | result_victory | nowebgl_1280x720_result_victory.png | 71.3 | 0.0 | 빈 화면 아님 |
| 1280x720 | ending | nowebgl_1280x720_ending.png | 75.0 | 0.0 | 빈 화면 아님 |
| 844x390 | title | nowebgl_844x390_title.png | 53.7 | 0.0 | 빈 화면 아님 |
| 844x390 | settings | nowebgl_844x390_settings.png | 76.3 | 0.0 | 빈 화면 아님 |
| 844x390 | worldmap | nowebgl_844x390_worldmap.png | 53.7 | 0.0 | 빈 화면 아님 |
| 844x390 | dialogue | nowebgl_844x390_dialogue.png | 67.7 | 0.001 | 빈 화면 아님 |
| 844x390 | party | nowebgl_844x390_party.png | 73.1 | 0.0 | 빈 화면 아님 |
| 844x390 | party_sera | nowebgl_844x390_party_sera.png | 73.3 | 0.0 | 빈 화면 아님 |
| 844x390 | class_modal | nowebgl_844x390_class_modal.png | 71.4 | 0.0 | 빈 화면 아님 |
| 844x390 | battle_1-3 | nowebgl_844x390_battle_1-3.png | 57.0 | 0.0 | 빈 화면 아님 |
| 844x390 | result_victory | nowebgl_844x390_result_victory.png | 75.7 | 0.0 | 빈 화면 아님 |
| 844x390 | ending | nowebgl_844x390_ending.png | 75.4 | 0.0 | 빈 화면 아님 |


## 5. 강제 가로 회전 (회전 안내 오버레이 제거)

- 412×915 세로 뷰포트에서 확인: `#stage.dataset.rot = "1"`, `scale = 0.5722`, `transform = translate(-50%,-50%) rotate(90deg) scale(0.5722)`, `document.body.className = "phone force-landscape"`, 회전 안내 오버레이 DOM **없음**.
- 전투 1-1: 논리 타일 `[3,3]` 의 회전 보정 클라이언트 좌표를 탭 → **유닛이 `[3,3]` 로 이동(`mode:'cmd'`, `moved:true`)** — `dx=dy, dy=−dx` 보정 정확.
- 가로 복귀(915×412): `rot = "0"`, `rotate(0deg)` 자동 해제.
- 이벤트: `resize` · `orientationchange` · `screen.orientation change` · `visualViewport resize` + 50/150/350/700ms 지연 재계산.
- 증빙: `rotation_412x915_worldmap_forced_landscape.png`, `rotation_412x915_battle_forced_landscape.png`, `rotation_412x915_battle_after_move.png`, `fallback2d_1280x720_battle_1-1.png`.

## 6. 단독 HTML (file://) · 오디오 라이프사이클

- `vellanor-playtest-standalone.html` (4.35MB, data URI 106개) 를 `file://` 로 열어:
  - WebGL ON: 타이틀 → 새 게임(슬롯1, 이름 `단독`, 표준) → 대화 42클릭 → 전투(3D) → 클릭 이동 `[3,4]→[3,4]` 성공, 에러 0.
  - WebGL OFF: 동일 흐름 → `using2D=true`, 클릭 이동 `[3,4]→[3,4]` 성공, 에러 0.
- 오디오(`window.__VELLANOR.audio` 상태 확인): blur → `ctx:suspended · timer:false · gain:0`; focus → `running · timer:true · gain:1`; pagehide(`stopAll`) → `current:null · timer:false · gain:0`; `resume()` → `lastBgm` 재생 · gain 복원; `master=0` 에서는 `resume()` 가 재개하지 않음(음소거·정지 유지).
- Capacitor: `appStateChange(isActive:false)` → `stopAll()` + 자동 저장, `backButton` → `stopAll()` 후 화면 전환(유지 시 260ms 후 재개), `exitApp()` → `stopAll()`.

## 7. Android 설정 · 빌드 산출물 모의 검증

- `python3 tools/android-configure.py --mock-test`: `AndroidManifest.xml` `screenOrientation="sensorLandscape"` · `keepScreenOn` · `hardwareAccelerated` · `configChanges`, `styles.xml` 전체화면/노치 shortEdges/#15233F, `strings.xml` 앱 이름·패키지, mipmap 15개(192px xxxhdpi 포함), XML 6파일 파싱 — **PASS**
- `python3 -m compileall tools` · YAML(`android-apk.yml`, 2 jobs) · JSON(`package.json`, `manifest.webmanifest`, 데이터 9파일) 파싱 — **PASS**
- Capacitor 설정: `capacitor.config.ts` appId `com.vellanor.chronicle` · appName `벨라노어 연대기` · `ScreenOrientation: landscape` + `bridge.js` 런타임 `lock('landscape')` + Manifest `sensorLandscape` 이중 고정.

## 7-1. 배포 산출물 점검
- 개인정보·내부 경로 grep: 가족 실명 · 핸들 · 전화번호 · 저장소 계정 · 로컬 절대경로 검색 결과 **0건** (`dist/`, standalone, `src/`, `docs/`, `tools/`, `qa/*.md|json`, `README.md`, 설정 파일 전체 — standalone은 data URI 제거 후 검사).
- `python3 -m compileall tools` 통과, `tools/android-configure.py --mock-test` 통과.
- 빌드 재현: `ESBUILD=<esbuild 경로> python3 tools/build.py` → `dist/` + `vellanor-playtest-standalone.html`.

## 8. 미검증 / 한계

- 실기기 APK 빌드·설치·실기기 테스트(갤럭시 폴드 포함)는 이 환경에서 수행하지 못했습니다(Android SDK·Gradle 미설치). 위 회전·WebGL 차단 검증은 Playwright headless Chromium 조건 재현 결과입니다.
- BGM/SFX 실제 청취·음량 밸런스는 미검증(컨텍스트 상태만 자동 검증).
- Canvas2D 폴백은 기능 완전하나 시각 품질(조명·파티클)은 WebGL 버전보다 단순합니다.
- 서비스 워커 오프라인 캐시의 실제 재방문 동작은 `http.server` 실행 환경 제약으로 별도 검증하지 않았습니다(캐시 등록 코드는 포함).

---

# v2.1 피드백 반영 (7가지 신규/수정 + 이전 눈검수 2건) 검증 — 2026-12-29 · 빌드 v0.2.1

- 도구: Playwright(headless Chromium) — WebGL 완전 차단(`--disable-webgl --disable-webgl2` + `getContext('webgl*') → null`) / WebGL ON(SwiftShader) 별도 확인
- 원자료: `qa/v21_audit_results.json`, `qa/v21_i18n_results.json`, `qa/v21_shots_results.json`, `qa/v21_extra_results.json`, `qa/v21_misc_results.json`
- 스크린샷: `qa/screenshots/v21_*.png` 13장 (요청 8장 + 월드맵·1-2·1-3·WebGL 2장)

## v2.1 최종 결론

| 검증 축 | 기준 | 결과 |
|---|---|---|
| UI 겹침 (4뷰포트 × 19상태 = 76 스냅샷) | 0건 | **0건** |
| 화면(스테이지) 밖 잘림 / 텍스트 넘침 / 작은 터치 타깃(<44 논리 px) | 0건 | **0건 / 0건 / 0건** |
| 3개 국어(EN·JA) UI 2뷰포트 × 16상태 = 64 스냅샷 | 0건 | **0건 (겹침·잘림·넘침·터치 모두 0)** |
| WebGL OFF 콘솔 오류 · pageerror (전 스위트) | 0건 | **0건** |
| 맵 줌 0.7×~1.8× 클램프 · `+`/`−`/`1×` · 핀치 · 드래그 팬 | 동작 | **PASS** (0.7× / 1.44× / 1.8× · 팬 panX 69.9 panY −52.4 (회전 상태) · 합성 핀치 1.44→1.8) |
| 강제 가로 회전(412×915, `rotate(90deg)`·`dx=dy, dy=−dx`) + 줌 1.2× 타일 탭 | 일치 | **PASS** — 논리(490,261.6)→타일[2,3] 탭 → 유닛 [2,4]→[2,3] 이동, mode cmd |
| 타격 순간 말풍선 ↔ 데미지/라벨 수직 겹침 (×줌 1.2 강제 가로) | 0건 | **0건** — 말풍선 y 97.2~145.2 / 숫자 180~214 / 후방 221~245 / 속성문구 251~275 |
| 지문(나레이션) 이름표·배지 DOM 숨김 | 숨김 | **PASS** (`#dlg-name.hidden` true, 박스 `.narration`, 로그에도 화자명 없음) |
| 대사 글씨 기본 1.5배(36px) · 작게 1.17× / 크게 1.78× | 4줄 수용·무잘림 | **PASS** (36px·42.72px 모두 4줄 용량, overflow 0, 4뷰포트 무겹침) |
| 텍스트 속도 실제 반영 (420ms 후 표시 글자 수) | 4단계 구분 | **PASS** — 느림 5자 · 보통 12자 · 빠름 29자 · 즉시 전체(22자) |
| 최초 실행 OS 언어 자동 감지 + 저장값 우선 | 일치 | **PASS** — ko-KR→ko · ja-JP→ja · en-US→en · fr-FR→en · (OS ja + 저장 ko)→ko |
| 타이틀 `이어하기` 비활성 버튼 이중 음영 | 제거 | **PASS** — 불투명 스타일(opacity 1, `grayscale(.85) brightness(.62)`) + 배경 버튼을 덮는 218×72 박스(좌 298/525/761, 상 630) |
| WebGL ON 맵 보강·줌·탭 (SwiftShader) | 동작 | **PASS** — `using2D:false`, 타일 108 · 데칼 51 · 모트 30, 줌 1.44 라운드트립·탭 이동 [3,6]→[3,4], 오류 0 |
| BGM 라이프사이클 (hidden/blur/pagehide/appStateChange/backButton) | 즉시 정지 | **PASS** — 타이머 false · gain 0 · ctx suspended / 복귀 시 재개 |
| dist(HTTP)·단독 HTML(file://) 스모크 | 실행 | **PASS** — 둘 다 WebGL OFF 2D 폴백·줌 버튼 3종 존재·오류 0 |
| 개인정보(가족 실명·내부 경로) grep | 0건 | **0건** |

## v2.1 4뷰포트 × 19상태 요약 (WebGL OFF, 한국어)

| 뷰포트 | 스냅샷 | 겹침 | 화면 밖 | 텍스트 넘침 | 작은 터치 | 오류 |
|---|---|---|---|---|---|---|
| 1280×720 | 19 | 0 | 0 | 0 | 0 | 0 |
| 1280×800 | 19 | 0 | 0 | 0 | 0 | 0 |
| 844×390 | 19 | 0 | 0 | 0 | 0 | 0 |
| 932×430 | 19 | 0 | 0 | 0 | 0 | 0 |

상태 목록(19): title · settings · slots_new · name_difficulty · slots_load · worldmap · worldmap_locked · party · equip_picker · party_class_modal · dialogue · dialogue_named · dialogue_log · dialogue_large(크게) · battle_1-1 · battle_magic · battle_zoom_max(1.8×) · result_victory · ending.

## v2.1 3개 국어(EN·JA) × 2뷰포트 요약

| 언어 | 뷰포트 | 스냅샷 | 겹침 | 화면 밖 | 넘침 | 작은 터치 | 오류 |
|---|---|---|---|---|---|---|---|
| English | 1280×720 / 844×390 | 16 / 16 | 0 | 0 | 0 | 0 | 0 |
| 日本語 | 1280×720 / 844×390 | 16 / 16 | 0 | 0 | 0 | 0 | 0 |

- 언어 전환 즉시 반영 검증: 전투 중 설정에서 한국어로 전환 → `승리 조건: 적 전멸 / 아군 페이즈 / 이동 / 설정` 즉시 갱신, 다시 English로 → `Victory: Defeat all enemies / Ally Phase / Move / Settings`. 타이틀 화면에서 English 선택 시 배경 화면 문구(`New Game`)·`html lang`도 즉시 전환.
- 언어 범위: UI 전체(버튼·라벨·설정·월드맵·편성·전직·장비·전투 HUD·명령·프롬프트·툴팁·결과·엔딩·토스트) + 데이터 고유명사(인물·직업·스킬·아이템·적·스테이지/챕터·속성·지형·직업/스킬/장비/소모품 설명)까지 445키 번역. **대화 9씬 본문(125줄)·엔딩 예고 지문은 한국어 유지**이며 비한국어 UI에서는 대화 화면 상단에 안내 배너를 표시.

## v2.1 요청 8장 눈검수 (모두 read_file 확인)

| # | 파일 | 확인 내용 |
|---|---|---|
| 1 | `v21_nowebgl_title_1280x720.png` | `이어하기` 비활성 버튼 불투명 — 배경 문구 비침 0, 3버튼이 구워진 버튼을 깔끔히 덮음 |
| 2 | `v21_nowebgl_map_default_1280x720.png` | 1-1 맵 기본 1× — 타일 질감(풀포기·들꽃·밀 이삭·석재 줄눈·계단)·등불·깃발·접지 그림자·바깥 초원/나무, 줌 버튼 `1×` 표시, 미니맵·커맨드와 무겹침 |
| 3 | `v21_nowebgl_map_zoomin_1280x720.png` | 줌인 1.44×(`1.4×` 라벨) — 지도·유닛·소품 확대, HUD 고정 |
| 4 | `v21_nowebgl_map_zoomout_1280x720.png` | 줌아웃 0.7×(`0.7×` 라벨) — 보드 전체+외곽 초원·나무·하늘/원경 표시 |
| 5 | `v21_nowebgl_settings_1280x720.png` | 언어(한국어/English/日本語) + 대화 글씨 크기(작게/보통/크게) + 대화 글자 속도(느림/보통/빠름/즉시) UI, 11행 |
| 6 | `v21_nowebgl_dialogue_narration_1280x720.png` | 1.5배(36px) 지문 본문 · `나레이션` 이름표/배지 없음 · 4줄 용량 박스 |
| 7 | `v21_nowebgl_dialogue_large_en_1280x720.png` | English UI + 크게(42.72px) — `Arren` 이름 배지, Log/Auto/Skip, 장소명 영문, 한국어 본문 안내 배너 |
| 8 | `v21_rotation_412x915_battle_zoom_hit.png` | 412×915 강제 가로(`rotate(90deg)`), 줌 1.2×, `으윽!` 말풍선과 `57`·`후방!`·`효과가 굉장했다!` 수직 분리(겹침 0) |

추가 증거: `v21_nowebgl_worldmap_1280x720.png`(안개·구름·경로 점선·노드 글로우), `v21_nowebgl_battle_1-2_1280x720.png`(시냇물 물결·다리·숲·반딧불), `v21_nowebgl_battle_1-3_1280x720.png`(불길·등불·깃발·민가), `v21_webgl_battle_1-1_default.png`·`v21_webgl_battle_1-1_zoom.png`(WebGL 보강).

## v2.1 한계

- 대화 9씬 본문·엔딩 예고 지문은 한국어 원문 유지(위 언어 범위 참조).
- 실기기 APK 빌드·설치·실기기 터치 핀치 청취 검증은 이 환경에서 수행하지 못함(Playwright 합성 포인터 이벤트로 핀치·팬·탭 검증).
- Canvas2D 폴백 맵은 프리렌더 레이어(2240×1480)를 사용하므로 첫 전투 진입 시 1회 페인트 비용이 있음(실측 수백 ms 이내, 이후 프레임은 레이어 blit + 동적 디테일만).

---

# v2.2 오케스트라 BGM 교체 검증 — 2026-12-29 · 빌드 v0.2.2

- 도구: Playwright(headless Chromium, `--disable-webgl --disable-webgl2 --disable-gpu`) — 단독 HTML(`file://`)과 `dist/`(HTTP `127.0.0.1:5173`) 양쪽 실측. Capacitor 7 목(`App.addListener` backButton/appStateChange)으로 네이티브 이벤트 재현.
- 원자료: `qa/v22_audio_results.json`(스펙·단독·dist 실측 전체) · `qa/v22_regress_audit.json`(v2.1 UI 회귀 4뷰포트×19상태) · `qa/v22_misc_results.json`(Android 모의 검증·금지어·패키징)
- 스크린샷: `qa/screenshots/v22_nowebgl_title_1280x720.png`, `qa/screenshots/v22_nowebgl_battle_1-1_1280x720.png`

## v2.2 최종 결론

| 검증 축 | 기준 | 결과 |
|---|---|---|
| BGM 5곡 로드·재생 — 단독 HTML(`file://`, base64 data URI) | 5곡 모두 재생 | **PASS** — title 90.22s · journey 90.17s · battle 90.22s · boss 90.22s · ending 99.02s, `readyState 4`·`error null` |
| BGM 5곡 로드·재생 — dist(HTTP) | 5곡 `200 audio/mpeg` | **PASS** — 네트워크 5건 200/audio/mpeg, `srcKind=url`(상대경로 `./assets/audio/*.mp3`) |
| 트랙 전환 (타이틀→월드맵→편성→대화→전투1-1→보스1-3→엔딩→대화→타이틀) | 5곡 전환 | **PASS** — 단독·dist 동일: title→journey→(편성·대화 유지)→battle→boss→ending→journey→title, 이전 트랙 `paused=true`·`volume=0` |
| `loop` 속성 | 5곡 모두 true | **PASS** — 5개 요소 모두 `loop=true` |
| 크로스페이드 (0.65s out / 0.7s in) | 겹침·단조 감소/증가·종료 | **PASS** — 180ms: title 0.455(페이드 0.72)·journey 0.162(0.26) 둘 다 재생 / 400ms: title 0.252·journey 0.351 / 1200ms: title paused·journey 0.63(fade 1)·fadesActive 0 |
| 마스터/BGM 볼륨 실시간 연동 | 즉시 반영·0 처리 | **PASS** — 초기 0.63(10/7) → master5 0.315 → master5·bgm10 0.45 → master0 0.0+muted → bgm0 0.0+muted → 복원 0.63; 설정 UI 슬라이더(4) → 0.252 즉시·저장 확인, SFX 버스 0.4 반영 |
| 라이프사이클 즉시 정지 (5곡 × 5이벤트 = 25케이스) | paused 또는 gain 0 + ctx suspended | **PASS** — 25/25: `visibilitychange(hidden)` · `blur` · `pagehide` · `appStateChange(isActive:false)` · `backButton` 모두 `suspended=true`·`ctx suspended`·`masterGain=0`·전 요소 `paused`·`volume 0`·`timer off`; 복귀(`visible`/`focus`/`resume`/`isActive:true`/backButton 자동 재개) 25/25 재생 |
| 첫 사용자 제스처 자동재생 잠금 해제 | 잠금 → 클릭 후 재생 | **PASS** — `play()` NotAllowedError 시뮬레이션: 제스처 전 `needsGesture=true`·paused·volume 0·에러 0 → 클릭 후 `needsGesture=false`·재생·0.63·currentTime 0.97 |
| MP3 로드/디코딩 실패 안전 폴백 | 게임 계속·에러 0 | **PASS** — `NotSupportedError` 시뮬레이션: title·battle `failed` 등록 후 v2.1 프로시저럴 신스로 폴백(`mode=synth`, `timer=true`), `event`(패배)는 항상 신스, 콘솔 에러 0 |
| 콘솔 오류 · pageerror (전 스위트) | 0건 | **0건** (단독 7스위트 + dist 3스위트) |
| 버전 표기 `v0.2.2` (한/영/일) | 3개 국어 | **PASS** — `v0.2.2 · 2단계 플레이 테스트` / `v0.2.2 · Stage 2 Playtest` / `v0.2.2・第2段階プレイテスト`, 타이틀 우하단 (x 1063~1105, y 689) |
| v2.1 UI 회귀 (4뷰포트 × 19상태 = 76 스냅샷) | 0건 | **겹침 0 · 화면 밖 0 · 넘침 0 · 작은 터치 0 · 에러 0** (줌 최대 1.8×, 대화 클릭 진행 동일) |
| `android-configure.py --mock-test` | PASS | **PASS** + `AUDIO ASSETS OK` — `src/assets/audio`·`dist/assets/audio` 각 5곡(3.51MB) |
| 금지어(가족 실명·핸들·전화번호·내부 경로) | 0건 | **0건** |
| 스크린샷 (WebGL OFF) | 타이틀·전투 1장씩 | **PASS** — `v22_nowebgl_title_1280x720.png`(`v0.2.2` 표기 확인) · `v22_nowebgl_battle_1-1_1280x720.png`(Canvas2D 폴백 정상, BGM battle 재생 중) |

## v2.2 오디오 스펙 (원본 → 적용)

| 트랙 | 원본 | 적용 (src/assets/audio) | 길이 | 원본/적용 음량 |
|---|---|---|---|---|
| title | 0-vellanor-bgm-title.mp3 · 192kbps 스테레오 48kHz · 2,172,992 B | title.mp3 · 64kbps 스테레오 48kHz · 722,112 B | 90.216s | −14.2 / −14.6 LUFS |
| journey | 1-vellanor-bgm-journey.mp3 · 192kbps 스테레오 48kHz · 2,171,840 B | journey.mp3 · 64kbps 스테레오 48kHz · 721,728 B | 90.168s | −14.2 / −14.7 LUFS |
| battle | 2-vellanor-bgm-battle.mp3 · 192kbps 스테레오 48kHz · 2,172,992 B | battle.mp3 · 64kbps 스테레오 48kHz · 722,112 B | 90.216s | −14.2 / −14.6 LUFS |
| boss | 3-vellanor-bgm-boss.mp3 · 192kbps 스테레오 48kHz · 2,172,992 B | boss.mp3 · 64kbps 스테레오 48kHz · 722,112 B | 90.216s | −14.2 / −14.6 LUFS |
| ending | 4-vellanor-bgm-ending.mp3 · 192kbps 스테레오 48kHz · 2,384,384 B | ending.mp3 · 64kbps 스테레오 48kHz · 792,576 B | 99.024s | −14.2 / −14.7 LUFS |
| **합계** | 11,075,200 B (10.56 MiB) | **3,680,640 B (3.51 MiB)** | | |

- 단독 HTML: 4,680,133 B → **9,592,660 B (9.59 MB)** (base64 인라인 5곡 포함, ≤10MB)
- 인코딩: `ffmpeg -vn -map_metadata -1 -codec:a libmp3lame -b:a 64k -ac 2 -ar 48000 -joint_stereo 1`

## v2.2 단독 HTML vs dist(HTTP) 요약

| 스위트 | 단독 HTML(file://) | dist(HTTP) |
|---|---|---|
| 흐름 5곡 전환 | PASS (에러 0) | PASS (에러 0) |
| 크로스페이드 실측 | PASS | (동일 코드) |
| 볼륨 연동(설정 UI 포함) | PASS | PASS |
| 라이프사이클 5곡×5이벤트 | PASS 25/25 | PASS 25/25 |
| 자동재생 잠금 해제 | PASS | (동일 코드) |
| MP3 실패 폴백 | PASS | (동일 코드) |
| 버전 표기 3개 국어 | PASS | — |

## v2.2 한계

- 실제 음질·곡 간 밸런스는 청취하지 못함(헤드리스는 소리 출력 없음). ebur128 실측상 곡 간 음량은 −14.6~−14.7 LUFS로 균일.
- 실기기 APK/Android WebView의 data URI(base64) 오디오 재생·백그라운드 오디오 포커스 동작은 실기기 미검증(Playwright headless Chromium + Capacitor 목으로 이벤트만 재현).
- 원본 트랙 끝의 0.16~1.95초 여운/무음은 트리밍하지 않아 loop 지점마다 짧은 간격이 있음.
