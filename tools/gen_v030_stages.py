#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v0.3.0 스테이지(2-1~4-5, H1~H5) + 보물상자 + 숨은 별 챕터 데이터 생성."""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'src' / 'data'


def load(name):
    return json.loads((DATA / f'{name}.json').read_text(encoding='utf-8'))


def save(name, obj):
    (DATA / f'{name}.json').write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'[data] {name}.json written')


W, H = 14, 10


def grid(fill='g'):
    return [[fill] * W for _ in range(H)]


def rect(g, x0, y0, x1, y1, ch):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < W and 0 <= y < H:
                g[y][x] = ch


def put(g, pts, ch):
    for x, y in pts:
        if 0 <= x < W and 0 <= y < H:
            g[y][x] = ch


def rows(g):
    return [''.join(r) for r in g]


def elev_from(specs, base=0):
    """specs: list of (x0,y0,x1,y1,level)"""
    e = [[base] * W for _ in range(H)]
    for x0, y0, x1, y1, lv in specs:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < W and 0 <= y < H:
                    e[y][x] = lv
    return [''.join(str(v) for v in r) for r in e]


# ---------- 맵 템플릿 ----------
def map_meadow():
    g = grid('g')
    rect(g, 4, 0, 9, 1, 'f')
    rect(g, 0, 2, 2, 3, 'f')
    rect(g, 6, 3, 7, 8, 'd')
    rect(g, 2, 6, 11, 7, 'd')
    rect(g, 11, 1, 12, 2, 'r')
    e = elev_from([(4, 0, 9, 1, 1), (10, 4, 12, 5, 1)])
    return rows(g), e


def map_port():
    g = grid('o')
    rect(g, 0, 0, 13, 4, 'o')
    rect(g, 0, 5, 13, 5, 'v')
    rect(g, 0, 6, 13, 6, 'v')
    rect(g, 5, 5, 8, 6, 'b')
    rect(g, 0, 7, 13, 9, 'd')
    rect(g, 0, 0, 0, 4, 'x')
    rect(g, 13, 0, 13, 4, 'x')
    rect(g, 2, 1, 4, 2, 'g')
    rect(g, 9, 1, 11, 2, 'g')
    e = elev_from([(1, 0, 12, 3, 1), (1, 0, 4, 1, 2), (9, 0, 12, 1, 2)])
    return rows(g), e


def map_town():
    g = grid('o')
    rect(g, 0, 0, 13, 2, 'o')
    rect(g, 3, 3, 10, 9, 'd')
    rect(g, 0, 3, 2, 5, 'x')
    rect(g, 11, 3, 13, 5, 'x')
    rect(g, 4, 0, 5, 1, 's')
    rect(g, 8, 0, 9, 1, 's')
    e = elev_from([(0, 0, 13, 2, 1), (4, 0, 5, 0, 2), (8, 0, 9, 0, 2)])
    return rows(g), e


def map_sewer():
    g = grid('o')
    rect(g, 0, 2, 13, 4, 'v')
    rect(g, 0, 7, 13, 7, 'v')
    rect(g, 2, 0, 3, 9, 'b')
    rect(g, 10, 0, 11, 9, 'b')
    rect(g, 6, 2, 7, 4, 'b')
    rect(g, 6, 7, 7, 7, 'b')
    rect(g, 0, 0, 0, 9, 'x')
    rect(g, 13, 0, 13, 9, 'x')
    rect(g, 4, 0, 5, 1, 'g')
    rect(g, 8, 8, 9, 9, 'g')
    e = elev_from([(0, 0, 13, 1, 1), (4, 0, 9, 1, 2)])
    return rows(g), e


def map_gate():
    g = grid('g')
    rect(g, 3, 0, 10, 2, 'o')
    rect(g, 3, 3, 4, 5, 'x')
    rect(g, 9, 3, 10, 5, 'x')
    rect(g, 5, 0, 8, 0, 'x')
    rect(g, 6, 1, 7, 2, 'd')
    rect(g, 6, 3, 7, 9, 'd')
    rect(g, 2, 3, 2, 6, 'r')
    rect(g, 11, 3, 11, 6, 'r')
    e = elev_from([(3, 0, 10, 2, 2), (6, 1, 7, 2, 1), (5, 3, 8, 4, 1)])
    return rows(g), e


def map_forest():
    g = grid('g')
    rect(g, 0, 0, 4, 1, 'f')
    rect(g, 9, 0, 13, 2, 'f')
    rect(g, 0, 4, 2, 6, 'f')
    rect(g, 11, 5, 13, 8, 'f')
    rect(g, 5, 1, 6, 2, 'f')
    rect(g, 6, 3, 8, 5, 'd')
    rect(g, 0, 8, 13, 9, 'g')
    rect(g, 1, 2, 2, 3, 'r')
    rect(g, 10, 3, 11, 3, 'r')
    e = elev_from([(0, 0, 4, 1, 1), (9, 0, 13, 2, 2), (6, 3, 8, 4, 1)])
    return rows(g), e


def map_snow():
    g = grid('i')
    rect(g, 4, 1, 9, 3, 's')
    rect(g, 6, 4, 7, 9, 's')
    rect(g, 2, 4, 4, 5, 'o')
    rect(g, 9, 4, 11, 5, 'o')
    rect(g, 0, 0, 1, 1, 'r')
    rect(g, 12, 0, 13, 1, 'r')
    rect(g, 0, 8, 1, 9, 'g')
    rect(g, 12, 8, 13, 9, 'g')
    e = elev_from([(4, 0, 9, 3, 2), (6, 1, 7, 2, 3), (2, 4, 4, 5, 1), (9, 4, 11, 5, 1)])
    return rows(g), e


def map_tower():
    g = grid('o')
    rect(g, 0, 0, 13, 1, 'o')
    rect(g, 2, 2, 11, 9, 'o')
    rect(g, 0, 2, 1, 9, 'x')
    rect(g, 12, 2, 13, 9, 'x')
    rect(g, 4, 1, 5, 2, 's')
    rect(g, 8, 1, 9, 2, 's')
    rect(g, 6, 4, 7, 9, 'd')
    rect(g, 3, 5, 3, 6, 'r')
    rect(g, 10, 5, 10, 6, 'r')
    e = elev_from([(4, 0, 9, 1, 1), (4, 4, 9, 6, 1), (5, 4, 8, 5, 2), (6, 8, 7, 9, 1)])
    return rows(g), e


def map_cathedral():
    g = grid('o')
    rect(g, 0, 0, 13, 2, 'o')
    rect(g, 3, 1, 4, 1, 's')
    rect(g, 9, 1, 10, 1, 's')
    rect(g, 0, 3, 1, 9, 'x')
    rect(g, 12, 3, 13, 9, 'x')
    rect(g, 6, 3, 7, 9, 'd')
    rect(g, 3, 5, 4, 5, 'x')
    rect(g, 9, 5, 10, 5, 'x')
    rect(g, 3, 6, 10, 7, 'd')
    e = elev_from([(0, 0, 13, 2, 2), (3, 0, 10, 1, 3), (0, 2, 13, 3, 1), (3, 5, 10, 7, 1)])
    return rows(g), e


def map_castle():
    g = grid('o')
    rect(g, 0, 0, 13, 2, 'o')
    rect(g, 4, 0, 9, 1, 's')
    rect(g, 0, 3, 1, 9, 'x')
    rect(g, 12, 3, 13, 9, 'x')
    rect(g, 3, 4, 3, 4, 'x')
    rect(g, 10, 4, 10, 4, 'x')
    rect(g, 3, 5, 10, 6, 'd')
    rect(g, 6, 7, 7, 9, 'd')
    e = elev_from([(0, 0, 13, 2, 3), (4, 0, 9, 1, 4), (0, 2, 13, 3, 2), (3, 4, 10, 6, 1)])
    return rows(g), e


def map_h1():
    g = grid('i')
    rect(g, 0, 0, 2, 1, 's')
    rect(g, 11, 0, 13, 1, 's')
    rect(g, 5, 0, 8, 2, 's')
    rect(g, 6, 3, 7, 9, 's')
    rect(g, 3, 3, 4, 4, 'o')
    rect(g, 9, 3, 10, 4, 'o')
    rect(g, 1, 5, 2, 5, 'r')
    rect(g, 11, 6, 12, 6, 'r')
    rect(g, 0, 8, 2, 9, 'g')
    rect(g, 11, 8, 13, 9, 'g')
    e = elev_from([(5, 0, 8, 2, 3), (4, 0, 9, 2, 2), (6, 1, 7, 1, 3), (3, 3, 4, 4, 1), (9, 3, 10, 4, 1)])
    return rows(g), e


def map_h2():
    g = grid('g')
    # 부유석 발판(고도 2~4), 상승기류(비행 전용 통로)
    rect(g, 3, 1, 4, 2, 'l')
    rect(g, 9, 1, 10, 2, 'l')
    rect(g, 6, 3, 7, 4, 'l')
    rect(g, 3, 5, 4, 6, 'l')
    rect(g, 9, 5, 10, 6, 'l')
    rect(g, 5, 7, 8, 8, 'g')
    rect(g, 1, 7, 2, 8, 's')
    rect(g, 11, 7, 12, 8, 's')
    put(g, [(5, 0), (8, 0), (6, 6), (7, 6), (5, 9), (8, 9), (1, 1), (12, 1)], 'u')
    rect(g, 0, 0, 1, 1, 'g')
    rect(g, 12, 0, 13, 1, 'g')
    e = elev_from([(3, 1, 4, 2, 2), (9, 1, 10, 2, 2), (6, 3, 7, 4, 3), (3, 5, 4, 6, 2), (9, 5, 10, 6, 2), (5, 0, 8, 0, 2)])
    return rows(g), e


def map_h3():
    g = grid('o')
    rect(g, 0, 0, 13, 2, 'o')
    rect(g, 4, 0, 9, 1, 's')
    rect(g, 0, 3, 1, 9, 'x')
    rect(g, 12, 3, 13, 9, 'x')
    # 봉인문 2개 (wall) — 좌우 회랑을 막고 있다
    put(g, [(3, 3), (3, 4), (10, 3), (10, 4)], 'x')
    rect(g, 4, 5, 9, 6, 'd')
    rect(g, 6, 7, 7, 9, 'd')
    # 용암 홈
    put(g, [(2, 6), (2, 7), (11, 6), (11, 7)], 'F')
    rect(g, 0, 8, 1, 9, 'F')
    rect(g, 12, 8, 13, 9, 'F')
    e = elev_from([(0, 0, 13, 2, 2), (4, 0, 9, 1, 3), (0, 3, 13, 3, 1), (3, 3, 10, 6, 1), (4, 5, 9, 6, 2)])
    return rows(g), e


def map_h4():
    g = grid('g')
    rect(g, 0, 0, 13, 1, 'o')
    rect(g, 5, 0, 8, 1, 's')
    # 성광 좌대 3기
    put(g, [(2, 3), (11, 3), (6, 5)], 'p')
    rect(g, 3, 2, 4, 3, 'l')
    rect(g, 9, 2, 10, 3, 'l')
    rect(g, 4, 4, 9, 4, 'l')
    rect(g, 5, 6, 8, 6, 'l')
    put(g, [(1, 2), (12, 2), (1, 4), (12, 4)], 'u')
    rect(g, 0, 8, 13, 9, 'g')
    rect(g, 5, 7, 8, 9, 's')
    rect(g, 2, 9, 2, 9, 'l')
    rect(g, 11, 9, 11, 9, 'l')
    e = elev_from([(0, 0, 13, 1, 2), (5, 0, 8, 1, 3), (3, 2, 4, 3, 2), (9, 2, 10, 3, 2), (4, 4, 9, 4, 3), (5, 6, 8, 6, 2),
                   (2, 3, 2, 3, 1), (11, 3, 11, 3, 1), (6, 5, 6, 5, 1), (2, 9, 2, 9, 1), (11, 9, 11, 9, 1)])
    return rows(g), e


def map_h5():
    g = grid('g')
    rect(g, 0, 0, 13, 1, 'o')
    rect(g, 4, 0, 9, 1, 's')
    # 별의 좌대 7기
    ped = [(1, 3), (4, 3), (9, 3), (12, 3), (3, 6), (6, 5), (10, 6)]
    put(g, ped, 'p')
    rect(g, 2, 2, 5, 2, 'l')
    rect(g, 8, 2, 11, 2, 'l')
    rect(g, 5, 4, 8, 4, 'l')
    rect(g, 4, 6, 9, 7, 'k')
    rect(g, 0, 5, 2, 5, 'l')
    rect(g, 11, 5, 13, 5, 'l')
    put(g, [(0, 2), (13, 2), (2, 8), (11, 8)], 'u')
    rect(g, 0, 8, 13, 9, 'g')
    rect(g, 5, 8, 8, 8, 's')
    rect(g, 6, 9, 7, 9, 's')
    e = elev_from([(0, 0, 13, 1, 2), (4, 0, 9, 1, 3), (2, 2, 5, 2, 2), (8, 2, 11, 2, 2), (5, 4, 8, 4, 3),
                   (1, 3, 1, 3, 1), (4, 3, 4, 3, 1), (9, 3, 9, 3, 1), (12, 3, 12, 3, 1), (3, 6, 3, 6, 1), (6, 5, 6, 5, 1), (10, 6, 10, 6, 1),
                   (0, 5, 2, 5, 2), (11, 5, 13, 5, 2)])
    return rows(g), e


WALKABLE = set('gdwfsovbFikp')

CHESTS = {
    'P': [{'id': 'c1', 'items': {'potion_s': 1}, 'gold': 30, 'ngItems': {'potion_m': 1}, 'ngGold': 60}],
    '1-1': [{'id': 'c1', 'items': {'potion_s': 2}, 'gold': 40, 'ngItems': {'potion_m': 1}, 'ngGold': 80},
            {'id': 'c2', 'items': {'leather_vest': 1}, 'gold': 0, 'ngItems': {'steel_mail': 1}, 'ngGold': 0}],
    '1-2': [{'id': 'c1', 'items': {'ether_s': 1, 'antidote': 1}, 'gold': 50, 'ngItems': {'ether_s': 2, 'revive_tear': 1}, 'ngGold': 100},
            {'id': 'c2', 'items': {'hunter_bow': 1}, 'gold': 0, 'ngItems': {'gale_spear': 1}, 'ngGold': 0}],
    '1-3': [{'id': 'c1', 'items': {'potion_m': 1}, 'gold': 80, 'ngItems': {'revive_tear': 1}, 'ngGold': 150},
            {'id': 'c2', 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'potion_m': 1}, 'ngGold': 0}],
}


def pick_chest_tiles(stage, n, avoid):
    """걸을 수 있는 빈 타일 중 가운데/가장자리를 골라 보물상자 좌표를 정한다."""
    taken = set(avoid)
    for e in stage.get('enemies', []):
        taken.add((e['x'], e['y']))
    for a in stage.get('allies', []):
        taken.add((a['x'], a['y']))
    # 상단(적 진영 주변)은 위험하므로 중간~하단에서 고르게
    cands = []
    for y in range(stage['mapH'] - 4, stage['mapH'] - 1):
        for x in range(stage['mapW']):
            if (x, y) in taken:
                continue
            if stage['ground'][y][x] in WALKABLE:
                cands.append((x, y))
    out = []
    step = max(1, len(cands) // (n + 1))
    for i in range(n):
        if not cands:
            break
        p = cands[min(len(cands) - 1, step * (i + 1) + i)]
        if p in out:
            continue
        out.append(p)
    return out


def mk_stage(sid, chapter, title, rec, bgm, mapfn, enemies, win, pre, post, rewards, **kw):
    ground, elev = mapfn()
    allies = kw.pop('allies', [{'id': 'arren', 'x': 6, 'y': 8}, {'id': 'riena', 'x': 5, 'y': 8}, {'id': 'nia', 'x': 7, 'y': 8}, {'id': 'ael', 'x': 8, 'y': 8}])
    props = kw.pop('props', [])
    deco = kw.pop('deco', [])
    mid = kw.pop('midTurnEvents', [])
    recMax = kw.pop('recLevelMax', rec + 2)
    st = {'id': sid, 'chapter': chapter, 'code': sid, 'title': title, 'recLevel': rec, 'recLevelMax': recMax,
          'bgm': bgm, 'attrText': kw.pop('attrText', '물 · 바람 · 땅 · 빛'), 'mapW': W, 'mapH': H,
          'ground': ground, 'elev': elev, 'props': props, 'deco': deco, 'allies': allies, 'enemies': enemies,
          'win': win, 'midTurnEvents': mid, 'pre': pre, 'post': post, 'rewards': rewards}
    st.update(kw)
    return sid, st


def mk_enemies(lst):
    out = []
    for i, it in enumerate(lst):
        if isinstance(it, tuple):
            out.append({'id': it[0], 'x': it[1], 'y': it[2]})
        else:
            out.append(it)
    return out


def ally4(ys=(8, 8, 8, 8), xs=(6, 5, 7, 8)):
    ids = ['arren', 'riena', 'nia', 'ael']
    return [{'id': ids[i], 'x': xs[i], 'y': ys[i]} for i in range(4)]


def gen_stages():
    s = load('stages')
    # v0.2.9 1회차 스테이지 — 보물상자만 추가 (기존 필드 불변) + 1-3에 NG+ 분기 B1 표식
    s['1-3']['branch'] = 'B1'
    for sid in ['P', '1-1', '1-2', '1-3']:
        st = s[sid]
        avoid = []
        tiles = pick_chest_tiles(st, len(CHESTS[sid]), avoid)
        chests = []
        for i, ch in enumerate(CHESTS[sid]):
            if i >= len(tiles):
                break
            d = dict(ch)
            d['x'], d['y'] = tiles[i]
            chests.append(d)
        st['chests'] = chests

    # ---------- 제2장 ----------
    s2 = [
        mk_stage('2-1', '2', '하르벤의 뒷골목', 7, 'battle', map_town,
                 mk_enemies([('bandit', 5, 1), ('bandit', 8, 0), ('bandit', 9, 2), ('mask_scout', 7, 2), ('mask_scout', 4, 0), ('dark_shaman', 6, 0)]),
                 {'type': 'annihilate', 'text': '적 전멸'}, 'ch2_1_pre', 'ch2_1_post',
                 {'gold': 900, 'items': {'potion_m': 2, 'steel_mail': 1}},
                 chests=[{'id': 'c1', 'x': 11, 'y': 8, 'items': {'potion_m': 1}, 'gold': 80, 'ngItems': {'potion_m': 2, 'revive_tear': 1}, 'ngGold': 160},
                         {'id': 'c2', 'x': 3, 'y': 7, 'items': {'squire_medal': 1}, 'gold': 0, 'ngItems': {'dawn_blade': 1}, 'ngGold': 0}]),
        mk_stage('2-2', '2', '밀수 창고의 비밀', 9, 'battle', map_port,
                 mk_enemies([('mask_knight', 4, 1), ('mask_knight', 9, 1), ('dark_shaman', 2, 0), ('dark_shaman', 11, 2), ('bandit', 6, 2), ('bandit', 8, 2)]),
                 {'type': 'annihilate', 'text': '적 전멸 · 밀서 입수'}, 'ch2_2_pre', 'ch2_2_post',
                 {'gold': 1000, 'items': {'duke_letter': 1, 'potion_m': 1}},
                 chests=[{'id': 'c1', 'x': 3, 'y': 8, 'items': {'ether_s': 2}, 'gold': 100, 'ngItems': {'ether_s': 2, 'revive_tear': 1}, 'ngGold': 200},
                         {'id': 'c2', 'x': 10, 'y': 8, 'items': {'dawn_blade': 1}, 'gold': 0, 'ngItems': {'dawn_crest': 1}, 'ngGold': 0}]),
        mk_stage('2-3', '2', '지하 수로의 추격전', 10, 'battle', map_sewer,
                 mk_enemies([('bandit', 5, 0), ('bandit', 8, 1), ('wolf', 4, 1), ('wolf', 9, 0), ('bandit_boss', 7, 0)]),
                 {'type': 'defeatBoss', 'boss': 'bandit_boss', 'text': '수로의 파수꾼 격파'}, 'ch2_3_pre', 'ch2_3_post',
                 {'gold': 1100, 'items': {'potion_m': 1}},
                 chests=[{'id': 'c1', 'x': 4, 'y': 8, 'items': {'antidote': 2}, 'gold': 80, 'ngItems': {'revive_tear': 1}, 'ngGold': 160},
                         {'id': 'c2', 'x': 9, 'y': 9, 'items': {'steel_mail': 1}, 'gold': 0, 'ngItems': {'gale_spear': 1}, 'ngGold': 0}]),
        mk_stage('2-4', '2', '왕도로 향하는 관문', 12, 'battle', map_gate,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('mask_knight', 6, 2), ('mask_archer', 4, 0), ('mask_archer', 9, 0), ('dark_shaman', 7, 0)]),
                 {'type': 'annihilate', 'text': '적 전멸 · 관문 돌파'}, 'ch2_4_pre', 'ch2_4_post',
                 {'gold': 1200, 'items': {'potion_m': 2}},
                 chests=[{'id': 'c1', 'x': 5, 'y': 8, 'items': {'ether_s': 1}, 'gold': 100, 'ngItems': {'ether_s': 2, 'potion_m': 1}, 'ngGold': 200},
                         {'id': 'c2', 'x': 8, 'y': 7, 'items': {'dawn_crest': 1}, 'gold': 0, 'ngItems': {'seven_star_oath': 0, 'squire_medal': 1}, 'ngGold': 0}]),
        mk_stage('2-5', '2', '루멘하트 성문 앞', 13, 'boss', map_gate,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('mask_knight', 6, 2), ('mask_archer', 4, 0), ('mask_archer', 9, 0)]),
                 {'type': 'annihilate', 'text': '성문 수비대 격파'}, 'ch2_5_pre', 'ch2_5_post',
                 {'gold': 1400, 'items': {'potion_m': 2, 'class_scroll': 1}}, sealOnClear='sea',
                 chests=[{'id': 'c1', 'x': 5, 'y': 9, 'items': {'revive_tear': 1}, 'gold': 150, 'ngItems': {'revive_tear': 1, 'potion_m': 1}, 'ngGold': 300},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'steel_mail': 1}, 'gold': 0, 'ngItems': {'gale_spear': 1}, 'ngGold': 0}]),
    ]

    # ---------- 제3장 ----------
    s3 = [
        mk_stage('3-1', '3', '왕도의 축제와 그림자', 14, 'battle', map_town,
                 mk_enemies([('bandit', 5, 1), ('bandit', 8, 0), ('bandit', 9, 2), ('mask_archer', 4, 0), ('mask_archer', 7, 2), ('dark_shaman', 6, 0)]),
                 {'type': 'annihilate', 'text': '암살자 전멸'}, 'ch3_1_pre', 'ch3_1_post',
                 {'gold': 1500, 'items': {'potion_m': 2}},
                 midTurnEvents=[{'turn': 2, 'dialogue': 'nv_ch3_1_mid', 'ngPlusOnly': True}],
                 chests=[{'id': 'c1', 'x': 4, 'y': 8, 'items': {'potion_m': 1}, 'gold': 100, 'ngItems': {'potion_m': 2, 'elixir': 1}, 'ngGold': 200},
                         {'id': 'c2', 'x': 9, 'y': 7, 'items': {'sun_rod': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1}, 'ngGold': 0}]),
        mk_stage('3-2', '3', '고대 숲의 수호자', 16, 'battle', map_forest,
                 mk_enemies([('wolf', 4, 1), ('wolf', 8, 1), ('wolf', 6, 2), ('mask_knight', 5, 0), ('mask_knight', 9, 0), ('dark_shaman', 7, 0), ('bandit', 6, 3)]),
                 {'type': 'annihilate', 'text': '적 전멸 · 숲의 별 수호'}, 'ch3_2_pre', 'ch3_2_post',
                 {'gold': 1600, 'items': {'potion_m': 2, 'class_scroll': 1}}, sealOnClear='forest',
                 chests=[{'id': 'c1', 'x': 4, 'y': 8, 'items': {'ether_s': 2}, 'gold': 120, 'ngItems': {'ether_s': 2, 'revive_tear': 1}, 'ngGold': 240},
                         {'id': 'c2', 'x': 9, 'y': 8, 'items': {'hunter_bow': 1}, 'gold': 0, 'ngItems': {'dawn_crest': 1, 'hunter_bow': 1}, 'ngGold': 0}]),
        mk_stage('3-3', '3', '설산의 봉인', 18, 'boss', map_snow,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('dark_shaman', 6, 1), ('dark_shaman', 7, 2), ('wolf', 8, 2), ('frost_mask_knight', 6, 2)]),
                 {'type': 'defeatBoss', 'boss': 'frost_mask_knight', 'text': '서리 가면의 기사 격파'}, 'ch3_3_pre', 'ch3_3_post',
                 {'gold': 1800, 'items': {'frost_shard': 1, 'class_scroll': 1}}, branch='ERN',
                 chests=[{'id': 'c1', 'x': 4, 'y': 9, 'items': {'antidote': 2, 'potion_m': 1}, 'gold': 120, 'ngItems': {'elixir': 1, 'potion_m': 1}, 'ngGold': 240},
                         {'id': 'c2', 'x': 9, 'y': 9, 'items': {'frost_shard': 1}, 'gold': 0, 'ngItems': {'frost_spear': 1}, 'ngGold': 0}]),
        mk_stage('3-4', '3', '별을 읽는 탑', 19, 'battle', map_tower,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('dark_shaman', 4, 1), ('dark_shaman', 9, 1), ('bandit_boss', 6, 1)]),
                 {'type': 'annihilate', 'text': '탑의 수호자 격파'}, 'ch3_4_pre', 'ch3_4_post',
                 {'gold': 2000, 'items': {'potion_m': 2}},
                 chests=[{'id': 'c1', 'x': 5, 'y': 8, 'items': {'ether_s': 2}, 'gold': 150, 'ngItems': {'elixir': 1}, 'ngGold': 300},
                         {'id': 'c2', 'x': 8, 'y': 8, 'items': {'dawn_blade': 1}, 'gold': 0, 'ngItems': {'dawn_crest': 1}, 'ngGold': 0}]),
        mk_stage('3-5', '3', '솔라리아 대성당의 배신', 21, 'boss', map_cathedral,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('mask_archer', 4, 1), ('mask_archer', 9, 1), ('dark_shaman', 6, 0), ('dark_shaman', 7, 0), ('royal_captain', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'royal_captain', 'text': '공작의 친위대장 격파'}, 'ch3_5_pre', 'ch3_5_post',
                 {'gold': 2200, 'items': {'potion_m': 2, 'class_scroll': 1}}, branch='B2',
                 chests=[{'id': 'c1', 'x': 4, 'y': 8, 'items': {'potion_m': 1}, 'gold': 150, 'ngItems': {'revive_tear': 1}, 'ngGold': 300},
                         {'id': 'c2', 'x': 9, 'y': 8, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'potion_m': 2}, 'ngGold': 0}]),
    ]

    # ---------- 제4장 ----------
    s4 = [
        mk_stage('4-1', '4', '추격의 언덕', 22, 'battle', map_meadow,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('mask_knight', 6, 2), ('mask_archer', 4, 0), ('mask_archer', 9, 0), ('dark_shaman', 7, 0)]),
                 {'type': 'annihilate', 'text': '적 전멸'}, 'ch4_1_pre', 'ch4_1_post',
                 {'gold': 2400, 'items': {'potion_m': 2}},
                 preIf={'flag': 'ch3_5_leonard_rescued', 'scene': 'nv_leonard_01'},
                 chests=[{'id': 'c1', 'x': 5, 'y': 8, 'items': {'ether_s': 2}, 'gold': 150, 'ngItems': {'elixir': 1}, 'ngGold': 300},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'steel_mail': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1}, 'ngGold': 0}]),
        mk_stage('4-2', '4', '황혼 교단의 제단', 24, 'battle', map_tower,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('dark_shaman', 4, 1), ('dark_shaman', 9, 1), ('dark_shaman', 6, 0), ('cult_bishop', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'cult_bishop', 'text': '교단 대주교 격파'}, 'ch4_2_pre', 'ch4_2_post',
                 {'gold': 2600, 'items': {'potion_m': 2, 'class_scroll': 1}},
                 midTurnEvents=[{'turn': 2, 'dialogue': 'nv_ch4_2_mid', 'spawn': [{'id': 'ciel', 'x': 7, 'y': 8}]}],
                 chests=[{'id': 'c1', 'x': 5, 'y': 9, 'items': {'potion_m': 2}, 'gold': 200, 'ngItems': {'revive_tear': 1, 'elixir': 1}, 'ngGold': 400},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'dawn_crest': 1}, 'gold': 0, 'ngItems': {'griffon_saddle': 1}, 'ngGold': 0}]),
        mk_stage('4-3', '4', '봉인의 탑 — 검은 해', 26, 'battle', map_tower,
                 mk_enemies([('mask_knight', 5, 1), ('mask_knight', 8, 1), ('mask_archer', 4, 1), ('mask_archer', 9, 1), ('dark_shaman', 6, 0), ('dark_shaman', 7, 0), ('cult_bishop', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'cult_bishop', 'text': '마도기사단장 격파'}, 'ch4_3_pre', 'ch4_3_post',
                 {'gold': 2800, 'items': {'potion_m': 3}},
                 preIf={'flag': 'recruited_ciel', 'scene': 'nv_ciel_01'},
                 chests=[{'id': 'c1', 'x': 5, 'y': 8, 'items': {'ether_s': 2}, 'gold': 200, 'ngItems': {'elixir': 1}, 'ngGold': 400},
                         {'id': 'c2', 'x': 8, 'y': 8, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'seven_star_oath': 0}, 'ngGold': 0}]),
        mk_stage('4-4', '4', '공작의 성채 발드렌', 28, 'boss', map_castle,
                 mk_enemies([('mask_knight', 4, 1), ('mask_knight', 9, 1), ('mask_knight', 6, 1), ('dark_shaman', 5, 1), ('dark_shaman', 8, 1), ('valdren', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'valdren', 'text': '발드렌 공작 격파'}, 'ch4_4_pre', 'ch4_4_post',
                 {'gold': 3000, 'items': {'potion_m': 3, 'class_scroll': 1}}, branch='B3',
                 chests=[{'id': 'c1', 'x': 5, 'y': 9, 'items': {'potion_m': 2}, 'gold': 250, 'ngItems': {'elixir': 1, 'revive_tear': 1}, 'ngGold': 500},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'steel_mail': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1}, 'ngGold': 0}]),
        mk_stage('4-5', '4', '최종 결전: 황혼의 별', 30, 'boss', map_h5,
                 mk_enemies([('nyx', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'nyx', 'text': '녹티스 격파'}, 'ch4_5_pre', 'ch4_5_post',
                 {'gold': 5000, 'items': {'potion_m': 3}}, sealOnClear=['dawn', 'forest', 'sea'], isFinal=True,
                 chests=[{'id': 'c1', 'x': 5, 'y': 9, 'items': {'revive_tear': 1, 'potion_m': 2}, 'gold': 300, 'ngItems': {'elixir': 2}, 'ngGold': 600},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 2}, 'ngGold': 0}]),
    ]

    # ---------- 숨은 별 H1~H5 ----------
    h = [
        mk_stage('H1', 'hidden', '서리 별의 빙궁', 31, 'boss', map_h1,
                 mk_enemies([('frost_sentinel', 4, 1), ('frost_sentinel', 9, 1), ('frost_sentinel', 6, 2), ('glacier_mage', 5, 0), ('glacier_mage', 8, 0), ('ice_wisp', 4, 2), ('ice_wisp', 9, 2), ('apostle_frost', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'apostle_frost', 'text': '서리의 사도 리프 격파'}, 'nv_h1_pre', 'nv_h1_post',
                 {'gold': 4000, 'items': {'class_scroll': 1, 'glacier_lance': 1, 'upgrade_stone': 3}}, sealOnClear='frost', recLevelMax=33,
                 gimmick={'type': 'ice'}, isHidden=True,
                 chests=[{'id': 'c1', 'x': 1, 'y': 8, 'items': {'potion_m': 2}, 'gold': 300, 'ngItems': {'potion_m': 3, 'revive_tear': 1}, 'ngGold': 600},
                         {'id': 'c2', 'x': 12, 'y': 9, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'elixir': 1}, 'ngGold': 0}]),
        mk_stage('H2', 'hidden', '바람 별의 하늘 유적', 33, 'boss', map_h2,
                 mk_enemies([('storm_harpy', 4, 1), ('storm_harpy', 9, 1), ('sky_wyvern', 6, 3), ('sky_wyvern', 9, 5), ('sky_seraph', 4, 5), ('sky_seraph', 7, 4), ('apostle_wind', 6, 3)]),
                 {'type': 'defeatBoss', 'boss': 'apostle_wind', 'text': '바람의 사도 젠 격파'}, 'nv_h2_pre', 'nv_h2_post',
                 {'gold': 4200, 'items': {'class_scroll': 1, 'sky_feather_lance': 1, 'upgrade_stone': 3}}, sealOnClear='wind', recLevelMax=36,
                 gimmick={'type': 'updraft'}, isHidden=True,
                 domes=None,
                 chests=[{'id': 'c1', 'x': 1, 'y': 8, 'items': {'potion_m': 2}, 'gold': 300, 'ngItems': {'elixir': 1, 'potion_m': 2}, 'ngGold': 600},
                         {'id': 'c2', 'x': 12, 'y': 8, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'revive_tear': 1}, 'ngGold': 0}]),
        mk_stage('H3', 'hidden', '황금 별의 왕실 묘소', 35, 'boss', map_h3,
                 mk_enemies([('tomb_knight', 4, 1), ('tomb_knight', 9, 1), ('gilded_golem', 6, 1), ('gilded_golem', 4, 0), ('void_priest', 8, 0), ('apostle_gold', 6, 2)]),
                 {'type': 'defeatBoss', 'boss': 'apostle_gold', 'text': '황금의 사도 오르 격파'}, 'nv_h3_pre', 'nv_h3_post',
                 {'gold': 4400, 'items': {'class_scroll': 1, 'prince_circlet': 1, 'upgrade_stone': 4}}, sealOnClear='gold', recLevelMax=37,
                 gimmick={'type': 'sealDoors', 'doors': [[3, 3], [3, 4], [10, 3], [10, 4]], 'need': 'leonard'}, requireCompanion='leonard', isHidden=True,
                 chests=[{'id': 'c1', 'x': 5, 'y': 9, 'items': {'potion_m': 2}, 'gold': 350, 'ngItems': {'elixir': 1, 'revive_tear': 1}, 'ngGold': 700},
                         {'id': 'c2', 'x': 8, 'y': 9, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'potion_m': 2}, 'ngGold': 0}]),
        mk_stage('H4', 'hidden', '하늘의 별 · 천공 제단', 37, 'boss', map_h4,
                 mk_enemies([('sky_seraph', 3, 2), ('sky_seraph', 10, 2), ('sky_seraph', 6, 4), ('sky_wyvern', 5, 0), ('twilight_priest', 8, 0), ('apostle_sky', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'apostle_sky', 'text': '하늘의 사도 카엘 격파'}, 'nv_h4_pre', 'nv_h4_post',
                 {'gold': 4600, 'items': {'class_scroll': 1, 'sky_wing_crest': 1, 'upgrade_stone': 4}}, sealOnClear='sky', recLevelMax=39,
                 gimmick={'type': 'radiance', 'pedestals': [[2, 3], [11, 3], [6, 5]], 'need': 3}, isHidden=True,
                 chests=[{'id': 'c1', 'x': 6, 'y': 8, 'items': {'potion_m': 2}, 'gold': 400, 'ngItems': {'elixir': 1, 'revive_tear': 1}, 'ngGold': 800},
                         {'id': 'c2', 'x': 7, 'y': 9, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 1, 'elixir': 1}, 'ngGold': 0}]),
        mk_stage('H5', 'hidden', '진 결전 — 황혼의 별 녹티스', 39, 'boss', map_h5,
                 mk_enemies([('nyx_true', 6, 1)]),
                 {'type': 'defeatBoss', 'boss': 'nyx_true', 'text': '녹티스 4페이즈 격파 + 별의 좌대 7기 봉인'}, 'nv_h5_pre', 'nv_h5_post',
                 {'gold': 10000, 'items': {'seven_star_oath': 1, 'upgrade_stone': 5}}, recLevelMax=40,
                 gimmick={'type': 'pedestals', 'pedestals': [[1, 3], [4, 3], [9, 3], [12, 3], [3, 6], [6, 5], [10, 6]],
                          'supports': ['leonard', 'karnon', 'ern', 'ciel']},
                 isHidden=True, isTrueFinal=True, noAutoHeal=True,
                 chests=[{'id': 'c1', 'x': 6, 'y': 8, 'items': {'revive_tear': 1, 'potion_m': 2}, 'gold': 500, 'ngItems': {'elixir': 2, 'revive_tear': 1}, 'ngGold': 1000},
                         {'id': 'c2', 'x': 7, 'y': 9, 'items': {'class_scroll': 1}, 'gold': 0, 'ngItems': {'class_scroll': 2, 'seven_star_oath': 1}, 'ngGold': 0}]),
    ]
    # domes=None 제거
    for _, st in h:
        st.pop('domes', None)
    for sid, st in s2 + s3 + s4 + h:
        s[sid] = st
    # 보물상자 좌표가 아군·적군 시작 칸과 겹치면 가까운 빈 걸을 수 있는 타일로 이동
    for sid, st in s.items():
        occ = set((a['x'], a['y']) for a in st.get('allies', [])) | set((e['x'], e['y']) for e in st.get('enemies', []))
        for ch in st.get('chests', []):
            if (ch['x'], ch['y']) in occ or st['ground'][ch['y']][ch['x']] not in WALKABLE:
                found = None
                for r in range(1, 9):
                    for dy in range(-r, r + 1):
                        for dx in range(-r, r + 1):
                            if abs(dx) + abs(dy) != r:
                                continue
                            nx, ny = ch['x'] + dx, ch['y'] + dy
                            if 0 <= nx < st['mapW'] and 0 <= ny < st['mapH'] and (nx, ny) not in occ and st['ground'][ny][nx] in WALKABLE:
                                found = (nx, ny); break
                        if found: break
                    if found: break
                if found:
                    ch['x'], ch['y'] = found
                    occ.add(found)
    save('stages', s)

    # ---------- 추가 적 (3-3·3-5·4-2·4-4·4-5 보스, 재료) ----------
    e = load('enemies')
    Wp = lambda n, mn, mx, el: {'name': n, 'rangeMin': mn, 'rangeMax': mx, 'element': el}

    def enemy(id, name, kind, sprite, level, hp, mp, atk, def_, agi, mov, moveType, weapon, attackSkill, skills, ai, size, gold, exp, **kw):
        d = {'id': id, 'name': name, 'kind': kind, 'sprite': sprite, 'portrait': None, 'level': level, 'hp': hp, 'mp': mp,
             'atk': atk, 'def': def_, 'agi': agi, 'mov': mov, 'moveType': moveType, 'weapon': weapon,
             'attackSkill': attackSkill, 'skills': skills, 'ai': ai, 'size': size, 'exp': exp, 'gold': gold, 'drops': []}
        d.update(kw)
        return d
    extra = [
        enemy('frost_mask_knight', '서리 가면의 기사', 'boss', 'u_darkknight', 18, 320, 60, 44, 28, 16, 4, 'walk', Wp('서리 가면의 창', 1, 2, 'water'), 'frost_breath', ['absolute_zero', 'glacial_field'], 'boss', 1.3, 600, 220,
              phases=[{'hp': 320, 'name': '서리 가면의 기사', 'hpPct': 0.5, 'atkMult': 1.1, 'invuln': 0, 'line': '공작…… 님은…… 이미…….', 'unlock': ['absolute_zero']}]),
        enemy('royal_captain', '공작의 친위대장', 'boss', 'u_darkknight', 21, 380, 30, 46, 30, 17, 4, 'walk', Wp('친위대 미늘창', 1, 2, 'none'), 'halberd_cleave', ['whirlwind'], 'boss', 1.3, 700, 250,
              phases=[{'hp': 380, 'name': '공작의 친위대장', 'hpPct': 0.5, 'atkMult': 1.1, 'invuln': 0, 'line': '대성당을 나갈 수는 없다!', 'unlock': ['whirlwind']}]),
        enemy('cult_bishop', '교단 대주교', 'boss', 'u_shaman', 24, 420, 80, 48, 24, 16, 4, 'walk', Wp('그늘별의 기도', 1, 2, 'dark'), 'dark_bolt', ['dark_heal', 'curse_weaken'], 'boss_caster', 1.25, 800, 280,
              phases=[{'hp': 420, 'name': '교단 대주교', 'hpPct': 0.5, 'atkMult': 1.1, 'invuln': 0, 'line': '봉인은 이미 풀렸다……!', 'unlock': ['curse_weaken', 'dark_heal']}]),
        enemy('valdren', '발드렌 공작', 'boss', 'u_darkknight', 28, 560, 60, 54, 34, 18, 4, 'walk', Wp('공작의 성검', 1, 1, 'none'), 'slash', ['whirlwind', 'curse_weaken'], 'boss', 1.4, 900, 320,
              phases=[{'hp': 560, 'name': '발드렌 공작', 'line': '나는 왕국을 구하려 했다.'},
                      {'hp': 560, 'hpPct': 0.5, 'atkMult': 1.15, 'invuln': 1, 'line': '……늦었다. 이미…… 별이 깨어났다.', 'unlock': ['whirlwind', 'curse_weaken']}]),
        enemy('nyx', '황혼의 별 녹티스', 'boss', 'u_karnon', 30, 700, 100, 58, 30, 20, 4, 'walk', Wp('황혼의 검', 1, 2, 'dark'), 'dark_bolt', ['flame_wave', 'curse_weaken'], 'boss', 1.4, 1500, 400,
              phases=[{'hp': 700, 'name': '녹티스 · 1페이즈', 'line': '검은 해가 강림한다.'},
                      {'hp': 800, 'hpPct': 0.66, 'atkMult': 1.10, 'invuln': 1, 'line': '황혼이 하늘을 덮는다.', 'unlock': ['flame_wave', 'curse_weaken']},
                      {'hp': 900, 'hpPct': 0.33, 'atkMult': 1.20, 'invuln': 1, 'line': '그늘별은 영원하다!', 'unlock': ['ember_roar']}]),
    ]
    for x in extra:
        e[x['id']] = x
    save('enemies', e)

    it = load('items')
    it['keyItems'].update({
        'upgrade_stone': {'id': 'upgrade_stone', 'name': '강화석', 'desc': '장비 강화에 쓰이는 별빛이 담긴 돌. 숨겨진 스테이지에서 얻는다.'},
    })
    save('items', it)


def gen_chapters():
    c = load('chapters')
    for ch in c['chapters']:
        if ch['id'] == '2':
            ch['stages'] = ['2-1', '2-2', '2-3', '2-4', '2-5']
            ch['unlocked'] = True
            ch['desc'] = '항구 도시 하르벤에서 공작의 밀서를 쫓아 왕도 루멘하트로 향한다.'
        if ch['id'] == '3':
            ch['stages'] = ['3-1', '3-2', '3-3', '3-4', '3-5']
            ch['unlocked'] = True
            ch['desc'] = '왕도 루멘하트의 축제 이면과 고대 숲, 설산 성소, 그리고 대성당의 배신.'
        if ch['id'] == '4':
            ch['stages'] = ['4-1', '4-2', '4-3', '4-4', '4-5']
            ch['unlocked'] = True
            ch['desc'] = '근위대장 카시안과 함께 황혼 교단에 맞서 최종 결전을 벌인다.'
    hidden = {'id': 'hidden', 'label': '숨은 별', 'title': '숨은 별 · 일곱 인장', 'shortTitle': '숨은 별',
              'node': {'x': 520, 'y': 200, 'size': 92}, 'unlocked': False, 'thumbnail': 'assets/bg/bg_shrine.webp',
              'recLevel': '31 ~ 40', 'attributes': ['water', 'wind', 'earth', 'light'], 'winText': '사도 격파 · 진 결전',
              'stages': ['H1', 'H2', 'H3', 'H4', 'H5'],
              'desc': '서리 별·바람 별·황금 별·하늘의 별 — 남은 네 인장을 되찾아 일곱 별의 서약을 완성한다.'}
    c['chapters'] = [ch for ch in c['chapters'] if ch['id'] != 'hidden'] + [hidden]
    save('chapters', c)


def main():
    gen_stages()
    gen_chapters()


if __name__ == '__main__':
    main()
