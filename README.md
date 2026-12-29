# 《벨라노어 연대기 (VELLANOR)》 — v0.2.9 (유닛 칸 중복 수정 · 미니맵 제거 · 맵 회전 · 제자리 공격/스킬 · 스킬 메뉴 · VFX 화려화)

> 해가 가장 오래 머무는 언덕, 하늘언덕 마을에서 시작되는 왕도 판타지 SRPG.
> **2단계 범위**: 프롤로그 + 제1장 3스테이지(`1-1` ~ `1-3`) — 대화 9씬 · 동료 합류(니아 · 아엘 · 세라) · 보스 `카르논` · 제1장 엔딩 예고까지의 "작은 완결" 체험판.
> **v0.2.9 변경 (6개 항목 + UI 기준)**:
> ① **유닛 칸 중복 이동·대기 버그 수정** — 경로 탐색(이동 범위 `reach.set` = 착지 가능 칸)과 이동 실행(`doMove`)·대기(`waitUnit`)·적 AI(`aiAct`/`chooseAction`)·아군 스폰(`spawnAlly`) 모두에서 다른 유닛(아군·적)이 서 있는 칸을 최종 목적지로 거부한다. 아군 칸은 "통과"는 가능하되(비행 포함) 착지 불가 — 범위 하이라이트에서 제외하고, 탭 시 `이미 다른 유닛이 서 있는 칸입니다.` 안내. 시작 배치도 빈 칸 탐색(`findFreeTileNear`)으로 겹침 0건 보장.
> ② **우상단 미니맵 제거** — `#hud-minimap` DOM·캔버스·CSS·`updateMinimap` 갱신 루프·리스너를 모두 제거하고, 그 자리에 **맵 회전 컨트롤**(↺ 0°/90°/180°/270° ↻)을 배치. 미니맵 잔여 참조·빈 박스 0건.
> ③ **맵 각도 회전 (0°·90°·180°·270°)** — 우상단 `↺`/`↻` 90° 회전, 각도 배지 탭으로 0° 초기화. WebGL 은 월드 그룹 피벗 회전, Canvas2D 는 보드 중심 피벗 회전. 4방향 모두 **타일 픽킹(스크린→타일 역변환)·깊이 정렬(유닛/소품 painter 순서 = `_rotDepth`)·이동/공격/스킬 범위 하이라이트·경로·호버·커서·월드→스크린 오버레이(VFX·숫자·말풍선)·팬 리셋**이 정확히 동작함을 108타일 전수 픽킹QA로 검증. 회전 시 팬은 초기화되고 줌은 유지.
> ④ **이동 없이 제자리 공격·스킬** — 턴 시작(이동 전)부터 기본 공격 범위를 오버레이로 표시하고 `공격`/`스킬` 버튼을 바로 사용 가능(이동 0). 이동 모드에서 사거리 내 적을 탭해도 곧장 공격 대상 선택으로 진입. **v0.2.8 이동 취소 불변식 유지** — 이동 후에만 `되돌리기` 버튼·ESC/뒤로(`handleBack`)·명령 모드 빈 칸 탭으로 이동을 취소한다.
> ⑤ **메뉴명 `마법` → `스킬`** — 액션 메뉴·스킬 목록 머리말·프롬프트·버튼 접근성 라벨을 ko `스킬` / en `Skill` / ja `スキル` 로 통일(스킬 고유명·설명 등 로어는 유지).
> ⑥ **스킬 VFX 전면 화려화** — 47개 스킬 레시피 전부를 이름·계열에 맞는 다층 이펙트로 재구성: 근접(검기 파동 `swordwave`·연타 `combo`·초승달 참격·히트스톱/셰이크), 화염(폭발 `fireball`·불티 `embers`·충격파 고리·그을림 `scorch`·연기), 빙결(결정 가시 `shards`·서리 마법진 `frost`·눈결정·안개), 번개(갈라지는 낙뢰 `lightning`·전격 아크 `arc`·지면 섬광·그을림), 마법진/광역(회전 룬 `circle`·상승 기둥 `pillar`), 치유·버프(상승 빛기둥 `pulse`·별가루 `sparkle`·낙엽 `leaves`·오라). **WebGL(scene.js)과 Canvas2D 폴백(fallback2d.js) 양쪽에 동일 프리미티브 구현**. `prefers-reduced-motion` 시 파티클 밀도 0.4배·셰이크 0.25배·히트스톱 ≤16ms·회전 즉시 전환. 이펙트 상한(WebGL 640 / 2D 1000)으로 폭주 시 오래된 것부터 정리(dispose)해 메모리 누수 0.
> **UI 기준 (v0.2.9)**: ① **메뉴/액션 타일 버튼은 풀블리드 아트(100% 채움) + 라벨 텍스트를 이미지 아트에 직접 내장**(상단 타이틀 메뉴 3종·전투 커맨드 6종, ko/en/ja 3개 언어별 27장 — 고해상도 슈퍼샘플링에 둥근 획 외곽선·그라데이션·그림자를 구워 WebP 로 축소. DOM 텍스트는 시각적으로만 숨기고 `aria-label`/`title` 제공, **CSS `-webkit-text-stroke` 미사용**으로 Android WebView 한글 각짐 방지). ② 작은 기능 버튼(⚙·줌·회전 ↺↻)·좁은 하단 보조 버튼(월드맵/편성)·목록/모달 버튼은 가독성을 위해 기본 UI 유지.
> **오디오 기준 (v0.2.9)**: **신스/오실레이터/비프 BGM 완전 제거** — BGM 은 오케스트라 실악기 MP3 5곡(`title`·`journey`·`battle`·`boss`·`ending`)만 재생한다. 기존에 신스였던 패배(`event`) 트랙은 `ending` MP3 로 교체, MP3 실패 시 폴백도 무음(신스 폴백 없음). 배경 전환(`visibilitychange hidden`)·`blur`·뒤로가기·`pagehide` 시 즉시 정지(모든 BGM 요소 pause·fade 취소·volume 0·컨텍스트 suspend) 불변식 유지. SFX(타격·스킬·UI)는 v0.2.0 부터의 프로시저럴 Web Audio 합성 그대로이며(비프/신스 BGM 아님) 상세 감사 결과는 `deliverables/REPORT.md` 참조.
> **검증**: `deliverables/REPORT.md` · `deliverables/after/` (HUD·회전 4방향·제자리 공격·스킬 메뉴 ko/en/ja·VFX WebGL/Canvas2D) · `deliverables/vellanore-v0.2.9.patch` · `deliverables/SHA256SUMS.txt`
> **v2.7 변경**: ① **풀블리드(Edge-to-Edge) 16:9 일러스트 스플래시 재제작** — 중앙 페더 타원 스티커 + 남색(`#15233F`) 여백을 완전히 폐기하고 하늘·구름·먼 산·하늘언덕 성·초원이 네 모서리 끝까지 이어지는 `resources/splash.png`(2560×1440) 1장으로 교체. `#app-splash`를 `#stage` 밖 뷰포트 전체(`position:fixed; inset:0`, `object-fit:cover`)로 옮겨 16:9·21:9·20:9·5:4·4:3 어느 비율에서도 레터박스·남색 띠 0건이며 로고·4인·성은 안전영역(x 14.8~85.2% · y 11.9~88.1%) 안에 들어간다(`qa/v27_splash_crops.png`). Android 12+ 시스템 스플래시는 **투명 `splash_icon` + 배경 단색 `#8AA5BE` 최소 표시**(원형 마크·`windowSplashScreenIconBackgroundColor` 제거, `launchShowDuration 120ms`·`launchFadeOutDuration 120ms`)로 줄이고 곧바로 인앱 풀블리드 스플래시 → 타이틀 페이드 전환. ② **스킬 47종별 고유 VFX/SFX** — `src/js/skillfx_data.js`에 47개 스킬 각각의 전용 이펙트 레시피(다층 파티클·궤적·히트 임팩트·짧은 히트스톱·화면 셰이크)와 전용 레이어드 SFX를 1:1로 정의, `skillfx.js` 공통 러너가 WebGL(`scene.js` fx 프리미티브 14종)과 Canvas2D 폴백(`fallback2d.js` 동일 14종) 양쪽에서 실행. 속성 공용 템플릿 공유 0건. ③ **테스트 문구 제거** — `<title>`·`#title-version`(ko/en/ja)·manifest description·전직 안내 문구에서 한/영/일 테스트 관련 문구를 전부 빼고 버전 표시 `v0.2.7`만 유지 — 상세 `qa/v27_report.md`
> **v2.6 변경**: **전용 전체화면 로고/키아트 스플래시 교체(B안)** — 앱 실행 첫 화면에 뜨던 둥근 앱 아이콘 덩어리를 없애고 전용 스플래시로 교체. ① **`resources/splash.png` (2732×2732 정사각 마스터)** — 딥네이비(`#15233F`) 별빛 배경 위에 금빛 **VELLANOR** 로고 + 4인 파티 + 하늘언덕 성을 페더 타원 키아트로 배치. 로고·캐릭터·성이 모두 **중앙 42.9% 안전 코어(1172px 정사각)** 안에 있어 가로 16:9(`1280×720`) · 21:9 가로/세로(폴드 접힘) · 폴드 펼침 5:4/4:3 · 세로 9:19 어느 크롭에서도 잘리지 않음(`qa/v26_splash_preview.png`). ② **Android 12+ 스플래시** — `styles.xml`의 `AppTheme.NoActionBarLaunch(Theme.SplashScreen)`에 `windowSplashScreenBackground #15233F` · `windowSplashScreenAnimatedIcon @drawable/splash_icon`(투명 여백 크레스트 메달리온) · `windowSplashScreenIconBackgroundColor #15233F` · `postSplashScreenTheme @style/AppTheme.NoActionBar` 설정, `tools/android-configure.py`가 `resources/splash.png` → `drawable/splash.png` + `drawable-land-*/splash.png` 5(16:9) + `drawable-port-*/splash.png` 5(9:16)와 `drawable-*/splash_icon.png` 5(288dp) 생성. ③ **인앱 전체화면 스플래시** — `#app-splash`(`src/assets/splash.webp` 1280×1280)가 부팅 동안 최소 1.15초 표시(최대 3.4초 상한) 후 타이틀 준비 완료 시 420ms 페이드 아웃(`main.js` `hideAppSplash`). `capacitor.config.ts` `launchShowDuration 800→500` · `launchFadeOutDuration 280` · `launchAutoHide true`. 기존 v2.5 UX·아이콘, v2.4 이동 잔상 수정, BGM 즉시 정지, 오디오 5곡 모두 무변경/유지 — 상세 `qa/v26_report.md`
> **v2.5 변경**: **UX 2건 + 앱 아이콘 리디자인** — ① 스테이지 클리어 후 월드맵으로 돌아오면 방금 깬 스테이지가 아니라 **다음 해금 스테이지로 커서·포커스·선택이 자동 이동**(`worldmap.js focusNextStageAfterClear`·`battle_ui.js afterVictory`; 1-1→1-2, 1-2→1-3, 1-3 클리어→엔딩→월드맵 1-3, 모두 클리어면 마지막 노드). 첫 진입 기본 선택도 "개방 & 미클리어 첫 스테이지"로 바로잡음. ② 대화 **AUTO** — 타이핑이 끝난 뒤 글자 수와 무관하게 **짧은 호흡(보통 0.42초 · 느림 0.52초 · 빠름 0.34초, 대화 오토 속도 설정 연동)** 만 두고 다음 대사로 넘어감(기존 1.2초+글자당 40ms, 최대 2.4초 → 실측 중앙값 2,436ms → 456ms). ③ **앱 아이콘 꽉 찬 리디자인** — 바깥 여백 10.2% → 0%, 프레임이 캔버스 가장자리까지 차도록 다시 그리고 `resources/icon.png`(1024) · `icon-48/192/512` · `apple-touch-icon` · `maskable-512`(안전영역 86%) · Android mipmap 15종 일괄 적용 — 상세 `qa/v25_report.md`
> **v2.4 변경**: **이동 잔상 핫픽스** — WebGL(three.js) 전투에서 유닛을 이동시키면 스프라이트가 출발 타일로 되돌아가 제자리에 멈추고 도착 타일에는 선택 커서·링만 남던 문제를 수정. `BattleScene.animateMove`가 스텝마다 유닛 좌표(`unit.x/y`)를 확정하고 스프라이트를 그 타일에 고정하며, 연출 종료 후 `refreshUnit`으로 한 번 더 맞춘다. Canvas2D 폴백(`FallbackScene2D.animateMove`)도 같은 규약(스텝 확정 + `onStep` 콜백 + `finally` 정리)으로 통일. `Battle.doMove`는 연출이 끊겨도 도착 좌표를 확정한다. 기능·텍스트·오디오 변경 없음 — 상세 `qa/v24_ghost_bug_report.md`.
> **v2.3 변경**: 한국어 대사·텍스트 전수 검수 — 대화 9씬 124줄(맥락·중복·말줄임표·조사)·전투 말풍선/로그·UI·스킬 47종·직업·스테이지 설명 교정, 주인공 이름·직업명 **조사 자동 선택**(받침 유무로 `은/는` · `을/를` · `으로/로`). 기능·오디오·UI 레이아웃 변경 없음 — 상세 `qa/v23_korean_proofread_report.md`.
> **v2.2 변경**: BGM을 **오케스트라 5곡**(`title` · `journey` · `battle` · `boss` · `ending`, 64kbps 스테레오 MP3)으로 전면 교체 — `HTMLAudioElement` + **0.65~0.7초 크로스페이드** + `loop` 반복 + 설정 **마스터/BGM 볼륨 실시간 연동** + 라이프사이클 **즉시 정지**(pause/gain 0/suspend). 타격·스킬·UI **SFX는 프로시저럴 합성 그대로 유지**, 패배 `event` 트랙과 MP3 실패 시 폴백도 v2.1 신스 유지.
> **v2.1 유지**: 전투 맵 줌/팬(0.7×~1.8×, 핀치·드래그·`+`/`−`/`1×`) · Canvas2D 폴백 맵 디테일 · 3개 국어 UI(한국어/English/日本語, OS 언어 자동 감지) · 대화 글자 속도 4단계 · 대사 글씨 기본 1.5배(작게/보통/크게) · 지문 화자 라벨 제거 · 강제 가로 회전 · WebGL OFF 2D 풀 폴백 · Capacitor 7 Android APK 구조.
> 싱글플레이 전용 · 서버 불필요 · 오프라인 3슬롯 저장 · 오리지널 IP.

---

## 1. 바로 실행하기

| 방법 | 파일 | 설명 |
|---|---|---|
| **① 단독 HTML (가장 간단)** | `vellanor-playtest-standalone.html` | 더블클릭(`file://`)으로 즉시 실행. 모든 이미지·코드·**BGM 5곡(base64 data URI)** 이 인라인된 올인원 파일(약 9.6MB). Android 파일 뷰어·인앱 브라우저에서 바로 열 수 있음 |
| **② PWA 빌드** | `dist/index.html` | `python3 -m http.server 5173 --directory dist` 후 `http://localhost:5173/` 접속. Service Worker 오프라인 캐시·홈 화면 추가 지원 |
| **③ Android APK** | `android/` (Capacitor 7) | 아래 4장 "Android APK 빌드" 참고 |

- **가로 16:9 전용 (1280×720 논리 해상도)**, 뷰포트에 맞춰 자동 스케일.
- **회전 안내 오버레이 없음**: 세로 상태(세로 폰·폴드 접힘)에서도 첫 프레임부터 `#stage`를 `rotate(90deg)+scale` 로 **강제 가로 렌더**하며, 실제 가로가 되면 자동 해제됩니다. 강제 가로 상태에서 타일 탭·클릭 좌표도 축 회전 보정(`dx=dy, dy=-dx`)으로 정확히 동작합니다.
- 터치 확대/이동(핀치·더블탭·휠+Ctrl·다중 터치 스크롤) 차단.
- **WebGL을 쓸 수 없는 인앱 뷰어**에서도 절대 빈 화면이 되지 않습니다 — 전투 화면은 **Canvas2D 아이소메트릭 폴백 렌더러**로 자동 전환되고, 편성·전직 화면의 캐릭터 일러스트는 항상 `<img>`로 표시됩니다.

---

## 2. 게임 내용 (2단계)

- **흐름**: 타이틀 → 슬롯(3개) → 주인공 이름 입력(기본 `아렌`, 최대 8자·빈 값이면 기본) → 난이도(스토리/표준) → 프롤로그 대화 → `P` 전투 → 대화 → `1-1` → `1-2` → `1-3`(보스 카르논) → 결과 → 제2장 예고 → 월드맵.
- **대화 9씬** (총 124줄): `prologue_pre/post`, `ch1_1_pre/post`, `ch1_2_pre/post`, `ch1_3_pre/mid/post`. 초상화 7인×감정 7종, 타이핑 · 다음/스킵(재열람 시) · 오토 · 대화 로그 · 배경 크로스페이드 · 선택지.
  - **v2.1**: 본문 기본 글씨 1.5배(36px, 설정에서 작게/보통/크게) · 최대 4줄 수용 레이아웃 · 타자기 속도 느림 75ms / 보통 35ms / 빠름 12ms / 즉시 0ms · 지문(나레이션)은 이름표·배지를 숨기고 본문만 출력 · 비한국어 UI에서는 상단에 한국어 본문 안내 표시.
- **동료 합류**: 리에나(기본) · 니아(`1-1` 후) · 아엘(`1-2` 후, **창공 기사 — 비행 샘플 아군**) · 세라(`1-3` 4턴 중 이벤트로 합류).
- **월드맵**: `제1장 ~ 제4장` 노드(제1장만 개방, `진행 중` 한글 배지, 미개방 장은 `준비 중` 미리보기), 상단 재화는 **골드만**(보석/`+` 없음), 스테이지 목록 `프롤로그 · 1-1 · 1-2 · 1-3`, `출격`. v2.1에서 안개·구름 드리프트, 활성 장 링 글로우 펄스, 경로 점선 애니메이션 추가.
- **동료/편성 · 전직**: 아군 최대 5인(출격 4인 편성), 스탯(HP/MP/공격/방어/민첩/이동 + 이동 형태 + 이동력 성장표), 장비 4슬롯(무기·방어구·장신구·문장) 장착/해제, 전직 트리(견습 → 1차 2직업 + 잠금 2차 미리보기), 전직 확인 모달(정식: Lv 10 + 전직의 서 / **전직 미리체험: Lv 3 이상 무료** — 전직 시 **이동력 +1** + 특전 스킬).
- **전투 (쿼터뷰 아이소메트릭 · Three.js WebGL2 + Canvas2D 폴백)**:
  - 고저차 타일(초원·흙길·밀밭·숲·계단·석조 단상·시냇물·다리·민가·바위·불길) + 측면 클리프, 소품·유닛 빌보드 + 그림자, 물 반짝임·불꽃 파티클·방향광/림라이트.
  - **v2.1 맵 디테일**: Canvas2D 폴백은 정적 지형을 오프스크린 프리렌더(2240×1480)로 그려 — 잔디/흙/밀/숲/석재 타일 미세 질감(풀잎·조약돌·바퀴자국·밀 이삭·석재 줄눈·균열·이끼), 절벽 층리·잔디 이끼 띠·계단 단면 강조, 흐르는 물결(2겹)·불꽃 혀/불티·등불 글로우·흔들리는 깃발, 폴백 테마별 대기 파티클(초원 꽃잎/빛먼지 · 숲 반딧불/낙엽 · 불 에메버/연기), 보드 밖 초원·들꽃·외곽 나무, 하늘 그라데이션·구름·원경 산·지평선 숲. WebGL도 지형별 색 변주·고저차 모서리 라인·바닥 데칼(풀포기·들꽃·조약돌·바위)·외곽 나무 34그루·테마별 부유 파티클로 보강.
  - **맵 줌/팬**: WebGL·Canvas2D 공통 — 0.7×~1.8× 클램프, 핀치·드래그 팬·`−`/`1×`/`＋` 버튼. 카메라(WebGL)와 뷰 변환(Canvas2D)을 픽킹·`worldToScreen` 오버레이·강제 가로 회전 좌표 보정에 통합.
  - **이동: 다익스트라** 기반 — 오르막 고저차 1당 비용 +1, 급경사(Δh>1, 계단만 Δh 2 허용) 불가, 내리막·평지·숲·시냇물 비용 차등. 직업별 이동력·이동 형태(`walk` 도보 / `skirmisher` 경보병(숲·밀밭 비용 1) / `cavalry` 기병 / `flying` 비행) + 레벨업 이동력 증가(Lv 4/5/6/10 등 데이터 테이블) + 전직 +1.
  - **비행 유닛**: 고저차·시냇물·장애물 무시, 점유 타일 착지 불가, 고도별 그림자/부유 모션 — 적 `창공 정찰병 하피`(1-2·1-3), 아군 `아엘`(1-2 후 합류).
  - **MP 시스템**: HP와 별도 MP, 스킬 버튼에 MP 소모 표시, 부족 시 비활성+안내, 라운드 +5% · 대기 +10% 자연 회복, 에테르(MP+20) 도구, 상태카드 MP 게이지.
  - 속성 상성 🔥→🌪→🪨→💧→🔥 ±25%, ✨빛↔🌑어둠 +30% / 측면 +15% · 후방 +30% / 고저차 ±10% · 명중 ±5% / 지형 방어·회피 보정 / 상태이상 최대 2개.
  - 우측 하단 전술 커맨드(`이동 · 공격 · 마법 · 도구 · 대기` — 터치 높이 56px 이상), 스킬/도구 서브패널, 우상단 미니맵 + ⚙ 설정 버튼 분리, 턴 순서 초상화 바, 한글 상태카드, 보스 바(카르논: 50% 이하 1회 회복·강화·스킬 해금).
  - 적 AI: 공격/스킬/회복/고지 선점/보스 패턴, 아군 NPC 자동 행동.
  - 승리/패배 조건, EXP·레벨업 팝업(스탯·**이동력 +1**·새 스킬), 금화·아이템 보상, **패배 시 즉시 재도전**.
- **사운드 (v2.2)**:
  - **BGM 5곡 — 오케스트라 MP3** (`src/assets/audio/`, 64kbps 스테레오 48kHz, 총 3.51MiB): `title`(타이틀) · `journey`(마을·대화·월드맵·편성) · `battle`(일반 전투) · `boss`(보스 전투 `1-3`) · `ending`(엔딩·에필로그·승리 결과). `HTMLAudioElement`(요소는 첫 재생 시 지연 생성, `loop=true`)로 재생하며 트랙 전환은 **0.65초 페이드아웃 + 0.7초 페이드인 크로스페이드**(30ms 스텝).
  - **볼륨**: 요소 실효 음량 = `마스터(0..10)/10 × BGM(0..10)/10 × 0.9` — 설정의 마스터/BGM 슬라이더를 움직이면 재생 중에도 즉시 반영되고 0이면 `volume=0` + `muted=true`.
  - **자동재생 잠금**: 첫 터치/클릭/키 입력 전에는 `play()`가 `NotAllowedError`로 보류되고(`needsGesture`), 첫 제스처에서 `unlock()`이 SFX용 `AudioContext` 생성과 함께 BGM을 시작·재개.
  - **안전 폴백 (v0.2.9)**: MP3 디코딩/로드/재생 실패 시 콘솔 에러 없이 **무음**으로 정지한다(신스/오실레이터 폴백 없음 — v0.2.9 에서 신스 BGM 완전 제거; 패배 트랙도 `ending` MP3 사용).
  - **SFX**: Web Audio API 프로시저럴 합성 그대로 유지 — 타격(5단 분리)·스킬·UI·승리/패배·레벨업 등 20여 종.
  - **라이프사이클 정지**: `visibilitychange(hidden)` · `blur` · `pagehide` · `beforeunload` · `freeze` 및 Capacitor `appStateChange(isActive:false)` · `backButton` · 종료 시 **즉시** 모든 BGM 요소 `pause` + 페이드 취소 + `volume/gain=0` + `AudioContext.suspend()`(v0.2.9: 신스 타이머 자체가 없음). 복귀(`visible`/`focus`/`resume`/`appStateChange(true)`) 시 설정이 ON일 때만 **일시정지 지점에서 이어서** 페이드인 재개합니다(설정 OFF면 계속 정지).
- **저장**: 3슬롯(오프라인) — Capacitor Preferences + 웹 `localStorage` 폴백, 슬롯 덮어쓰기/삭제 2회 확인, 대화 종료·스테이지 클리어·결과 시 자동 저장.

### 조작
- 대화: 화면/대화 상자 탭 = 다음(타이핑 중엔 전체 표시), 우상단 `로그 · 오토 · 스킵`, `Esc`/뒤로가기 = 로그 닫기·다음.
- 전투: 파란 타일 탭 = 이동, 커맨드 버튼 = 공격/마법/도구/대기, 빨간(적)·초록(아군) 타일 탭 = 대상 확정, 빈 곳 탭 = 취소. 유닛/타일을 가리키면 예상 피해·명중·측면/후방·속성 우위를 미리 보여 줍니다. 보라 테두리 = 적 위협 범위(설정에서 on/off).
- 맵 줌/팬: 두 손가락 **핀치**(0.7×~1.8× 클램프) · 화면 우측 미니맵 아래 `−` / `1×` / `＋` 버튼 · **드래그**(논리 11px 이상 끌면 팬, 미만이면 탭) · `1×` 버튼으로 배율·위치 초기화. 강제 가로 회전·줌·팬 상태에서도 타일 탭 좌표를 `clientToLogical()` + 줌/팬 역변환으로 보정합니다.
- 뒤로가기(`Esc` / Android 하드웨어 버튼): 모달 닫기 → 대화 → 전투 일시정지 → 편성→월드맵→타이틀 → 종료 확인.

---

## 3. 설정(⚙)
**언어**(한국어 / English / 日本語 — 즉시 반영·저장, 첫 실행 시 OS 언어로 자동 선택), **대화 글씨 크기**(작게 1.17× / 보통 1.5× / 크게 1.78× — 보통이 기본), **대화 글자 속도**(느림 75ms · 보통 35ms · 빠름 12ms · 즉시 0ms/자), **대화 오토 속도**(타이핑 완료 후 다음 대사까지의 호흡 — 느림 0.52초 · 보통 0.42초 · 빠름 0.34초), 마스터/BGM/SFX 볼륨, 이펙트 품질(낮음/보통/높음), 적 위협 범위 표시, 진동(햅틱), 전투 중 화면 켜짐 유지, 전투 중 계속하기/재시작/타이틀로.

### 언어 범위 (솔직한 한계)
- **UI 전체 3개 국어**: 타이틀·슬롯·이름/난이도·설정·월드맵·편성/전직/장비·대화 UI(로그/오토/스킵/로그 모달/장소명)·전투 HUD·명령·툴팁/프롬프트·스킬/도구 패널·승리/패배 결과·엔딩·토스트·모달, 그리고 데이터 고유명사(인물·직업·스킬·아이템·적·스테이지/챕터 제목·속성/지형·직업 설명·스킬/장비/소모품 설명)까지 번역 사전(445키 × en/ja)으로 전환됩니다.
- **대화 9씬 본문(124줄)과 엔딩 예고 지문은 한국어 원문 유지**입니다. 비한국어 UI에서는 대화 화면 상단에 `※ 대화 본문은 한국어로 제공됩니다` 안내를 표시합니다(직역 품질 저하 방지 목적).

---

## 4. Android APK 빌드 (Capacitor 7)

```bash
npm install
python3 tools/build.py              # dist/ + vellanor-playtest-standalone.html 생성
npx cap add android                 # 최초 1회
npx cap sync android
python3 tools/android-configure.py  # sensorLandscape · 전체화면(노치 shortEdges) · 앱 이름/패키지 · mipmap 아이콘 15종 · 스플래시 11종 + Android 12+ splash_icon 5종
cd android && ./gradlew assembleDebug
```

- `capacitor.config.ts`: `appId com.vellanor.chronicle`, `appName 벨라노어 연대기`, `webDir dist`, 배경 `#15233F`, `StatusBar` 오버레이, `SplashScreen`, `Preferences`, `ScreenOrientation`.
- `tools/android-configure.py`: `AndroidManifest.xml` 의 `MainActivity` 에 `android:screenOrientation="sensorLandscape"` · `configChanges` · `keepScreenOn` · `hardwareAccelerated`, `styles.xml` 몰입형 전체화면 + Android 12+ 스플래시(`windowSplashScreenBackground #15233F` · `windowSplashScreenAnimatedIcon @drawable/splash_icon` · `windowSplashScreenIconBackgroundColor` · `postSplashScreenTheme`), `strings.xml`, `resources/icon.png` → mipmap 아이콘(launcher/round/foreground/adaptive), `resources/splash.png` → `drawable/splash.png`(정사각 720) + `drawable-land-*/splash.png` 5(16:9) + `drawable-port-*/splash.png` 5(9:16), `resources/splash_icon.png` → `drawable-*/splash_icon.png` 5(288dp × 밀도). `python3 tools/android-configure.py --mock-test` 로 임시 트리 모의 검증(2회 실행 멱등성 포함) 가능.
- `.github/workflows/android-apk.yml`: GitHub Actions 에서 웹 빌드 → `cap add/sync` → `android-configure.py` → debug APK(및 태그/키스토어가 있으면 서명 release APK) 아티팩트 업로드.
- 네이티브 브리지(`src/js/native/bridge.js`): 상태바 숨김·가로 고정·하드웨어 뒤로가기·앱 비활성 시 저장/오디오 정지/복귀 시 일시정지 모달·WakeLock.
- 상세: `docs/ANDROID.md` (원 설계 문서).

---

## 5. 폴더 구조

```
vellanor-v2/
├─ vellanor-playtest-standalone.html   # 올인원 단일 HTML (file:// 즉시 실행)
├─ dist/                               # 실행 빌드 (PWA) — index.html, css, js/game.js, assets, manifest, sw.js
├─ src/                                # 소스 (js, css, data/*.json, assets, vendor/three r160, index.html, sw.js, manifest)
│  ├─ assets/audio/                    # v2.2 오케스트라 BGM 5곡 (title·journey·battle·boss·ending.mp3, 64kbps 스테레오 48kHz)
│  ├─ assets/splash.webp               # v2.7 인앱 풀블리드 스플래시(1280×720, resources/splash.png 16:9 파생)
│  ├─ data/  balance · terrain · skills · classes · items · enemies · chapters · stages · dialogues
│  └─ js/    main · battle · ai · pathfind · unit · save · audio · i18n(+i18n_data 번역 사전) · render/(scene WebGL, fallback2d) · ui/(dialogue·worldmap·party·battle_ui·settings·modal) · native/bridge
├─ tools/   build.py (esbuild 번들 + standalone) · android-configure.py (--mock-test)
├─ docs/    design_doc.md (1단계 설계 원문) · PLAYTEST_NOTES.md (2단계 구현·규칙·한계) · ANDROID.md
├─ qa/      ui_overlap_report.md · v23_korean_proofread_report.md · v24_ghost_bug_report.md · v25_report.md · v26_report.md · v25_icon_compare.png · v26_splash_preview.png · v21_*/…/v26_*_results.json · screenshots/ (v21_* 13장 + v22_* 2장 + v23_* 4장 + v24_* 23장 + v26_* 9장)
├─ resources/icon.png (1024×1024) · splash.png (2732×2732) · splash_icon.png (1024, Android 12+ 크레스트) · capacitor.config.ts · .github/workflows/android-apk.yml · package.json
└─ README.md
```

### v2.2 배포 패키지 분리 (10MB 제한 대응)

BGM 5곡(3.68MB)을 소스·dist·단독 HTML(base64)에 넣으면 전체 소스 ZIP은 약 **20.0MB**가 되어 10MB를 넘습니다. 그래서 다음처럼 분리했습니다(모두 10MB 이하).

| 파일 | 크기 | 내용 |
|---|---|---|
| `vellanor-playtest-standalone.html` | 9.59MB | **단독 실행용** — BGM 5곡 base64 인라인 포함(별도 파일로 배포) |
| `vellanor-v22-core.zip` | 약 6.1MB | 코드·이미지·문서·dist 빌드 (MP3 제외) — `vellanor-v2/` 트리 |
| `vellanor-v22-audio.zip` | 약 7.2MB | 오디오 5곡 — `vellanor-v2/src/assets/audio/` + `vellanor-v2/dist/assets/audio/` |

- 사용법: `vellanor-v22-core.zip`을 풀고 같은 위치에 `vellanor-v22-audio.zip`을 그대로 풀면 완전한 v2.2 소스 트리(src·dist에 MP3 포함)가 됩니다. `python3 tools/build.py`로 `dist/` + 단독 HTML(오디오 인라인)을 재생성할 수 있습니다.
- 원본 MP3(48kHz 스테레오 192kbps, 각 90~99초) → 적용본: `ffmpeg -i in.mp3 -vn -map_metadata -1 -codec:a libmp3lame -b:a 64k -ac 2 -ar 48000 -joint_stereo 1 out.mp3`

### v2.3 배포 산출물 (텍스트 검수)

| 파일 | 내용 |
|---|---|
| `vellanor-v23-core.zip` | v2.3 검수 반영 소스·dist·문서·QA (MP3 제외, `vellanor-v2/` 트리 — `vellanor-v22-audio.zip` 그대로 호환) |
| `vellanor-v23-text.patch` | v2.2 → v2.3 텍스트 변경 unified diff (`vellanor-v2/` 트리 루트에서 `patch -p1 < vellanor-v23-text.patch`) |
| `vellanor-v23-SHA256SUMS.txt` | 산출물 SHA-256 |
| `qa/v23_korean_proofread_report.md` | 카테고리별 수정 건수 + 전 항목 전/후 비교표 |

### v2.4 배포 산출물 (이동 잔상 핫픽스)

| 파일 | 내용 |
|---|---|
| `vellanor-v24-core.zip` | v2.4 핫픽스 반영 소스·dist·문서·QA (MP3 제외, `vellanor-v2/` 트리 — `vellanor-v22-audio.zip` 그대로 호환) |
| `vellanor-v24-ghost-fix.patch` | v2.3 → v2.4 변경 unified diff (`vellanor-v2/` 트리 루트에서 `git apply -p1 vellanor-v24-ghost-fix.patch`) |
| `vellanor-v24-SHA256SUMS.txt` | 산출물 SHA-256 |
| `qa/v24_ghost_bug_report.md` | 재현 결과 · 근본 원인 · 수정 내용 · 검증 표(WebGL ON/OFF × 1280×720/412×915) |

### v2.5 배포 산출물 (UX·아이콘 수정)

| 파일 | 내용 |
|---|---|
| `vellanor-v25-core.zip` | v2.5 반영 소스·dist·문서·QA (MP3 제외, `vellanor-v2/` 트리 — `vellanor-v22-audio.zip` 그대로 호환) |
| `vellanor-v25-patch.patch` | v2.4 → v2.5 변경 unified diff (`vellanor-v2/` 트리 루트에서 `git apply --binary -p1 vellanor-v25-patch.patch`) |
| `vellanor-v25-SHA256SUMS.txt` | 산출물 SHA-256 |
| `qa/v25_report.md` | 3건 수정 내역 · AUTO 텀 실측 · 아이콘 비교 · 회귀 결과 · 용량 |
| `qa/v25_icon_compare.png` | 기존 vs 신규 아이콘 + Adaptive 원형/둥근사각 미리보기 + 축소 미리보기 |

### v2.7 배포 산출물 (풀블리드 스플래시 · 스킬별 고유 VFX/SFX · 테스트 문구 제거)

| 파일 | 내용 |
|---|---|
| `vellanor-v27-patch.patch` | v2.6 → v2.7 변경 unified/binary diff (`vellanor-v2/` 트리 루트에서 `git apply --binary -p1 vellanor-v27-patch.patch`) |
| `vellanor-v27-SHA256SUMS.txt` | 산출물 SHA-256 |
| `resources/splash.png` | 2560×1440 16:9 풀블리드 스플래시 마스터 (하늘·구름·먼 산·성·초원이 네 끝까지) |
| `resources/splash_icon.png` | Android 12+ `windowSplashScreenAnimatedIcon` 원본(1024, 완전 투명 — 원형 마크 없음) |
| `qa/v27_splash_crops.png` | 마스터 + 안전영역 가이드 + 16:9 · 21:9 · 20:9 · 5:4 · 4:3 실제 크롭 검수 시트 |
| `qa/v27_report.md` | 스킬 47종 VFX/SFX 매핑표 · 스플래시/문구 검증 · QA 결과 · 한계 |
| `src/js/skillfx_data.js` · `src/js/skillfx.js` | 스킬별 고유 VFX/SFX 레시피(47종) + WebGL·Canvas2D 공통 러너 |

### v2.6 배포 산출물 (전용 스플래시 교체)

| 파일 | 내용 |
|---|---|
| `vellanor-v26-patch.patch` | v2.5(`965f5db`) → v2.6 변경 13파일 unified/binary diff (`vellanor-v2/` 트리 루트에서 `git apply --binary -p1 vellanor-v26-patch.patch`) |
| `vellanor-v26-SHA256SUMS.txt` | 산출물 SHA-256 |
| `resources/splash.png` | 2732×2732 정사각 스플래시 마스터 (딥네이비 #15233F · 안전영역 중앙 42.9%) |
| `resources/splash_icon.png` | Android 12+ `windowSplashScreenAnimatedIcon` 원본(1024, 투명 여백 크레스트) |
| `qa/v26_report.md` | 스플래시 규격 · Android 12+ 처리 방식 · capacitor.config 변경 · `--mock-test` · QA · 한계 |
| `qa/v26_splash_preview.png` | 마스터 + 안전영역 오버레이 + 16:9 · 21:9 · 5:4 · 4:3 · 9:19 크롭 시뮬레이션 |

---

## 6. 빌드 재현

- 요구: Python 3.10+ (`pillow` — android-configure 아이콘 처리용), Node 20 + `esbuild`(전역 또는 `ESBUILD` 환경변수), `three` r160 로컬 사본 `src/vendor/three.module.min.js` (외부 CDN 0).
- `python3 tools/build.py` → `src/data/*.json` 을 `src/js/data_bundle.js` 로 합치고 esbuild 로 `dist/js/game.js` 번들 후 standalone HTML 까지 생성. `dist/assets/audio/*.mp3`(및 standalone의 `__VELLANOR_ASSET_MAP__` base64 인라인)도 자동 포함됩니다.
- v2.2 오디오 교체 시: 원본 MP3를 `ffmpeg ... -b:a 64k -ac 2 -ar 48000`으로 `src/assets/audio/{title,journey,battle,boss,ending}.mp3`에 넣고 빌드.
- 데이터(스테이지·대사·밸런스)는 `src/data/*.json` 에서, 로직은 `src/js/`, 화면 연출은 `src/css/style.css` + `src/index.html`(DOM 좌표 계약)에서 수정합니다. 확장 구조: `chapters.json` 은 제1~4장 × 5스테이지, `classes.json` 은 1·2차 전직까지 데이터로 정의되어 있습니다.

## 7. 라이선스
UNLICENSED — 오리지널 IP 프로젝트. 아트·음악·코드 모두 이 프로젝트를 위해 새로 제작되었습니다.

### v0.2.9 배포 산출물

| 파일 | 내용 |
|---|---|
| `deliverables/vellanore-v0.2.9.patch` | 기준 `2f5f1fc`(v0.2.8) → v0.2.9 변경 diff. 깨끗한 v0.2.8 트리에서 `git apply --check deliverables/vellanore-v0.2.9.patch` 통과 |
| `deliverables/REPORT.md` | 6개 항목 상세 변경 · 불변식 체크리스트 · 회전 픽킹 검증 · VFX 카탈로그 · UI 풀블리드/기본 적용 범위 · 오디오 감사 · 테스트 결과 · 한계 |
| `deliverables/SHA256SUMS.txt` | 패치·리포트·스크린샷 SHA-256 (`sha256sum -c` 검증) |
| `deliverables/after/` | 검증 스크린샷 (HUD 미니맵 제거, 회전 0/90/180/270°, 제자리 공격/스킬, 스킬 메뉴 ko/en/ja, VFX WebGL & Canvas2D) |
| `src/assets/ui/{ko,en,ja}/*.webp` | 풀블리드 버튼 아트 27장 (타이틀 3 + 커맨드 6 × 3개 언어, 라벨 텍스트 아트 내장) |
