#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v0.3.1 밸런스 감사 패치(P0·P1) 데이터 생성 스크립트.

재실행 가능(멱등). 대상: balance.json · enemies.json · skills.json · items.json · stages.json
근거: memory/clones/2a363451-ohseogjin1/pickle/2026-12-30-1059/received/0-vellanor-balance-audit-2026-12-30.md
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'src' / 'data'


def load(name):
    return json.loads((DATA / f'{name}.json').read_text(encoding='utf-8'))


def save(name, obj, compact=False):
    if compact:
        (DATA / f'{name}.json').write_text(json.dumps(obj, ensure_ascii=False), encoding='utf-8')
    else:
        (DATA / f'{name}.json').write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'[data] {name}.json written')


# ---------------------------------------------------------------- balance.json
B = load('balance')
B['version'] = '0.3.1'
E = B['exp']
E['killLvOffset'] = 4      # P0-1: max(0, 적Lv - 4)
E['killLvDiv'] = 11        # P0-1: / 11
E['benchShare'] = 0.5      # P0-1: 비출격 50% (30% → 50%)
E['koShare'] = 0.5
E['benchBasis'] = 'stageTotal'  # 격파 + 클리어 총 EXP 기준
E['koBasis'] = 'stageTotal'
E['bossPhaseExp'] = True        # P0-1 보완: 다페이즈 보스는 페이즈 수만큼 격파 EXP (H5 4페이즈)
B['waitDefend'] = 0.15          # P0-5: 대기 방어 0.1 → 0.15 (+ flank 무효는 battle.js)
B['ngPlusKeepScale'] = {        # P1-2: NG+ keep 모드 챕터 배율 (reset 은 ngPlusScale ×1.15/×1.10 유지)
    'chapters': {
        '1': {'hp': 2.2, 'atk': 2.2},
        '2': {'hp': 1.9, 'atk': 1.9},
        '3': {'hp': 1.6, 'atk': 1.6},
        '4': {'hp': 1.3, 'atk': 1.3},
    }
}
H5 = B['h5']
H5['corruptThreshold'] = 5   # P0-4: 잠식 4기 → 5기
H5['eclipseTurns'] = 5       # P0-4: 총식 예고 3턴 → 5턴
H5['eclipseDmgPct'] = 0.3    # P0-4: 50% → 30%
H5['eclipseOnce'] = True     # P0-4: 전투당 1회
H5.pop('unprotectedDefDown', None)
H5['unprotectedDmgUp'] = 0.3  # P0-4: 무방비 = 받는 피해 +30%
H5['p4Require'] = 'purifiedOr5'  # P0-4: 정화(잠식 0기) 또는 5/7기 봉인
save('balance', B)

# ---------------------------------------------------------------- enemies.json
EN = load('enemies')


def exp_of(lv, kind, phases=1):
    mult = {'normal': 1, 'mid': 2, 'boss': 3}.get(kind, 1)
    base = round((10 + 4 * lv) * mult * (1 + max(0, lv - 4) / 11))
    return base * (phases if kind == 'boss' else 1)


# P1-1: 1-2 두목 / 1-3 카르논 HP 정상화
EN['bandit_boss']['hp'] = 110
EN['karnon']['hp'] = 260

# P1-1: 1-3 전용 강화 잡몹 (기존 1~3장 다른 스테이지의 Lv1 궁병·Lv3 주술사와 분리)
EN['mask_archer_vet'] = {
    'id': 'mask_archer_vet', 'name': '가면 정예 궁병', 'kind': 'normal', 'sprite': 'u_archer_enemy', 'portrait': None,
    'level': 4, 'hp': 46, 'mp': 10, 'atk': 19, 'def': 8, 'agi': 15, 'mov': 4, 'moveType': 'walk',
    'weapon': {'name': '곡궁', 'rangeMin': 2, 'rangeMax': 5, 'element': 'none'}, 'attackSkill': 'cult_arrow',
    'skills': [], 'ai': 'highground', 'size': 1.0, 'exp': 0, 'gold': 18, 'drops': []
}
EN['dark_shaman_adept'] = {
    'id': 'dark_shaman_adept', 'name': '숙련 암흑 주술사', 'kind': 'normal', 'sprite': 'u_shaman', 'portrait': None,
    'level': 5, 'hp': 52, 'mp': 30, 'atk': 25, 'def': 10, 'agi': 13, 'mov': 4, 'moveType': 'walk',
    'weapon': {'name': '저주 지팡이', 'rangeMin': 1, 'rangeMax': 4, 'element': 'dark'}, 'attackSkill': 'dark_bolt',
    'skills': ['dark_heal', 'curse_weaken'], 'ai': 'healer', 'size': 1.0, 'exp': 0, 'gold': 30,
    'drops': [{'id': 'ether_s', 'chance': 30}]
}

# P0-3: H1~H4 사도 보스 페이즈별 HP (기본값 — H 배율은 ngPlusScale 이 적용)
EN['apostle_frost']['hp'] = 900
EN['apostle_frost']['phases'][0]['hp'] = 900
EN['apostle_frost']['phases'][1]['hp'] = 1000

EN['apostle_wind']['hp'] = 1800
EN['apostle_wind']['phases'] = [{
    'hp': 1800, 'name': '바람의 사도 젠', 'line': '상승기류를 타고 도망쳐라!',
    'unlock': ['thunder_dive', 'storm_talons']
}]

EN['apostle_gold']['hp'] = 950
EN['apostle_gold']['phases'][0]['hp'] = 950
EN['apostle_gold']['phases'][1]['hp'] = 1050

EN['apostle_sky']['hp'] = 700
EN['apostle_sky']['phases'][0]['hp'] = 700
EN['apostle_sky']['phases'][1]['hp'] = 750
EN['apostle_sky']['phases'][2]['hp'] = 800

# P0-2: exp 필드를 killExpOf 공식값으로 정합화
for k, e in EN.items():
    ph = len(e.get('phases') or []) if e.get('kind') == 'boss' else 1
    e['exp'] = exp_of(e['level'], e['kind'], max(1, ph))
save('enemies', EN)

# ---------------------------------------------------------------- skills.json
SK = load('skills')
SK['rune_mark']['effect'] = {'type': 'dmg_taken_up', 'turns': 2, 'value': 0.15, 'chance': 100}
SK['rune_mark']['desc'] = '공격력 90% 빛 피해. 2턴 동안 대상이 받는 피해가 15% 증가한다.'
SK['ice_wall']['effect'] = {'type': 'dmg_taken_down', 'turns': 2, 'value': 0.2}
# v0.3.1: 신규 상태이상 실사용 — 절대영도 보조 빙결(frozen) 50% · 상승기류 스킬은 flying_grant
SK['absolute_zero']['extraEffect'] = {'type': 'frozen', 'turns': 1, 'value': 1, 'chance': 50}
if (SK['updraft'].get('effect') or {}).get('type') == 'fly':
    SK['updraft']['effect']['type'] = 'flying_grant'
save('skills', SK)

# ---------------------------------------------------------------- items.json
IT = load('items')
IT['equipment']['griffon_saddle']['mods']['mov'] = 1  # 비행 이동력 +1 (computeMove 에서 상한 10)
IT['equipment']['griffon_saddle']['desc'] = '비행 이동력 +1 · 방어 +4 · 민첩 +2 · 밀쳐내기·낙하 면역'
save('items', IT)

# ---------------------------------------------------------------- stages.json
S = load('stages')

# P1-1: 1-3 적 구성 — 정예 궁병(2) · 숙련 주술사(1) 로 교체, 1-2/1-3 총 HP 배율 보정
for e in S['1-3']['enemies']:
    if e['id'] == 'mask_archer':
        e['id'] = 'mask_archer_vet'
    elif e['id'] == 'dark_shaman':
        e['id'] = 'dark_shaman_adept'
S['1-2']['enemyHpMult'] = 1.35
S['1-3']['enemyHpMult'] = 1.10

# 전직의 서 공급(P1-4): 3-3 · 4-2 보상에 각 1개 존재 확인(이미 v0.3.0 데이터에 반영되어 있음)
for sid in ('3-3', '4-2'):
    rew = S[sid]['rewards']['items']
    if 'class_scroll' not in rew:
        rew['class_scroll'] = 1
assert S['3-3']['rewards']['items'].get('class_scroll') == 1
assert S['4-2']['rewards']['items'].get('class_scroll') == 1

# v0.3.0 폴리시: H5 상단 목표 바 컴팩트 문구
S['H5']['hudObjective'] = '녹티스 격파 · 좌대 7기 봉인'


# P1-5: 보물상자 예산 재편 — 스테이지당 1개(보스 스테이지 2개),
#   c1 = 소비품 + 골드 20×권장Lv, c2 = 소비품, 강화석은 전체 상자의 15%(7개마다 1개)에 결정적 배치.
#   장비·전직의 서·메달·존재하지 않는 elixir 등은 상자에서 제외.
def is_boss_stage(st):
    return any(EN.get(e['id'], {}).get('kind') == 'boss' for e in st['enemies'])


def c1_items(ch):
    return {'1': {'potion_s': 1}, '2': {'potion_m': 1}, '3': {'potion_m': 1, 'ether_s': 1},
            '4': {'potion_m': 2}, 'hidden': {'potion_m': 2, 'ether_s': 1}}[ch]


def c1_ng(ch):
    return {'1': {'potion_m': 1}, '2': {'potion_m': 1, 'ether_s': 1}, '3': {'potion_m': 2},
            '4': {'potion_m': 2, 'ether_s': 1}, 'hidden': {'revive_tear': 1, 'potion_m': 2}}[ch]


def c2_items(ch):
    return {'1': {'ether_s': 1}, '2': {'antidote': 1, 'ether_s': 1}, '3': {'ether_s': 1, 'potion_m': 1},
            '4': {'ether_s': 2}, 'hidden': {'revive_tear': 1, 'potion_m': 1}}[ch]


def c2_ng(ch):
    return {'1': {'ether_s': 1, 'potion_m': 1}, '2': {'ether_s': 2}, '3': {'ether_s': 2, 'potion_m': 1},
            '4': {'ether_s': 2, 'potion_m': 1}, 'hidden': {'revive_tear': 1, 'potion_m': 2}}[ch]


chest_idx = 0
total_chests = 0
gold_ratio = []
for sid, st in S.items():
    old = st.get('chests') or []
    pos = [(c['x'], c['y']) for c in old]
    L = st['recLevel']
    ch = st['chapter']
    n = 2 if is_boss_stage(st) else 1
    while len(pos) < n:  # 방어적: 위치가 부족하면 기존 c1 주변으로 보충(현 데이터에서는 발생하지 않음)
        pos.append(pos[0])
    new = []
    for i in range(n):
        chest_idx += 1
        items = c1_items(ch) if i == 0 else c2_items(ch)
        ng = c1_ng(ch) if i == 0 else c2_ng(ch)
        gold = 20 * L if i == 0 else 0
        ngold = 40 * L if i == 0 else 0
        if chest_idx % 7 == 0:  # ≈14.3% (36개 중 5개 = 13.9%) 에 강화석 1개
            items = dict(items); items['upgrade_stone'] = 1
            ng = dict(ng); ng['upgrade_stone'] = 1
        new.append({'id': 'c%d' % (i + 1), 'x': pos[i][0], 'y': pos[i][1],
                    'items': items, 'gold': gold, 'ngItems': ng, 'ngGold': ngold})
        total_chests += 1
    st['chests'] = new
    gold_ratio.append((sid, L, 20 * L, st['rewards']['gold']))

save('stages', S, compact=True)

print(f'[chests] total={total_chests} (idx%7==0 → {total_chests // 7}개 강화석)')
print('[chests] 스테이지별 상자 골드 / 스테이지 보상 골드:')
for sid, L, cg, rg in gold_ratio:
    print(f'  {sid:4s} Lv{L:2d} chestGold={cg:4d} rewardGold={rg:5d} ({cg / max(1, rg) * 100:4.1f}%)')
print('[done] v0.3.1 balance data generated')
