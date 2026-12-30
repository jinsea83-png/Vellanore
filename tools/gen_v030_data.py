#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v0.3.0 NG+ 데이터 생성 스크립트 — classes / skills / items / enemies / terrain /
stages(2-1~4-5, H1~H5, 보물상자) / chapters / dialogues(nv_*, 진 엔딩) / balance 를 갱신한다.
기존 v0.2.9 데이터는 보존하고 추가분만 병합(멱등).
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'src' / 'data'


def load(name):
    return json.loads((DATA / f'{name}.json').read_text(encoding='utf-8'))


def save(name, obj):
    (DATA / f'{name}.json').write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'[data] {name}.json written')


# =====================================================================
# 1. TERRAIN
# =====================================================================
def gen_terrain():
    t = load('terrain')
    t.update({
        'float': {'id': 'float', 'name': '부유석', 'cost': 1, 'def': 10, 'eva': 0, 'maxClimb': 0,
                  'short': '부유석', 'desc': '하늘에 떠 있는 발판. 비행 유닛은 비용 1로 건너고, 지상 유닛은 계단·다리를 통해서만 오른다.',
                  'tex': 'tex_stone'},
        'updraft': {'id': 'updraft', 'name': '상승기류', 'cost': 1, 'def': 0, 'eva': 10, 'flyingOnly': True,
                    'short': '상승기류', 'desc': '비행 유닛 전용 통로. 지상 유닛은 지나갈 수 없다. 비행 이동력 +1.',
                    'tex': 'tex_water'},
        'seal_pedestal': {'id': 'seal_pedestal', 'name': '별의 좌대', 'cost': 1, 'def': 10, 'eva': 0, 'pedestal': True,
                          'short': '별의 좌대', 'desc': '별의 인장을 봉인하는 좌대. 올라서서 봉인(1턴)하면 활성화된다.',
                          'tex': 'tex_stone'},
        'dusk_veil': {'id': 'dusk_veil', 'name': '황혼 장막', 'cost': 1, 'def': 0, 'eva': 5, 'lightTaken': 0.8,
                      'short': '황혼 장막', 'desc': '황혼빛에 물든 땅. 빛 피해가 20% 줄어든다.', 'tex': 'tex_dirt'},
        'ice': {'id': 'ice', 'name': '빙판', 'cost': 1, 'def': 0, 'eva': 5, 'fireTaken': 1.3, 'short': '빙판',
                'desc': '미끄러운 얼음판. 불 스킬로 녹여 초원으로 바꿀 수 있다. 불 피해 +30%.', 'tex': 'tex_water'},
    })
    save('terrain', t)


# =====================================================================
# 2. SKILLS (40종)
# =====================================================================
def sk(id, name, kind, element, coeff, flat, mp, rmin, rmax, shape, target, anim, desc, **kw):
    d = {'id': id, 'name': name, 'kind': kind, 'element': element, 'coeff': coeff, 'flat': flat, 'mp': mp,
         'rangeMin': rmin, 'rangeMax': rmax, 'shape': shape, 'target': target, 'anim': anim}
    d.update(kw)
    d['desc'] = desc
    return id, d


def gen_skills():
    s = load('skills')
    new = [
        # ---- 왕세자 레오날드 (빛) ----
        sk('royal_slash', '왕검 베기', 'phys', 'light', 1.05, 0, 0, 1, 1, 'single', 'enemy', 'slash', '왕가의 세검으로 베어 공격력 105% 빛 피해.'),
        sk('royal_command', '왕명', 'buff', 'light', 0, 0, 5, 1, 3, 'single', 'ally', 'holy', '아군 1명의 공격을 15% 올린다(2턴).', effect={'type': 'atk_up', 'turns': 2, 'value': 0.15}),
        sk('royal_aegis', '왕가의 가호', 'buff', 'light', 0, 0, 7, 1, 3, 'single', 'ally', 'holy', '아군 1명이 받는 피해를 20% 줄인다(2턴).', effect={'type': 'def_up', 'turns': 2, 'value': 0.2}),
        sk('light_of_justice', '정의의 빛', 'magic', 'light', 1.25, 0, 8, 1, 2, 'single', 'enemy', 'bolt', '공격력 125% 빛 피해. 정의의 빛이 아군을 감싼다.'),
        sk('sovereign_verdict', '심판의 왕검', 'phys', 'light', 1.40, 0, 8, 1, 1, 'single', 'enemy', 'holy', '공격력 140% 빛 피해. 어둠 계열 적에게 강하다.'),
        sk('realm_aegis', '왕국의 방패', 'buff', 'light', 0, 0, 12, 0, 0, 'self_aoe', 'self', 'holy', '아군 전원이 받는 피해를 15% 줄인다(2턴).', radius=2, effect={'type': 'def_up', 'turns': 2, 'value': 0.15}),
        sk('holy_inheritance', '성스러운 계승', 'passive', 'light', 0, 0, 0, 0, 0, 'self', 'self', 'holy', '[패시브] 빛 피해 +12%, 받는 어둠 피해 −10%.'),
        sk('gilded_dance', '황금 검무', 'phys', 'light', 0.95, 0, 7, 1, 1, 'single', 'enemy', 'slash', '공격력 95% 빛 피해를 2회 가한다.', hits=2),
        sk('solar_thrust', '태양 일점', 'phys', 'light', 1.65, 0, 10, 1, 1, 'single', 'enemy', 'slash', '공격력 165% 빛 피해를 꿰뚫는다.'),
        sk('golden_focus', '황금의 집중', 'passive', 'light', 0, 0, 0, 0, 0, 'self', 'self', 'holy', '[패시브] 치명타 피해 +15%.'),

        # ---- 잿빛 기사 카르논 (불) ----
        sk('ash_cleave', '잿빛 베기', 'phys', 'fire', 1.10, 0, 0, 1, 1, 'single', 'enemy', 'slash', '잿빛 대검으로 베어 공격력 110% 불 피해.'),
        sk('cinder_wall', '불티 장막', 'buff', 'fire', 0, 0, 5, 0, 0, 'self', 'self', 'buff', '방어 +25% · 받는 불 피해 −30%(2턴).', effect={'type': 'def_up', 'turns': 2, 'value': 0.25}),
        sk('ember_renewal', '불씨의 재생', 'heal', 'fire', 0.20, 30, 8, 0, 0, 'single', 'ally', 'heal', '자신의 HP를 최대 HP 20% + 30 회복한다.'),
        sk('ash_brand', '재의 낙인', 'debuff', 'fire', 0, 0, 6, 1, 1, 'single', 'enemy', 'bolt', '대상의 공격을 20% 낮춘다(2턴).', effect={'type': 'weaken', 'turns': 2, 'value': 0.2}),
        sk('cinder_bastion', '재의 방벽', 'buff', 'fire', 0, 0, 10, 1, 1, 'single', 'ally', 'buff', '아군 1명이 받는 피해를 20% 줄인다(2턴).', effect={'type': 'def_up', 'turns': 2, 'value': 0.2}),
        sk('flame_veil', '화염 장막', 'buff', 'fire', 0, 0, 12, 0, 0, 'self_aoe', 'self', 'buff', '아군 전원의 방어를 25% 올리고 불 피해를 줄인다(3턴).', radius=2, effect={'type': 'def_up', 'turns': 3, 'value': 0.25}),
        sk('ash_armor', '재의 갑주', 'passive', 'fire', 0, 0, 0, 0, 0, 'self', 'self', 'buff', '[패시브] HP 20% 이하 생존 시 1회 화염 피해를 무효화한다.'),
        sk('ember_storm', '잿불 폭풍', 'magic', 'fire', 1.20, 0, 12, 1, 2, 'radius', 'enemy', 'burst', '반경 1에 공격력 120% 불 피해를 퍼붓는다.', radius=1),
        sk('black_flame', '검은 불꽃', 'phys', 'fire', 1.40, 0, 9, 1, 1, 'single', 'enemy', 'slash', '공격력 140% 불 피해와 2턴 화상(턴당 10).', effect={'type': 'weaken', 'turns': 2, 'value': 0.1}),
        sk('undying_ember', '꺼지지 않는 불씨', 'passive', 'fire', 0, 0, 0, 0, 0, 'self', 'self', 'buff', '[패시브] 불 피해 +12%, 화상 적에게 피해 +10%.'),

        # ---- 서리 기사 에른 (물) ----
        sk('frost_thrust', '서리 찌르기', 'phys', 'water', 1.05, 0, 0, 1, 2, 'single', 'enemy', 'slash', '서리 창으로 찔러 공격력 105% 물 피해.'),
        sk('rime_armor', '빙갑', 'buff', 'water', 0, 0, 4, 0, 0, 'self', 'self', 'buff', '방어 +20%(2턴).', effect={'type': 'def_up', 'turns': 2, 'value': 0.2}),
        sk('glacial_field', '빙판 부르기', 'terrain', 'water', 0, 0, 8, 1, 3, 'radius', 'tile', 'ice', '대상 지점 반경 1을 빙판 지형으로 바꾼다.', radius=1),
        sk('frost_breath', '한기 숨결', 'magic', 'water', 1.15, 0, 9, 1, 2, 'line', 'enemy', 'bolt', '직선 2칸에 공격력 115% 물 피해.', lineLen=2),
        sk('ice_wall', '빙벽', 'buff', 'water', 0, 0, 10, 1, 1, 'single', 'ally', 'buff', '아군 1명의 원거리 피해 1회를 막고 받는 피해를 20% 줄인다(2턴).', effect={'type': 'def_up', 'turns': 2, 'value': 0.2}),
        sk('frost_ward', '서리의 수호', 'buff', 'water', 0, 0, 10, 0, 0, 'self_aoe', 'self', 'buff', '아군 전원의 방어를 15% 올리고 상태이상을 씻는다(2턴).', radius=2, effect={'type': 'cleanse', 'turns': 2, 'value': 0.15}),
        sk('ice_carapace', '얼음의 갑주', 'passive', 'water', 0, 0, 0, 0, 0, 'self', 'self', 'buff', '[패시브] 빙판 위에서 방어 +15%.'),
        sk('frost_charge', '빙창 돌진', 'phys', 'water', 1.30, 0, 9, 1, 3, 'line', 'enemy', 'slash', '직선 3칸을 돌진해 공격력 130% 물 피해.', lineLen=3),
        sk('absolute_zero', '절대영도', 'magic', 'water', 1.10, 0, 14, 1, 2, 'radius', 'enemy', 'ice', '반경 1에 공격력 110% 물 피해를 얼려 붙인다.', radius=1, effect={'type': 'weaken', 'turns': 1, 'value': 0.15}),
        sk('frost_wind', '서릿바람', 'passive', 'water', 0, 0, 0, 0, 0, 'self', 'self', 'ice', '[패시브] 물 피해 +12%, 빙판 생성 지속 +1턴.'),

        # ---- 그리폰 기사 시엘 (바람 · 비행) ----
        sk('dive_lance', '급강하 창격', 'phys', 'wind', 1.10, 0, 0, 1, 2, 'single', 'enemy', 'slash', '하늘에서 내려찍어 공격력 110% 바람 피해.'),
        sk('sky_maneuver', '하늘 기동', 'buff', 'wind', 0, 0, 4, 0, 0, 'self', 'self', 'buff', '1턴 회피 +20%, 이동력을 높인다.', effect={'type': 'evade_up', 'turns': 1, 'value': 0.2}),
        sk('updraft', '상승기류', 'buff', 'wind', 0, 0, 8, 1, 3, 'single', 'ally', 'buff', '아군 1명을 2턴간 비행 이동(지형·고저차 무시)하게 한다.', effect={'type': 'fly', 'turns': 2, 'value': 1}),
        sk('storm_talons', '폭풍의 발톱', 'magic', 'wind', 0.95, 0, 10, 0, 0, 'self_aoe', 'self', 'burst', '자기 주변 반경 1에 공격력 95% 바람 피해.', radius=1),
        sk('thunder_dive', '천둥 돌진', 'phys', 'wind', 1.30, 0, 9, 1, 3, 'line', 'enemy', 'bolt', '직선 3칸을 비행 돌진해 공격력 130% 바람 피해.', lineLen=3),
        sk('thunder_talons', '번개 발톱', 'magic', 'wind', 1.10, 0, 12, 1, 3, 'single', 'enemy', 'bolt', '번개를 3체에 연쇄해 공격력 110% 바람 피해.', hits=3),
        sk('storm_wings', '폭풍의 날개', 'passive', 'wind', 0, 0, 0, 0, 0, 'self', 'self', 'buff', '[패시브] 바람 피해 +12%, 비행 중 피격 회피 +10%.'),
        sk('silver_mend', '은빛 치유', 'heal', 'light', 0.50, 30, 8, 1, 4, 'single', 'ally', 'heal', '아군 1명의 HP 30 + 공격력 50% 회복, 1턴 비행 부여.', effect={'type': 'fly', 'turns': 1, 'value': 1}),
        sk('radiant_wings', '성광의 날개', 'buff', 'light', 0, 0, 12, 0, 0, 'self_aoe', 'self', 'holy', '아군 전원의 방어를 15% 올리고 HP를 회복한다(2턴).', radius=2, effect={'type': 'def_up', 'turns': 2, 'value': 0.15}),
        sk('sky_blessing', '하늘의 가호', 'passive', 'light', 0, 0, 0, 0, 0, 'self', 'self', 'holy', '[패시브] 빛 피해 +10%, 비행 아군 받는 피해 −10%.'),
    ]
    for k, v in new:
        s[k] = v
    save('skills', s)


# =====================================================================
# 3. CLASSES (base 4 + advanced 8 + characters 4)
# =====================================================================
def gen_classes():
    c = load('classes')
    c['characters'].update({
        'leonard': {'id': 'leonard', 'name': '레오날드', 'title': '왕세자', 'classId': 'crown_prince', 'portrait': 'leonard',
                    'sprite': 'u_leonard', 'join': '3-5', 'element': 'light',
                    'bio': '에드릭 3세의 외동 왕세자. 책략보다 검과 신념을 택한 소년 — 카시안을 가장 존경한다.'},
        'karnon': {'id': 'karnon', 'name': '카르논', 'title': '잿빛 가면의 기사', 'classId': 'ash_knight', 'portrait': 'karnon',
                   'sprite': 'u_karnon', 'join': '1-3', 'element': 'fire',
                   'bio': '가면 기사단 대장. 공작의 명령으로 하늘언덕을 불태우려 했으나, 설득으로 멈춰 선다. 한 번 한 약속은 목숨을 걸고 지킨다.'},
        'ern': {'id': 'ern', 'name': '에른', 'title': '서리 가면의 기사', 'classId': 'frost_knight', 'portrait': 'ern',
                'sprite': 'u_ern', 'join': '3-3', 'element': 'water',
                'bio': '설산 성소를 지키던 기사. 가면이 벗겨진 뒤 본명 에른으로 합류한다. 차갑지만 정직하고, 추위를 잊은 사람.'},
        'ciel': {'id': 'ciel', 'name': '시엘', 'title': '그리폰 기사', 'classId': 'griffon_knight', 'portrait': 'ciel',
                 'sprite': 'u_ciel', 'join': '4-2', 'element': 'wind',
                 'bio': '하늘의 별을 지키던 천공 기사단의 마지막 생존자. 그리폰 에테르와 짝을 이룬 밝고 대담한 비행 기사.'},
    })
    walk_growth = [{'lv': 5, 'amount': 1}, {'lv': 10, 'amount': 1}]
    c['base'].update({
        'crown_prince': {
            'id': 'crown_prince', 'name': '왕세자', 'family': '왕세자', 'tier': 1, 'character': 'leonard',
            'base': {'hp': 88, 'mp': 40, 'atk': 38, 'def': 20, 'agi': 17, 'mov': 5},
            'growth': {'hp': 8.0, 'mp': 3.0, 'atk': 2.5, 'def': 1.2, 'agi': 1.1},
            'moveType': 'walk', 'moveTypeName': '도보',
            'moveDesc': '표준 지형 이동. 오를 때 고저차만큼 이동 비용이 늘어납니다.',
            'moveGrowth': walk_growth, 'moveOnClassChange': 1,
            'weapon': {'name': '왕가의 세검', 'rangeMin': 1, 'rangeMax': 1, 'element': 'light'},
            'attackSkill': 'royal_slash',
            'skills': ['royal_slash', 'royal_command', 'royal_aegis', 'light_of_justice'], 'skillLevels': [1, 1, 5, 8],
            'advanced': ['sovereign_knight', 'gilded_blade'],
        },
        'ash_knight': {
            'id': 'ash_knight', 'name': '잿빛 기사', 'family': '잿빛 기사', 'tier': 1, 'character': 'karnon',
            'base': {'hp': 108, 'mp': 30, 'atk': 40, 'def': 27, 'agi': 15, 'mov': 5},
            'growth': {'hp': 10.5, 'mp': 2.2, 'atk': 2.6, 'def': 1.6, 'agi': 0.9},
            'moveType': 'walk', 'moveTypeName': '도보',
            'moveDesc': '표준 지형 이동. 오를 때 고저차만큼 이동 비용이 늘어납니다.',
            'moveGrowth': walk_growth, 'moveOnClassChange': 1,
            'weapon': {'name': '잿빛 대검', 'rangeMin': 1, 'rangeMax': 1, 'element': 'fire'},
            'attackSkill': 'ash_cleave',
            'skills': ['ash_cleave', 'cinder_wall', 'ember_renewal', 'ash_brand'], 'skillLevels': [1, 1, 5, 7],
            'advanced': ['cinder_guardian', 'ashen_blade'],
        },
        'frost_knight': {
            'id': 'frost_knight', 'name': '서리 기사', 'family': '서리 기사', 'tier': 1, 'character': 'ern',
            'base': {'hp': 96, 'mp': 32, 'atk': 40, 'def': 24, 'agi': 16, 'mov': 5},
            'growth': {'hp': 9.0, 'mp': 2.5, 'atk': 2.5, 'def': 1.4, 'agi': 1.0},
            'moveType': 'walk', 'moveTypeName': '도보',
            'moveDesc': '표준 지형 이동. 오를 때 고저차만큼 이동 비용이 늘어납니다.',
            'moveGrowth': walk_growth, 'moveOnClassChange': 1,
            'weapon': {'name': '서리 창', 'rangeMin': 1, 'rangeMax': 2, 'element': 'water'},
            'attackSkill': 'frost_thrust',
            'skills': ['frost_thrust', 'rime_armor', 'glacial_field', 'frost_breath'], 'skillLevels': [1, 1, 5, 8],
            'advanced': ['glacier_guardian', 'frost_lancer'],
        },
        'griffon_knight': {
            'id': 'griffon_knight', 'name': '그리폰 기사', 'family': '그리폰 기사', 'tier': 1, 'character': 'ciel',
            'base': {'hp': 84, 'mp': 34, 'atk': 41, 'def': 17, 'agi': 21, 'mov': 7},
            'growth': {'hp': 7.0, 'mp': 2.8, 'atk': 2.7, 'def': 1.0, 'agi': 1.4},
            'moveType': 'flying', 'moveTypeName': '비행',
            'moveDesc': '하늘을 날아 고저차·시냇물·장애물의 이동 비용을 모두 무시합니다. 점유된 타일에는 착지할 수 없습니다.',
            'moveGrowth': [{'lv': 4, 'amount': 1}, {'lv': 9, 'amount': 1}], 'moveOnClassChange': 1,
            'weapon': {'name': '그리폰 창', 'rangeMin': 1, 'rangeMax': 2, 'element': 'wind'},
            'attackSkill': 'dive_lance',
            'skills': ['dive_lance', 'sky_maneuver', 'updraft', 'storm_talons'], 'skillLevels': [1, 1, 5, 8],
            'advanced': ['thunder_griffon', 'silver_pegasus'],
        },
    })

    def adv(id, name, frm, family, element, mods, moveType, moveTypeName, grant, grants, desc):
        return id, {'id': id, 'name': name, 'family': family, 'tier': 2, 'from': frm, 'element': element, 'mods': mods,
                    'moveType': moveType, 'moveTypeName': moveTypeName,
                    'moveGrowth': [{'lv': 10, 'amount': 1}] if moveType == 'walk' else [],
                    'grantSkill': grant, 'grantSkills': grants, 'desc': desc,
                    'tier2Preview': ['각성', '전설']}
    c['advanced'].update({
        **dict([
            adv('sovereign_knight', '성왕 기사', 'crown_prince', '왕세자', 'light', {'hp': 1.10, 'def': 1.15, 'mp': 1.10}, 'walk', '도보',
                'sovereign_verdict', ['sovereign_verdict', 'realm_aegis', 'holy_inheritance'], '수호 지휘 탱커. HP +10%, 방어 +15%, MP +10%. 아군을 감싸는 왕국의 방패.'),
            adv('gilded_blade', '황금검 기사', 'crown_prince', '왕세자', 'light', {'atk': 1.15, 'agi': 1.08}, 'walk', '도보',
                'gilded_dance', ['gilded_dance', 'solar_thrust', 'golden_focus'], '근접 딜러. 공격 +15%, 민첩 +8%. 황금빛 검무로 적을 벱니다.'),
            adv('cinder_guardian', '재의 수호기사', 'ash_knight', '잿빛 기사', 'fire', {'hp': 1.12, 'def': 1.18}, 'walk', '도보',
                'cinder_bastion', ['cinder_bastion', 'flame_veil', 'ash_armor'], '아군 수호자. HP +12%, 방어 +18%. 화염 장막으로 일행을 지킵니다.'),
            adv('ashen_blade', '잿빛 마검사', 'ash_knight', '잿빛 기사', 'fire', {'atk': 1.15, 'def': 1.05}, 'walk', '도보',
                'ember_storm', ['ember_storm', 'black_flame', 'undying_ember'], '공격형 마검사. 공격 +15%, 방어 +5%. 검은 불꽃으로 태웁니다.'),
            adv('glacier_guardian', '빙갑 수호기사', 'frost_knight', '서리 기사', 'water', {'hp': 1.10, 'def': 1.18}, 'walk', '도보',
                'ice_wall', ['ice_wall', 'frost_ward', 'ice_carapace'], '수호·빙판 생성. HP +10%, 방어 +18%. 빙벽으로 일행을 보호합니다.'),
            adv('frost_lancer', '서리 창기사', 'frost_knight', '서리 기사', 'water', {'atk': 1.12, 'agi': 1.08}, 'walk', '도보',
                'frost_charge', ['frost_charge', 'absolute_zero', 'frost_wind'], '창 돌격·빙결. 공격 +12%, 민첩 +8%. 서리 창으로 꿰뚫습니다.'),
            adv('thunder_griffon', '천둥 그리폰 기사', 'griffon_knight', '그리폰 기사', 'wind', {'atk': 1.12, 'agi': 1.10}, 'flying', '비행',
                'thunder_dive', ['thunder_dive', 'thunder_talons', 'storm_wings'], '비행 광역 돌격. 공격 +12%, 민첩 +10%. 천둥을 몰고 내려칩니다.'),
            adv('silver_pegasus', '은빛 페가수스 기사', 'griffon_knight', '그리폰 기사', 'light', {'mp': 1.15, 'def': 1.15}, 'flying', '비행',
                'silver_mend', ['silver_mend', 'radiant_wings', 'sky_blessing'], '비행 치유·수호. MP +15%, 방어 +15%. 은빛 날개로 일행을 치유합니다.'),
        ])
    })
    save('classes', c)


# =====================================================================
# 4. ITEMS (전용 장비 16 + 메달·서약 + 핵심 3 + 공작의 밀서)
# =====================================================================
def gen_items():
    it = load('items')
    eq = it['equipment']

    def E(id, name, slot, families, mods, rarity, icon, desc):
        eq[id] = {'id': id, 'name': name, 'slot': slot, 'families': families, 'mods': mods, 'rarity': rarity, 'icon': icon, 'desc': desc}
    # 레오날드
    E('royal_rapier', '왕세자의 세검', 'weapon', ['왕세자'], {'atk': 10, 'lightBonus': 0.10}, 'rare', 'sword', '공격 +10 · 빛 피해 +10% · 사거리 1')
    E('royal_cloak', '왕가의 망토', 'armor', ['왕세자'], {'def': 8, 'hp': 20}, 'rare', 'armor', '방어 +8 · HP +20')
    E('royal_crest', '왕가의 문장', 'crest', [], {'lightBonus': 0.10}, 'rare', 'crest', '빛 피해 +10% · 받는 어둠 피해 −10%')
    E('prince_circlet', '왕세자의 면류관', 'armor', ['왕세자'], {'def': 12, 'hp': 30, 'lightBonus': 0.05}, 'rare', 'armor', '방어 +12 · HP +30 · 빛 피해 +5%')
    # 카르논
    E('ash_greatsword', '잿빛 대검', 'weapon', ['잿빛 기사'], {'atk': 12, 'fireBonus': 0.10}, 'rare', 'sword', '공격 +12 · 불 피해 +10% · 사거리 1')
    E('cinder_plate', '재의 갑주', 'armor', ['잿빛 기사'], {'def': 10, 'fireResist': 0.25}, 'rare', 'armor', '방어 +10 · 받는 불 피해 −25%')
    E('ember_sigil', '불씨의 인장', 'accessory', [], {'hp': 30}, 'uncommon', 'accessory', 'HP +30 · 화상 면역')
    # 에른
    E('frost_spear', '서리 창', 'weapon', ['서리 기사'], {'atk': 11, 'waterBonus': 0.10}, 'rare', 'lance', '공격 +11 · 물 피해 +10% · 사거리 1~2')
    E('frost_plate', '서리 판금', 'armor', ['서리 기사'], {'def': 10}, 'rare', 'armor', '방어 +10 · 빙판 위 이동 비용 −1(최소 1)')
    E('frost_shard', '서리의 파편', 'accessory', [], {'waterBonus': 0.15}, 'uncommon', 'accessory', '물 피해 +15% · 한파(빙판 미끄러짐) 면역')
    E('glacier_lance', '빙궁의 서리창', 'weapon', ['서리 기사'], {'atk': 14, 'waterBonus': 0.15}, 'rare', 'lance', '공격 +14 · 물 피해 +15% · 빙판 위 치명타 +10%')
    # 시엘
    E('griffon_lance', '그리폰 창', 'weapon', ['그리폰 기사'], {'atk': 11, 'windBonus': 0.10}, 'rare', 'lance', '공격 +11 · 바람 피해 +10% · 사거리 1~2')
    E('griffon_saddle', '그리폰 안장', 'accessory', [], {'def': 4, 'agi': 2}, 'rare', 'accessory', '비행 이동력 +1 · 밀쳐내기·낙하 면역')
    E('wind_plume', '바람의 깃장식', 'crest', [], {'windBonus': 0.10}, 'rare', 'crest', '바람 피해 +10% · 상승기류 지속 +1턴')
    E('sky_feather_lance', '하늘의 깃창', 'weapon', ['그리폰 기사'], {'atk': 14, 'windBonus': 0.15}, 'rare', 'lance', '공격 +14 · 바람 피해 +15% · 사거리 1~2')
    E('sky_wing_crest', '천공의 날개', 'crest', [], {'windBonus': 0.15}, 'rare', 'crest', '바람 피해 +15% · 상승기류 지속 +2턴 · 비행 이동력 +1')
    # 메달 · 서약
    E('star_oath_medal', '별의 서약 메달', 'accessory', [], {'hp': 20, 'mp': 10}, 'legend', 'accessory',
      '2회차의 증표. 분기 B1·B2·B3 선택지 개방 · 전직 해금 Lv 10→8 · H1~H5 개방 · 스킬 숙련 로드.')
    E('seven_star_oath', '일곱 별의 서약', 'crest', [], {'atk': 6, 'def': 6, 'lightBonus': 0.10, 'fireBonus': 0.10, 'waterBonus': 0.10, 'windBonus': 0.10}, 'legend', 'crest',
      '모든 속성 피해 +10% · 받는 어둠 피해 −15% · 일곱 별의 이름으로 맺은 서약.')
    it['keyItems'].update({
        'duke_letter': {'id': 'duke_letter', 'name': '공작의 밀서', 'desc': '하르벤 창고에서 찾아낸 발드렌 공작의 밀서. 황혼 교단과의 결탁을 증명한다.'},
        'karnon_ring': {'id': 'karnon_ring', 'name': '카르논의 반지', 'desc': '카르논의 가면 아래에서 나온 공작의 인장 반지. 그가 이용당했음을 증명한다.'},
        'sewer_key': {'id': 'sewer_key', 'name': '비밀 수로의 열쇠', 'desc': '왕가의 비밀 수로를 여는 열쇠. 레오날드와 함께 탈출하며 얻었다.'},
        'valdren_map': {'id': 'valdren_map', 'name': '공작의 인장 지도', 'desc': '서리 별·바람 별·황금 별·하늘의 별 — 사도들에게 넘어간 네 인장의 행방이 적힌 지도.'},
    })
    save('items', it)


# =====================================================================
# 5. ENEMIES (16종)
# =====================================================================
def gen_enemies():
    e = load('enemies')

    def enemy(id, name, kind, sprite, level, hp, mp, atk, def_, agi, mov, moveType, weapon, attackSkill, skills, ai, size, gold, exp, **kw):
        d = {'id': id, 'name': name, 'kind': kind, 'sprite': sprite, 'portrait': None, 'level': level, 'hp': hp, 'mp': mp,
             'atk': atk, 'def': def_, 'agi': agi, 'mov': mov, 'moveType': moveType, 'weapon': weapon,
             'attackSkill': attackSkill, 'skills': skills, 'ai': ai, 'size': size, 'exp': exp, 'gold': gold, 'drops': []}
        d.update(kw)
        return id, d
    W = lambda n, mn, mx, el: {'name': n, 'rangeMin': mn, 'rangeMax': mx, 'element': el}
    e.update({
        **dict([
            enemy('frost_sentinel', '서리 파수꾼', 'normal', 'u_darkknight', 30, 128, 0, 44, 30, 16, 4, 'walk', W('서리 미늘창', 1, 1, 'water'), 'halberd_cleave', [], 'aggressive', 1.05, 90, 60),
            enemy('glacier_mage', '빙갑 주술사', 'normal', 'u_shaman', 30, 92, 40, 42, 20, 15, 4, 'walk', W('빙갑 주문', 1, 2, 'water'), 'dark_bolt', ['frost_breath'], 'healer', 1.0, 100, 62),
            enemy('ice_wisp', '얼음 정령', 'normal', 'u_harpy', 30, 78, 20, 40, 12, 24, 5, 'skirmisher', W('한기', 1, 2, 'water'), 'water_arrow', [], 'highground', 0.95, 80, 58),
            enemy('sky_wyvern', '하늘 와이번', 'normal', 'u_harpy', 32, 130, 0, 46, 22, 22, 6, 'flying', W('와이번 발톱', 1, 1, 'wind'), 'sky_dive', ['sky_charge'], 'aggressive', 1.1, 110, 70),
            enemy('storm_harpy', '폭풍 하피', 'normal', 'u_harpy', 32, 108, 30, 44, 18, 24, 6, 'flying', W('폭풍 깃', 1, 2, 'wind'), 'wind_pierce', ['sky_charge'], 'highground', 1.0, 110, 68),
            enemy('sky_seraph', '천공 수호자', 'normal', 'u_ael', 36, 150, 40, 50, 30, 22, 6, 'flying', W('성광 검격', 1, 2, 'light'), 'sky_charge', ['holy_judgment'], 'aggressive', 1.05, 140, 88),
            enemy('gilded_golem', '황금 골렘', 'normal', 'u_darkknight', 34, 190, 0, 48, 36, 10, 3, 'walk', W('황금 주먹', 1, 1, 'earth'), 'axe_chop', ['club_smash'], 'aggressive', 1.25, 130, 84),
            enemy('tomb_knight', '묘소 기사', 'normal', 'u_darkknight', 34, 140, 0, 46, 30, 16, 4, 'walk', W('묘비 검', 1, 1, 'earth'), 'slash', ['guard_stance'], 'aggressive', 1.05, 120, 80),
            enemy('void_priest', '공허 사제', 'normal', 'u_shaman', 34, 104, 50, 44, 22, 16, 4, 'walk', W('공허 기도', 1, 2, 'dark'), 'dark_bolt', ['dark_heal'], 'healer', 1.0, 130, 82),
            enemy('twilight_knight', '황혼 기사', 'normal', 'u_darkknight', 38, 170, 0, 56, 32, 18, 4, 'walk', W('황혼 검', 1, 1, 'dark'), 'slash', ['drain_slash'], 'aggressive', 1.1, 150, 96),
            enemy('twilight_priest', '황혼 사제', 'normal', 'u_shaman', 38, 118, 60, 50, 24, 16, 4, 'walk', W('황혼 주문', 1, 2, 'dark'), 'dark_bolt', ['dark_heal', 'curse_weaken'], 'healer', 1.0, 150, 94),
            enemy('apostle_frost', '서리의 사도 리프', 'boss', 'u_darkknight', 31, 600, 80, 56, 34, 18, 4, 'walk', W('서리 별의 창', 1, 2, 'water'), 'frost_breath', ['absolute_zero', 'glacial_field'], 'boss', 1.3, 900, 300,
                  phases=[{'hp': 600, 'name': '서리의 사도 리프', 'line': '한파여, 이 성소를 얼려라!'},
                          {'hp': 600, 'hpPct': 0.5, 'atkMult': 1.15, 'invuln': 1, 'line': '빙결 숨결이 숨을 멈추게 하리라.', 'unlock': ['frost_breath', 'absolute_zero']}]),
            enemy('apostle_wind', '바람의 사도 젠', 'boss', 'u_harpy', 33, 640, 80, 58, 28, 26, 7, 'flying', W('바람 별의 창', 1, 2, 'wind'), 'gust_lance', ['thunder_dive', 'storm_talons'], 'boss', 1.3, 950, 320,
                  phases=[{'hp': 640, 'name': '바람의 사도 젠', 'line': '상승기류를 타고 도망쳐라!'},
                          {'hp': 640, 'hpPct': 0.5, 'atkMult': 1.15, 'invuln': 1, 'line': '하늘은 내 영역이다!', 'unlock': ['thunder_dive', 'thunder_talons']}]),
            enemy('apostle_gold', '황금의 사도 오르', 'boss', 'u_darkknight', 35, 680, 80, 60, 40, 16, 4, 'walk', W('황금 별의 망치', 1, 1, 'earth'), 'axe_chop', ['club_smash', 'whirlwind'], 'boss', 1.3, 1000, 340,
                  phases=[{'hp': 680, 'name': '황금의 사도 오르', 'line': '황금 갑주는 무적이다!'},
                          {'hp': 680, 'hpPct': 0.5, 'atkMult': 1.15, 'invuln': 1, 'line': '아직 갑주가 빛난다!', 'unlock': ['whirlwind', 'club_smash']}]),
            enemy('apostle_sky', '하늘의 사도 카엘', 'boss', 'u_ael', 37, 740, 100, 62, 30, 24, 4, 'walk', W('하늘 별의 검', 1, 2, 'light'), 'holy_judgment', ['holy_slash', 'guard_light'], 'boss', 1.3, 1100, 360,
                  phases=[{'hp': 740, 'name': '하늘의 사도 카엘', 'line': '별은 하늘에 있으되, 땅을 비추지……'},
                          {'hp': 740, 'hpPct': 0.66, 'atkMult': 1.10, 'invuln': 1, 'line': '심판의 광선을 받아라.', 'unlock': ['holy_judgment']},
                          {'hp': 740, 'hpPct': 0.33, 'atkMult': 1.20, 'invuln': 1, 'line': '성광 좌대가 여럿인들!', 'unlock': ['holy_judgment', 'light_of_justice']}]),
            enemy('nyx_true', '황혼의 별 녹티스', 'boss', 'u_karnon', 40, 1200, 120, 68, 34, 22, 4, 'walk', W('황혼의 검', 1, 2, 'dark'), 'dark_bolt', ['flame_wave', 'curse_weaken'], 'boss', 1.45, 3000, 500,
                  spawns='twilight_knight', phases=[
                      {'hp': 1200, 'name': '검은 해의 강림', 'line': '검은 해가 오른다.', 'unlock': ['flame_wave']},
                      {'hp': 1400, 'hpPct': 0.75, 'atkMult': 1.05, 'invuln': 1, 'line': '일곱 별이 갈라진다.', 'unlock': ['curse_weaken', 'flame_wave']},
                      {'hp': 1600, 'hpPct': 0.50, 'atkMult': 1.10, 'invuln': 1, 'line': '황혼의 하늘이 너희를 덮는다.', 'unlock': ['ember_roar']},
                      {'hp': 1800, 'hpPct': 0.25, 'atkMult': 1.15, 'invuln': 1, 'line': '별을 삼키는 자 — 영원한 황혼이 시작된다.', 'unlock': ['ember_roar']}]),
        ])
    })
    save('enemies', e)


# =====================================================================
# 6. BALANCE
# =====================================================================
def gen_balance():
    b = load('balance')
    b['maxLevel'] = {'normal': 30, 'ngPlus': 40}
    b['ngPlusScale'] = {
        'chapters': {'1': {'hp': 1.15, 'atk': 1.10}, '2': {'hp': 1.15, 'atk': 1.10}, '3': {'hp': 1.15, 'atk': 1.10}, '4': {'hp': 1.15, 'atk': 1.10}},
        'H1': {'hp': 1.30, 'atk': 1.20}, 'H2': {'hp': 1.35, 'atk': 1.20},
        'H3': {'hp': 1.40, 'atk': 1.25}, 'H4': {'hp': 1.45, 'atk': 1.25},
        'H5': {'hp': 1.00, 'atk': 1.00}
    }
    b['branch'] = {'b1HpPct': 0.30, 'b2HpPct': 0.25, 'ernHpPct': 0.25, 'evidenceNeed': 2}
    b['mastery'] = {'ranks': [0, 10, 30, 60]}
    b['h5'] = {'sealTurns': 1, 'corruptThreshold': 4, 'eclipseTurns': 3, 'eclipseDmgPct': 0.5, 'unprotectedDefDown': 0.3}
    save('balance', b)


if __name__ == '__main__':
    gen_terrain()
    gen_skills()
    gen_classes()
    gen_items()
    gen_enemies()
    gen_balance()
    import gen_v030_stages
    import gen_v030_dialogues
    gen_v030_stages.main()
    gen_v030_dialogues.main()
    print('done')
