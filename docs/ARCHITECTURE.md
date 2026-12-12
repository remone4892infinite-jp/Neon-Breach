# NEON BREACH プログラム構成と拡張ガイド

このページは、NEON BREACH のソースコードを読む人、JSON だけでは実現できない変更を加えたい人向けの説明です。ゲームのデータを変えるだけなら [JSON リファレンス](JSON_REFERENCE.md) だけで十分です。

## 1. 全体像

NEON BREACH は、ビルド不要の静的 Web アプリです。HTML、CSS、JavaScript（ES Modules）、JSON、画像、フォントをブラウザが直接読み込みます。Node.js やバンドラーは使いません。

```text
index.html
  └── js/main.js
        ├── js/data.js          JSON の読み込み・検証
        └── js/game.js          ゲーム全体の管理
              ├── js/level.js       3D ステージ・当たり判定
              ├── js/player.js      プレイヤー
              ├── js/weapons.js     武器
              ├── js/enemies.js     敵
              ├── js/waves.js       ウェーブ
              ├── js/pickups.js     拾得物
              ├── js/effects.js     エフェクト
              ├── js/hud.js         HUD・ミニマップ
              ├── js/ui.js          メニュー・設定・結果画面
              ├── js/audio.js       Web Audio 効果音
              └── js/input.js       キーボード・マウス
```

Three.js は `lib/three.module.js` と `lib/three.core.js` に同梱しています。`index.html` の import map で `three` をローカルファイルに解決しています。

```html
<script type="importmap">
{
  "imports": {
    "three": "./lib/three.module.js"
  }
}
</script>
```

そのため、インターネットに接続していなくても動作します。

## 2. 起動の流れ

`js/main.js` は次の順番で起動します。

1. `loadAllData()` で `data/config.json`、`data/weapons.json`、`data/enemies.json`、`data/waves.json`、`data/levels/index.json` と各ステージファイルを読み込む
2. 読み込んだデータを検証する。問題があれば読み込みエラー画面を表示する
3. `new Game(canvas, data)` を作り、`await game.init()` を実行する
4. `Game.init()` がレンダラー、シーン、カメラ、HUD、オーディオ、入力、武器、ステージを初期化する
5. `requestAnimationFrame` のループを開始する

JSON の読み込みには `fetch` を使うため、`file://` で直接開くと失敗します。`run.bat` / `run.sh` / `run.command` / `run.py` または `tools/server.py` で HTTP サーバーを立ててください。

### クロスプラットフォーム・ランチャー

`run.bat`（Windows）、`run.sh`（Linux / macOS）、`run.command`（macOS のダブルクリック用）は、すべて `run.py` を呼び出します。`run.py` は Python 標準ライブラリだけで動き、次の処理を行います。

1. `tools/server.py` を子プロセスとして起動する
2. サーバーが書き出した ready ファイルを確認する
3. OS ごとの標準的な場所から Chrome / Edge / Chromium を探す
4. 専用プロファイルと `--start-fullscreen` を付けてブラウザを起動する
5. ブラウザを閉じるか `Ctrl+C` が押されたら、サーバーを停止する

ブラウザの自動検出に失敗した場合は、表示された URL を手動で開けます。

## 3. ゲームループと状態

`Game` の状態は文字列で管理されています。

| 状態 | 説明 |
| --- | --- |
| `boot` | 初期化中 |
| `menu` | メインメニュー。カメラがステージの周りをゆっくり回る |
| `playing` | プレイ中。プレイヤー、武器、敵、ウェーブ、エフェクトが更新される |
| `paused` | ポーズ中。更新は止まり、描画だけ続く |
| `dying` | プレイヤーが倒された直後の演出 |
| `gameover` | ゲームオーバー画面 |
| `victory` | 勝利画面 |

メインループは `Game.update(dt, rawDt)` と `Game.render()` を毎フレーム呼びます。`dt` は 0.0001〜0.1 秒にクランプされ、タブが裏に回ったときの大きな時間跳びを防ぎます。`rawDt` は FPS 表示や自動解像度調整に使います。

`Game.render()` はメインシーンを描画した後、`playing` または `paused` のときだけ武器用の別シーンを描画します。武器はカメラの近くに表示するため、`renderer.clearDepth()` で深度バッファをクリアしてから描画します。

## 4. 描画とパフォーマンス

### レンダラー

`js/game.js` の `setupRenderer()` で設定しています。

- `antialias: false`（Pi での負荷を抑える）
- `powerPreference: 'high-performance'`
- `stencil: false`
- ACES Filmic トーンマッピング、露出 1.2
- デバイスピクセル比は `maxPixelRatio`（既定 1.0）で制限
- 影（シャドウマップ）なし
- ポストプロセスなし

### ステージの描画

`js/level.js` は、次のオブジェクトを構築します。

- 床: プロシージャルな Canvas グリッドテクスチャを貼った PlaneGeometry
- 壁: 1 つの BoxGeometry を InstancedMesh でまとめて描画
- ネオン: 1 つの BoxGeometry を InstancedMesh でまとめて描画
- 看板: Canvas テクスチャを貼った PlaneGeometry
- ビーコン: 円柱、リング、八面体
- 背景のビル: InstancedMesh（30 個）
- ビルの窓: InstancedMesh（最大 90 個）
- 星: Points（420 個）
- 塵: Points（140 個）
- ライト: JSON の `lights` の数だけ PointLight

壁・ネオン・ビルは InstancedMesh なので、ドローコールを抑えられます。一方、PointLight はピクセルごとの計算が増えるため、3 個以下を推奨します。

### 武器の描画

`js/weapons.js` は、メインシーンとは別の `THREE.Scene` に武器モデルを置き、専用の `PerspectiveCamera` で描画します。武器モデルは BoxGeometry と CylinderGeometry を組み合わせた低ポリゴンのモデルです。現在のモデルは、ピストル・SMG・ショットガンの 3 種類です。

### 自動解像度調整

`Game.adaptiveResolution()` は 2.5 秒ごとに FPS を確認し、目標 FPS より低ければ `currentScale` を 0.05 ずつ下げ、高ければ上げます。範囲は `minRenderScale`〜`min(maxRenderScale, 設定のscale)` です。

### 現在の描画統計

開発環境の Chromium（SwiftShader）で、敵を数体出した状態の目安です。

| ステージ | ドローコール | 三角形 |
| --- | --- | --- |
| アリーナ | 約 67 | 約 5,700 |
| リアクター | 約 80 | 約 6,900 |

実際の数は敵の数、パーティクル、武器によって変わります。`window.NB.info()` で確認できます。

## 5. データの流れ

`js/data.js` は JSON を読み込み、`DATA` オブジェクトに格納します。

```js
export const DATA = {
  config: null,
  weapons: [],
  enemies: [],
  waves: [],
  levels: [],
};
```

`loadAllData()` は次の検証を行います。

- 武器: `id`、`name`、`damage`、`magazine`、`fireRate`、`reloadTime`、`spread`、`recoil`、`auto` など
- 敵: `id`、`name`、`health`、`speed`、`radius`、`attackDamage`、`score`、`color`
- ウェーブ: `groups`、`enemy` の存在、`count`、`maxAlive`
- ステージ: `id`、`name`、`size`、`playerStart`、`walls`、`spawnPoints`、`pickups`

ステージは `order` の昇順で並べ替えられ、`DATA.levels` に格納されます。`Game` は `DATA.levels` から選択中のステージを探し、`Level`、`Player`、`EnemyManager`、`PickupManager` を作り直します。

## 6. 各モジュールの役割

### `js/level.js` — ステージ

- JSON から床・壁・ネオン・看板・ビーコン・背景・ライトを構築
- `colliders` に AABB を保存
- `raycastMeshes` に射撃判定用のメッシュを保存
- `moveCircle()` でプレイヤーや敵の円と AABB の当たり判定
- `segmentAABB()` で敵の視線（LOS）判定
- `update()` で看板の明滅、ビーコンの回転、ライトの揺らぎを更新

### `js/player.js` — プレイヤー

- `THREE.PerspectiveCamera` を一人称視点として制御
- WASD 入力から加速度・速度を計算
- `level.moveCircle()` を使って壁との衝突を解決
- ジャンプ、重力、段差の乗り越え
- ヘルス、シールド、シールドの自動回復
- ダメージ、死亡、カメラの揺れ、反動
- `setLook(yaw, pitch)` で視点を直接設定（デバッグ用）

### `js/weapons.js` — 武器

- `data/weapons.json` の定義を読み込み、武器ごとの状態（弾数、予備弾、クールダウン、リロード）を管理
- 3D ビューモデルを生成（ピストル / SMG / ショットガン）
- ヒットスキャン射撃。`THREE.Raycaster` をステージの `raycastMeshes` と敵のヒットメッシュに対して実行
- ショットガンは `pellets` の数だけ弾を拡散
- 距離によるダメージ減衰（`falloffStart` / `falloffEnd` / `minDamageFactor`）
- ヘッドショット判定と倍率
- リロード、武器切り替え、ADS（右クリック）
- 射撃時のトレーサー、着弾エフェクト、画面の揺れ

### `js/enemies.js` — 敵

- `data/enemies.json` の定義から敵を生成
- `shape` に応じて drone / sentry / brute のモデルを構築
- `behavior` に応じた AI
  - `chase`: プレイヤーに近づき、近距離で攻撃
  - `turret`: 距離を取り、弾を発射
  - `brute`: 遅いが高体力で、近距離攻撃
- 視線判定、移動、攻撃の予備動作、クールダウン
- 体力バー（ビルボード）
- 死亡時のエフェクト、スコア加算、ドロップ

### `js/waves.js` — ウェーブ

- `countdown` → `active` → `intermission` → 次のウェーブ、という状態遷移
- 敵の出現キューを作り、`maxAlive` を超えないように 1 体ずつ出現
- 敵が全滅するとウェーブクリア。ボーナス、回復、拾得物の再配置
- 最後のウェーブをクリアすると `victory` 状態へ

### `js/pickups.js` — 拾得物

- `health` / `shield` / `ammo` の 3 種類
- ステージ固定の拾得物と、敵が落とす一時的な拾得物
- プレイヤーとの距離判定、取得エフェクト、再出現タイマー

### `js/effects.js` — エフェクト

- パーティクルのプール
- 射撃のトレーサー
- 着弾の火花
- 敵の死亡エフェクト
- スポーンポータル
- `maxParticles` で数を制限

### `js/hud.js` — HUD

- ヘルス、シールド、スコア、ウェーブ、敵の残数、弾薬、武器名
- ミニマップ（Canvas 2D）
- クロスヘア、ヒットマーカー、ダメージ方向、コンボ、通知
- ウェーブバナー、リロード表示、FPS 表示

### `js/ui.js` — メニュー

- メインメニュー、ステージ選択、設定、操作方法、ポーズ、ゲームオーバー、勝利
- 設定の `localStorage` 保存
- 画質プリセット（自動 / 高 / 中 / 低 / 手動）
- 解像度スケール、FOV、感度、音量、FPS 表示、Y 軸反転

### `js/audio.js` — 音

- Web Audio API のオシレーターとノイズで効果音を生成
- 外部の音声ファイルは不要
- 射撃、リロード、被弾、敵の攻撃、ウェーブ開始、勝利、ゲームオーバーなど
- ブラウザの自動再生制限に対応するため、最初のクリックで `AudioContext` を再開

### `js/input.js` — 入力

- キーボードの押下状態と「押した瞬間」を管理
- マウスの移動量、左右クリック、ホイール
- Pointer Lock API によるマウスロック
- `Escape` / `P` でポーズ

## 7. 当たり判定と座標系

- プレイヤーと敵は、XZ 平面上の円として扱う
- 壁は AABB（軸に平行な箱）
- `Level.moveCircle()` は、円を X 軸方向と Z 軸方向に分けて移動し、壁に入ったら押し戻す
- 段差は `stepHeight` 以下なら乗り越えられる
- 射撃はヒットスキャン。カメラ位置から前方に Raycaster を飛ばし、最も近いヒットを採用
- 敵の視線判定は `segmentAABB()` で、敵の目からプレイヤーまでの線分が壁に遮られていないか確認

座標系は Three.js の右手系です。X は右、Y は上、Z は手前（カメラの初期方向は -Z）です。

## 8. 拡張方法

### 8.1 武器の見た目を追加する

1. `js/weapons.js` の `buildModels()` に新しい `else if (def.model === '...')` ブロックを追加する
2. `this.addBox()` と `this.addCylinder()` でモデルを組み立てる
3. `muzzlePos` と `basePos` を設定する
4. `tools/validate.py` の `model` の選択肢に新しい名前を追加する
5. `data/weapons.json` に新しい武器を追加する

モデルはカメラの近くに表示されるため、`basePos.z` は -0.7〜-1.0 程度、`basePos.y` は -0.1〜-0.25 程度が目安です。近すぎると画面を覆い、遠すぎると小さくなります。

### 8.2 敵の見た目を追加する

1. `js/enemies.js` のモデル構築部分に、新しい `shape` の分岐を追加する
2. `tools/validate.py` の `shape` の選択肢に追加する
3. `data/enemies.json` で `shape` を指定する

`shape` は見た目だけを変えます。動きを変えたい場合は `behavior` を追加し、`Enemy.update()` の分岐に新しい行動を実装してください。

### 8.3 新しいステージを追加する

JSON だけで追加できます。`data/levels/` にファイルを追加し、`data/levels/index.json` に登録してください。手順は [JSON リファレンス](JSON_REFERENCE.md) の「ステージを追加する手順」にあります。

### 8.4 新しい拾得物を追加する

1. `js/pickups.js` の `TYPES` に新しい種類を追加する
2. `createItem()` に見た目の分岐を追加する
3. `apply()` に効果を追加する
4. `tools/validate.py` と `js/data.js` の `pickupTypes` に追加する
5. ステージ JSON の `pickups` で指定する

### 8.5 HUD を変更する

HUD は `index.html` の DOM と `js/hud.js`、`css/style.css` で構成されています。新しい表示を追加するときは、`index.html` に要素を追加し、`HUD` クラスの `cacheElements()` で参照し、`update()` で値を更新します。

## 9. デバッグ API

`Game.debugApi()` は、ブラウザの Console から使える `window.NB` を公開します。開発時のみ使う想定で、通常のゲームプレイには影響しません。

```js
NB.game;                         // Game オブジェクト
NB.startRun('arena');            // ステージを開始
NB.spawnAt('sentry', 0, 5);      // 指定位置に敵を出現
NB.spawn('scout');               // ランダムな出現地点に敵を出現
NB.look(0, 0);                   // 視点を設定
NB.aimAt(0, 1.5, 5);             // 指定座標を狙う
NB.fire();                       // 射撃（テスト用）
NB.damage(10);                   // プレイヤーにダメージ
NB.killAll();                    // すべての敵を倒す
NB.state();                      // 現在の状態
NB.info();                       // FPS、ドローコール、三角形数など
NB.setSettings({ quality: 'low' });
NB.setScale(0.5);                // 描画解像度を変更
```

ヘッドレスのテストでは、`requestAnimationFrame` が止まることがあります。その場合は、`NB.game.update(0.1, 0.1)` を繰り返してから `NB.game.render()` を呼ぶと、決まった時間だけ進めた状態を確認できます。

## 10. パフォーマンスの考え方

低性能GPUでは、ピクセルシェーダーの負荷がボトルネックになりやすいです。このゲームでは次の工夫をしています。

- 影を使わない
- ポストプロセスを使わない
- 壁・ネオン・ビルを InstancedMesh でまとめる
- ライトを 3 個以下にする
- パーティクルの数を制限する
- 内部解像度を下げる（`renderScale`）
- デバイスピクセル比を 1.0 に制限する
- 透明オブジェクトの数を抑える

逆に、次の変更は負荷が上がります。

- PointLight を増やす
- 透明な板ポリゴン（看板）を増やす
- パーティクルの上限を上げる
- `maxPixelRatio` を 2 以上にする
- 大きなテクスチャを使う

変更したら、`window.NB.info()` でドローコールと三角形数を確認し、実機や低性能PCで FPS を測ってください。設定画面の「FPS 表示」をオンにすると、画面左下に現在の FPS が出ます。

## 11. ライセンス

Three.js は MIT、Orbitron と Noto Sans JP は SIL Open Font License 1.1 です。詳しくは [LICENSES.md](LICENSES.md) を参照してください。
