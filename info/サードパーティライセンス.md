# サードパーティライセンス

NEON BREACH は、次のオープンソースソフトウェアとフォントを使用しています。

## Three.js

- バージョン: r180（同梱の `lib/three.module.js` / `lib/three.core.js`）
- ライセンス: MIT License
- 著作権: Copyright © 2010-2025 three.js authors
- ライセンス全文: [`lib/THREE-LICENSE.txt`](../lib/THREE-LICENSE.txt)
- プロジェクト: https://threejs.org/

## Orbitron

- 用途: タイトル、HUD の英数字、看板
- ライセンス: SIL Open Font License 1.1
- 著作権: Copyright 2018 The Orbitron Project Authors
- ライセンス全文: [`OFL-Orbitron.txt`](OFL-Orbitron.txt)
- プロジェクト: https://github.com/theleagueof/orbitron

## Noto Sans JP

- 用途: 日本語 UI、説明文
- ライセンス: SIL Open Font License 1.1
- 著作権: Copyright 2014-2021 Adobe
- ライセンス全文: [`OFL-Noto-Sans-JP.txt`](OFL-Noto-Sans-JP.txt)
- プロジェクト: https://fonts.google.com/noto/specimen/Noto+Sans+JP

## フォントのサブセットについて

同梱しているフォントファイルは、ゲーム内で使う文字だけに絞ったサブセットです。元のフォントの著作権とライセンスは上記のとおりです。フォントを再配布する場合は、それぞれのライセンス条文を同梱してください。

## ゲーム内の画像・音楽について

ゲーム内の画像、看板、パーティクル、効果音は、実行時に Canvas や Web Audio で生成しています。外部の画像ファイルや音楽ファイルは使用していません。Three.js とフォント以外のサードパーティ素材はありません。
