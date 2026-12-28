# 《벨라노어 연대기 (VELLANOR)》 v2.3 한국어 대사·텍스트 검수 리포트

- 일시: 2026-12-29 · 빌드: `v0.2.3` (v2.2 → v2.3 한국어 대사·텍스트 전수 검수)
- 원 요청: `"대사 검수 한번 하라그래 부자연스러운 맥락이나 오탈자 띄어쓰기등 문법에 맞지않는 텍스트도"`
- 대상: `src/` 전수 (대사 `src/data/dialogues.json` 9씬 124줄 · 데이터 9파일 `balance/terrain/skills/classes/items/enemies/chapters/stages/dialogues` · JS 18파일 · `index.html`) + `i18n_data.js` en/ja 445키
- 기준 소스: `backup-v22`(v0.2.2 스냅샷) 대비 — 패치 `vellanor-v23-text.patch` (unified diff, `a/`·`b/` 접두, `-p1`)
- 원자료: `qa/v23_results.json` · 스크린샷: `qa/screenshots/v23_nowebgl_title_1280x720.png`, `qa/screenshots/v23_nowebgl_dialogue_1280x720.png` (+ `v23_nowebgl_battle_1-1_1280x720.png`, `v23_nowebgl_dialogue_name_ria_1280x720.png`)

## 1. 최종 결론

| 항목 | 결과 |
|---|---|
| 한국어 텍스트 수정 | **41건** (대화·서사 13 · 스킬 12 · 직업 2 · 적 1 · 스테이지 2 · UI 문구·조사 5 · 버전 표기 4 · 문서 2) |
| 주인공 이름 조사 자동 선택 | **PASS** — `아렌`→"아렌**은**"(받침 有) · `리아`→"리아**는**"(받침 無), 직업명 `명궁`→"명궁**으로**", 장비 `단궁`→"단궁**을**" |
| EN/JA 445키 동기화 | **9키** 키·값 갱신 (445키 유지, 누락 0) |
| 빌드 (`tools/build.py`) | **PASS** — `dist/` + `vellanor-playtest-standalone.html` **9,593,582 bytes** (≤9.6MB) |
| Playwright (dist HTTP · 단독 HTML file://, WebGL OFF) | **콘솔 에러 0 · pageerror 0** / 타이틀 `v0.2.3`(ko/en/ja) / 대표 대화(나레이션 이름표 숨김) / 전투 2D 폴백 |
| 대화 상자 넘침·잘림·겹침 | **0건** — 9씬 × 4조건(작게 28.08px·보통 36px·크게 42.72px·크게+8자 이름) **496페이지** 실측 (`maxOverflowY 0`, `maxOverflowX 0`) |
| `v0.2.2` 잔존 (src·dist·단독 HTML, 문서 이력 제외) | **0건** |
| 금지어(개인정보·내부 경로) grep | **0건** |
| v2.2 오디오·기능 유지 | **PASS** — MP3 5곡·`audio.js`·`scene.js`·`fallback2d.js`·`bridge.js`·`ai.js`·`pathfind.js` **해시 v2.2와 동일**, 크로스페이드 실측 유지 |

## 2. 카테고리별 수정 건수

| 카테고리 | 건수 | 내용 |
|---|---|---|
| 대화·서사 | 13 | 대화 9씬 124줄 — 맥락·중복 대사·말줄임표·호칭·용어·조사 |
| 스킬 설명 | 12 | 스킬 47종 중 설명 12건 — 치유 수식·문장부호·속성명 |
| 직업 설명 | 2 | 2차 직업 10종 중 설명 2건 — 은어·조사 |
| 적 데이터 | 1 | 적 10종 중 무기명 1건 — 오탈자 |
| 스테이지 튜토리얼 | 2 | 4스테이지 중 튜토리얼 2건 — 문장 호응 |
| UI 문구·조사 | 5 | i18n 키·호출부 5건 — 조사 자동 선택 3 + 띄어쓰기/공백 2 |
| 버전 표기 | 4 | v0.2.3 — package.json·index.html·i18n(ko/en/ja)·sw.js |
| 문서 | 2 | README·PLAYTEST_NOTES |
| **합계** | **41** | |

### EN/JA 번역 사전 동기화 (i18n_data.js · 445키 유지)

한국어 원문이 바뀐 키 9개를 ko·en·ja 세 사전에서 **같은 키로 나란히 교체**했습니다(값은 의미 변화 없음, 버전 표기 3개 언어 값만 갱신). 스킬 설명 12건은 현재 UI에 렌더되지 않는 데이터(번역 사전 미등록)라 사전 수정 없음.

| # | 키(ko) | en | ja |
|---|---|---|---|
| 1 | v0.2.3 · 2단계 플레이 테스트 | v0.2.3 · Stage 2 Playtest | v0.2.3・第2段階プレイテスト |
| 2 | {cls}으로/로 전직 완료 · 이동력 +1 적용 | Class changed to {cls} · Move +1 applied | {cls} に転職完了・移動力 +1 適用 |
| 3 | {name} → {cls}으로/로 전직! 이동력 +1 | {name} → {cls}! Move +1 | {name} → {cls} に転職！移動力 +1 |
| 4 | {name}을/를 벗습니다. | Removes {name}. | {name} を外します。 |
| 5 | 지형 보너스 {v}% 방어 | Terrain bonus {v}% DEF | 地形ボーナス {v}% 防御 |
| 6 | 어둠을 마시는 흡혈형 전사. HP +8%, … | A vampiric bruiser who drinks the dark. HP +8%, … | 闇を飲む吸血系タンク。HP +8%、… |
| 7 | 광역 치유의 대사제. … 반경 1칸의 아군을 모두 치유합니다. | A high priest of area healing. … Heals all allies within 1 tile. | 範囲回復の大司祭。… 半径1マスの味方をすべて回復します。 |
| 8 | 시냇물은 이동 비용 2를 소모합니다. 부교(다리)로 건너면 이동 비용이 1만 듭니다. … | Streams cost 2 to enter. Cross the plank bridge to pay only 1. … | 小川は移動コスト 2 を消費します。仮橋を渡れば 1 で済みます。… |
| 9 | 보스 카르논은 HP가 50% 이하로 떨어지면 잿빛 포효로 강화되어 … | Below 50% HP, Boss Karnon strengthens with Ashen Roar … | ボス・カルノンは HP 50% 以下で灰の咆哮により強化され、… |

## 3. 조사 자동 선택 (주인공 이름·직업명 치환 문법)

- `src/js/util.js`: `hasBatchim(word)` — 한글 음절 종성(받침) 유무, 낱자 자음/모음, 영문 이름 끝자음으로 판정. `pickJosa(word, pair)` — `pair`"받침 있을 때/없을 때"에서 맞는 조사 선택(`은/는`, `이/가`, `을/를`, `과/와`, `아/야`, `으로/로`).
- `src/js/i18n.js` `t(key, vars)`: 템플릿의 `{key}은/는` 꼴을 만나면 값의 받침으로 조사를 골라 치환(EN/JA 템플릿에는 해당 표기가 없어 영향 없음).
- `src/js/ui/dialogue.js` `lineText()`: `{PLAYER}은/는` 등 조사 표기를 이름 받침으로 치환하고 기존 `{PLAYER}` 치환 유지.
- 실측: `아렌` → `아렌은`(prologue_pre L02) · `리아` → `리아는` · `명궁` → `니아 → 명궁으로 전직! 이동력 +1` / `명궁으로 전직 완료 · 이동력 +1 적용` · `단궁` → `단궁을 벗습니다.` · `성기사` → `성기사로 전직`
- 주인공 이름이 문장 속에서 조사와 만나는 곳은 전수 조사 결과 `prologue_pre L02` 1곳(나머지는 호격 `{PLAYER}!`/`{PLAYER},`/`{PLAYER}.` 또는 화자명)이었고, UI 템플릿은 `{cls}로` 2곳 · `{name}을(를)` 1곳이었습니다 — 모두 조사 자동 선택으로 교체.

## 4. 전 항목 수정표 (파일 · 라인/키 · 수정 전 → 수정 후 · 사유)

### 4.1 대화·서사 (13건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/data/dialogues.json` | prologue_pre L02 · L6 | 견습 기사 {PLAYER}는 오늘의 기사 시험을 앞두고 | 견습 기사 {PLAYER}은/는 오늘의 기사 시험을 앞두고 | 주인공 이름 받침에 따라 조사가 틀어짐(아렌→"아렌는"✗). `{PLAYER}은/는` 자동 조사 표기로 교체 |
| 2 | `src/data/dialogues.json` | prologue_pre L15 · L19 | 축제 하객들이 아직 언덕에 많은데. | 축제 하객들이 아직 언덕에 많이 있는데. | "하객들이 언덕에 많다" 구어 축약이 어색 → "많이 있는데"로 자연스럽게 |
| 3 | `src/data/dialogues.json` | prologue_pre L18 · L22 | 성직자로서 다친 사람은 제가 지킬게요. | 성직자로서 다친 사람은 제가 돌볼게요. | 성직자의 "다친 사람을 돌보다"가 더 자연스러운 결합(지키다·돌보다 혼용) |
| 4 | `src/data/dialogues.json` | prologue_post L08 · L40 | 그건 옛날이야기 속 이야기 아닌가요? | 그건 그저 옛날이야기 아닌가요? | "이야기 속 이야기" 중복 표현 → 간결하게 정리 |
| 5 | `src/data/dialogues.json` | ch1_1_pre L04 · L57 | 올라가면 이동력이 더 드니까 주의하고요. | 올라가면 이동 비용이 더 드니까 주의하고요. | 전투 용어 일관성 — 이동력(스탯)·이동 비용(타일 소모) 혼용 정리(지형 설명·튜토리얼 용어와 일치) |
| 6 | `src/data/dialogues.json` | ch1_1_pre L06 · L59 | ……저쪽, 마을 쪽으로 가는 길을 막고 있어. | ……조용히 해. 저쪽에 정찰대가 있어. | 바로 다음 니아 대사(L08) "마을 쪽으로 가는 길을 막고 있어"와 문장이 그대로 중복 → 첫 반응으로 교체 |
| 7 | `src/data/dialogues.json` | ch1_1_post L02 · L74 | …너희, 꽤 싸우는데? 나도 같이 갈래. | ……너희, 꽤 싸우는데? 나도 같이 갈래. | 말줄임표 표기 통일(본문 전반 `……` 2자 사용) |
| 8 | `src/data/dialogues.json` | ch1_1_post L11 · L83 | 가까운 지름길이 있어. 속삭이는 숲길이라고, 나만 믿어. | 가까운 지름길이 있어. 속삭이는 숲길이라고, 따라와. | 다음 씬(ch1_2_pre L02) 니아 "이 숲길은 내가 제일 잘 알아. 나만 믿어."와 "나만 믿어" 중복 → 1-2_pre 원문(설계 대본) 유지 |
| 9 | `src/data/dialogues.json` | ch1_2_post L06 · L116 | 그런데…… 니아, 발밑을 봐요. | 그런데…… 니아, 위를 봐요. | 다음 지문 "나뭇가지 위에 … 내려앉은 인영"과 모순("발밑"→"위") |
| 10 | `src/data/dialogues.json` | ch1_3_pre L13 · L145 | …부탁한다. 저들이 성소에 닿기 전에. | ……부탁한다. 저들이 성소에 닿기 전에. | 말줄임표 표기 통일 |
| 11 | `src/data/dialogues.json` | ch1_3_mid L06 · L158 | …어디서 봤다 했더니, 소문의 아카데미 수석이었어? | ……어쩐지 어디서 봤다 했더니, 소문의 아카데미 수석이었어? | 말줄임표 통일 + "어쩐지 ~했더니" 관용 구문 보완 |
| 12 | `src/data/dialogues.json` | ch1_3_post L02 · L169 | ……공작…… 님의…… 뜻대로…… | ……공작님…… 뜻대로…… | "공작님"은 한 단어(호칭 접미사) — 말줄임표가 단어 안을 가르던 부분 교정 |
| 13 | `src/data/dialogues.json` | ch1_3_post L07 · L174 | 루멘하트 대성당에 이 인장을 가져가야 한다. | 루멘하트 대성당으로 이 인장을 가져가야 한다. | 같은 아이템 설명("왕도 루멘하트의 대성당으로 가져가야 한다")과 방향 조사 통일 |

### 4.2 스킬 설명 (12건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/data/skills.json` | skills.shield_bash.desc · L3 | 공격력 80% 피해, 2턴 동안 대상 약화(공격 −20%). | 공격력 80% 피해. 2턴 동안 대상 약화(공격 −20%). | 설명 문장부호 통일(피해 서술 뒤 마침표) |
| 2 | `src/data/skills.json` | skills.heal_prayer.desc · L8 | 아군 1명의 HP를 30 + 공격력 60%만큼 회복. | 아군 1명의 HP를 30 + 공격력의 60%만큼 회복. | 수식 명사구 조사 보완("공격력의 60%") |
| 3 | `src/data/skills.json` | skills.healing_wave.desc · L17 | 아군 1명의 HP를 35 + 공격력 55%만큼 회복. | 아군 1명의 HP를 35 + 공격력의 55%만큼 회복. | 수식 명사구 조사 보완 |
| 4 | `src/data/skills.json` | skills.drain_slash.desc · L30 | 공격력 130% 어둠 피해, 가한 피해의 35%를 회복. | 공격력 130% 어둠 피해. 가한 피해의 35%를 회복. | 설명 문장부호 통일 |
| 5 | `src/data/skills.json` | skills.water_blessing.desc · L32 | 반경 1칸의 아군 모두 HP를 25 + 공격력 45% 회복. | 반경 1칸의 아군 모두의 HP를 25 + 공격력의 45%만큼 회복. | 치유 스킬 4종 표현 통일("모두의 HP", "공격력의 n%만큼 회복") |
| 6 | `src/data/skills.json` | skills.mass_heal.desc · L33 | 반경 1칸의 아군 모두 HP를 28 + 공격력 50% 회복. | 반경 1칸의 아군 모두의 HP를 28 + 공격력의 50%만큼 회복. | 치유 스킬 4종 표현 통일 |
| 7 | `src/data/skills.json` | skills.rune_mark.desc · L34 | 공격력 90% 빛 피해, 2턴 동안 대상 방어 −20%. | 공격력 90% 빛 피해. 2턴 동안 대상 방어 −20%. | 설명 문장부호 통일 |
| 8 | `src/data/skills.json` | skills.club_smash.desc · L40 | 몽둥이로 내려쳐 공격력 100% 대지 피해. | 몽둥이로 내려쳐 공격력 100% 땅 피해. | 속성 명칭 일관성 — UI 속성명 "땅"(ELEMENTS.earth.name·스테이지 속성 "불 · 물 · 바람 · 땅")과 통일 |
| 9 | `src/data/skills.json` | skills.spear_thrust.desc · L41 | 사거리 1~2의 찌르기, 공격력 100% 피해. | 사거리 1~2의 찌르기. 공격력 100% 피해. | 설명 문장부호 통일 |
| 10 | `src/data/skills.json` | skills.cult_arrow.desc · L42 | 어둠이 깃든 화살, 공격력 100% 어둠 피해. | 어둠이 깃든 화살. 공격력 100% 어둠 피해. | 설명 문장부호 통일 |
| 11 | `src/data/skills.json` | skills.dark_heal.desc · L48 | 아군 1명의 HP를 30 + 공격력 50%만큼 회복. | 아군 1명의 HP를 30 + 공격력의 50%만큼 회복. | 수식 명사구 조사 보완 |
| 12 | `src/data/skills.json` | skills.ember_slash.desc · L52 | 잿불을 두른 일격, 공격력 130% 불 피해. | 잿불을 두른 일격. 공격력 130% 불 피해. | 설명 문장부호 통일 |

### 4.3 직업 설명 (2건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/data/classes.json` | classes.advanced.dark_knight.desc · L410 | 어둠을 마시는 흡혈 딜탱. | 어둠을 마시는 흡혈형 전사. | 게임 은어 "딜탱" → 일반 서술 "흡혈형 전사"(EN/JA 번역 의미 유지) |
| 2 | `src/data/classes.json` | classes.advanced.high_priest.desc · L436 | 반경 1칸 아군을 모두 치유합니다. | 반경 1칸의 아군을 모두 치유합니다. | 조사 누락("반경 1칸의 아군") 보완 |

### 4.4 적 데이터 (1건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/data/enemies.json` | enemies.bandit_boss.weapon.name · L40 | 대부등 도끼 | 대형 도끼 | 비단어 "대부등" 오탈자 정리(무기명은 화면 미표시 데이터) |

### 4.5 스테이지 튜토리얼 (2건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/data/stages.json` | stages.1-2.tutorial · L413 | 부교(다리)를 건너면 1만 듭니다. | 부교(다리)로 건너면 이동 비용이 1만 듭니다. | 주어·서술 보완("이동 비용이 1만 듭니다") |
| 2 | `src/data/stages.json` | stages.1-3.tutorial · L631 | 보스 카르논은 HP 50% 이하에서 잿빛 포효로 강화되고 불길 휘몰이를 씁니다. | 보스 카르논은 HP가 50% 이하로 떨어지면 잿빛 포효로 강화되어 불길 휘몰이를 씁니다. | 조사·호응 보완("HP가 … 떨어지면 … 강화되어") |

### 4.6 UI 문구·조사 (5건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `src/js/i18n_data.js` | key: {cls}으로/로 전직 완료 · 이동력 +1 적용 · L17 | {cls}로 전직 완료 · 이동력 +1 적용 | {cls}으로/로 전직 완료 · 이동력 +1 적용 | "명궁" 등 받침 있는 직업명에서 "명궁로"✗ → 받침 자동 선택(명궁으로/성기사로). 호출부 party.js 동일 키 |
| 2 | `src/js/i18n_data.js` | key: {name} → {cls}으로/로 전직! 이동력 +1 · L24 | {name} → {cls}로 전직! 이동력 +1 | {name} → {cls}으로/로 전직! 이동력 +1 | 동일 — 직업명 조사 자동 선택(호출부 party.js 토스트) |
| 3 | `src/js/i18n_data.js` | key: {name}을/를 벗습니다. · L27 | {name}을(를) 벗습니다. | {name}을/를 벗습니다. | 장비명 받침에 맞춰 자동 선택(단궁→"단궁을", 참나무 지팡이→"지팡이를"). 호출부 party.js 동일 키 |
| 4 | `src/js/i18n_data.js` | key: 지형 보너스 {v}% 방어 · L183 | 지형보너스 {v}% 방어 | 지형 보너스 {v}% 방어 | 띄어쓰기 보완("지형 보너스"). 호출부 battle_ui.js 동일 키 |
| 5 | `src/js/ui/party.js` | 전직 확인 모달 조건 문구 · L280 | …전직의 서 1개(보유 {n}개) — … | …전직의 서 1개 (보유 {n}개) — … | 괄호 앞 공백 누락(한국어 문장부호 관례) 보완 — 코드 문자열 템플릿 |

### 4.7 버전 표기 (4건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `package.json` | version · L3 | 0.2.2 | 0.2.3 | 버전 표기 v0.2.3 + description을 v2.3 검수 빌드로 갱신 |
| 2 | `src/index.html` | #title-version (data-i18n + 본문) · L40 | v0.2.2 · 2단계 플레이 테스트 | v0.2.3 · 2단계 플레이 테스트 | 타이틀 버전 표기 v0.2.3(2곳: data-i18n 속성·본문) |
| 3 | `src/js/i18n_data.js` | key: v0.2.3 · 2단계 플레이 테스트 (en/ja 값 포함) · L16 | v0.2.2 · 2단계 플레이 테스트 / Stage 2 Playtest / 第2段階プレイテスト | v0.2.3 · 2단계 플레이 테스트 / v0.2.3 · Stage 2 Playtest / v0.2.3・第2段階プレイテスト | 3개 국어 버전 표기 동기화 |
| 4 | `src/sw.js` | CACHE 상수 · L2 | vellanor-v0.2.2 | vellanor-v0.2.3 | Service Worker 캐시 이름 갱신(v2.2 캐시 교체) |

### 4.8 문서 (2건)

| # | 파일 | 라인 / 키 | 수정 전 | 수정 후 | 사유 |
|---|---|---|---|---|---|
| 1 | `README.md` | 머리말·변경 요약·줄 수·폴더 구조·배포 산출물 · L1 | v0.2.2 · 대화 125줄… | v0.2.3 · v2.3 검수 요약 추가 · 대화 124줄 · v2.3 산출물 안내 | 버전 헤더 갱신, v2.3 변경 요약·산출물 추가, 실제 데이터와 다른 대화 줄 수(125→124) 정정 |
| 2 | `docs/PLAYTEST_NOTES.md` | 문서 끝 v2.3 절 추가 · L108 | (없음) | v2.3 한국어 대사·텍스트 검수 메모 4항 | 구현 메모·검수 기록 보존 |

## 5. 검증 실행 결과 (`qa/v23_results.json`)

- 도구: Playwright(headless Chromium) · WebGL 완전 차단(`--disable-webgl --disable-webgl2 --disable-gpu` + `getContext("webgl*") → null`) · `dist/`는 `http://127.0.0.1:5173`, 단독 HTML은 `file://`.

### 5.1 빌드·정적 검사

| 항목 | 값 | 판정 |
|---|---|---|
| `dist/js/game.js` | 885,774 bytes | 생성 OK (esbuild 0.24) |
| `dist/index.html` / `dist/sw.js` | v0.2.3 / `vellanor-v0.2.3` | PASS |
| `vellanor-playtest-standalone.html` | **9,593,582 bytes** (9.6MB 이하) · `data:audio/mpeg;base64` 5개 | PASS |
| `src/js/data_bundle.js` | 9파일 재생성 (54KB) — 패치에도 포함 | PASS |
| `v0.2.2` 잔존 (src·dist·standalone, data URI 제외) | **0건** | PASS |
| 금지어(가족 실명·핸들·전화번호·저장소 계정/내부 경로) grep | **0건** | PASS |
| 오디오 5곡 (src·dist) | v2.2와 SHA-256 동일 · 합계 3.51MiB | PASS |
| 코드 해시 동일 | `audio.js` · `scene.js` · `fallback2d.js` · `bridge.js` · `ai.js` · `pathfind.js` (기능·오디오 코드 무변경) | PASS |

### 5.2 단독 HTML(`file://`) · dist(HTTP) 스모크 (WebGL OFF)

| 확인 | 단독 HTML | dist HTTP |
|---|---|---|
| 타이틀 버전 표기 | `v0.2.3 · 2단계 플레이 테스트` | `v0.2.3 · 2단계 플레이 테스트` |
| 콘솔 에러 / pageerror | **0** | **0** |
| 대표 대화 `prologue_pre` L01(나레이션) | `#dlg-name.hidden=true`, `#dlg-name=""`, `#dlg-box.narration` | 동일 |
| 대화 L02 이름 치환 | 이름 `아렌` → "견습 기사 **아렌은** 오늘의 기사 시험을…" | 동일 |
| 이름 `리아` | "견습 기사 **리아는** 오늘의 기사 시험을…" · 화자 라벨 `리아` | 동일 |
| 화자 라벨(주인공 발화) | `아렌` 표시(L03) | 동일 |
| 전투 1-1 (WebGL OFF) | `screen=battle`, `using2D=true`, `stage=1-1`, 캔버스 2D 컨텍스트 | 동일 |
| 타이틀 버전 3개 국어 | ko `v0.2.3`, en `v0.2.3 · Stage 2 Playtest`, ja `v0.2.3・第2段階プレイテスト` | — |

### 5.3 대화 상자 레이아웃 전수 (9씬 124줄 × 4조건 = 496페이지)

| 조건 | 글자 크기(CSS px) | 페이지 | maxOverflowY | maxOverflowX | 텍스트 상자 밖 | 상자 스테이지 밖 | 이름표↔본문 겹침 | 오류 |
|---|---|---|---|---|---|---|---|---|
| small(작게) | 28.08 | 124 | 0 | 0 | 0 | 0 | 0 | 0 |
| normal(보통 1.5×) | 36.00 | 124 | 0 | 0 | 0 | 0 | 0 | 0 |
| large(크게 1.78×) | 42.72 | 124 | 0 | 0 | 0 | 0 | 0 | 0 |
| large+이름 8자(가나다라마바사아) | 42.72 | 124 | 0 | 0 | 0 | 0 | 0 | 0 |

- 각 페이지에서 `#dlg-text`의 `scrollHeight−clientHeight`, `scrollWidth−clientWidth`, 텍스트 Range 사각형의 `#dlg-box` 이탈 여부, `#dlg-box`의 `#stage` 이탈 여부, `#dlg-name`↔`#dlg-text` 교차 면적을 측정 → **전 항목 0**. 모든 대사가 1페이지(분할 0)로 표시됨.

### 5.4 조사 자동 선택 UI 실측

| 항목 | 측정값 |
|---|---|
| 장비 해제 행(니아·단궁) | `단궁을 벗습니다.` |
| 전직 토스트(니아→명궁) | `니아 → 명궁으로 전직! 이동력 +1` |
| 전직 트리 안내 | `명궁으로 전직 완료 · 이동력 +1 적용` |
| 지형 상태카드(전투 HUD) | `지형 보너스 +0% 방어 · 도보 · 이동 5` (스크린샷 `v23_nowebgl_battle_1-1_1280x720.png`) |

### 5.5 v2.2 오디오·기능 유지 실측

- 단독 HTML: `title` 재생(현재 트랙 `title`, `paused=false`, `loop=true`, 볼륨 0.63) → `journey` 전환 180ms 시점 **두 트랙 동시 재생**(크로스페이드) → 1200ms 시점 `title.paused=true`, `journey.volume≈0.63` — v2.2와 동일 동작.
- `dist/sw.js` 캐시 `vellanor-v0.2.3`, `src/sw.js` 동일.
- 변경 파일 목록에 `audio.js`·`scene.js`·`fallback2d.js`·`bridge.js`·`ai.js`·`pathfind.js`·`battle.js`·`main.js`·`unit.js`·`save.js`·`worldmap.js`·`settings.js`·`modal.js` 없음(해시 비교로 확인) → 기능·오디오·레이아웃 코드 무변경.

## 6. 산출물 (`downloads/` 기준)

| 산출물 | 설명 |
|---|---|
| `vellanor-v23-text.patch` | v2.2 → v2.3 변경 unified diff (17파일: `README.md`, `docs/PLAYTEST_NOTES.md`, `package.json`, `src/data/*.json` 5개, `src/index.html`, `src/sw.js`, `src/js/util.js`, `i18n.js`, `i18n_data.js`, `ui/dialogue.js`, `ui/party.js`, `ui/battle_ui.js`, `data_bundle.js`). v2.2 소스 트리 루트에서 `patch -p1 < vellanor-v23-text.patch` (동일 형식 `git apply -p1`로 적용·일치 검증 완료). `dist/`·단독 HTML은 재빌드 산출물이라 제외 — **202,238 bytes** |
| `vellanor-v23-core.zip` | v2.3 반영 소스·dist(MP3 제외)·문서·QA — `vellanor-v2/` 트리, **`vellanor-v22-audio.zip` 그대로 호환** (MP3 5곡은 audio.zip이 공급) — **약 6.11 MB · 258 entries · testzip OK** |
| `vellanor-v2/vellanor-playtest-standalone.html` | 재빌드 단독 실행 HTML(v0.2.3, 오디오 5곡 인라인) — **9,593,582 bytes** |
| `vellanor-v23-SHA256SUMS.txt` | 패치·core ZIP·단독 HTML SHA-256 |
| `vellanor-v2/qa/v23_korean_proofread_report.md` | 본 리포트 |
| `vellanor-v2/qa/v23_results.json` | 검증 원자료(스모크·3개 국어·조사 UI·오디오 유지·대화 496페이지·정적 검사) |
| `vellanor-v2/qa/screenshots/v23_nowebgl_title_1280x720.png` | 눈검수 — 타이틀 `v0.2.3` (WebGL OFF) |
| `vellanor-v2/qa/screenshots/v23_nowebgl_dialogue_1280x720.png` | 눈검수 — 대표 대화(나레이션, 이름표 숨김) |
| `vellanor-v2/qa/screenshots/v23_nowebgl_battle_1-1_1280x720.png` | 추가 — 전투 1-1 2D 폴백·지형 보너스 문구 |
| `vellanor-v2/qa/screenshots/v23_nowebgl_dialogue_name_ria_1280x720.png` | 추가 — 이름 `리아` 화자 라벨 치환 |

## 7. 미검증 · 한계 · 메모

- 실기기 Android APK 빌드·설치는 이 환경에 Android SDK/Gradle이 없어 미검증(v2.2와 동일 한계 — 코드 변경 없음).
- 스킬 설명 12건은 현재 UI에 직접 표시되지 않는 데이터(`desc`)지만 향후 표시·번역 대비해 교정했습니다(i18n 사전 미등록 상태 유지).
- 적 무기명 `대부등 도끼 → 대형 도끼`도 화면 미표시 데이터(오탈자 정리).
- 대화 줄 수 실측 124줄 — `README.md`·문서의 "125줄" 표기를 124줄로 정정(라인 추가·삭제 없음, 9씬 구성 유지).
- 문서 이력(`README.md` v2.2 설명·`docs/PLAYTEST_NOTES.md` v2.1/v2.2 절·`qa/v22_*.json`·`qa/ui_overlap_report.md`)에는 v2.2 기록이 의도적으로 남아 있습니다(빌드 산출물 src/dist/standalone에는 0건).
- EN/JA 번역 문장 자체의 의미 변경은 없으며, 한국어 키 교체에 따른 키·버전 값만 동기화했습니다.
