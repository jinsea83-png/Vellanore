# 《벨라노어 연대기 (VELLANOR)》 v2.4 이동 잔상 핫픽스 리포트

- 일시: 2026-12-29 · 빌드: `v0.2.4` (v2.3 → v2.4 이동 잔상 긴급 핫픽스)
- 원 제보: **"이동할 때 잔상만 남아"** → **"이동 잔상만 남고 유닛이 실제로는 안 움직임"** (WebGL 전투)
- 대상: `src/js/render/scene.js` · `src/js/render/fallback2d.js` · `src/js/battle.js` · `src/js/ui/battle_ui.js` (+ 버전 표기 4곳 · `README.md` · `docs/PLAYTEST_NOTES.md`)
- 기준 소스: v2.3 스냅샷 대비 — 패치 `vellanor-v24-ghost-fix.patch` (unified diff, `a/`·`b/` 접두, `git apply -p1`)
- 원자료: `qa/v24_results.json` · 스크린샷: `qa/screenshots/v24_*` (23장)
- 검증 도구: Playwright headless Chromium — **WebGL ON(SwiftShader) / WebGL OFF** × **1280×720 / 412×915 강제 가로** × **단독 HTML(`file://`) / dist(HTTP)**. 이동은 실제 화면 좌표 클릭(가상 DOM 조작 아님)으로 수행.

---

## 0. 최종 결론

| 항목 | 결과 |
|---|---|
| **버그 재현 (v2.3, WebGL ON)** | **재현됨 (100%)** — 1-1 전투에서 아렌 `(2,4)→(7,4)` 이동 직후 **유닛 좌표 `[7,4]`인데 스프라이트는 `[2.5, 4.5]`(출발 타일 `(2,4)`)에 그대로 남음**. 도착 타일에는 선택 커서(황금 검)·활성 링만 남아 "잔상만 남고 안 움직임". 1280×720·412×915 모두 동일. |
| **버그 없는 경로** | Canvas2D 폴백(WebGL OFF)은 v2.3에서도 정상 이동(스텝마다 좌표 확정). → **WebGL 렌더러 경로 한정 버그** |
| **근본 원인** | `Battle.doMove()`가 `hooks.onMove`(=`BattleScene.animateMove`)를 **await 한 뒤에야** `unit.x/y`를 도착 타일로 바꾸는데, `BattleScene.animateMove()`는 (a) 스텝마다 `unit.x/y`(아직 출발 타일)를 시작 좌표로 읽고, (b) 루프 끝 `_placeUnit()`이 갱신 전 출발 좌표로 스프라이트를 되돌려 놓았으며, (c) 이동 직후 스프라이트를 다시 배치하는 호출이 없었음 → 스프라이트가 출발 타일에 영구 고정 |
| **수정 (v0.2.4)** | `BattleScene.animateMove` — 스텝 완료 시 `unit.x/y` 확정 + `offset` 0 + `_placeUnit()` + `onStep(nx,ny)` + `try/finally`. `Battle.doMove` — `try/finally`로 도착 좌표 확정. `FallbackScene2D.animateMove` — `onStep` 지원·스텝 확정·`try/finally`. 양쪽에 `refreshUnit(unit)` 추가, `battle_ui.onMove` 종료 `finally`에서 호출. WebGL 투명 클리어 `autoClear=true`·`setClearColor(0x000000,0)` 명시. |
| **v2.4 재검증** | **5/5 케이스 PASS** — WebGL ON(1280·412·dist) / OFF(1280·412): 이동 후 유닛·스프라이트 좌표 일치, `onStep` 5/5(각 콜백 시점에 `unit.x/y` 확정), 연속 2회 이동, `visibilitychange` 복귀 후 이동, 적 페이즈(AI 이동) 후 전체 스프라이트 불일치 0, **콘솔 에러 0** |
| **빌드** | `dist/` + `vellanor-playtest-standalone.html` **9,594,032 bytes** (≤10MB) |
| **v2.3·v2.2 유지** | 한국어 대사 41건·조사 자동 선택 유지(데이터·`i18n.js`·`dialogue.js`·`party.js`·`util.js` **v2.3과 해시 동일**) · 오디오 MP3 5곡·`audio.js` **v2.2와 바이트 동일** · 강제 가로·2D 폴백 그대로 |
| **버전 표기** | `v0.2.4` — `package.json` · `src/index.html`(data-i18n 포함) · `i18n_data.js` ko/en/ja · `sw.js` 캐시 `vellanor-v0.2.4` |
| **《룬하르트》 v2.2** | **잔상 버그 없음(정상)** — 대시 고스트 3겹은 시간 제한(`life 0.30s`)으로 소멸·`dispose` 정리, 실측 3→0 소멸 확인 (5장) |
| **금지어(가족 실명·핸들·전화번호·내부 경로)** | **0건** |

---

## 1. 재현 (v2.3 원본, Playwright)

### 1.1 재현 절차
1. v2.3 단독 HTML(`file://`) · 저장 슬롯 1 시드(아렌 Lv3·리에나 Lv3, 1-1 개방) → 타이틀 → 이어하기 → 슬롯 1 → `1-1` 전투 시작
2. 아군(NPC 니아 자동 지원 → 아렌 차례) `mode==='move'` 대기 → **아렌 `(2,4)`, 이동 가능 타일 중 경로 5스텝 최장 타일 `(7,4)`의 화면 좌표를 마우스 클릭**(실제 `pointerdown/up` → `onTileTap → battle.doMove → onMove → scene.animateMove`)
3. 클릭 직후 매 프레임 `unitSprites.get(uid)`의 **유닛 좌표(`rec.unit.x/y`)** 와 **스프라이트 좌표(`rec.sprite.position.x/z`)** 를 기록하고, 이동 종료 후 전체 스프라이트 정합·스크린샷 확인

### 1.2 재현 결과 (v2.3 — 수정 전)

| 조건 | 유닛 좌표 (이동 후) | 스프라이트 좌표 | 판정 | 근거 |
|---|---|---|---|---|
| **WebGL ON · 1280×720** | `(7,4)` | **(2.5, 4.5) = 출발 타일 `(2,4)`** | **재현** | 트레이스 `unit 7,4 / pos 2.5,4.5` 24초간 변화 없음 · `v24_before_fix_webgl_1280_after.png` |
| **WebGL ON · 412×915 강제 가로** | `(7,4)` | **(2.5, 4.5)** | **재현** | 동일 트레이스 · `v24_before_fix_webgl_phone_after.png` |
| WebGL OFF(Canvas2D) · 1280×720 | `(7,4)` | `mx/my = null` → `(7,4)`에 그림 | 정상 | 2D 폴백은 스텝마다 `unit.x/y` 확정(기존 코드) |

- **v2.3 WebGL 트레이스(요약)**: 클릭 후 스프라이트가 `3.5 → 4.5 → 5.5 → 6.5` 로 이동하다가, 마지막 스텝 직후 **`2.5`(출발 타일)로 스냅백** → 이후 `mode='cmd'`, `unit='7,4'`인데 `pos=[2.5,4.5]` 고정. `scene.children` 1302개(스프라이트 중복 생성 없음).
- **v2.3 WebGL 트레이스(스텝 경로)**: 2스텝째부터 `fromX = unit.x`(아직 출발 타일 `2`)를 읽어 각 스텝이 **출발 타일에서 다시 시작**하는 좌표계로 보간됐다(1스텝 `2.5→3.5`, 2스텝째도 `2.5→4.5` 기준).
- **화면 증상**: 도착 타일 `(7,4)`에는 **황금 검 커서(`setCursor(u, null)` — 유닛 좌표 기준)** 와 **활성 유닛 링(`#fx2d`, 유닛 좌표 기준)** 만 표시되고, 아렌 스프라이트는 출발 타일 `(2,4)`에 그대로 서 있다 → "이동 잔상만 남고 안 움직임".

### 1.3 코드 정적 점검 (제보 의심 지점 전수)

| 점검 항목 | 결과 |
|---|---|
| `WebGLRenderer({alpha:true})` · `scene.background=null` · `setClearColor` · `autoClear` | 기본값 `autoClear=true`, alpha 캔버스의 기본 클리어는 `(0,0,0,0)` → **클리어 누락 아님**(매 프레임 `renderer.render`가 컬러·깊이 클리어). 보강으로 `autoClear=true`·`setClearColor(0x000000,0)`를 **명시** |
| `#glcanvas` / `#fx2d` 크기·`clearRect` | 둘 다 1280×720 · `#fx2d`는 `_fxLoop`에서 매 프레임 `clearRect(0,0,1280,720)`(전투 화면일 때만; 다른 화면에서는 `display:none`) — **누락 없음** |
| 잔상/트레일 배열(`afterimage`·`ghost`·`trail`) | `scene.js`·`fallback2d.js`·`battle_ui.js`에 **해당 코드 없음** |
| 중복 스프라이트 생성 | `syncUnits`가 uid로 재사용(`addUnit`은 `unitSprites.has`면 반환) · 이동 전후 `scene.children` **1302개 동일** |
| `rec.offset`·`rec.unit.x/y`·`onStep` 순서 | **원인** — `scene.js` `animateMove`(v2.3 L811~836)가 매 스텝 `const fromX = unit.x`로 시작하고 tween 안에서 `rec.unit.x = fromX; rec.unit.y = fromY;`로 고정, 루프 뒤 `this._placeUnit(unit.uid)`(L836)가 아직 갱신 전인 `unit.x/y`를 읽음 |
| `battle.js` `doMove` 호출 순서 | **원인** — `await this.hooks.onMove(unit, path, from)`(v2.3 L310) **뒤에** `unit.x = tx; unit.y = ty;`(L317). 이동 직후 `onAfterMove → enterCmdMode`는 `_placeUnit`/`syncUnits`를 호출하지 않음 → 스프라이트가 출발 타일에 영구 고정 |
| `fallback2d.js` `animateMove`(v2.3 L235~246) | `onStep` 인자·호출 없음(2D는 `onMove` 종료 후 `updateMinimap` 1회). 경로·청산(`rec.mx=null`)은 정상 |
| `visibilitychange`·`pagehide` 복귀 | 게임 코드에 전투 정지 처리 없음(rAF 자동 재개). 복귀 후 이동도 v2.4에서 정상(3.4) |
| `animateMove` Promise 예외·`finally` | `tween()`은 resolve만 하므로 실패 경로가 사실상 없으나, **`try/finally`** 로 offset 초기화·확정 좌표 고정을 보강 |

---

## 2. 근본 원인 (파일 · 라인)

### 2.1 `src/js/battle.js` — `doMove(unit, tx, ty, reach)` (v2.3 L303~320)

```js
const from = [unit.x, unit.y];
if (this.hooks.onMove) await this.hooks.onMove(unit, path, from);   // ← 여기서 animateMove가 끝까지 돈다
...
unit.x = tx; unit.y = ty;      // ← 도착 좌표는 애니메이션이 "끝난 뒤"에야 기록
this.moved = true;
if (this.hooks.onAfterMove) await this.hooks.onAfterMove(unit);
```

### 2.2 `src/js/render/scene.js` — `animateMove(unit, path, onStep)` (v2.3 L811~836)

```js
for (let i = 0; i < path.length; i++) {
  const [nx, ny] = path[i];
  const fromX = unit.x, fromY = unit.y;          // ← 스텝마다 "출발 타일"을 다시 읽음(2스텝째부터 경로 되감김)
  ...
  await tween(per * 1000, (t) => {
    ...
    rec.unit.x = fromX; rec.unit.y = fromY;      // ← 애니메이션 동안 유닛 좌표를 출발 타일에 고정
    ...
    rec.sprite.position.set(ux, baseY, uz);      // ← 이동 중 스프라이트는 도착 쪽으로 이동
  }, easeInOut);
  if (onStep) onStep(nx, ny);                    // ← 콜백은 좌표를 갱신하지 않음
  rec.offset.set(0, 0, 0);
}
rec.offset.set(0, 0, 0);
this._placeUnit(unit.uid);                       // ← unit.x/y는 아직 출발 타일 → 스프라이트를 출발 타일로 스냅백
```

이후 `doMove`가 `unit.x/y`를 도착 타일로 바꾸지만, `enterCmdMode`·`onFocus`·`onAfterMove` 어디에도 스프라이트를 다시 배치하는 호출(`_placeUnit`/`syncUnits`)이 없어 **다음 `syncUnits`(대화 복귀·전투 재시작·2D 전환)까지 스프라이트가 출발 타일에 남는다**. 이 동안 커서(`setCursor`)·활성 링(`#fx2d`)·미니맵·HUD는 유닛 좌표(도착 타일) 기준이라, 도착 타일에만 "잔상"(커서·링)이 남은 것처럼 보인다.

### 2.3 `src/js/render/fallback2d.js` — `animateMove(unit, path)` (v2.3 L235~246)
Canvas2D 폴백은 스텝마다 `unit.x = nx; unit.y = ny; rec.mx = null;` 로 좌표를 확정해 **증상이 없었다**. 다만 `onStep` 콜백은 받지 않아 이동 중 미니맵·상태 카드가 갱신되지 않는 차이가 있었다.

### 2.4 `src/js/ui/battle_ui.js` — `onMove` 훅 (v2.3 L210~217)
```js
await this.scene.animateMove(unit, path, () => { this.updateStatusCard(unit); this.updateMinimap(); });
this.updateMinimap();   // 종료 후 미니맵만 갱신, 스프라이트 재배치 없음
```

---

## 3. 수정 내용 (v0.2.4)

| # | 파일 · 위치 | 수정 전 (v2.3) | 수정 후 (v0.2.4) |
|---|---|---|---|
| 1 | `src/js/render/scene.js` `animateMove` (v2.4 L823~862) | 스텝 시작 좌표 = `unit.x/y` 고정 · 루프 뒤 `_placeUnit`만 · `finally` 없음 | 스텝 완료 시 **`unit.x = nx; unit.y = ny; rec.unit.x = nx; rec.unit.y = ny;`** → `rec.offset.set(0,0,0)` → **`this._placeUnit(unit.uid)`** → **`onStep(nx, ny)`**. 루프 전체 `try { … } finally { rec.offset.set(0,0,0); this._placeUnit(unit.uid); }` — 중간에 끊겨도 확정 좌표에 고정 |
| 2 | `src/js/render/scene.js` `refreshUnit(unit)` (v2.4 L798~804) | (없음) | 한 유닛의 `rec.unit = unit`·`offset=0`·`_placeUnit` 즉시 반영 |
| 3 | `src/js/render/scene.js` 생성자 (v2.4 L48~50) | `alpha:true` 기본값 의존 | **`renderer.autoClear = true; renderer.setClearColor(0x000000, 0);`** 명시(투명 캔버스 매 프레임 완전 클리어) |
| 4 | `src/js/render/fallback2d.js` `animateMove(unit, path, onStep)` (v2.4 L242~263) · `refreshUnit`(L229) | `onStep` 미지원 · `try/finally` 없음 | 스텝 확정 후 **`onStep(nx, ny)`** 호출 · `try/finally`로 `rec.mx/my/hop` 청산 · `refreshUnit` 추가 — WebGL과 동일 규약 |
| 5 | `src/js/battle.js` `doMove` (v2.4 L303~327) | `await onMove` 뒤에만 좌표 확정 | `onMove`를 **`try { … } finally { unit.x = tx; unit.y = ty; }`** 로 감싸 연출이 끊겨도 도착 좌표 확정(렌더러가 이미 스텝 확정하므로 방어선) |
| 6 | `src/js/ui/battle_ui.js` `onMove` 훅 (v2.4 L210~225) | `await animateMove` 후 `updateMinimap()` | `try { await animateMove(unit, path, onStep) } finally { if (this.scene.refreshUnit) this.scene.refreshUnit(unit); this.updateMinimap(); }` |
| 7 | 버전 표기 4곳 | `v0.2.3` | `package.json` `0.2.4` · `src/index.html`(data-i18n 포함) · `i18n_data.js` ko/en/ja · `sw.js` `CACHE='vellanor-v0.2.4'` |
| 8 | 문서 | — | `README.md`(머리말·v2.4 변경·산출물) · `docs/PLAYTEST_NOTES.md`(v2.4 절) |

- **변경 파일(소스)**: `src/index.html` · `src/js/battle.js` · `src/js/i18n_data.js` · `src/js/render/fallback2d.js` · `src/js/render/scene.js` · `src/js/ui/battle_ui.js` · `src/sw.js` — **이 7개 외 `src/` 전 파일은 v2.3과 바이트 동일**(대사 124줄·스킬/직업/스테이지 데이터·`i18n.js`·`dialogue.js`·`party.js`·`util.js`·`audio.js`·`ai.js`·`pathfind.js`·`unit.js`·`save.js`·`vendor/three.module.min.js`).

---

## 4. v2.4 검증 결과 (Playwright · 실제 클릭)

### 4.1 매트릭스

| 케이스 | 뷰포트 | WebGL | 배포 | 유닛 좌표(이동 후) | 스프라이트 좌표 | 스텝 확정 `onStep` | 판정 | 콘솔 에러 |
|---|---|---|---|---|---|---|---|---|
| `webgl_1280_standalone` | 1280×720 | ON | 단독 HTML | `[7,4]` | `[7.5, 4.5]` | 5/5 (각 콜백 시점 `unit.x/y` == 목표 타일) | **PASS** | 0 |
| `webgl_412x915_standalone` | 412×915 강제 가로 | ON | 단독 HTML | `[7,4]` | `[7.5, 4.5]` | 5/5 | **PASS** | 0 |
| `webgl_1280_dist` | 1280×720 | ON | dist(HTTP) | `[7,4]` | `[7.5, 4.5]` | 5/5 | **PASS** | 0 |
| `nowebgl_1280_standalone` | 1280×720 | OFF(2D) | 단독 HTML | `[7,4]` | `mx=null`→`[7,4]` | 5/5 | **PASS** | 0 |
| `nowebgl_412x915_standalone` | 412×915 강제 가로 | OFF(2D) | 단독 HTML | `[7,4]` | `mx=null`→`[7,4]` | 5/5 | **PASS** | 0 |
| 버전 표기 ko/en/ja | 1280×720 | OFF | dist(HTTP) | `v0.2.4 · 2단계 플레이 테스트` / `v0.2.4 · Stage 2 Playtest` / `v0.2.4・第2段階プレイテスト` | — | — | **PASS** | 0 |

- **스텝 확정 트레이스(WebGL 1280)**: 클릭 후 `2,4`(시작) → `3,4`@250ms → `4,4`@568ms → `5,4`@589ms → `6,4`@930ms → `7,4`@1021ms, 각 시점 스프라이트 `pos.x = unit.x + 0.5`(순차 전진, 스냅백 없음). 2D 1280: `2,4`→`3,4`→`4,4`→`5,4`→`6,4`→`7,4`(약 133ms/스텝).
- **전체 스프라이트 정합**(이동 후): 모든 유닛·적의 `|sprite.x-(unit.x+0.5)|`, `|sprite.z-(unit.y+0.5)|` ≤ 0.02 → **불일치 0**.

### 4.2 추가 시나리오 (webgl_1280 · nowebgl_1280)

| 시나리오 | WebGL ON 결과 | WebGL OFF 결과 |
|---|---|---|
| **연속 2회 이동** — 아렌 이동 → 대기 → 리에나 차례 이동 클릭(`(1,5)→(5,5)`, 4스텝) | 유닛 `[5,5]` · 스프라이트 `[5.5,5.5]` · `onStep` 4/4 · 불일치 0 → **PASS** | 유닛 `[5,5]` · `mx=null` · `onStep` 4/4 → **PASS** |
| **대화 복귀 경로**(`scene.syncUnits(battle.units)` 직후) 후 이동 | 정상, 불일치 0 | 정상 |
| **`visibilitychange` hidden → visible 복귀 후 이동**(리에나 `(5,5)→(8,6)`, 직접 `battle.doMove`) | 유닛 `[8,6]` · 스프라이트 `[8.5,6.5]` · 불일치 0 → **PASS** | 유닛 `[8,6]` · 불일치 0 → **PASS** |
| **적 페이즈(AI 이동) 포함 2턴 진입** 후 전체 스프라이트 정합 | 턴 2 아군 페이즈 · 불일치 **0** · 에러 0 → **PASS** | 턴 2 · 불일치 0 → **PASS** |

### 4.3 수정 전/후 눈검수 스크린샷 (`qa/screenshots/`)

| 파일 | 내용 |
|---|---|
| `v24_before_fix_webgl_1280_after.png` | **수정 전(v2.3)** 1280×720 WebGL — 아렌은 출발 타일 `(2,4)`에, 도착 타일 `(7,4)`에는 황금 검 커서·링만 |
| `v24_before_fix_webgl_phone_after.png` | **수정 전(v2.3)** 412×915 강제 가로 — 동일 증상(회전 화면) |
| `v24_move_webgl_1280_before.png` → `v24_move_webgl_1280_after.png` | **수정 후(v0.2.4)** 1280×720 WebGL — 이동 전(파란 이동 타일·아렌 `(2,4)`) → 이동 후(아렌 `(7,4)`에 서 있고 커서·링이 그 위) |
| `v24_move_webgl_1280_second.png` | 연속 2회 이동 — 리에나 `(5,5)` 이동 후(아렌 `(7,4)`·리에나 `(5,5)` 모두 도착 타일에 표시) |
| `v24_move_webgl_1280_visibility.png` | `visibilitychange` 복귀 후 이동 — 리에나 `(8,6)` |
| `v24_move_webgl_1280_enemyphase.png` | 적 페이즈 후 턴 2 — 전체 스프라이트 정합 |
| `v24_move_webgl_1280_dist_before.png` / `_dist_after.png` / `_dist_title.png` | dist(HTTP) 빌드 동일 검증 |
| `v24_move_webgl_phone_before.png` / `_after.png` | 412×915 강제 가로 WebGL |
| `v24_move_nowebgl_1280_before.png` / `_after.png` / `_second.png` / `_visibility.png` / `_enemyphase.png` | 2D 폴백 1280×720 |
| `v24_move_nowebgl_phone_before.png` / `_after.png` | 2D 폴백 412×915 |
| `v24_move_*_title.png` | 타이틀 버전 표기 `v0.2.4` |

> SwiftShader 소프트웨어 WebGL이라 3D 프레임이 느려(수 fps) 이동 1스텝이 실시간 130ms보다 길게 잡히지만, **좌표·스텝 확정 순서·최종 배치는 동일**하며 프레임 간격은 판정에 영향 없음.

---

## 5. 《룬하르트》 v2.2 간이 점검 (우선순위 낮춤 지시에 따른 최소 확인)

| 항목 | 결과 |
|---|---|
| 대시 고스트 구현(정적) | `src/js/game/combat.js` `dashT`(0.16s) 동안 `rig.playGhosts(dt, dashT)`가 **최대 3개** 생성. `src/js/render/sprites.js`·`src/js/render2d/rig2d.js`의 `updateGhosts(dt)`가 매 프레임 `g.t += dt` → **`life 0.30s` 경과 시 `scene.remove`+`dispose`(WebGL)·배열 제거(2D)**, 6개 초과 시 오래된 것 제거, `rig.dispose()`에서 잔여 고스트 정리. **영구 잔존 경로 없음** |
| 실측(WebGL ON, 1280×720, 1-1 전투 → 대시 `KeyK`) | 대시 진입 시 고스트 생성(샘플 최대 2, 로직 상한 3) → **잔존 구간 1,487~1,998ms 뒤 `rig.ghosts = 0`**(`dt = Math.min(dt, 0.05)` 클램프 때문에 소프트웨어 3D의 느린 프레임에서 실시간으로 ~0.5~1초 걸려 소멸, 게임 시간 0.3초) · 대시 종료 후 `state=idle` · 에러 0 |
| 실측(WebGL OFF, 2D) | 고스트 3 → 1 → 0 (40~414ms 구간 뒤 434ms에 0) · 에러 0 |
| 결론 | **《룬하르트》 v2.2는 잔상 버그 없음(정상) — 수정 없음** (근거: `runehart-v2/qa/v22_dash_ghost_check.json` · `runehart-v2/qa/screenshots/v22_dash_ghost_*`) |

---

## 6. 산출물

| 파일 | 내용 |
|---|---|
| `vellanor-v24-core.zip` | v2.4 반영 소스·dist·문서·QA(MP3 제외, `vellanor-v2/` 트리 — `vellanor-v22-audio.zip` 그대로 호환, ≤10MB) |
| `vellanor-v24-ghost-fix.patch` | v2.3 → v2.4 변경 unified diff (`vellanor-v2/` 트리 루트에서 `git apply -p1 vellanor-v24-ghost-fix.patch` 검증) |
| `vellanor-v24-SHA256SUMS.txt` | 산출물 SHA-256 |
| `vellanor-v2/vellanor-playtest-standalone.html` | v0.2.4 단독 HTML **9,594,032 bytes** (≤10MB, BGM 5곡 base64 인라인) |
| `vellanor-v2/qa/v24_ghost_bug_report.md` | 이 리포트 |
| `vellanor-v2/qa/v24_results.json` | 검증 원자료(케이스별 트레이스·스프라이트 정합·에러) |
| `vellanor-v2/qa/screenshots/v24_*` | 수정 전/후 스크린샷 23장 |

### 빌드·재현
```
python3 tools/build.py        # src/data → data_bundle, esbuild 번들 → dist/, 단독 HTML
python3 -m http.server 5173 --directory dist   # dist(HTTP) 실행
```

### 한계
- 실기기 Android WebView/APK의 GPU 합성·터치 지연은 이 환경에서 직접 확인하지 못했고, **WebGL ON은 SwiftShader(소프트웨어) Chromium**으로 검증했다. 다만 이번 버그는 GPU·클리어 문제가 아니라 **좌표 갱신 순서(로직)** 가 원인이므로 렌더러 종류와 무관하게 동일하게 재현·수정·검증된다.
- `visibilitychange`는 이벤트를 합성해 복귀 흐름을 재현했다(실제 탭 숨김 동안의 rAF 정지는 헤드리스에서 동일하게 재현되지 않음).
- 대화 UI를 실제로 끝까지 클릭하는 복귀 경로 대신, 복귀 시 호출되는 `scene.syncUnits(battle.units)`를 직접 호출해 동일 경로를 검증했다.
