#!/usr/bin/env python3
"""NEON BREACH のJSONデータをチェックするツール。

使い方:
    python3 tools/validate.py
    python3 tools/validate.py --quiet

JSONを編集したあとに実行すると、行番号付きでエラーを表示します。
ゲーム本体はJavaScriptで同じようなチェックをしますが、こちらは起動前に確認できます。
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
errors = []
warnings = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def load(path):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        err(f'{path.relative_to(ROOT)} が見つかりません')
    except json.JSONDecodeError as e:
        err(f'{path.relative_to(ROOT)} のJSONが壊れています（{e.lineno}行目、{e.colno}列目）: {e.msg}')
    except Exception as e:
        err(f'{path.relative_to(ROOT)} を読めません: {e}')
    return None


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def need(cond, msg):
    if not cond:
        err(msg)
    return cond


def validate_config(cfg):
    if not need(isinstance(cfg, dict), 'config.json のルートは { } で囲んでください'):
        return
    for key in ('game', 'player', 'render', 'waves', 'audio'):
        need(key in cfg, f'config.json に "{key}" がありません')
    player = cfg.get('player', {})
    for key in ('maxHealth', 'maxShield', 'walkSpeed', 'sprintSpeed', 'jumpVelocity', 'gravity', 'radius', 'height', 'eyeHeight'):
        need(is_num(player.get(key)) and player.get(key) > 0, f'config.json の player.{key} は正の数にしてください')
    render = cfg.get('render', {})
    for key in ('renderScale', 'minRenderScale', 'maxRenderScale'):
        need(is_num(render.get(key)) and 0.1 <= render.get(key) <= 1.5, f'config.json の render.{key} は 0.1〜1.5 にしてください')
    if is_num(render.get('renderScale')) and is_num(render.get('minRenderScale')) and render['renderScale'] < render['minRenderScale']:
        warn('config.json の render.renderScale が minRenderScale より小さいです')


def validate_weapons(file):
    if not need(isinstance(file, dict) and isinstance(file.get('weapons'), list) and file['weapons'], 'weapons.json の weapons は1つ以上の配列にしてください'):
        return set()
    ids = set()
    for i, w in enumerate(file['weapons']):
        where = f'weapons.json の weapons[{i}]'
        if not need(isinstance(w, dict), f'{where} は {{ }} で囲んだオブジェクトにしてください'):
            continue
        wid = w.get('id')
        need(isinstance(wid, str) and wid, f'{where} に id（文字列）がありません')
        if isinstance(wid, str):
            need(wid not in ids, f'weapons.json で id "{wid}" が重複しています')
            ids.add(wid)
        for key in ('name', 'type', 'model', 'sound', 'color'):
            need(isinstance(w.get(key), str) and w.get(key), f'{where} に {key}（文字列）がありません')
        for key in ('damage', 'magazine', 'fireRate', 'reloadTime', 'range'):
            need(is_num(w.get(key)) and w.get(key) > 0, f'{where} の {key} は正の数にしてください')
        for key in ('spread', 'recoil'):
            need(is_num(w.get(key)) and w.get(key) >= 0, f'{where} の {key} は 0 以上にしてください')
        need(isinstance(w.get('auto'), bool), f'{where} の auto は true / false にしてください')
        need(w.get('model') in ('pistol', 'smg', 'shotgun'), f'{where} の model は pistol / smg / shotgun のどれかにしてください（新しい見た目を追加するには js/weapons.js を編集）')
        if w.get('pellets') is not None:
            need(isinstance(w['pellets'], int) and w['pellets'] >= 1, f'{where} の pellets は1以上の整数にしてください')
        if w.get('reserveMax') is not None:
            need(is_num(w['reserveMax']) and (w['reserveMax'] >= 0 or w['reserveMax'] == -1), f'{where} の reserveMax は 0 以上、または無限を表す -1 にしてください')
    need(len(file['weapons']) <= 9, '武器は最大9個までです（キー1〜9で切り替えます）')
    return ids


def validate_enemies(file):
    if not need(isinstance(file, dict) and isinstance(file.get('enemies'), list) and file['enemies'], 'enemies.json の enemies は1つ以上の配列にしてください'):
        return set()
    ids = set()
    for i, e in enumerate(file['enemies']):
        where = f'enemies.json の enemies[{i}]'
        if not need(isinstance(e, dict), f'{where} は {{ }} で囲んだオブジェクトにしてください'):
            continue
        eid = e.get('id')
        need(isinstance(eid, str) and eid, f'{where} に id（文字列）がありません')
        if isinstance(eid, str):
            need(eid not in ids, f'enemies.json で id "{eid}" が重複しています')
            ids.add(eid)
        for key in ('name', 'shape', 'behavior', 'color'):
            need(isinstance(e.get(key), str) and e.get(key), f'{where} に {key}（文字列）がありません')
        for key in ('health', 'speed', 'radius', 'height', 'attackDamage', 'attackRange', 'attackCooldown', 'score'):
            need(is_num(e.get(key)) and e.get(key) >= 0, f'{where} の {key} は 0 以上にしてください')
        need(e.get('health', 0) > 0, f'{where} の health は正の数にしてください')
        need(e.get('radius', 0) > 0, f'{where} の radius は正の数にしてください')
        if e.get('shape') not in ('drone', 'sentry', 'brute'):
            warn(f'{where} の shape "{e.get("shape")}" は未対応です。drone として表示されます')
        if e.get('behavior') not in ('chase', 'turret', 'brute'):
            warn(f'{where} の behavior "{e.get("behavior")}" は未対応です。chase として動作します')
    return ids


def validate_waves(file, enemy_ids):
    if not need(isinstance(file, dict) and isinstance(file.get('waves'), list) and file['waves'], 'waves.json の waves は1つ以上の配列にしてください'):
        return 0
    for i, wave in enumerate(file['waves']):
        where = f'waves.json の waves[{i}]'
        if not need(isinstance(wave, dict), f'{where} は {{ }} で囲んだオブジェクトにしてください'):
            continue
        need(isinstance(wave.get('name'), str) and wave.get('name'), f'{where} に name（文字列）がありません')
        groups = wave.get('groups')
        if not need(isinstance(groups, list) and groups, f'{where} に groups（1つ以上の配列）がありません'):
            continue
        for j, g in enumerate(groups):
            gw = f'{where}.groups[{j}]'
            if not need(isinstance(g, dict), f'{gw} は {{ }} で囲んだオブジェクトにしてください'):
                continue
            eid = g.get('enemy')
            need(isinstance(eid, str) and eid in enemy_ids, f'{gw} の enemy "{eid}" は enemies.json に存在しません')
            need(isinstance(g.get('count'), int) and g['count'] > 0, f'{gw} の count は1以上の整数にしてください')
        if wave.get('maxAlive') is not None:
            need(isinstance(wave['maxAlive'], int) and wave['maxAlive'] > 0, f'{where} の maxAlive は1以上の整数にしてください')
        if wave.get('spawnInterval') is not None:
            need(is_num(wave['spawnInterval']) and wave['spawnInterval'] > 0, f'{where} の spawnInterval は正の数にしてください')
    return len(file['waves'])


def validate_level(path, level, wave_count):
    name = f'levels/{path.name}'
    if not need(isinstance(level, dict), f'{name} のルートは {{ }} で囲んでください'):
        return None
    for key in ('id', 'name', 'size', 'playerStart', 'walls', 'spawnPoints', 'pickups'):
        need(key in level, f'{name} に "{key}" がありません')
    size = level.get('size', {})
    need(is_num(size.get('w')) and is_num(size.get('d')) and size.get('w', 0) > 4 and size.get('d', 0) > 4, f'{name} の size.w / size.d は4より大きい数にしてください')
    start = level.get('playerStart', {})
    need(is_num(start.get('x')) and is_num(start.get('z')), f'{name} の playerStart に x と z を数値で指定してください')
    walls = level.get('walls', [])
    if not need(isinstance(walls, list), f'{name} の walls は配列にしてください'):
        return level
    for i, wall in enumerate(walls):
        w = f'{name} の walls[{i}]'
        if not need(isinstance(wall, dict), f'{w} は {{ }} で囲んでください'):
            continue
        for key in ('x', 'z', 'w', 'd', 'h'):
            need(is_num(wall.get(key)), f'{w} に {key}（数値）がありません')
        if all(is_num(wall.get(k)) for k in ('w', 'd', 'h')):
            need(wall['w'] > 0 and wall['d'] > 0 and wall['h'] > 0, f'{w} の w / d / h は正の数にしてください')

    half_w = size.get('w', 0) / 2 if is_num(size.get('w')) else 0
    half_d = size.get('d', 0) / 2 if is_num(size.get('d')) else 0
    if is_num(start.get('x')) and is_num(start.get('z')):
        need(abs(start['x']) < half_w and abs(start['z']) < half_d,
             f'{name} の playerStart がステージの外にあります（x:{start["x"]}, z:{start["z"]}）')
        for j, wall in enumerate(walls):
            if not isinstance(wall, dict):
                continue
            if all(is_num(wall.get(k)) for k in ('x', 'z', 'w', 'd', 'h')) and wall['h'] > 0.5:
                if abs(start['x'] - wall['x']) < wall['w'] / 2 + 0.6 and abs(start['z'] - wall['z']) < wall['d'] / 2 + 0.6:
                    err(f'{name} の playerStart が walls[{j}] の壁に近すぎます（x:{start["x"]}, z:{start["z"]}）')
    spawns = level.get('spawnPoints', [])
    if need(isinstance(spawns, list) and spawns, f'{name} の spawnPoints は1つ以上の配列にしてください'):
        for i, p in enumerate(spawns):
            if not need(isinstance(p, dict) and is_num(p.get('x')) and is_num(p.get('z')), f'{name} の spawnPoints[{i}] に x と z を数値で指定してください'):
                continue
            need(abs(p['x']) < half_w and abs(p['z']) < half_d, f'{name} の spawnPoints[{i}] がステージの外にあります')
            for j, wall in enumerate(walls):
                if not isinstance(wall, dict):
                    continue
                if all(is_num(wall.get(k)) for k in ('x', 'z', 'w', 'd', 'h')) and wall['h'] > 0.5:
                    if abs(p['x'] - wall['x']) < wall['w'] / 2 + 0.6 and abs(p['z'] - wall['z']) < wall['d'] / 2 + 0.6:
                        err(f'{name} の spawnPoints[{i}] が walls[{j}] の壁に近すぎます（x:{p["x"]}, z:{p["z"]}）')

    pickups = level.get('pickups', [])
    if need(isinstance(pickups, list), f'{name} の pickups は配列にしてください'):
        for i, p in enumerate(pickups):
            need(isinstance(p, dict) and p.get('type') in ('health', 'shield', 'ammo'), f'{name} の pickups[{i}].type は health / shield / ammo のどれかにしてください')
            need(is_num(p.get('x')) and is_num(p.get('z')), f'{name} の pickups[{i}] に x と z を数値で指定してください')
            if isinstance(p, dict) and is_num(p.get('x')) and is_num(p.get('z')):
                need(abs(p['x']) < half_w and abs(p['z']) < half_d,
                     f'{name} の pickups[{i}] がステージの外にあります（x:{p["x"]}, z:{p["z"]}）')

    lights = level.get('lights', [])
    need(isinstance(lights, list), f'{name} の lights は配列にしてください')
    if isinstance(lights, list) and len(lights) > 4:
        warn(f'{name} の lights が {len(lights)} 個あります。Raspberry Pi 400 などの低性能環境では3個以下を推奨します')
    if isinstance(lights, list):
        for i, light in enumerate(lights):
            need(isinstance(light, dict) and all(is_num(light.get(k)) for k in ('x', 'y', 'z', 'intensity')),
                 f'{name} の lights[{i}] に x, y, z, intensity（数値）を指定してください')
            need(isinstance(light, dict) and isinstance(light.get('color'), str),
                 f'{name} の lights[{i}] に color（"#22e0ff" 形式）を指定してください')
    need(isinstance(level.get('neon', []), list), f'{name} の neon は配列にしてください')
    need(isinstance(level.get('billboards', []), list), f'{name} の billboards は配列にしてください')
    for key in ('neon', 'billboards'):
        items = level.get(key, [])
        if not isinstance(items, list):
            continue
        for i, item in enumerate(items):
            if not isinstance(item, dict):
                err(f'{name} の {key}[{i}] は {{ }} で囲んでください')
                continue
            required = ('x', 'z', 'w', 'h') if key == 'neon' else ('x', 'z', 'w', 'h', 'text')
            for field in required:
                if field == 'text':
                    need(isinstance(item.get(field), str) and item.get(field), f'{name} の {key}[{i}] に {field}（文字列）を指定してください')
                else:
                    need(is_num(item.get(field)), f'{name} の {key}[{i}] に {field}（数値）を指定してください')
            if key == 'neon':
                need(is_num(item.get('d')), f'{name} の neon[{i}] に d（奥行き、数値）を指定してください')
            else:
                need(isinstance(item.get('color'), str), f'{name} の billboards[{i}] に color（"#22e0ff" 形式）を指定してください')
    return level


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--quiet', action='store_true')
    args = parser.parse_args()

    print('NEON BREACH データチェック')
    print('-' * 48)
    config = load(DATA / 'config.json')
    if config:
        validate_config(config)
    weapons = load(DATA / 'weapons.json')
    weapon_ids = validate_weapons(weapons) if weapons else set()
    enemies = load(DATA / 'enemies.json')
    enemy_ids = validate_enemies(enemies) if enemies else set()
    waves = load(DATA / 'waves.json')
    wave_count = validate_waves(waves, enemy_ids) if waves else 0

    index = load(DATA / 'levels' / 'index.json')
    levels = []
    if index:
        files = index.get('levels')
        if need(isinstance(files, list) and files, 'levels/index.json の levels はファイル名の配列にしてください'):
            for fname in files:
                if not isinstance(fname, str):
                    err('levels/index.json の levels にはファイル名（文字列）を入れてください')
                    continue
                p = DATA / 'levels' / fname
                level = load(p)
                if level:
                    validate_level(p, level, wave_count)
                    levels.append(level)
    ids = [l.get('id') for l in levels if isinstance(l, dict)]
    if len(ids) != len(set(ids)):
        err('レベルidが重複しています')

    for w in warnings:
        print(f'  [警告] {w}')
    for e in errors:
        print(f'  [エラー] {e}')

    print('-' * 48)
    if errors:
        print(f'結果: エラー {len(errors)} 件 / 警告 {len(warnings)} 件')
        print('上のメッセージを直してから、もう一度実行してください。')
        return 1
    print(f'OK: 武器 {len(weapon_ids)} 種 / 敵 {len(enemy_ids)} 種 / ウェーブ {wave_count} / ステージ {len(levels)}')
    print('JSONは正しく読み込めます。')
    return 0


if __name__ == '__main__':
    sys.exit(main())
