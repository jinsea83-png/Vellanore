# 《벨라노어 연대기 (VELLANOR)》 2단계 플레이 테스트 — 구현 메모 · 규칙 · 검증 · 한계

작성: 2026-12-28 · 버전 `0.2.0`

## 1. 확정 사항 반영 체크

| 항목 | 반영 내용 |
|---|---|
| 왕도 판타지 모험 분위기 | 시안 01/02/03/05 아트를 타이틀·로딩·아이콘·월드맵에 그대로 사용, 대화 배경 8종·초상화 7인·유닛 15종·소품 7종을 같은 화풍으로 신규 제작 |
| 4장 × 5 = 20 + 자유 수련장 4종 구조의 완결형 캠페인(데이터 확장 구조) | `src/data/chapters.json` 에 제1~4장(각 5스테이지 슬롯, 2단계는 프롤로그+1-1~1-3 콘텐츠) · `training` 정의(자유 수련장 4종 자리, 3단계 개방) · `endingTeaser` |
| 2단계 범위: 프롤로그 + 1-1 ~ 1-3 / 대화 9씬 / 동료 3명 합류 / 보스 카르논 | 구현 완료 — `dialogues.json` 9씬 125줄, 니아(1-1 후) · 아엘(1-2 후) · 세라(1-3 4턴 중, NPC 아군으로 참전 후 합류), 카르논(1-3 보스, 50% 이하 페이즈 2: 1회 회복·강화·기술 해금) |
| 스토리 / 표준 2난이도 | `balance.json difficulty`: 스토리 = 적 HP·공격력 85%, 표준 = 100% |
| `ACTIVE` → 한글 `진행 중` | 월드맵 제1장 노드 DOM 배지 `진행 중` (원본 이미지의 ACTIVE 텍스트를 배지가 완전히 덮음) |
| `제5장` → `제1장~제4장` (2~4장 잠금·준비 중) | 시안 지도에서 제5장 노드·경로를 제거해 패치(`assets/map.webp`), DOM 노드 4개: 제1장 개방 + `진행 중` / 제2~4장 잠금(클릭 시 카드에 `준비 중` 미리보기) |
| 상단 보석/`+` 제거 → 골드만 | 월드맵 상단 우측 골드 필 카운터만 표시(보석·`+` 없음) |
| 싱글 오프라인 3슬롯 (Capacitor Preferences + localStorage 폴백) | `save.js` — 키 `vellanor.save.v1.slotN` · 설정 · `.bak` 백업, 자동 저장(대화 종료·스테이지 클리어·결과·백그라운드 전환) |
| 가로 16:9 1280×720 + 자동 회전 + 확대/이동 차단 | `#stage` 1280×720 고정, JS 스케일. **회전 안내 오버레이 없이** 세로 상태면 `rotate(90deg)` + `scale(min(h/1280, w/720))` 로 첫 프레임부터 강제 가로 렌더(아래 4장) |
| 한글 기본 HUD · 오리지널 IP · 가족 실명 0건 | 전체 UI 한글, 새 아트·새 이름으로 구성, 실명·개인정보 문자열 0건(grep 검증) |
| Android APK (Capacitor 7) | `package.json`, `capacitor.config.ts`, `.github/workflows/android-apk.yml`, `resources/icon.png`, `tools/android-configure.py`(+`--mock-test`), `src/js/native/bridge.js` |

## 2. 플레이어가 요청한 추가 5규칙

1. **주인공 이름**: 새 게임 시 입력 모달(기본 `아렌`, 최대 8자, 빈 값→기본값). `{PLAYER}` 가 대화 9씬 전부 치환되고, 전투 HUD 상태카드·턴 순서 바·결과 팝업·세이브에 반영.
2. **직업별 이동력·이동 형태 + 레벨업 이동력 증가**: `classes.json` 의 `move`, `moveType(walk/skirmisher/cavalry/flying)`, `moveGrowth[{lv,amount}]`, `moveOnClassChange`. 레벨업 팝업에 `★ 이동력 +1 (n → n+1)` 배너, 편성 화면에 `이동 형태 · 이동력 · 다음 증가 Lv · 성장표` 표시.
   - 견습 기사 5/도보(Lv5 +1, Lv10 +1), 견습 사제 4/도보(Lv6 +1, Lv11 +1), 견습 궁수 6/경보병(Lv4 +1, Lv9 +1), 견습 마법사 4/도보(Lv6 +1, Lv11 +1), 창공 기사 7/비행(Lv4 +1, Lv9 +1), 전직 시 +1.
3. **다익스트라 이동 비용**: `pathfind.js computeReachable` — 지형 기본 비용(평지/흙길 1, 숲 2, 밀밭 2, 시냇물 3, 다리 1, 계단 1), 오르막은 **고저차 1당 +1**, 내리막은 1, 급경사(Δh>1) 불가(계단만 Δh 2 허용), 점유 타일 통과 불가(비행 제외), 경보병은 숲·밀밭 비용 1, 비행은 전 지형 1·고저차 무시. 이동력 소진 타일까지 파란 오버레이.
4. **비행(flying)**: 고저차·시냇물·장애물·점유 무시, 점유 타일 착지 불가(경유는 가능·착지 지점은 빈 타일), 고도별 그림자 오프셋/축소/투명도. 샘플 유닛: 적 `wind_harpy`(창공 정찰병 하피, 1-2·1-3), 아군 `ael`(아엘, 창공 기사, 1-2 후 합류, 편성 테스트용).
5. **MP**: HP와 별도 게이지. 스킬 행에 `MP n` 표시·부족 시 비활성 + `MP 부족 — 필요 n, 현재 m` 안내·클릭 시 토스트. 라운드 시작 +5%, 대기(방어 태세) +10%, 에테르(MP +20) 도구, 상태카드 `MP x/y`. 도구(회복약·에테르 등)는 서브패널에서 선택 후 대상 타일 클릭.

## 3. 전투 공식·데이터 요약

- 명중 = 90 + (agiA − agiD)×0.5 + 고저 5×Δh + 측면 10 / 후방 25 − 회피(지형) → 35~100 클램프. 치명 = 5 + 0.2×Δagi (%).
- 피해 = atk × coeff × 속성(1.25 유리 / 0.75 불리 / 1.0 중립, 빛↔어둠 1.3) × 방향(정면 1.0 / 측면 1.15 / 후방 1.3) × 고저(1 + 0.10×Δh, 최대 ±20%) × 지형(1 − def% ) × 방어 경감(1 − def/(def+120)) × 변동(0.95~1.05). 대기 방어 태세 = 받는 피해 −10%.
- EXP = 50 + 18×Lv^1.45 (적 Lv), 필요 EXP = 60 × Lv^1.5. 클리어 시 출격+참전 아군 전원 분배.
- 지형 11종(grass, dirt, wheat, forest, stairs, stone, water, bridge, rock, wall, fire) + 효과(방어·회피·비용·maxClimb).
- 장비 25종(무기·방어구·장신구·문장, 직업 family 제약) + 소모품 6종 + 주요 아이템(새벽별의 인장 단편, 전직의 서).
- 스테이지: `P`(8×6, 아렌·리에나+니아 NPC vs 정찰병·괴블린 3), `1-1`(12×9, 4 vs 4, 석조 단상·계단), `1-2`(14×10, 4 vs 도적 3·늑대 2·두목·하피 — 시냇물·다리·숲), `1-3`(14×10, 4+세라(4턴) vs 가면 기사 2·궁병 2·주술사·하피·카르논 — 불길·민가·창고·석조 단지).

## 4. 인앱 뷰어·폴드 대응 (필수 반영 사항)

1. **회전 안내 오버레이 전면 제거 · 첫 프레임 강제 가로**
   - `main.js layout()`: `vh > vw` 이면 `rot = 90`, `S = min(vh/1280, vw/720)`, `#stage` 에 `translate(-50%,-50%) rotate(90deg) scale(S)`. 실제 가로(`w >= h`)면 자동으로 `rot = 0`.
   - 다중 감지: `window.innerWidth/Height` + `visualViewport.width/height` + `screen.orientation.type/angle`, 이벤트 `resize` · `orientationchange` · `screen.orientation change` · `visualViewport resize` + **50/150/350/700ms 지연 재계산**.
   - 좌표 보정: `util.js clientToLogical()` — 강제 가로 상태에서 `localX = 640 + dy/S`, `localY = 360 − dx/S`(=`dx=dy, dy=−dx`). 전투 타일 탭·호버 모두 이 함수를 사용하며, 실제 탭 테스트로 정확도 확인(아래 5장).
2. **WebGL 실패·지연 대비 2D 폴백**
   - `BattleScene` 생성 시 `getContext('webgl2'/'webgl')` 확인 실패면 예외 → `BattleUI.start()` 의 `try/catch` 가 `FallbackScene2D`(Canvas2D 아이소메트릭: 타일·고저차·하이라이트·소품·유닛 스프라이트·그림자·이펙트·픽킹·좌표 변환 동일 인터페이스)로 전환.
   - 실행 중 `webglcontextlost` 발생 시에도 `switchTo2D()` 로 즉시 전환 + 토스트.
   - 편성·전직 화면 중앙 캐릭터 일러스트는 항상 `<img>`(초상화 WebP)로 표시 — WebGL 비의존.
   - 테스트용 강제 스위치: `window.__VELLANOR_FORCE_2D__ = true`, 또는 설정의 "2D 모드 강제".
3. **BGM 라이프사이클 정지**
   - `audio.js`: `hardStop(full)` = 루프 타이머 정지 + 마스터 게인 0 + `AudioContext.suspend()`, `stopAll()` = 완전 종료(`current=null`, `lastBgm` 기억), `resume()` = **설정이 ON일 때만** 게인 복원·컨텍스트 재개·`lastBgm`부터 스케줄러 재시작. `isAudioEnabled()` = master>0 && (bgm>0 || sfx>0).
   - 웹/인앱: `visibilitychange(hidden)` · `blur` → `hardStop(false)`, `pagehide` · `beforeunload` · `freeze` → `stopAll()`, `visibilitychange(visible)` · `focus` · `pageshow(persisted)` · `resume` → `resume()`.
   - Capacitor: `appStateChange({isActive:false})` → `stopAll()` + 자동 저장, `backButton` → `stopAll()` 후 화면 전환(유지 중이면 260ms 후 `resume()`), `exitApp()` → `stopAll()`.
4. **1-1 NPC 중복 수정**: 1-1 의 NPC 니아와 출격 멤버 니아가 같은 타일(1,3)에 겹치던 문제 수정 — NPC id 는 출격 편성에서 제외.

## 5. 검증 결과 요약 (상세: `qa/ui_overlap_report.md`)

- 4뷰포트(1280×720 · 1280×800 · 844×390 · 932×430) × 16화면 상태 = **64 스냅샷: 겹침 0 · 화면 밖 잘림 0 · 텍스트 넘침 0 · 작은 터치타깃(<44px) 0 · 콘솔 에러 0**
- WebGL 완전 차단(`--disable-webgl` + `getContext('webgl*') → null`) 2뷰포트 × 12화면: **23장 캡처 성공 · 검은/빈 화면 0건 · 에러 0**
- 강제 가로 회전(412×915): `rot=1`, 타일 탭 이동 `[3,3]→[3,3]` 일치, 가로 복귀 시 `rot=0`
- 2D 폴백: `using2D=true`, 클릭 이동 `[0,2]→[0,2]` 일치
- 단독 HTML(`file://`) WebGL ON / OFF 모두: 타이틀 → 새 게임(이름 `단독`) → 대화 42클릭 → 전투 → 클릭 이동 성공, 에러 0
- 오디오 라이프사이클: blur → suspended·timer off·gain 0 / focus → 재개·gain 복원 / pagehide → current null·suspended / resume → lastBgm 재생 / master=0 이면 resume 거부
- `android-configure.py --mock-test` 통과(sensorLandscape · 전체화면 · strings · mipmap 15개 · XML 파싱)
- YAML/JSON/매니페스트 파싱 통과

## 6. 한계 · 미검증 (정확한 고지)

- **실기기 APK 미빌드·미검증**: Android SDK/Gradle 빌드는 이 환경에서 수행하지 않았습니다(`android/` 프로젝트 생성·APK 컴파일·설치·실기기 터치·뒤로가기·가로 고정은 GitHub Actions/실기기에서 확인 필요). `android-configure.py` 는 모의 트리로만 검증.
- **실기기 테스트 미수행**: 갤럭시 폴드 등 실제 인앱 뷰어에서의 강제 가로·WebGL 차단 조건은 Playwright(headless Chromium)로 조건을 재현해 검증한 것이며, 실제 기기 렌더링 성능(FPS)·발열·터치 감도는 측정하지 않았습니다.
- **BGM·SFX 청취 미검증**: Web Audio 프로시저럴 합성 코드의 재생 상태(컨텍스트 running/suspended, 타이머, 게인)는 자동 검증했지만, 실제 음색·음량 밸런스는 사람이 들어 확인해야 합니다(헤드리스 환경은 소리를 출력하지 않음).
- **APK 서명·릴리스**: 워크플로의 서명 릴리스 단계는 키스토어 Secrets 등록이 전제이며 실행해 보지 않았습니다.
- **자유 수련장 4종·제2~4장**: 데이터 구조와 잠금 UI만 준비(콘텐츠는 3단계).
- **웹 폴백 텍스트**: Canvas2D 폴백은 기능적으로 완전(이동·공격·스킬·보스·결과)하지만 조명·파티클 품질은 WebGL 버전보다 단순합니다.
- **브라우저 자동재생 정책**: 첫 탭/키 입력 전에는 소리가 나지 않습니다(의도된 동작).

---

## v2.1 피드백 반영 메모 (2026-12-29 · v0.2.1)

1. **맵 줌/팬**: `BattleScene`(WebGL)은 `zoomAround/panBy/resetZoom + _applyView()`로 정투영 카메라의 프러스텀·타깃을 재계산(픽킹·`worldToScreen` 자동 일관). `FallbackScene2D`는 `viewToBase()/zoomAround()/panBy()/resetZoom()` + draw() 안의 `translate/scale` 뷰 변환과 프리렌더 레이어(기저 좌표 `[-480..1760]×[-380..1100]`)로 동일 동작. `BattleUI.bindInput()`이 포인터 맵으로 탭·드래그(논리 11px 임계)·핀치를 구분하고, 모든 좌표는 `clientToLogical()`(강제 가로 `dx=dy, dy=−dx`)를 거친다. 버튼 `#hud-zoom`(− / 1× / ＋, 44×44)은 미니맵(하단 172)과 커맨드(상단 396) 사이 `left 1104, top 184`.
2. **Canvas2D 맵 디테일**: `_prerender()`가 2240×1480 오프스크린에 외곽 초원·타일 질감·절벽 층리/이끼 띠·계단·타일 소품(들꽃·풀포기·조약돌·바위·통나무·버섯)·외곽 나무를 정적 페인트. 프레임마다 물결(2겹)·불길/불티·등불·깃발·테마별 대기 파티클(초원=꽃잎/빛먼지, 숲=반딧불/낙엽, 불=불티/연기)·하늘/구름/원경 산을 동적 렌더. WebGL은 지형 3색 변주·고저차 모서리 라인·바닥 데칼 4종·외곽 나무 34·테마별 모트로 보강.
3. **언어**: `i18n.js`(detectOsLang/setLang/t/applyI18n) + `i18n_data.js`(en/ja 445키). 설정 최초 실행 시 `navigator.languages[0]`/`navigator.language` → ko/ja/그 외 en, 저장된 `settings.lang` 우선. 설정에서 변경 즉시 `app.onLanguageChanged()`가 현재 화면 재렌더, `localStorage`/Capacitor Preferences 저장. 대화 9씬 본문은 한국어 유지 + 비한국어 UI에서 대화 화면 안내 배너.
4. **글자 속도**: `CHAR_MS = [75, 35, 12, 0]`ms/자(기존 대비 조정). 실제 측정: 420ms 후 느림 5자·보통 12자·빠름 29자·즉시 전체.
5. **글씨 크기**: `TEXT_SIZE_MULT = { small: 1.17, normal: 1.5, large: 1.78 }` × 24px = 28.08 / 36 / 42.72px. 대화 상자는 `bottom:20` 기준 내용 높이로 자라며 본문 영역 = 4줄 용량, 초상화 슬롯은 `bottom:150, height:520`, 선택지는 `bottom:356`으로 재배치. `splitPages()`도 새 글자 수 기준으로 분할. 구버전 숫자 설정은 `migrateSettings()`에서 자동 변환.
6. **나레이션 라벨 제거**: `isNarrationSpeaker()`가 `나레이션/내레이션/Narrator/ナレーション/地の文/빈 값`을 지문으로 판별 → `#dlg-name`을 `hidden` 처리(배지 DOM 미표시)하고 `#dlg-box.narration` 스타일, 대화 로그에도 화자명을 남기지 않음.
7. **눈검수 2건**: 타이틀 버튼을 불투명 218×72(좌 298/525/761, 상 630)로 키워 배경 이미지의 구워진 버튼·문구를 완전히 덮고, 비활성은 `opacity:1` + 회색 필터만 사용. 타격 오버레이(`BattleUI._fxLoop`)는 타일 앵커 기준 픽셀 레인(`LANE`: 말풍선 −192, 데미지 −92, 측면/후방 −56, 속성 문구 −26, 상태 +8)으로 분리하고 숫자·말풍선을 매 프레임 타일 좌표에서 재계산해 줌·팬을 따라가게 함.

---

## v2.2 오케스트라 BGM 교체 메모 (2026-12-29 · v0.2.2)

1. **원본 → 적용 포맷**: 입력 5곡(48kHz 스테레오 192kbps CBR, 90.17~99.02초)을 `ffmpeg -codec:a libmp3lame -b:a 64k -ac 2 -ar 48000 -joint_stereo 1`로 압축해 `src/assets/audio/{title,journey,battle,boss,ending}.mp3`에 배치(총 3,680,640 bytes ≈ 3.51MiB, 곡당 705~774KB). `dist/assets/audio/`에도 복사되고, 단독 HTML에는 `__VELLANOR_ASSET_MAP__`의 `data:audio/mpeg;base64` 인라인으로 들어간다.
2. **트랙 매핑**: `title`=타이틀 · `journey`=마을·대화·월드맵·편성(`worldmap.js`의 BGM을 v2.1 `title`→v2.2 `journey`로 정렬) · `battle`=일반 전투(`1-1`,`1-2`,프롤로그) · `boss`=보스 전투(`1-3` 및 `ch1_3_pre/mid` 대화) · `ending`=엔딩·에필로그·승리 결과. 패배 결과의 `event`는 v2.1 프로시저럴 신스 유지.
3. **audio.js 구현**: `FILE_TRACKS`(5곡) + `SYNTH_TRACKS`(v2.1 6트랙 그대로, `event`·폴백용).
   - 요소: `HTMLAudioElement`(지연 생성 `_getEl`, `loop=true`, `preload=auto`, `playsinline`), `assetUrl()`로 dist는 `./assets/audio/x.mp3`, 단독 HTML은 base64 data URI.
   - 전환: 새 트랙 `currentTime=0`·fade 0에서 `play()` → 0.7초 페이드인(30ms 스텝), 이전 트랙은 0.65초 페이드아웃 후 `pause()`+`currentTime=0`(겹치는 크로스페이드, `fadesActive` 2).
   - 볼륨: `el.volume = clamp(master/10 × bgm/10 × 0.9 × fade, 0, 1)`, 0 이하면 `el.muted=true`. `setSettings()` → `applyVolumes()`가 모든 요소에 즉시 반영. SFX/신스 버스는 기존 `master/sfxBus/bgmBus` 게인 그대로.
   - 자동재생 잠금: `play()` 거부 `NotAllowedError`는 `needsGesture=true`로 보류(에러 없음) → `unlock()`(첫 pointerdown/keydown)이 `AudioContext` 생성과 함께 `_resumeEl`로 재생·페이드인. `AbortError`는 무시.
   - 실패 폴백: `error` 이벤트 또는 `NotSupportedError` 등 → `failed`에 추가하고 `_startSynth(name)`으로 v2.1 신스 재생(콘솔 에러 0).
   - 정지: `hardStop(full)` = 신스 타이머 정지 + 모든 요소 페이드 취소·`pause()`·fade 0·volume 0 + `master.gain=0` + `ctx.suspend()`(재생 위치 유지, `full=true`면 `current=null`). `resume()` = 설정 ON(`isAudioEnabled()`)일 때만 게인·ctx 복원 후 `current||lastBgm`을 `_resumeEl`(일시정지 지점에서 이어서 페이드인) 또는 `_startFile`.
   - `getState()`: QA용 스냅샷(current, lastBgm, mode, activeName, suspended, needsGesture, failed, timer, ctxState, masterGain, effectiveVolume, fadesActive, settings, elements[name]={paused,loop,volume,muted,currentTime,duration,readyState,error,fade,srcKind,srcLen}).
4. **검증 요약**(Playwright headless Chromium, WebGL OFF / Capacitor 목): 단독 HTML(`file://`)과 dist(HTTP) 양쪽에서 5곡 전환(타이틀→월드맵→편성→대화→1-1 battle→1-3 boss→ending→대화→타이틀) 전부 재생·`loop=true`·이전 트랙 페이드아웃 정지, 크로스페이드 180/400/1200ms 실측, 볼륨(마스터 5→0.315, 0→muted, BGM 0→muted, 설정 UI 슬라이더 즉시 반영·저장), 5곡 × 5이벤트(`visibilitychange hidden`·`blur`·`pagehide`·`appStateChange(false)`·`backButton`) 즉시 정지(suspended·ctx suspended·gain 0·전 요소 paused·volume 0·timer off)와 복귀 재개, 자동재생 잠금 시뮬레이션·MP3 실패 폴백, 콘솔 에러 0건. 상세는 `qa/v22_audio_results.json`·`qa/ui_overlap_report.md` v2.2 절.
5. **미검증 한계**: 실제 음질·곡 간 음량 밸런스는 청취하지 못함(헤드리스는 소리를 출력하지 않음). ffmpeg ebur128 실측 — 원본 5곡 모두 -14.2 LUFS(peak -2.1~+0.1 dBFS), 적용 64k 스테레오 5곡 -14.6~-14.7 LUFS(peak -2.7~+0.1 dBFS)로 곡 간 균형은 유지됨. 실기기 APK/Android WebView의 data URI 오디오·백그라운드 동작은 실기기 미검증. 원본 트랙 끝에 0.16~1.95초의 여운/무음이 있어 loop 지점마다 짧은 간격이 생김(원본 그대로 유지, 트리밍 안 함).

---

## v2.3 한국어 대사·텍스트 검수 메모 (2026-12-29 · v0.2.3)

1. **범위**: 대화 9씬 124줄(맥락·중복 대사·말줄임표·호칭·조사), 전투 말풍선·로그 문구, UI 텍스트(설정·편성·전직·장비·월드맵·결과·엔딩), 데이터 설명(스킬 47종·직업 10종·스테이지 튜토리얼·적·지형). 기능·오디오·UI 레이아웃은 변경 없음(v2.2 그대로).
2. **조사 자동 선택**: `util.js`의 `hasBatchim()/pickJosa()` — 이름·직업명 끝 글자의 받침 유무로 `은/는`·`이/가`·`을/를`·`과/와`·`아/야`·`으로/로`를 고른다. 대화 `{PLAYER}은/는`(dialogue.js `lineText`)과 i18n 템플릿 `{name}을/를`, `{cls}으로/로`(i18n.js `t()`)에 적용(아렌→은/을/으로, 리아→는/를/로, 명궁→으로).
3. **버전 표기**: `v0.2.3` — `package.json`, `src/index.html`(data-i18n 포함), `i18n_data.js` ko/en/ja, `sw.js` 캐시 `vellanor-v0.2.3`.
4. **검증**: `qa/v23_results.json` · `qa/v23_korean_proofread_report.md` — Playwright(WebGL OFF) dist(HTTP)·단독 HTML(file://) 콘솔 에러 0, 타이틀 `v0.2.3`(ko/en/ja), 대화 9씬 × 글씨 크기 4조건(작게/보통/크게/크게+8자 이름) 전 496페이지 넘침·잘림·겹침 0, 나레이션 이름표 숨김, 전투 2D 폴백, MP3 5곡·audio.js 해시 v2.2와 동일·크로스페이드 유지.

---

## v2.4 이동 잔상 핫픽스 메모 (2026-12-29 · v0.2.4)

1. **증상**: WebGL 전투에서 유닛을 이동시키면 이동 연출 뒤 스프라이트가 출발 타일로 되돌아가 그 자리에 남고, 도착 타일에는 선택 커서(황금 검)·활성 링만 남았다("이동 잔상만 남고 안 움직임").
2. **원인**: `src/js/battle.js doMove()`가 `hooks.onMove`(= `BattleScene.animateMove`)를 await 한 뒤에야 `unit.x/y`를 도착 타일로 바꾸는데, `BattleScene.animateMove()`는 (a) 스텝마다 `unit.x/y`(출발 타일)를 시작 좌표로 읽어 2스텝째부터 경로가 출발 타일 기준으로 되감겼고, (b) 루프 끝의 `_placeUnit()`이 아직 갱신 전인 출발 좌표를 읽어 스프라이트를 출발 타일로 되돌려 놓았으며, (c) 이동 직후 스프라이트를 다시 배치하는 호출(`syncUnits` 등)이 없었다. Canvas2D 폴백은 스텝마다 `unit.x/y`를 확정해 정상 동작했으나 `onStep` 콜백은 받지 않았다.
3. **수정**: `scene.js animateMove`(스텝 확정·`_placeUnit`·`onStep`·`try/finally`·`refreshUnit`·`autoClear/setClearColor(0,0)` 명시), `fallback2d.js animateMove`(`onStep`·스텝 확정·`try/finally`·`refreshUnit`), `battle.js doMove`(`try/finally` 좌표 확정), `battle_ui.js onMove`(종료 `finally`에서 `refreshUnit`+미니맵).
4. **버전 표기**: `v0.2.4` — `package.json`, `src/index.html`(data-i18n 포함), `i18n_data.js` ko/en/ja, `sw.js` 캐시 `vellanor-v0.2.4`.
5. **검증**: `qa/v24_results.json` · `qa/v24_ghost_bug_report.md` — Playwright(WebGL ON=SwiftShader / OFF) × 1280×720 · 412×915 강제 가로, `file://` 단독 HTML·dist(HTTP)에서 1-1 전투 이동 추적, 연속 2회 이동, `visibilitychange` 복귀 후 이동, 콘솔 에러 0.

---

## v2.5 UX·아이콘 수정 메모 (2026-12-29 · v0.2.5)

1. **클리어 후 월드맵 다음 스테이지 자동 커서** — `worldmap.js`에 `focusNextStageAfterClear(app, clearedStageId)` 추가: (1) 방금 깬 스테이지 다음 순서부터 개방·미클리어 스테이지, (2) 없으면 앞쪽에 남은 개방·미클리어, (3) 모두 클리어했으면 방금 깬 스테이지(마지막 노드). `battle_ui.js afterVictory()`가 엔딩·후일담 분기 전에 호출하므로 1-3 클리어 → 엔딩 → "월드맵으로"에서도 1-3(★)에 포커스된다. `renderWorldmap`은 `revealStageId`일 때 해당 스테이지 버튼에 `.focus-next`(1회 펄스 강조, CSS `wmFocusPulse`)와 DOM `focus()`를 적용한다. 첫 진입 기본 선택도 `state.stageId` 초기값을 `null`로 바꿔 "개방 & 미클리어 첫 스테이지" 규칙이 실제로 동작하도록 수정(기존에는 `'P'`가 늘 개방이라 P에 머물렀다).
2. **대화 AUTO 호흡 단축** — `dialogue.js scheduleAuto()`: 기존 `min(2400, 1200 + 글자수×40) × 오토속도 계수` → `AUTO_BREATH_MS = [520, 420, 340]`(느림·보통·빠름)의 고정 호흡. 타이핑 완료(`afterLineShown`) 시점에 타이머를 걸고, 첫 글자는 `대화 글자 속도` 간격(보통 35ms) 뒤에 나타난다. 설정 설명 문구(`settings.js`·`i18n_data.js` ko/en/ja)도 새 의미로 갱신.
3. **앱 아이콘 꽉 찬 리디자인** — `images` 편집으로 프레임이 캔버스 가장자리까지 차는 1024 아이콘을 다시 그림. `resources/icon.png`(1024) · `src/assets/icons/{icon-512.webp, icon-192.webp, icon-48.png, apple-touch-icon.png, maskable-512.webp}`(안전영역 위해 배경 `#15233F` 위 86% 크기) 갱신, Android mipmap 15종은 `tools/android-configure.py`가 `resources/icon.png`로 생성(`--mock-test` 통과).
4. **버전 표기**: `v0.2.5` — `package.json`, `src/index.html`(data-i18n 포함), `i18n_data.js` ko/en/ja, `sw.js` 캐시 `vellanor-v0.2.5`.
5. **검증**: `qa/v25_results.json` · `qa/v25_report.md` — Playwright(WebGL ON=SwiftShader / OFF) × 1280×720 · 412×915 강제 가로 × 단독 HTML(`file://`) / dist(HTTP). 클리어 11케이스(1-1→1-2, 1-2→1-3, 1-3→엔딩→1-3, 재클리어 1-1→1-3 포함), AUTO 실측(중앙값 2,436ms → 456ms, 오토 속도 3단계 376/456/556ms), v2.4 이동 잔상 4케이스, BGM 즉시 정지(웹 3종 + Capacitor 2종), 콘솔 에러 0건.

## v2.6 전용 스플래시 교체 메모 (2026-12-29 · v0.2.6)

1. **전용 스플래시 마스터** — `resources/splash.png` 2732×2732 정사각. 딥네이비(`#15233F`) 별빛 배경 + 금빛 **VELLANOR** 로고·4인 파티·하늘언덕 성 키아트를 중앙 페더 타원으로 합성. 핵심 콘텐츠는 모두 중앙 **42.9% 안전 코어(1172px 정사각)** 안에 배치해 16:9 가로(`1280×720`) · 21:9 가로/세로(폴드 접힘) · 5:4/4:3(폴드 펼침) · 9:19 세로 폴백 어디서도 잘리지 않는다(시뮬레이션 `qa/v26_splash_preview.png`).
2. **Android 12+ 시스템 스플래시** — `tools/android-configure.py`가 `AppTheme.NoActionBarLaunch(parent=Theme.SplashScreen)`에 `windowSplashScreenBackground #15233F` · `windowSplashScreenAnimatedIcon @drawable/splash_icon`(투명 여백 크레스트 메달리온, 기본 앱 아이콘 덩어리 대체) · `windowSplashScreenIconBackgroundColor #15233F` · `postSplashScreenTheme @style/AppTheme.NoActionBar`를 설정한다. OS 정책상 Android 12+ 시스템 스플래시는 배경 + 중앙 아이콘만 표시할 수 있어 **전체화면 키아트는 인앱 스플래시가 담당**한다.
3. **드로어블 생성** — `resources/splash.png` → `drawable/splash.png`(정사각 720) + `drawable-land-*/splash.png` 5종(16:9: 480×270 … 1920×1080) + `drawable-port-*/splash.png` 5종(9:16: 270×480 … 1080×1920), `resources/splash_icon.png` → `drawable-*/splash_icon.png` 5종(288dp × mdpi~xxxhdpi). 스플래시 PNG는 256색 팔레트(PNG-8)로 저장해 APK 용량 절감.
4. **인앱 전체화면 스플래시** — `src/index.html` `#app-splash` + `src/css/style.css` + `src/js/main.js` `initAppSplash()/hideAppSplash()`: 부팅 동안 `src/assets/splash.webp`(1280×1280)를 최소 1.15초(`APP_SPLASH_MIN_MS`) 표시, 타이틀 준비 완료 시 420ms 페이드 아웃(안전 상한 3.4초 `APP_SPLASH_MAX_MS`). `pointer-events:none`이라 입력을 막지 않는다. `src/sw.js` 캐시 `vellanor-v0.2.6` · CORE에 `./assets/splash.webp` 추가.
5. **capacitor.config.ts** — `SplashScreen.launchShowDuration 800→500`, `launchAutoHide: true`, `launchFadeOutDuration: 280`, `androidSplashResourceName: 'splash'`, `backgroundColor '#15233FFF'`, `androidScaleType 'CENTER_CROP'`, `showSpinner: false`.
6. **버전 표기**: `v0.2.6` — `package.json`, `src/index.html`(data-i18n 포함), `i18n_data.js` ko/en/ja, `sw.js` 캐시 `vellanor-v0.2.6`.
7. **검증**: `qa/v26_results.json` · `qa/v26_report.md` — Playwright 8케이스(단독 HTML/dist × WebGL ON/OFF × 1280×720/5:4/4:3/412×915 강제 가로/21:9) 전 케이스 PASS, `android-configure.py --mock-test` PASS(2회 멱등성 포함), 콘솔 에러 0건.
