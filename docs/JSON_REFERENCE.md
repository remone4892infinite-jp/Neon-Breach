# NEON BREACH JSON リファレンス

このページでは、NEON BREACH のゲーム内容を定義している JSON ファイルの書き方を説明します。プログラミングの経験がなくても、既存のデータをコピーして数値を変えるところから始められるように書いています。

ゲームのデータはすべて `data/` フォルダにあります。JSON を編集したら、ゲームを再読み込み（`F5`）する前に、必ず次のコマンドでチェックしてください。

```bash
python3 tools/validate.py
```

## 1. JSON の基本

JSON は、データを `{ }`（オブジェクト）と `[ ]`（配列）で表すテキスト形式です。次のルールを守ってください。

- 文字列は `"name": "VECTOR-9"` のようにダブルクォートで囲む
- 数値は `"damage": 30` のようにそのまま書く（クォートで囲まない）
- 真偽値は `true` または `false`
- 色は `"#22e0ff"` のような 16 進数の文字列
- 最後の項目の後ろにカンマを置かない
- `//` や `/* */` のコメントは書けない
- ファイルは UTF-8 で保存する
- `id` はファイル内で重複させない

JSON の括弧やカンマを間違えると、ゲームは読み込みエラーになります。`tools/validate.py` は、間違っている行と列を教えてくれます。

## 2. config.json

ゲーム全体の基本的な数値を設定します。

```json
{
  "game": {
    "title": "NEON BREACH",
    "subtitle": "ネオン・ブリーチ",
    "version": "1.0.0"
  },
  "player": {
    "maxHealth": 100,
    "maxShield": 50,
    "shieldRegenDelay": 6.0,
    "shieldRegenRate": 14,
    "walkSpeed": 5.4,
    "sprintSpeed": 8.0,
    "acceleration": 38,
    "airAcceleration": 9,
    "jumpVelocity": 6.6,
    "gravity": 21,
    "radius": 0.38,
    "height": 1.75,
    "eyeHeight": 1.6,
    "stepHeight": 0.46,
    "mouseSensitivity": 0.0022,
    "invertY": false,
    "fov": 76,
    "sprintFov": 82
  },
  "render": {
    "renderScale": 0.75,
    "minRenderScale": 0.5,
    "maxRenderScale": 1.0,
    "adaptiveResolution": true,
    "targetFps": 57,
    "maxParticles": 240,
    "maxPixelRatio": 1.0
  },
  "waves": {
    "firstWaveDelay": 3.0,
    "intermission": 6.0,
    "waveClearHeal": 20,
    "scorePerWave": 250
  },
  "combo": {
    "window": 3.5,
    "max": 5
  },
  "audio": {
    "masterVolume": 0.75
  }
}
```

### game

| キー | 型 | 説明 |
| --- | --- | --- |
| `title` | 文字列 | ゲームタイトル（画面表示用） |
| `subtitle` | 文字列 | サブタイトル（日本語表記） |
| `version` | 文字列 | バージョン表記 |

### player

| キー | 型 | 説明 | 目安 |
| --- | --- | --- | --- |
| `maxHealth` | 数値 | 最大ヘルス | 100 |
| `maxShield` | 数値 | 最大シールド | 50 |
| `shieldRegenDelay` | 数値 | ダメージ後、シールド回復が始まるまでの秒数 | 6.0 |
| `shieldRegenRate` | 数値 | 1 秒あたりのシールド回復量 | 14 |
| `walkSpeed` | 数値 | 通常移動の速さ（m/秒） | 5.4 |
| `sprintSpeed` | 数値 | ダッシュ時の速さ（m/秒） | 8.0 |
| `acceleration` | 数値 | 地上での加速の強さ | 38 |
| `airAcceleration` | 数値 | 空中での加速の強さ | 9 |
| `jumpVelocity` | 数値 | ジャンプの初速 | 6.6 |
| `gravity` | 数値 | 重力の強さ | 21 |
| `radius` | 数値 | プレイヤーの当たり判定の半径 | 0.38 |
| `height` | 数値 | プレイヤーの当たり判定の高さ | 1.75 |
| `eyeHeight` | 数値 | カメラ（目）の高さ | 1.6 |
| `stepHeight` | 数値 | 乗り越えられる段差の高さ | 0.46 |
| `mouseSensitivity` | 数値 | マウス感度の初期値 | 0.0022 |
| `invertY` | 真偽値 | マウスの上下を反転するか | false |
| `fov` | 数値 | 通常時の視野角 | 76 |
| `sprintFov` | 数値 | ダッシュ時の視野角 | 82 |

ゲーム内の設定画面で変更した内容は `localStorage` に保存され、`config.json` の値より優先されます。設定を初期化したいときは、ブラウザの開発者ツールで `localStorage.clear()` を実行するか、設定画面で変更してください。

### render

| キー | 型 | 説明 |
| --- | --- | --- |
| `renderScale` | 数値 | 起動時の内部解像度（0.1〜1.5、標準 0.75） |
| `minRenderScale` | 数値 | 自動調整の下限（標準 0.5） |
| `maxRenderScale` | 数値 | 自動調整の上限（標準 1.0） |
| `adaptiveResolution` | 真偽値 | 自動解像度調整を有効にするか |
| `targetFps` | 数値 | 自動調整の目標 FPS（標準 57） |
| `maxParticles` | 数値 | パーティクルの最大数（標準 240） |
| `maxPixelRatio` | 数値 | デバイスピクセル比の上限（標準 1.0） |

Raspberry Pi 400 などの低性能環境では `renderScale` を 0.5〜0.75、`maxPixelRatio` を 1.0 にするのがおすすめです。`minRenderScale` を小さくしすぎると画質が粗くなるため、0.5 程度が目安です。

### waves

| キー | 型 | 説明 |
| --- | --- | --- |
| `firstWaveDelay` | 数値 | ゲーム開始から最初のウェーブまでの秒数 |
| `intermission` | 数値 | ウェーブクリア後のインターバル秒数 |
| `waveClearHeal` | 数値 | ウェーブクリア時に回復するヘルス量 |
| `scorePerWave` | 数値 | ウェーブクリアボーナスの基準値 |

### combo

| キー | 型 | 説明 |
| --- | --- | --- |
| `window` | 数値 | コンボが切れるまでの秒数 |
| `max` | 数値 | コンボ倍率の上限 |

### audio

| キー | 型 | 説明 |
| --- | --- | --- |
| `masterVolume` | 数値 | 効果音の初期音量（0〜1） |

## 3. weapons.json

武器の一覧です。配列 `weapons` に武器オブジェクトを並べます。武器は最大 9 個までで、`1`〜`9` キーで切り替わります。

```json
{
  "weapons": [
    {
      "id": "vector",
      "name": "VECTOR-9",
      "shortName": "VECTOR",
      "type": "ピストル",
      "description": "信頼性の高い制式サイドアーム。予備弾薬は無限。",
      "model": "pistol",
      "sound": "pistol",
      "color": "#6fe7ff",
      "damage": 30,
      "pellets": 1,
      "spread": 0.003,
      "fireRate": 4.0,
      "auto": false,
      "magazine": 12,
      "reserveMax": -1,
      "reloadTime": 1.0,
      "range": 90,
      "recoil": 0.016,
      "kick": 0.1,
      "headshotMultiplier": 2.0,
      "falloffStart": 40,
      "falloffEnd": 80,
      "minDamageFactor": 0.7
    }
  ]
}
```

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `id` | 文字列 | はい | 武器の内部 ID。ほかと重複させない |
| `name` | 文字列 | はい | 画面に表示する武器名 |
| `shortName` | 文字列 | いいえ | HUD 用の短い名前 |
| `type` | 文字列 | はい | 「ピストル」「サブマシンガン」などの分類 |
| `description` | 文字列 | いいえ | 武器の説明文 |
| `model` | 文字列 | はい | `pistol` / `smg` / `shotgun` のどれか |
| `sound` | 文字列 | はい | `pistol` / `smg` / `shotgun`。それ以外はピストル音 |
| `color` | 色 | はい | ネオンや弾道の色 |
| `damage` | 数値 | はい | 1 発あたりの基本ダメージ |
| `pellets` | 整数 | いいえ | 1 回の発射で撃つ弾の数。省略時は 1 |
| `spread` | 数値 | はい | 拡散の大きさ。0 で完全に正確 |
| `fireRate` | 数値 | はい | 1 秒あたりの発射回数 |
| `auto` | 真偽値 | はい | `true` で連射、`false` で単発 |
| `magazine` | 数値 | はい | 1 マガジンの弾数 |
| `reserveMax` | 数値 | いいえ | 予備弾の最大数。`-1` は無限 |
| `reloadTime` | 数値 | はい | リロードにかかる秒数 |
| `range` | 数値 | はい | 弾が届く最大距離 |
| `recoil` | 数値 | はい | 1 発あたりの反動（視点の跳ね） |
| `kick` | 数値 | いいえ | 画面の揺れ・武器の跳ね返り |
| `headshotMultiplier` | 数値 | いいえ | ヘッドショット時のダメージ倍率 |
| `falloffStart` | 数値 | いいえ | ダメージが下がり始める距離 |
| `falloffEnd` | 数値 | いいえ | ダメージが最小になる距離 |
| `minDamageFactor` | 数値 | いいえ | 最大距離でのダメージ倍率 |

### 武器を追加する手順

1. 既存の武器を 1 つコピーして、`weapons` 配列の末尾に貼り付ける
2. `id` をほかと重ならない名前に変える
3. `name`、`shortName`、`type`、`description`、`color` を変える
4. ダメージや連射速度などを調整する
5. `python3 tools/validate.py` を実行する
6. ゲームを再読み込みし、`1`〜`9` キーで切り替えられることを確認する

`model` を新しい見た目にしたい場合は、JSON だけでは変えられません。`js/weapons.js` の `buildModels()` に新しいモデルを追加し、`validate.py` の `model` の選択肢も更新する必要があります。

## 4. enemies.json

敵の種類を定義します。配列 `enemies` に敵オブジェクトを並べます。

```json
{
  "enemies": [
    {
      "id": "scout",
      "name": "スカウト",
      "shape": "drone",
      "health": 45,
      "speed": 3.7,
      "radius": 0.5,
      "height": 1.6,
      "hover": 1.0,
      "behavior": "chase",
      "attackDamage": 10,
      "attackRange": 2.0,
      "attackWindup": 0.35,
      "attackCooldown": 1.15,
      "score": 100,
      "color": "#ff3b5c",
      "accent": "#ffd166",
      "dropChance": 0.06
    }
  ]
}
```

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `id` | 文字列 | はい | 敵の内部 ID。ほかと重複させない |
| `name` | 文字列 | はい | 画面に表示する名前 |
| `shape` | 文字列 | はい | `drone` / `sentry` / `brute` |
| `health` | 数値 | はい | 体力 |
| `speed` | 数値 | はい | 移動速度 |
| `radius` | 数値 | はい | 当たり判定の半径 |
| `height` | 数値 | はい | 当たり判定の高さ |
| `hover` | 数値 | いいえ | 浮いている高さ（drone / sentry 用） |
| `behavior` | 文字列 | はい | `chase` / `turret` / `brute` |
| `attackDamage` | 数値 | はい | 1 回の攻撃ダメージ |
| `attackRange` | 数値 | はい | 攻撃できる距離 |
| `attackWindup` | 数値 | いいえ | 攻撃前の予備動作の秒数 |
| `attackCooldown` | 数値 | はい | 攻撃間隔の秒数 |
| `projectileSpeed` | 数値 | いいえ | `turret` が撃つ弾の速さ |
| `preferMin` | 数値 | いいえ | `turret` が距離を取る最小距離 |
| `preferMax` | 数値 | いいえ | `turret` が距離を取る最大距離 |
| `score` | 数値 | はい | 倒したときの基本スコア |
| `color` | 色 | はい | 本体の色 |
| `accent` | 色 | いいえ | 目や装飾の色 |
| `dropChance` | 数値 | いいえ | アイテムを落とす確率（0〜1） |

### behavior の種類

| 値 | 動き |
| --- | --- |
| `chase` | プレイヤーに近づき、近距離で攻撃する |
| `turret` | 一定の距離を保ち、遠距離から弾を撃つ |
| `brute` | 遅いが体力が高く、近距離で強い攻撃をする |

`shape` は見た目の種類です。`drone` は浮遊する小型の敵、`sentry` は固定砲台風、`brute` は大型の敵として表示されます。未知の `shape` は `drone` として表示され、未知の `behavior` は `chase` として動作します（`validate.py` では警告が出ます）。

### 敵を追加する手順

1. 既存の敵をコピーして `enemies` 配列に追加する
2. `id` と `name` を変える
3. 体力・速度・攻撃力を調整する
4. `data/waves.json` の `groups` に、新しい `enemy` の `id` を追加する
5. `python3 tools/validate.py` を実行する

## 5. waves.json

ウェーブの進行を定義します。配列 `waves` の順番にウェーブが進み、最後のウェーブをクリアすると勝利です。

```json
{
  "waves": [
    {
      "name": "接触",
      "groups": [
        { "enemy": "scout", "count": 4 }
      ],
      "spawnInterval": 1.0,
      "maxAlive": 5
    }
  ]
}
```

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `name` | 文字列 | はい | ウェーブ名。バナーに表示される |
| `groups` | 配列 | はい | 出現する敵のグループ |
| `groups[].enemy` | 文字列 | はい | `enemies.json` に存在する `id` |
| `groups[].count` | 整数 | はい | その敵を出現させる数 |
| `spawnInterval` | 数値 | いいえ | 敵を 1 体ずつ出す間隔（秒）。省略時 0.8 |
| `maxAlive` | 整数 | いいえ | 同時に存在できる敵の最大数。省略時 6 |

`groups` は複数指定できます。たとえば、スカウト 4 体とセントリー 2 体を混ぜる場合は次のようにします。

```json
{
  "name": "混成部隊",
  "groups": [
    { "enemy": "scout", "count": 4 },
    { "enemy": "sentry", "count": 2 }
  ],
  "spawnInterval": 0.7,
  "maxAlive": 6
}
```

ウェーブを追加・削除すると、ゲーム内の「WAVE 01 / 10」の表示も自動的に変わります。ステージ選択画面の「WAVES」の数も `waves.json` の配列の長さです。

## 6. levels/index.json

ステージファイルの一覧です。`levels` 配列に、`data/levels/` 以下のファイル名を文字列で並べます。

```json
{
  "levels": [
    "arena.json",
    "reactor.json"
  ]
}
```

ステージを追加したら、この配列にファイル名を追加してください。ファイル名は拡張子 `.json` まで含めます。配列の順番は読み込み順で、実際の表示順は各ステージの `order` で決まります。

## 7. ステージファイル

ステージファイルは、地形・色・ライト・出現地点などをまとめた 1 つの JSON オブジェクトです。ここでは `arena.json` を例に説明します。

```json
{
  "id": "arena",
  "name": "ネオン訓練場",
  "code": "STAGE 01",
  "description": "開けた中央広場と低い遮蔽物が特徴の訓練施設。",
  "order": 1,
  "size": { "w": 44, "d": 44 },
  "colors": {
    "sky": "#050a14",
    "fog": "#07101e",
    "floor": "#0d1728",
    "grid": "#1c4c66",
    "wall": "#1b2b45",
    "accent": "#22e0ff",
    "accent2": "#ff2d95"
  },
  "fog": { "near": 16, "far": 72 },
  "playerStart": { "x": 0, "z": 18, "yaw": 0 },
  "walls": [
    { "x": 0, "z": -22, "w": 44, "d": 1, "h": 4.5 }
  ],
  "neon": [
    { "x": 0, "z": -21.4, "w": 44, "d": 0.12, "h": 0.14, "y": 4.35, "color": "#22e0ff" }
  ],
  "billboards": [
    { "x": 0, "y": 3.1, "z": -21.42, "w": 12, "h": 2.2, "rotY": 0, "text": "SECTOR 07", "sub": "TRAINING SIMULATION", "color": "#22e0ff" }
  ],
  "lights": [
    { "x": 0, "y": 7, "z": 0, "color": "#22e0ff", "intensity": 50, "distance": 32 }
  ],
  "spawnPoints": [
    { "x": -19, "z": -19 }
  ],
  "pickups": [
    { "type": "health", "x": -17, "z": 12 }
  ],
  "beacon": { "x": 0, "z": 0, "color": "#22e0ff", "style": "core", "radius": 0 }
}
```

### 基本情報

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `id` | 文字列 | はい | ステージの内部 ID。全ステージで重複させない |
| `name` | 文字列 | はい | ステージ名 |
| `code` | 文字列 | いいえ | HUD やミニマップに出すコード（例: `STAGE 01`） |
| `description` | 文字列 | いいえ | ステージ選択画面の説明文 |
| `order` | 数値 | いいえ | ステージ選択画面での並び順。小さいほど先 |
| `size` | オブジェクト | はい | ステージの広さ。`w`（X 方向）と `d`（Z 方向） |
| `playerStart` | オブジェクト | はい | プレイヤーの開始位置 `x`、`z`、向き `yaw` |
| `colors` | オブジェクト | いいえ | 空・フォグ・床・グリッド・壁・アクセントの色 |
| `fog` | オブジェクト | いいえ | フォグの開始距離 `near` と終了距離 `far` |

`size.w` と `size.d` は 4 より大きい数にしてください。プレイヤーは `playerStart.x` / `z` から始まり、`yaw` の角度を向きます。`yaw: 0` は -Z 方向、`yaw: 1.5708` は約 90 度左（-X 方向）です。

`colors` を省略した場合は、内部のデフォルト色が使われます。`fog` を省略した場合は `near: 16`、`far: 72` です。

### walls（壁・床・遮蔽物）

`walls` は、直方体の壁や遮蔽物の配列です。すべての壁は Axis-Aligned Bounding Box（軸に平行な箱）として当たり判定されます。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `x` | 数値 | はい | 中心の X 座標 |
| `z` | 数値 | はい | 中心の Z 座標 |
| `w` | 数値 | はい | X 方向の幅 |
| `d` | 数値 | はい | Z 方向の奥行き |
| `h` | 数値 | はい | 高さ |
| `y` | 数値 | いいえ | 底面の高さ。省略時 0 |
| `color` | 色 | いいえ | この壁だけ色を変える |

`h` が 0.5 以下の壁は「低い段差」として扱われ、スポーン地点の近くにあってもプレイヤーが乗り越えられます。`playerStart` や `spawnPoints` は、高さ 0.5 より高い壁の中や近くに置かないでください。

### neon（ネオンの光の帯）

`neon` は、壁の縁や床を光らせる細い直方体です。当たり判定はなく、見た目だけです。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `x` | 数値 | はい | 中心の X 座標 |
| `z` | 数値 | はい | 中心の Z 座標 |
| `w` | 数値 | はい | X 方向の幅 |
| `d` | 数値 | はい | Z 方向の奥行き |
| `h` | 数値 | はい | 高さ（太さ） |
| `y` | 数値 | いいえ | 中心の高さ。省略時 0 |
| `color` | 色 | いいえ | 光の色。省略時は `colors.accent` |

ネオンは InstancedMesh でまとめて描画されるため、数が増えても比較的軽量です。ただし、Raspberry Pi 400 などでは数百個を超えると負荷が上がります。

### billboards（看板）

`billboards` は、テキストを描いた看板です。Canvas でテクスチャを生成し、板ポリゴンとして表示します。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `x` | 数値 | はい | 中心の X 座標 |
| `z` | 数値 | はい | 中心の Z 座標 |
| `w` | 数値 | はい | 看板の幅 |
| `h` | 数値 | はい | 看板の高さ |
| `text` | 文字列 | はい | 大きく表示する文字 |
| `sub` | 文字列 | いいえ | 小さく表示する補助テキスト |
| `y` | 数値 | いいえ | 中心の高さ。省略時 2.6 |
| `rotY` | 数値 | いいえ | Y 軸回転（ラジアン）。省略時 0 |
| `color` | 色 | はい | 枠・文字・グローの色 |

看板の文字は Orbitron フォントで描かれます。日本語を表示したい場合は、`js/level.js` の Canvas フォント設定を `Noto Sans JP` に変更してください。

### lights（ポイントライト）

`lights` は、ステージ内の点光源です。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `x` | 数値 | はい | 光源の X 座標 |
| `y` | 数値 | はい | 光源の高さ |
| `z` | 数値 | はい | 光源の Z 座標 |
| `color` | 色 | はい | 光の色 |
| `intensity` | 数値 | はい | 光の強さ |
| `distance` | 数値 | いいえ | 光が届く距離。省略時は無限（0） |

Raspberry Pi 400 などの低性能環境では、ポイントライトは 3 個以下を推奨します。4 個以上にすると、フラグメントシェーダーの計算量が増えて重くなります。`validate.py` は 5 個以上で警告を出します。

### spawnPoints（敵の出現地点）

`spawnPoints` は、敵が出現する場所の配列です。各要素は `x` と `z` だけを持ちます。

```json
"spawnPoints": [
  { "x": -19, "z": -19 },
  { "x": 0, "z": -19 },
  { "x": 19, "z": -19 }
]
```

出現地点はステージの内側（`|x| < size.w / 2`、`|z| < size.d / 2`）に置き、高さ 0.5 より高い壁の近く（壁の半分の幅 + 0.6 m 以内）には置かないでください。`validate.py` がチェックします。

### pickups（固定の拾得物）

`pickups` は、ステージに最初から配置される拾得物です。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `type` | 文字列 | はい | `health` / `shield` / `ammo` |
| `x` | 数値 | はい | X 座標 |
| `z` | 数値 | はい | Z 座標 |

拾得物はステージの内側に置いてください。`validate.py` が範囲外をチェックします。敵を倒したときのドロップは、`enemies.json` の `dropChance` で決まります。

### beacon（中央のビーコン）

`beacon` は、ステージ中央の光の柱です。省略可能です。

| キー | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `x` | 数値 | はい | X 座標 |
| `z` | 数値 | はい | Z 座標 |
| `color` | 色 | いいえ | 光の色。省略時は `colors.accent` |
| `style` | 文字列 | いいえ | `core`（細い柱）または `reactor`（太い炉心） |
| `radius` | 数値 | いいえ | 当たり判定の半径。0 なら当たり判定なし |

`style: "reactor"` にすると、太い炉心とリングが表示されます。`radius` を 0 より大きくすると、その範囲がプレイヤーの移動を妨げる当たり判定になります。

### ステージを追加する手順

1. `data/levels/arena.json` をコピーして、`data/levels/my-stage.json` を作る
2. `id` をほかと重ならない名前に変える
3. `name`、`code`、`description`、`order` を変える
4. `size`、`playerStart`、`walls`、`spawnPoints`、`pickups` を配置する
5. `data/levels/index.json` の `levels` 配列に `"my-stage.json"` を追加する
6. `python3 tools/validate.py` を実行する
7. ゲームを再読み込みし、ステージ選択画面で選べることを確認する

最初は `arena.json` の壁を少し動かすところから始めると、座標の感覚がつかみやすいです。`size` を変えた場合は、外周の壁（`x: 0, z: -size.d/2` など）も合わせて変えてください。

## 8. 座標系と当たり判定

- X 軸: 左右。右がプラス
- Y 軸: 上下。上がプラス
- Z 軸: 前後。`yaw: 0` のとき、プレイヤーは -Z 方向を向く
- ステージの範囲: X は `-size.w/2` 〜 `+size.w/2`、Z は `-size.d/2` 〜 `+size.d/2`
- 壁の `x` / `z` は中心座標。`w` / `d` / `h` はサイズ
- プレイヤーと敵は円（XZ 平面）と AABB（箱）の組み合わせで当たり判定
- 弾はヒットスキャン方式。壁や敵に当たった地点で停止する

高い壁の上に乗ることはできません。低い壁（`h` が `stepHeight` 以下）は、プレイヤーが歩いて乗り越えられます。

## 9. バリデータのチェック内容

`tools/validate.py` は、次のような問題を検出します。

- JSON の構文エラー（行番号・列番号付き）
- 必須キーの不足
- 数値であるべき場所に文字列や `null` が入っている
- 武器・敵・ステージの `id` の重複
- 武器の `model` が `pistol` / `smg` / `shotgun` 以外
- 敵の `shape` / `behavior` が未対応（警告）
- ウェーブの `enemy` が `enemies.json` に存在しない
- ウェーブの `count` が 1 以上の整数でない
- ステージの `size` が 4 以下
- `playerStart` や `spawnPoints` がステージの外、または高い壁の近く
- `pickups` の `type` が `health` / `shield` / `ammo` 以外
- `pickups` がステージの外
- `neon` や `billboards` の必須項目の不足
- `lights` の必須項目の不足、数が多すぎる場合の警告

## 10. よくあるエラーと直し方

### `JSONDecodeError: Expecting ',' delimiter`

前の行の末尾にカンマがない、または余計なカンマがある可能性があります。エラー行の前後を確認してください。JSON では最後の項目の後ろにカンマを置けません。

### `JSONDecodeError: Expecting property name enclosed in double quotes`

キーをダブルクォートで囲んでいない、またはコメントを書いている可能性があります。`//` や `#` は使えません。

### `weapons.json の weapons[0] に model（文字列）がありません`

`model` キーがないか、値が文字列ではありません。`"model": "smg"` のように書いてください。

### `waves.json の waves[0].groups[0] の enemy "foo" は enemies.json に存在しません`

`enemy` の値が `enemies.json` の `id` と一致していません。スペルと大文字・小文字を確認してください。

### `spawnPoints[0] が walls[3] の壁に近すぎます`

敵の出現地点が壁の中に埋まっています。`x` / `z` を壁から離すか、壁のサイズを小さくしてください。

### ゲームは起動するが、ステージが真っ暗

`colors` や `lights` を削除しすぎた可能性があります。`arena.json` と比べて、`colors`、`lights`、`fog` が残っているか確認してください。`colors` を省略してもデフォルト色で動きますが、`lights` がないと暗くなります。

## 11. パフォーマンスの目安

低性能環境（Raspberry Pi 400 など）で快適に動かすためには、次の点に注意してください。

- `lights` は 3 個以下
- `walls` は 30 個以下（InstancedMesh で描画されますが、当たり判定は個数分増えます）
- `neon` は 50 個以下
- `billboards` は 6 個以下（それぞれが Canvas テクスチャとドローコールを持ちます）
- `size` は 36〜48 m 程度
- 敵の同時出現数（`maxAlive`）は 12 以下
- `render.renderScale` は 0.5〜0.75

見た目を豪華にしたいときは、まず `neon` の色や配置を変え、ライトを増やしすぎないようにしてください。

## 12. もっと詳しく知りたいとき

プログラムの構造、モジュールの役割、JSON だけでは変えられない部分の拡張方法は [ARCHITECTURE.md](ARCHITECTURE.md) にまとめています。README に戻るには [README.md](../README.md) を開いてください。
