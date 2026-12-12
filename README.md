# NEON BREACH — ネオン・ブリーチ

Windows・macOS・Linux で遊べる、ブラウザ動作の 3D FPS ゲームです。Three.js を同梱しているため、インターネットにつながなくても遊べます。武器・敵・ウェーブ・ステージの内容は JSON ファイルで決まっているため、プログラミング初心者でもデータを追加・変更できます。

![メニュー画面](docs/images/menu.png)

## 特長

- ネオンで光る近未来アリーナを舞台にした、一人用のウェーブ制 FPS
- Windows / macOS / Linux 対応。でも遊べる軽量設計
- 2 ステージ（ネオン訓練場 / リアクター）と 10 ウェーブ
- 3 種類の武器（ピストル / SMG / ショットガン）と、武器ごとの連射・リロード・エイム（ADS）
- 3 種類の敵（スカウト / セントリー / ブルート）と、それぞれ異なる攻撃パターン
- ヘルス・シールド・弾薬の拾得、コンボ、スコア、ミニマップ、ダメージ方向表示
- 手続き生成の効果音（Web Audio）と、ネオンのパーティクル表現
- フレームレートに応じて描画解像度を自動調整する軽量設計
- 日本語 UI。ゲーム内の設定画面から画質・解像度・感度・音量を変更可能
- JSON の構文と内容を起動前に確認できる `tools/validate.py` 付き

![アリーナでのプレイ画面](docs/images/gameplay-arena.png)

## 対応環境

| 項目 | 内容 |
| --- | --- |
| 対応 OS | Windows 10 / 11、macOS 12 以降、Linux |
| ブラウザ | Google Chrome、Microsoft Edge、Chromium のいずれか（最新版を推奨） |
| ランタイム | Python 3.9 以上（標準ライブラリのみ使用） |
| 表示 | ディスプレイ、キーボード、マウス |
| ネットワーク | 不要（同梱ファイルだけで動作） |

Windows には Microsoft Edge が標準で入っているため、追加のブラウザを入れなくても Python 3 だけで起動できます。Chrome や Chromium を使う場合は、先にインストールしてください。Node.js、npm、ビルドツールは不要です。

Three.js r180 とフォントは `lib/`、`assets/fonts/` に同梱しています。

## 起動方法

もっとも簡単なのは、OS ごとの起動スクリプトを使う方法です。どの OS でも、裏側では共通の `run.py` がローカルサーバーを起動し、Chrome / Edge / Chromium を探して全画面で開きます。ブラウザのウィンドウを閉じるか、ターミナルで `Ctrl+C` を押すと終了します。

### Windows

1. [Python 公式サイト](https://www.python.org/downloads/) から Python 3.9 以上をインストールします。インストール時に **「Add python.exe to PATH」** を有効にしてください。
2. エクスプローラーで `run.bat` をダブルクリックします。
3. コマンドプロンプトや PowerShell から起動する場合は、プロジェクトのフォルダで次を実行します。

```bat
cd pi-fps
run.bat
```

Windows には Edge が入っているため、通常はブラウザの追加インストールは不要です。Chrome が入っていれば Chrome が優先して使われます。SmartScreen の警告が出た場合は、「詳細情報」→「実行」を選んでください。

ポートを変えたいときは、引数で指定できます。

```bat
run.bat --port 8090
```

### macOS

ターミナルでプロジェクトのフォルダに移動し、実行権限を付けて起動します。

```bash
cd pi-fps
chmod +x run.sh run.command
./run.sh
```

`run.command` をダブルクリックして起動することもできます。macOS の Gatekeeper で「開発元を確認できません」と表示された場合は、Finder で `run.command` を右クリック→「開く」を選んでください。Chrome / Edge / Chromium のいずれかが入っていれば、自動で見つけて起動します。見つからない場合は、表示された URL を既定のブラウザで開いてください。

### Linux

ターミナルでプロジェクトのフォルダに移動し、実行権限を付けて起動します。

```bash
cd pi-fps
chmod +x run.sh
./run.sh
```

Linuxでは、Chromiumベースのブラウザをおすすめします。

```bash
sudo apt update
sudo apt install chromium
```

ディストリビューションによっては、パッケージ名が `chromium-browser` の場合もあります。

### 手動でサーバーを起動する

起動スクリプトを使わず、ブラウザだけ手動で開くこともできます。

```bash
python3 tools/server.py --port 8080
```

Windows では `python tools\server.py --port 8080` です。表示された URL（例: `http://127.0.0.1:8080/`）を Chrome / Edge / Chromium で開いてください。サーバーを止めるときは `Ctrl+C` です。

> **重要:** `index.html` をファイルとして直接ダブルクリックすると、ブラウザのセキュリティ制限で JSON を読み込めず、黒い画面になります。必ず `run.bat` / `run.sh` / `run.command` か `tools/server.py` 経由で開いてください。

### 起動スクリプトの違い

| ファイル | 使う場面 |
| --- | --- |
| `run.bat` | Windows。Python 3 を探して `run.py` を呼び出す |
| `run.sh` | Linux / macOS のターミナル |
| `run.command` | macOS で Finder からダブルクリック |
| `run.py` | 全 OS 共通のランチャー。`python3 run.py` で直接起動できる |

`run.py` は、専用のブラウザプロファイルを使って起動するため、普段使っている Chrome のタブやログイン状態には影響しません。ブラウザを閉じるとローカルサーバーも自動で停止します。

Windows で直接起動する場合は `python run.py`、macOS / Linux では `python3 run.py` です。

## 操作方法

| 操作 | キー / マウス |
| --- | --- |
| 移動 | `W` `A` `S` `D` |
| ダッシュ | `Shift`（押している間） |
| ジャンプ | `Space` |
| 視点を動かす | マウス |
| 射撃 | 左クリック |
| エイム（ADS） | 右クリック（押している間） |
| リロード | `R` |
| 武器を切り替える | `1` / `2` / `3`、またはマウスホイール |
| ポーズ / 再開 | `Esc` または `P` |
| メニューに戻る | ポーズ画面の「メインメニューへ」 |
| 全画面の切り替え | `F11`（ブラウザの機能） |

ゲーム開始時やポーズ解除時は、ゲーム画面を一度クリックしてマウス操作を有効にしてください。`Esc` を押すとマウスのロックが解除されます。

## ゲームの流れ

1. メニューで「ミッション開始」を選ぶ
2. 3 秒のカウントダウン後に第 1 ウェーブが始まる
3. 敵をすべて倒すとウェーブクリア。6 秒のインターバル後に次のウェーブ
4. 全 10 ウェーブを突破すると勝利
5. ヘルスが 0 になるとゲームオーバー。リトライまたはメニューに戻れる

スコアは敵の種類・コンボ・ウェーブクリアで増えます。敵を倒すと、確率でヘルス・シールド・弾薬をドロップします。ステージ上にも固定の拾得物が配置されています。

## 設定とパフォーマンス

ポーズ画面、またはメインメニューの「設定」から変更できます。設定はブラウザの `localStorage` に保存されます。

| 設定 | 説明 | 目安 |
| --- | --- | --- |
| 画質 | 自動 / 高 / 中 / 低 / 手動 |
| 解像度スケール | 3D 描画の内部解像度（50〜100%） | 重いときは 50〜65% |
| 視野角（FOV） | カメラの画角 | 70〜80 |
| マウス感度 | 視点の移動量 | 好みで調整 |
| 音量 | 効果音の大きさ | 0〜100% |
| FPS 表示 | 画面左下にフレームレートを表示 | 動作確認用 |
| Y 軸反転 | マウスの上下を反転 | 好みで |

「自動」画質では、目標 FPS（既定 57）に近づくように描画解像度を 0.5〜1.0 の範囲で自動調整します。ゲーム起動直後は 0.75 で始まります。

低スペックPCでもっと快適に遊ぶためのポイント:

- ほかの重いアプリやブラウザタブを閉じる
- 表示解像度を 1920×1080 から 1280×720 に下げる
- 設定の画質を「低」、解像度スケールを 50〜65% にする
- Chromium のハードウェアアクセラレーションが有効か `chrome://gpu` で確認する
- 通気を確保する（発熱で CPU / GPU のクロックが下がることがあります）

このゲームは影（シャドウマップ）やポストプロセスを使わず、壁・ネオン・背景ビルを InstancedMesh でまとめて描画しています。開発環境の Chromium（SwiftShader）では、敵を数体出した状態で、アリーナが約 67 ドローコール / 約 5,700 三角形、リアクターが約 80 ドローコール / 約 6,900 三角形でした。Raspberry Pi 400 の実機では、画質設定を下げることでさらに余裕が生まれます。デスクトップ PC では「高」設定でも遊べます。

## JSON でゲームを拡張する

ゲームのデータはすべて `data/` 以下にあります。Windows でも macOS でも Linux でも、テキストエディタで編集し、保存してからゲームを再読み込み（`F5`）してください。

| ファイル | 内容 |
| --- | --- |
| `data/config.json` | プレイヤーの体力・移動速度、描画、ウェーブ、コンボ、音量の設定 |
| `data/weapons.json` | 武器の名前、ダメージ、連射速度、弾数、モデル、色など |
| `data/enemies.json` | 敵の体力、速度、攻撃力、攻撃範囲、見た目、スコアなど |
| `data/waves.json` | 各ウェーブに出現する敵の種類と数、出現間隔、同時出現数 |
| `data/levels/index.json` | ステージファイルの一覧 |
| `data/levels/arena.json` | ステージ 1「ネオン訓練場」の地形・色・ライト・出現地点 |
| `data/levels/reactor.json` | ステージ 2「リアクター」の地形・色・ライト・出現地点 |

### まずは武器を 1 つ増やしてみる

`data/weapons.json` の `weapons` 配列に、既存の武器をコピーして 1 つ追加します。`id` はほかの武器と重ならない名前にしてください。`model` は `pistol` / `smg` / `shotgun` のどれかです。武器は最大 9 個までで、`1`〜`9` キーで切り替わります。

```json
{
  "id": "my-rifle",
  "name": "MY RIFLE",
  "shortName": "RIFLE",
  "type": "ライフル",
  "description": "練習用に追加した武器。",
  "model": "smg",
  "sound": "smg",
  "color": "#7dff6a",
  "damage": 14,
  "pellets": 1,
  "spread": 0.01,
  "fireRate": 8.0,
  "auto": true,
  "magazine": 24,
  "reserveMax": 192,
  "reloadTime": 1.4,
  "range": 75,
  "recoil": 0.007,
  "kick": 0.05,
  "headshotMultiplier": 2.0,
  "falloffStart": 20,
  "falloffEnd": 60,
  "minDamageFactor": 0.6
}
```

### 敵を増やす

`data/enemies.json` の `enemies` 配列に追加します。`shape` は `drone` / `sentry` / `brute`、`behavior` は `chase` / `turret` / `brute` のいずれかです。`sentry` は `projectileSpeed` を指定すると遠距離から弾を撃ちます。

```json
{
  "id": "spitter",
  "name": "スピッター",
  "shape": "drone",
  "health": 55,
  "speed": 2.8,
  "radius": 0.5,
  "height": 1.6,
  "hover": 1.0,
  "behavior": "chase",
  "attackDamage": 12,
  "attackRange": 2.2,
  "attackWindup": 0.4,
  "attackCooldown": 1.0,
  "score": 120,
  "color": "#7dff6a",
  "accent": "#ffffff",
  "dropChance": 0.08
}
```

追加した敵は、`data/waves.json` の `groups` に `enemy` として指定しないと出現しません。

```json
{ "name": "緑の侵入者", "groups": [{ "enemy": "spitter", "count": 6 }], "spawnInterval": 0.8, "maxAlive": 6 }
```

### ステージを増やす

1. `data/levels/arena.json` をコピーして `data/levels/my-stage.json` を作る
2. `id`、`name`、`code`、`description` を変える
3. `data/levels/index.json` の `levels` 配列に `"my-stage.json"` を追加する

ステージの座標系は、X が左右、Z が前後、Y が高さです。プレイヤーは `playerStart` の `x` / `z` から、`yaw` の向きで始まります（`yaw: 0` は -Z 方向）。壁は中心座標 `x` / `z` と、幅 `w`・奥行き `d`・高さ `h` で指定します。`spawnPoints` は必ずステージの内側に置き、高さ 0.5 より高い壁の近くには置かないでください。

ステージの全項目と制約は [JSON リファレンス](docs/JSON_REFERENCE.md) にまとめています。

### 変更内容をチェックする

JSON を編集したら、ゲームを起動する前に次のコマンドを実行してください。

```bash
python3 tools/validate.py
```

Windows では `python tools\validate.py` です。問題がなければ、次のように表示されます。

```text
OK: 武器 3 種 / 敵 3 種 / ウェーブ 10 / ステージ 2
JSONは正しく読み込めます。
```

JSON の括弧やカンマを間違えた場合は、行番号と列番号付きでエラーが出ます。ゲーム本体も起動時に同じようなチェックを行い、問題があれば読み込みエラー画面にメッセージを表示します。

## ファイル構成

```text
pi-fps/
├── run.bat                    # Windows 用ランチャー
├── run.sh                     # Linux / macOS 用ランチャー
├── run.command                # macOS のダブルクリック用
├── run.py                     # 全 OS 共通ランチャー（サーバー + ブラウザ）
├── index.html                 # ゲーム画面の HTML
├── README.md                  # このファイル
├── css/
│   └── style.css              # ネオン UI、HUD、メニューのスタイル
├── js/
│   ├── main.js                # 起動エントリ
│   ├── game.js                # ゲームループ、状態、ライティング、描画
│   ├── data.js                # JSON の読み込みと検証
│   ├── player.js              # プレイヤーの移動・視点・体力
│   ├── weapons.js             # 武器モデル、射撃、リロード、切り替え
│   ├── enemies.js             # 敵 AI、モデル、攻撃、体力バー
│   ├── waves.js               # ウェーブ進行
│   ├── pickups.js             # 拾得物
│   ├── level.js               # ステージ構築、当たり判定、射線
│   ├── effects.js             # パーティクル、弾道、着弾、ポータル
│   ├── hud.js                 # HUD、ミニマップ、通知
│   ├── ui.js                  # メニュー、設定、ステージ選択、結果画面
│   ├── audio.js               # Web Audio による効果音
│   ├── input.js               # キーボード・マウス・ポインタロック
│   └── utils.js               # 共通の数学関数
├── data/                      # ゲーム内容を定義する JSON
│   ├── config.json
│   ├── weapons.json
│   ├── enemies.json
│   ├── waves.json
│   └── levels/
│       ├── index.json
│       ├── arena.json
│       └── reactor.json
├── lib/                       # Three.js r180（MIT ライセンス）
├── assets/
│   ├── fonts/                 # Orbitron / Noto Sans JP（OFL）
│   └── favicon.png
├── tools/
│   ├── server.py              # ローカル HTTP サーバー
│   └── validate.py            # JSON チェックツール
└── docs/
    ├── JSON_REFERENCE.md      # JSON の詳しい説明
    ├── ARCHITECTURE.md        # プログラム構成と拡張方法
    ├── LICENSES.md            # サードパーティライセンス
    └── images/                # README 用スクリーンショット
```

## うまく動かないとき

### 画面が真っ黒になる

- `index.html` を直接開いていませんか。必ず `run.bat` / `run.sh` / `run.command` または `python3 tools/server.py` 経由で開いてください。
- ブラウザの開発者ツール（`F12`）の Console に赤いエラーが出ていないか確認してください。
- Chrome / Edge / Chromium の `chrome://gpu` で WebGL が有効か確認してください。無効の場合は、ブラウザの起動オプションや GPU ドライバを確認してください。
- ターミナルに「JSON が壊れています」と出た場合は、`python3 tools/validate.py` を実行して場所を特定してください。

### ポートが使用中というエラーが出る

Windows のコマンドプロンプト:

```bat
run.bat --port 8090
```

Windows の PowerShell:

```powershell
.\run.bat --port 8090
```

macOS / Linux:

```bash
PORT=8090 ./run.sh
# または
python3 run.py --port 8090
```

使用中のプロセスを調べるには、Windows では `netstat -ano | findstr :8080`、Linux / macOS では `ss -ltnp | grep 8080` を実行します。

### Python が見つからない

- **Windows:** Python 公式サイトから Python 3.9 以上をインストールし、インストーラーの「Add python.exe to PATH」を有効にしてください。インストール後にコマンドプロンプトを開き直し、`py -3 --version` または `python --version` で確認できます。
- **macOS:** [python.org](https://www.python.org/downloads/macos/) からインストールするか、Homebrew で `brew install python` を実行してください。
- **Linux:** `sudo apt update && sudo apt install python3` を実行してください。

### ブラウザが見つからない、自動で開かない

`run.py` は次の順にブラウザを探します。

- **Windows:** Google Chrome → Microsoft Edge → Chromium → Brave（標準的なインストール先と PATH）
- **macOS:** Google Chrome → Microsoft Edge → Chromium → Brave（`/Applications` と `~/Applications`）
- **Linux:** `chromium` → `chromium-browser` → `google-chrome` → `google-chrome-stable` → Microsoft Edge → Brave

どれも見つからない場合は、ターミナルに表示された URL を手動でブラウザに貼り付けてください。特定のブラウザを使いたい場合は、実行ファイルを指定できます。

```bash
python3 run.py --browser "/path/to/chrome"
```

Windows の例:

```bat
run.bat --browser "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

### 音が出ない

ブラウザの自動再生制限により、最初のクリックまでは音が出ないことがあります。ゲーム画面をクリックしてから射撃してください。設定の音量も確認してください。

### マウス操作が効かない

ゲーム画面をクリックすると、マウスがロックされます。`Esc` を押すとロックが解除され、ポーズ画面になります。もう一度クリックすると再開します。

### 動作が重い

設定で画質を「低」、解像度スケールを 50〜65% にしてください。表示解像度を 1280×720 に下げるのも効果的です。ほかのアプリを閉じ、Raspberry Pi では放熱にも注意してください。デスクトップ PC では画質を「高」にしても構いません。

### 日本語が □ になる

`assets/fonts/` のフォントファイルが欠けている可能性があります。プロジェクトを丸ごとコピーし直してください。フォントは同梱されているため、通常はネットワーク不要です。

## 上級者向け: デバッグ API

開発や動作確認用に、ブラウザの Console から `window.NB` を呼び出せます。通常のプレイでは使う必要はありません。

```js
NB.startRun('arena');          // ステージを開始
NB.spawnAt('sentry', 0, 5);    // 指定位置に敵を出現
NB.state();                    // 現在の状態を取得
NB.info();                     // 描画統計などを取得
NB.look(0, 0);                 // 視点を設定
NB.aimAt(0, 1.5, 5);           // 指定座標を狙う
NB.fire();                     // 射撃（テスト用）
NB.setScale(0.75);             // 描画解像度を変更
NB.setSettings({ quality: 'low' }); // 設定を変更
```

## ライセンスとクレジット

- **Three.js r180** — MIT License。`lib/THREE-LICENSE.txt` を参照してください。
- **Orbitron** — SIL Open Font License 1.1。`docs/OFL-Orbitron.txt` を参照してください。
- **Noto Sans JP** — SIL Open Font License 1.1。`docs/OFL-Noto-Sans-JP.txt` を参照してください。

ゲーム内の BGM はなく、効果音は Web Audio でその場で生成しています。外部の画像・音楽ファイルは使用していません。

楽しいプレイを。そして、JSON を書き換えて自分だけのステージを作ってみてください。
