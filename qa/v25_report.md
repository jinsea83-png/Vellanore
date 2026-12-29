# 《벨라노어 연대기 (VELLANOR)》 v2.5 UX·아이콘 수정 리포트

- 일시: 2026-12-29 · 빌드: `v0.2.5` (v2.4 → v2.5 · UX 2건 + 앱 아이콘 리디자인)
- 원 요청: ① 스테이지 클리어 후 월드맵 복귀 시 **다음 해금 스테이지로 커서 자동 이동** ② **대화 AUTO 재생 텀 단축** ③ **"앱아이콘 좀 더 꽉차게 그려주고 적용"**
- 대상 파일(17): `src/js/ui/worldmap.js` · `src/js/ui/battle_ui.js` · `src/js/ui/dialogue.js` · `src/js/ui/settings.js` · `src/js/i18n_data.js` · `src/css/style.css` · `src/index.html` · `src/sw.js` · `package.json` · `resources/icon.png` · `src/assets/icons/{icon-48.png, icon-192.webp, icon-512.webp, apple-touch-icon.png, maskable-512.webp}` · `README.md` · `docs/PLAYTEST_NOTES.md`
- 기준 소스: v2.4 스냅샷 대비 패치 `vellanor-v25-patch.patch` (git binary diff, `a/`·`b/` 접두, `git apply --binary -p1`)
- 원자료: `qa/v25_results.json` · 아이콘 비교: `qa/v25_icon_compare.png` · 스크린샷: `qa/screenshots/v25_*` (17장)
- 검증 도구: Playwright headless Chromium — **WebGL ON(SwiftShader) / OFF(`--disable-webgl`)** × **1280×720 / 412×915 강제 가로** × **단독 HTML(`file://`) / dist(HTTP)**. 클리어는 실제 전투의 승리 판정(`battle.checkEnd()` → `endBattle('victory')` → `ui.onBattleEnd`) → 결과 모달 "계속" 클릭 → 후일담 대화 클릭 진행 → (1-3) 엔딩 → "월드맵으로" 클릭으로 수행.

---

## 0. 최종 결론

| 항목 | 결과 |
|---|---|
| **① 클리어 후 월드맵 다음 스테이지 자동 커서** | **11/11 PASS** — 1-1→**1-2**, 1-2→**1-3**, 1-3→엔딩→**1-3(★)**, 1-1 재클리어→**1-3**, dist(HTTP), WebGL ON/OFF, 1280×720/412×915 강제 가로. 복귀 직후 선택(`.wm-stage-btn.on`)·포커스(`document.activeElement`)·강조 펄스(`.focus-next`) 모두 다음 스테이지. 콘솔 에러 0 |
| **② 대화 AUTO 재생 텀** | 기본(보통) 실측 **중앙값 2,435.6ms(v0.2.4) → 456.1ms(v0.2.5, −81%)**. 타이핑 완료 후 호흡 0.42초(느림 0.52 / 빠름 0.34) + 다음 대사 첫 글자 간격(보통 35ms). 오토 속도 3단계 376.1 / 456.0 / 556.1ms, 글자 속도 빠름 433.1ms · 즉시 420.9ms — 전 케이스 콘솔 에러 0 |
| **③ 앱 아이콘 꽉 찬 리디자인** | `images` 편집으로 프레임이 캔버스 가장자리까지 차도록 재생성. 프레임 바깥 여백 **10.2% → 0%(상·좌) / 2.0~2.1%(하·우)** (icon-512 기준), 가장자리 2% 링 채움 0% → 31.5%, 금빛 문양 범위 77.0% → 96.5%. `resources/icon.png`(1024)·`icon-512/192/48`·`apple-touch-icon`·`maskable-512`(안전영역 86%)·Android mipmap 15종 규칙(`android-configure.py --mock-test`) **통과** |
| **v2.4 이동 잔상 회귀** | **4/4 PASS** — WebGL ON/OFF × 1280×720/412×915, 아렌 `(2,4)→(7,4)` 실제 타일 클릭: 유닛·스프라이트 좌표 일치(`[7.5,4.5]`), `onStep` 5/5, 스프라이트 불일치 0 |
| **강제 가로(412×915)** | PASS — `#stage rot=1 · scale=0.5722 · body.force-landscape`, 클리어 복귀 월드맵의 1-2 선택·포커스 정상, 전투 타일 클릭 이동 정상 (`v25_wm_clear_1-1_nowebgl_412x915_worldmap.png`) |
| **BGM 즉시 정지(웹+Capacitor)** | **PASS** — 웹 `visibilitychange(hidden)`·`blur`·`pagehide` → 즉시 paused/volume 0/muted/gain 0/ctx suspended, 복귀 시 이어서 재생. Capacitor `appStateChange(false)`·`backButton` 동일 + 자동 재개 확인 |
| **버전 표기** | `v0.2.5` — 타이틀 ko `v0.2.5 · 2단계 플레이 테스트` / en `v0.2.5 · Stage 2 Playtest` / ja `v0.2.5・第2段階プレイテスト`, `package.json`, `sw.js` 캐시 `vellanor-v0.2.5` |
| **오디오·기존 파일 유지** | BGM 5곡(`{title,journey,battle,boss,ending}.mp3`) src/dist 해시 v2.4와 **동일**, `audio.js`·`save.js`·`i18n.js`·`battle.js`·`scene.js`·`fallback2d.js` 해시 **동일**(무변경) |
| **금지어(가족 실명·핸들·전화번호·내부 경로)** | 전 산출물 **0건** (적중 0) |
| **빌드 용량** | 단독 HTML **9,707,657 bytes (9.26 MB)** (≤10MB) · core zip **7,367,000 bytes (7.03 MB)** (≤10MB) · patch **4,106,037 bytes (3.92 MB)** |

---

## 1. 수정 ① — 스테이지 클리어 후 월드맵 복귀 시 다음 해금 스테이지로 커서 자동 이동

### 1.1 변경 내용

| 파일 · 위치 | 변경 |
|---|---|
| `src/js/ui/worldmap.js` **신규 `focusNextStageAfterClear(app, clearedStageId)`** | 클리어 직후 복귀할 스테이지를 계산해 `state.chapterId='1'`·`state.stageId=target`·`state.revealStageId=target` 설정. 규칙: **(1)** 방금 깬 스테이지 다음 순서부터 `개방 && 미클리어` → **(2)** 없으면 앞쪽에 남은 `개방 && 미클리어` → **(3)** 모두 클리어면 방금 깬 스테이지(마지막 노드) |
| `src/js/ui/worldmap.js` `renderWorldmap` | `state.revealStageId`가 있으면 1회 소비하고 선택된 스테이지 버튼(`[data-ui="wm-stage-…"]`)에 `.focus-next` 추가 + `el.focus({preventScroll:true})` → 1.7초 뒤 클래스 제거 |
| `src/js/ui/worldmap.js` `state` 초기값 | `stageId: 'P'` → `stageId: null`. 기존에는 `'P'`가 항상 개방이라 첫 진입 기본 선택이 P에 머물렀다("기본 선택: 마지막으로 클리어하지 않은 개방 스테이지" 주석과 불일치) → 이제 첫 진입·이어하기 시 **개방 & 미클리어 첫 스테이지**로 기본 선택 |
| `src/js/ui/battle_ui.js` `afterVictory(firstClear)` | 시작 직후 `focusNextStageAfterClear(app, this.stageId)` 호출. 후일담 대화(`playPostDialogue`)·엔딩(`showEnding`) 분기 **전**에 호출하므로 1-3 클리어 → 엔딩 → "월드맵으로"에서도 커서가 1-3으로 간다 |
| `src/css/style.css` | `@keyframes wmFocusPulse` + `.wm-stage-btn.focus-next { animation: wmFocusPulse 0.8s ease-in-out 2; }` — 선택된 다음 스테이지 버튼에 금빛 펄스 강조(1회) |

- 선택 상태(`.on`)·카드 표시(`wm-stage-btn.on`), 키보드/접근성 포커스(`document.activeElement`), 시각 강조(`.focus-next`)가 모두 같은 다음 스테이지를 가리킨다.
- 기존 "출격"·`runStage`·`goWorldmap()` 동작은 그대로이며, 복귀 시점의 선택만을 클리어 흐름에서 설정한다.

### 1.2 검증 결과 (11/11 PASS · 콘솔 에러 0)

| 케이스 | 뷰포트 | WebGL | 배포 | 시나리오 | 복귀 전 선택 | 흐름 | 복귀 후 선택 | 포커스 | 펄스 | 판정 | 에러 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `v25_wm_clear_1-1_webgl_1280` | 1280×720 | ON | 단독 HTML | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |
| `v25_wm_clear_1-1_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |
| `v25_wm_clear_1-1_webgl_412x915` | 412×915 강제 가로 | ON | 단독 HTML | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |
| `v25_wm_clear_1-1_nowebgl_412x915` | 412×915 강제 가로 | OFF | 단독 HTML | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |
| `v25_wm_clear_1-2_webgl_1280` | 1280×720 | ON | 단독 HTML | 1-2 클리어 | 1-2 | 후일담 → 월드맵 | **1-3** | `wm-stage-1-3` | ✅ | PASS | 0 |
| `v25_wm_clear_1-2_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 1-2 클리어 | 1-2 | 후일담 → 월드맵 | **1-3** | `wm-stage-1-3` | ✅ | PASS | 0 |
| `v25_wm_clear_1-3_ending_webgl_1280` | 1280×720 | ON | 단독 HTML | 1-3 클리어 | 1-3 | 후일담 → 엔딩 → 월드맵 | **1-3** | `wm-stage-1-3` | ✅ | PASS | 0 |
| `v25_wm_clear_1-3_ending_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 1-3 클리어 | 1-3 | 후일담 → 엔딩 → 월드맵 | **1-3** | `wm-stage-1-3` | ✅ | PASS | 0 |
| `v25_wm_replay_1-1_then_1-3_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 1-1 재클리어(1-2까지 클리어됨) | 1-3 | 전투 → 월드맵(재클리어) | **1-3** | `wm-stage-1-3` | ✅ | PASS | 0 |
| `v25_wm_clear_1-1_dist_nowebgl_1280` | 1280×720 | OFF | dist(HTTP) | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |
| `v25_wm_clear_1-1_dist_webgl_1280` | 1280×720 | ON | dist(HTTP) | 1-1 클리어 | 1-1 | 후일담 → 월드맵 | **1-2** | `wm-stage-1-2` | ✅ | PASS | 0 |

- 각 케이스의 저장 상태도 확인: 예) 1-1 클리어 후 `clearedStages=['P','1-1']`, `unlockedStages=['P','1-1','1-2']`, `stageNext='1-2'`; 1-3 클리어 후 `clearedStages=['P','1-1','1-2','1-3']`.
- 흐름 확인: 1-1·1-2는 전투 승리 → 결과 모달 "계속" → **후일담 대화 22·30클릭 진행** → 월드맵 복귀 시 선택 이동. 1-3은 후일담 34클릭 → **엔딩("다음 이야기 — 제2장 「푸른 항구와 회색 음모」")** → "월드맵으로" 클릭 후 1-3(★)에 포커스. 1-1 재클리어(이미 클리어된 스테이지)는 전투 → 월드맵 바로 복귀하며 1-3으로 이동.
- 스크린샷: `v25_worldmap_next_cursor.png`(대표 · 1-1 클리어 후 1-2 선택) · `v25_wm_clear_1-2_webgl_1280_worldmap.png`(1-3 선택) · `v25_wm_clear_1-3_ending_webgl_1280_worldmap.png`(엔딩 후 1-3 ★) · `v25_wm_clear_1-1_nowebgl_412x915_worldmap.png`(412×915 강제 가로) · `v25_wm_clear_1-1_nowebgl_1280_result.png`(승리 결과 모달)

---

## 2. 수정 ② — 대화 AUTO 재생 텀 단축

### 2.1 변경 내용 (`src/js/ui/dialogue.js` `scheduleAuto`)

```js
// 변경 전 (v0.2.4): 글자 수에 비례해 최대 2.4초 대기
const text = pages[pageIdx] || '';
const base = 1200 + text.length * 40;
const factor = [1.5, 1.0, 0.65][app.settings.autoSpeed ?? 1] || 1;
const wait = Math.min(2400 * factor, base * factor);

// 변경 후 (v0.2.5): 타이핑 완료 후 짧은 호흡만 두고 다음 대사로
const AUTO_BREATH_MS = [520, 420, 340]; // 0 느림 · 1 보통 · 2 빠름 ('대화 오토 속도' 설정)
const wait = AUTO_BREATH_MS[app.settings.autoSpeed ?? 1] || AUTO_BREATH_MS[1];
```

- 대기 시작점은 `afterLineShown()`(타이핑이 끝난 순간) 그대로 — **'대화 글자 속도'가 느리면 타이핑 자체가 길어지고, 호흡은 표시 완료 뒤부터 짧게** 시작된다. 호흡 길이는 **'대화 오토 속도' 설정(느림/보통/빠름)** 에 연동.
- 설정 설명 문구도 새 의미로 갱신: `타이핑 완료 후 다음 대사까지의 호흡 (느림 0.52초 · 보통 0.42초 · 빠름 0.34초)` — ko/en/ja 번역 추가(`i18n_data.js`).

### 2.2 측정 방법

Playwright에서 `app.playDialogue('prologue_pre')`(21줄)를 띄우고 **오토** 버튼을 클릭한 뒤, `#dlg-text`의 DOM 변화를 `MutationObserver`(performance.now 타임스탬프)로 기록 → 줄별 "마지막 글자가 표시된 시각(typeDone)"과 "다음 줄 첫 글자가 나타난 시각(nextFirstChar)"의 차이를 실측. 같은 스크립트로 v0.2.4 백업 단독 HTML도 측정해 비교했다.

### 2.3 실측 결과 (타이핑 완료 → 다음 대사 첫 글자, ms)

| 케이스 | 뷰포트 | WebGL | 배포 | 글자 속도 / 오토 속도 | 전환 수 | 최소 | **중앙값** | 최대 | 판정 | 에러 |
|---|---|---|---|---|---|---|---|---|---|---|
| **v0.2.4 기준선** `v25_auto_baseline_v024_nowebgl_1280` | 1280×720 | OFF | baseline v0.2.4 | 보통(35ms) / 오토 보통 | 6 | 2,116.2 | **2,435.6** | 2,437.4 | PASS | 0 |
| v0.2.5 `v25_auto_v025_nowebgl_1280_normal` | 1280×720 | OFF | 단독 HTML | 보통(35ms) / 오토 보통 | 10 | 455.6 | **456.1** | 456.7 | PASS | 0 |
| v0.2.5 `v25_auto_v025_webgl_1280_normal` | 1280×720 | ON | 단독 HTML | 보통(35ms) / 오토 보통 | 10 | 455.4 | **456** | 456.6 | PASS | 0 |
| v0.2.5 `v25_auto_v025_nowebgl_412x915_normal` | 412×915 강제 가로 | OFF | 단독 HTML | 보통(35ms) / 오토 보통 | 10 | 455.4 | **456** | 456.7 | PASS | 0 |
| v0.2.5 `v25_auto_v025_dist_nowebgl_1280_normal` | 1280×720 | OFF | dist(HTTP) | 보통(35ms) / 오토 보통 | 10 | 455.5 | **456** | 456.6 | PASS | 0 |
| v0.2.5 `v25_auto_v025_fasttype_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 빠름(12ms) / 오토 보통 | 8 | 432.4 | **433.1** | 434 | PASS | 0 |
| v0.2.5 `v25_auto_v025_instanttype_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 즉시(0ms) / 오토 보통 | 8 | 420.3 | **420.9** | 569.9 | PASS | 0 |
| v0.2.5 `v25_auto_v025_autospeed_fast_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 보통(35ms) / 오토 빠름 | 8 | 375.6 | **376.1** | 376.8 | PASS | 0 |
| v0.2.5 `v25_auto_v025_autospeed_slow_nowebgl_1280` | 1280×720 | OFF | 단독 HTML | 보통(35ms) / 오토 느림 | 8 | 555.4 | **556.1** | 556.6 | PASS | 0 |

- **기본 설정(보통/보통): 2,435.6ms → 456.1ms** (약 5.3배 빠름, −81%). v2.5의 0.35~0.5초 목표 안에 들어온다.
- 실측값의 구조: `호흡(420) + 다음 줄 첫 글자를 찍는 간격(타이핑 속도 35ms)` = **456ms**. 글자 속도 빠름(12ms)이면 433ms, 즉시(0ms)면 421ms, 오토 느림은 520+35=556ms, 오토 빠름은 340+35=376ms — **호흡은 오토 속도에, 첫 글자 간격은 글자 속도에 각각 자연스럽게 연동**.
- `instanttype` 케이스의 최대 569.9ms는 **첫 전환 1건**뿐: 첫 대사가 즉시 표시된 뒤 약 0.15초 후에 오토 버튼을 눌렀기 때문이며, 2번째 전환부터 420.3~421.5ms.
- v0.2.4 기준선은 줄 길이에 따라 2,116~2,437ms로 길었고(짧은 줄도 1.2초 이상), 이번에 줄 길이와 무관한 짧은 호흡으로 바뀌었다.
- 스크린샷: `v25_dialogue_auto_on_1280x720.png` (오토 버튼 활성 상태)

---

## 3. 수정 ③ — 앱 아이콘 꽉 찬 리디자인·적용

### 3.1 기존 아이콘 진단
- 기존 `resources/icon.png`(1024)는 짙은 남색 바깥 배경 위에 둥근 사각 금테 프레임이 약 **10% 여백**을 두고 들어가 있었고, 그 안쪽에도 문장(방패·태양·검·깃털)이 프레임 대비 작게 배치 → 아이콘이 작아 보이고 "덜 차" 보임.

### 3.2 재생성 (이미지 편집)
- 실행: `images '<영문 프롬프트>' --edit resources/icon.png` — 원본 문장·화풍을 유지하면서 *"ornate gold-and-royal-blue rounded-square frame fills the entire square canvas edge to edge, almost no outer dark margin … emblem larger and bolder, centered … 1:1 square mobile app icon, crisp 3D game art, no text, no letters"* 지시. 결과 1024×1024 RGB를 새 마스터(`resources/icon.png`)로 채택. (생성 원본: 작업용 `icon_v25_a.png` → 마스터로 반영)

### 3.3 전/후 지표 (icon-512 기준, 실측)

| 지표 | v0.2.4 | v0.2.5 |
|---|---|---|
| 프레임 바깥 여백 (상/좌 → 하/우, 4변 중앙) | 10.0% / 10.2% → 11.7% / 11.5% | **0.0% / 0.0% → 2.1% / 2.0%** |
| 바깥 2% 가장자리 링이 내용으로 채워진 비율 | 0.0% | **31.5%** |
| 금빛 문양(밝기>140) 바운딩 범위 / 캔버스 | 77.0% | **96.5%** |
| maskable-512 여백 (안전영역) | 18.0% | **7.0%** (바깥 배경 `#15233F`, 아이콘 440/512 = 86%) |
| icon-48 원본 여백 | 10.4% | **0.0%** |

### 3.4 적용 파일
| 파일 | 규격 | 용도 |
|---|---|---|
| `resources/icon.png` | 1024×1024 RGB | 마스터 · Android mipmap 15종의 원본(`tools/android-configure.py`) |
| `src/assets/icons/icon-512.webp` · `icon-192.webp` | 512 / 192 WebP q92 | PWA manifest `any` |
| `src/assets/icons/icon-48.png` | 48 RGBA | 파비콘 / manifest 48 |
| `src/assets/icons/apple-touch-icon.png` | 180 RGBA | iOS 홈 화면 |
| `src/assets/icons/maskable-512.webp` | 512 WebP | manifest `maskable` — 배경 `#15233F` 위 86% 배치(중앙 80% 원 안전영역 존중), 둥근 마스크 처리 |
| Android mipmap | mdpi~xxxhdpi 15종 | `python3 tools/android-configure.py --mock-test` → `MOCK TEST PASSED` (ic_launcher / round / foreground / maskable adaptive, XML 파싱 OK, 오디오 5곡 자산 확인) |

- `dist/assets/icons/*`와 단독 HTML(base64 인라인)에도 빌드로 일괄 반영 완료.
- 비교 이미지: **`qa/v25_icon_compare.png`** — 기존 vs 신규(512) · 지표 캡션 · Adaptive 원형/둥근사각 마스크 미리보기(신규·기존) · 192/96/48px 축소 미리보기.

---

## 4. 회귀 검증

### 4.1 v2.4 이동 잔상 회귀 (실제 타일 클릭 → 아렌 `(2,4)→(7,4)`, 5스텝)

| 케이스 | 뷰포트 | WebGL | 유닛 좌표 | 스프라이트/2D | onStep 확정 | 불일치 | 판정 | 에러 |
|---|---|---|---|---|---|---|---|---|
| `v25_move_webgl_1280` | 1280×720 | ON | `[7, 4]` | `[7.5, 4.5]` | 5/5 | 0 | PASS | 0 |
| `v25_move_nowebgl_1280` | 1280×720 | OFF | `[7, 4]` | `mx=null`→유닛 좌표에 그림 | 5/5 | 0 | PASS | 0 |
| `v25_move_webgl_412x915` | 412×915 강제 가로 | ON | `[7, 4]` | `[7.5, 4.5]` | 5/5 | 0 | PASS | 0 |
| `v25_move_nowebgl_412x915` | 412×915 강제 가로 | OFF | `[7, 4]` | `mx=null`→유닛 좌표에 그림 | 5/5 | 0 | PASS | 0 |

- WebGL 스텝 확정 트레이스(1280): `2,4 → 3,4 → 4,4 → 5,4 → 6,4 → 7,4`, 각 스프라이트 `unit+0.5`(스냅백 없음). 2D 폴백도 `2,4→…→7,4`(약 133ms/스텝).
- 스크린샷: `v25_move_webgl_1280_after.png` · `v25_move_nowebgl_1280_after.png` · `v25_move_webgl_412x915_after.png` · `v25_move_nowebgl_412x915_after.png`

### 4.2 강제 가로(412×915)
- 클리어 복귀 월드맵: `rot=1, scale=0.5722, force-landscape` 상태에서 1-2 선택·포커스 정상(위 1.2 표 3·4행). 전투 타일 클릭 이동도 회전 좌표 보정으로 정상(위 4.1 표 3·4행).

### 4.3 BGM 즉시 정지 (단독 HTML · 오디오 정지 140ms 후 스냅샷)

| 이벤트 | 상태 | 요소 | 판정 |
|---|---|---|---|
| 웹 · visibilitychange(hidden) | suspended=`True` ctx=`suspended` gain=`0` current=`title` | paused=`True` volume=`0` | PASS |
| (복귀) visible | suspended=`False` ctx=`running` gain=`1` current=`title` | paused=`False` volume=`0.63` | PASS |
| 웹 · blur | suspended=`True` ctx=`suspended` gain=`0` current=`title` | paused=`True` volume=`0` | PASS |
| (복귀) focus | suspended=`False` ctx=`running` gain=`1` current=`title` | paused=`False` volume=`0.63` | PASS |
| 웹 · pagehide | suspended=`True` ctx=`suspended` gain=`0` current=`None` | paused=`True` volume=`0` | PASS |
| (복귀) audio.resume() | suspended=`False` ctx=`running` gain=`1` current=`title` | paused=`False` volume=`0.63` | PASS |
| Capacitor · appStateChange(isActive:false) | suspended=`True` ctx=`suspended` gain=`0` current=`—` | paused=`True` volume=`0` | PASS |
| (복귀) appStateChange(true) | suspended=`False` ctx=`running` gain=`1` current=`journey` | paused=`False` volume=`0.63` | PASS |
| Capacitor · backButton(종료 확인 모달) | suspended=`True` ctx=`suspended` gain=`0` current=`—` | paused=`True` volume=`0` | PASS |
| (자동 재개) 260ms 후 | suspended=`False` ctx=`running` gain=`1` current=`journey` | paused=`False` volume=`0.63` | PASS |

- 전체 `res['audio'].pass = true` · 콘솔 에러 0. (재생 상태 `title`: suspended=false, ctx=running, gain=1, paused=false, volume=0.63)

### 4.4 버전 표기 · 설정 문구
- 타이틀 버전: ko `v0.2.5 · 2단계 플레이 테스트` · en `v0.2.5 · Stage 2 Playtest` · ja `v0.2.5・第2段階プレイテスト` — PASS · 에러 0
- 설정 "대화 오토 속도" 설명: ko `타이핑 완료 후 다음 대사까지의 호흡 (느림 0.52초 · 보통 0.42초 · 빠름 0.34초)` / en `Pause after typing finishes before the next line (Slow 0.52s · Normal 0.42s · Fast 0.34s)` / ja `タイピング完了から次の台詞までの間（遅い 0.52秒・普通 0.42秒・速い 0.34秒）` — PASS

### 4.5 오디오 · 기존 파일 유지
- MP3 5곡(src·dist) 해시 v2.4와 동일: **True** · 무변경 모듈(`audio.js`, `save.js`, `i18n.js`, `battle.js`, `render/scene.js`, `render/fallback2d.js`) 해시 동일: **True**
- 변경 파일 17개(위 머리말) 외 `src/` 파일·데이터 JSON·대화 124줄·에셋(아이콘 제외)은 v2.4와 바이트 동일.

### 4.6 금지어 스캔
- 대상: 산출물 전체(core zip 내 텍스트 파일·패치·리포트·결과 JSON·SHA256SUMS·단독 HTML)
- 검색어: 가족 실명·핸들·전화번호 형식·내부 절대경로(작업 폴더 등) → **적중 0건** (패치·리포트·결과 JSON·단독 HTML·README/문서·dist 텍스트·core zip 내부 텍스트 항목 모두)

---

## 5. 산출물 · 용량

| 파일 | 크기 | 내용 |
|---|---|---|
| `vellanor-v2/vellanor-playtest-standalone.html` | 9,707,657 bytes (9.26 MB) | v0.2.5 단독 실행 HTML (BGM 5곡 base64 인라인 · 새 아이콘 인라인) — ≤10MB |
| `vellanor-v25-core.zip` | 7,367,000 bytes (7.03 MB) | v2.5 반영 소스·dist·문서·QA (MP3 제외, `qa/screenshots/`·단독 HTML 제외, `qa/v25_icon_compare.png` 포함) — `vellanor-v2/` 트리, `vellanor-v22-audio.zip` 호환 |
| `vellanor-v25-patch.patch` | 4,106,037 bytes (3.92 MB) | v2.4 → v2.5 변경 17파일 unified/binary diff (`git apply --binary -p1 vellanor-v25-patch.patch`) |
| `vellanor-v25-SHA256SUMS.txt` | — | 산출물 SHA-256 |
| `vellanor-v2/qa/v25_report.md` | — | 이 리포트 |
| `vellanor-v2/qa/v25_results.json` | 62,574 bytes (0.06 MB) | 검증 원자료 (케이스별 상태·트레이스·타이밍·에러) |
| `vellanor-v2/qa/v25_icon_compare.png` | 887,697 bytes (0.85 MB) | 기존 vs 신규 + Adaptive 미리보기 |
| `vellanor-v2/qa/screenshots/v25_*` | 17장 | 대표: `v25_worldmap_next_cursor.png`, `v25_title_1280x720.png`, `v25_dialogue_auto_on_1280x720.png`, `v25_wm_clear_*_worldmap.png`, `v25_move_*_after.png` |

### 빌드·재현
```
python3 tools/build.py                                       # src/data → data_bundle, esbuild → dist/, 단독 HTML
python3 tools/android-configure.py --mock-test               # 아이콘 15종 생성 규칙 + XML + 오디오 자산 확인
python3 -m http.server 5173 --directory dist                 # dist(HTTP)
git apply --binary -p1 vellanor-v25-patch.patch              # v0.2.4 트리에 패치 → python3 tools/build.py
```

---

## 6. 한계 · 미검증
- 실제 Android 기기/APK 런처에서의 아이콘 마스크 모양(제조사·런처별 원형/스쿼클/둥근사각)은 헤드리스 환경에서 직접 보지 못했고, maskable-512와 원형·둥근사각 마스크 합성 미리보기로 확인했다.
- WebGL ON은 SwiftShader(소프트웨어) Chromium으로 검증했다(좌표·로직 검증에는 영향 없음).
- AUTO 실측은 DOM `MutationObserver` + `performance.now` 기반이며 헤드리스 타이머 지터(±1~2ms)가 포함된다. 412×915 케이스의 메뉴 조작은 일부 DOM 클릭으로 수행했고(회전 좌표 보정), 전투 타일 클릭은 회전 보정 좌표로 실제 마우스 클릭했다.
- 1-3 클리어 → 엔딩 → 월드맵 케이스의 "엔딩 → 월드맵"은 실제 엔딩 화면의 `월드맵으로` 버튼 클릭으로 검증했다.
- 기존 자산 `src/assets/map.webp` 배경 그림에 "ACTIVE" 글자가 일부 포함되어 있으나(1장 4/4 클리어 시 노드 배지가 없으면 보임) 이번 수정 범위 밖의 기존 맵 일러스트로 손대지 않았다.
