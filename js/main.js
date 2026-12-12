// 起動処理：フォント → JSON → ゲーム → UI
import { loadAllData, DATA } from './data.js';
import { Game } from './game.js';
import { UI } from './ui.js';

const loadingText = document.getElementById('loading-text');
const loadingFill = document.getElementById('loading-fill');

function setProgress(value, text) {
  if (loadingFill) loadingFill.style.width = `${Math.round(value * 100)}%`;
  if (loadingText && text) loadingText.textContent = text;
}

function showFatal(message) {
  if (!loadingText) return;
  loadingText.classList.add('error');
  loadingText.textContent = `起動に失敗しました\n\n${message}\n\nローカルサーバー（run.sh / run.bat / run.py）経由で開いているか、JSONの書き方を確認してください。`;
  const inner = document.querySelector('.loading-inner');
  if (inner && !document.getElementById('btn-reload')) {
    const btn = document.createElement('button');
    btn.id = 'btn-reload';
    btn.className = 'btn';
    btn.style.marginTop = '18px';
    btn.textContent = '再読み込み';
    btn.addEventListener('click', () => window.location.reload());
    inner.appendChild(btn);
  }
}

async function boot() {
  try {
    setProgress(0.12, 'フォントを読み込み中...');
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);

    setProgress(0.35, 'ゲームデータを読み込み中...');
    await loadAllData();
    setProgress(0.62, '3Dステージを構築中...');

    const game = new Game(document.getElementById('game'), DATA);
    await game.init();
    setProgress(0.86, 'インターフェースを準備中...');

    const ui = new UI(game, DATA);
    game.ui = ui;
    window.NB = game.debugApi();
    ui.showMenu();
    setProgress(1, '準備完了');

    game.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      ui.toast('グラフィックコンテキストが失われました。ページを再読み込みしてください。', 8);
    });

    console.log('%cNEON BREACH v1.0.0', 'color:#22e0ff;font-weight:bold;font-size:16px');
    console.log('JSONは data/ フォルダで編集できます。変更後は F5 で再読み込みしてください。');
    console.log('デバッグ: window.NB.info() / window.NB.state()');
  } catch (err) {
    console.error(err);
    showFatal(err && err.message ? err.message : String(err));
  }
}

boot();
