// JSONデータの読み込みと基本チェック
// 初心者がJSONを編集したとき、できるだけ分かりやすいエラーを出すことを重視しています。
export const DATA = {
  config: null,
  weapons: [],
  enemies: [],
  waves: [],
  levels: [],
};

async function loadJSON(path) {
  let res;
  try {
    res = await fetch(path, { cache: 'no-store' });
  } catch (err) {
    throw new Error(`JSONを読み込めませんでした: ${path}\nローカルサーバー経由で開いていますか？（run.sh / run.bat / run.py を使用してください）`);
  }
  if (!res.ok) {
    throw new Error(`JSONが見つかりません: ${path}（HTTP ${res.status}）`);
  }
  try {
    return await res.json();
  } catch (err) {
    throw new Error(`JSONの書き方にエラーがあります: ${path}\n${err.message}\nカンマや括弧の対応を確認してください。`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(`データエラー: ${message}`);
}

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateWeapon(w, index) {
  const where = `weapons.json の ${index + 1} 番目（id: ${w?.id ?? '不明'}）`;
  assert(w && typeof w === 'object', `${where} が正しいオブジェクトではありません`);
  assert(typeof w.id === 'string' && w.id.length > 0, `${where} に id がありません`);
  assert(typeof w.name === 'string', `${where} に name がありません`);
  assert(isNum(w.damage) && w.damage > 0, `${where} の damage は正の数にしてください`);
  assert(isNum(w.magazine) && w.magazine > 0, `${where} の magazine は正の数にしてください`);
  assert(isNum(w.fireRate) && w.fireRate > 0, `${where} の fireRate は正の数にしてください`);
  assert(isNum(w.reloadTime) && w.reloadTime >= 0, `${where} の reloadTime は 0 以上にしてください`);
  assert(isNum(w.spread) && w.spread >= 0, `${where} の spread は 0 以上にしてください`);
  assert(isNum(w.recoil) && w.recoil >= 0, `${where} の recoil は 0 以上にしてください`);
  assert(typeof w.auto === 'boolean', `${where} の auto は true / false にしてください`);
  if (w.pellets !== undefined) assert(isNum(w.pellets) && w.pellets >= 1, `${where} の pellets は 1 以上にしてください`);
  if (w.reserveMax !== undefined) assert(isNum(w.reserveMax) && (w.reserveMax >= 0 || w.reserveMax === -1), `${where} の reserveMax は 0 以上、または無限を表す -1 にしてください`);
}

function validateEnemy(e, index) {
  const where = `enemies.json の ${index + 1} 番目（id: ${e?.id ?? '不明'}）`;
  assert(e && typeof e === 'object', `${where} が正しいオブジェクトではありません`);
  assert(typeof e.id === 'string' && e.id.length > 0, `${where} に id がありません`);
  assert(typeof e.name === 'string', `${where} に name がありません`);
  assert(isNum(e.health) && e.health > 0, `${where} の health は正の数にしてください`);
  assert(isNum(e.speed) && e.speed >= 0, `${where} の speed は 0 以上にしてください`);
  assert(isNum(e.radius) && e.radius > 0, `${where} の radius は正の数にしてください`);
  assert(isNum(e.attackDamage) && e.attackDamage >= 0, `${where} の attackDamage は 0 以上にしてください`);
  assert(isNum(e.score) && e.score >= 0, `${where} の score は 0 以上にしてください`);
  assert(typeof e.color === 'string', `${where} の color を "#ff0000" の形式で指定してください`);
}

function validateLevel(level, fileName) {
  const where = `levels/${fileName}`;
  assert(level && typeof level === 'object', `${where} が正しいオブジェクトではありません`);
  assert(typeof level.id === 'string' && level.id.length > 0, `${where} に id がありません`);
  assert(typeof level.name === 'string', `${where} に name がありません`);
  assert(level.size && isNum(level.size.w) && isNum(level.size.d), `${where} の size に w と d を数値で指定してください`);
  assert(level.playerStart && isNum(level.playerStart.x) && isNum(level.playerStart.z), `${where} の playerStart に x と z を指定してください`);
  assert(Array.isArray(level.walls), `${where} の walls は配列にしてください`);
  assert(Array.isArray(level.spawnPoints) && level.spawnPoints.length > 0, `${where} の spawnPoints は1つ以上の配列にしてください`);
  assert(Array.isArray(level.pickups), `${where} の pickups は配列にしてください`);

  level.walls.forEach((wall, i) => {
    const w = `${where} の walls[${i}]`;
    assert(isNum(wall.x) && isNum(wall.z) && isNum(wall.w) && isNum(wall.d) && isNum(wall.h), `${w} には x, z, w, d, h をすべて数値で指定してください`);
    assert(wall.w > 0 && wall.d > 0 && wall.h > 0, `${w} の w, d, h は正の数にしてください`);
  });
  level.spawnPoints.forEach((p, i) => {
    assert(isNum(p.x) && isNum(p.z), `${where} の spawnPoints[${i}] に x と z を数値で指定してください`);
    const halfW = level.size.w / 2;
    const halfD = level.size.d / 2;
    assert(Math.abs(p.x) < halfW && Math.abs(p.z) < halfD, `${where} の spawnPoints[${i}] がステージの外にあります`);
    const inside = level.walls.some((wall) => Math.abs(p.x - wall.x) < wall.w / 2 + 0.5 && Math.abs(p.z - wall.z) < wall.d / 2 + 0.5 && wall.h > 0.5);
    assert(!inside, `${where} の spawnPoints[${i}] が壁の中にあります（x: ${p.x}, z: ${p.z}）`);
  });
  const pickupTypes = ['health', 'shield', 'ammo'];
  level.pickups.forEach((p, i) => {
    assert(pickupTypes.includes(p.type), `${where} の pickups[${i}] の type は health / shield / ammo のどれかにしてください`);
    assert(isNum(p.x) && isNum(p.z), `${where} の pickups[${i}] に x と z を数値で指定してください`);
  });
}

export async function loadAllData() {
  const config = await loadJSON('data/config.json');
  assert(config.player && isNum(config.player.maxHealth), 'config.json の player.maxHealth を数値で指定してください');
  assert(config.render && isNum(config.render.renderScale), 'config.json の render.renderScale を数値で指定してください');

  const weaponsFile = await loadJSON('data/weapons.json');
  assert(Array.isArray(weaponsFile.weapons) && weaponsFile.weapons.length > 0, 'weapons.json の weapons は1つ以上の配列にしてください');
  weaponsFile.weapons.forEach(validateWeapon);
  const weaponIds = new Set();
  weaponsFile.weapons.forEach((w) => {
    assert(!weaponIds.has(w.id), `weapons.json で id "${w.id}" が重複しています`);
    weaponIds.add(w.id);
  });
  assert(weaponsFile.weapons.length <= 9, '武器は最大9個までにしてください（キー1〜9で切り替えます）');

  const enemiesFile = await loadJSON('data/enemies.json');
  assert(Array.isArray(enemiesFile.enemies) && enemiesFile.enemies.length > 0, 'enemies.json の enemies は1つ以上の配列にしてください');
  enemiesFile.enemies.forEach(validateEnemy);
  const enemyIds = new Set();
  enemiesFile.enemies.forEach((e) => {
    assert(!enemyIds.has(e.id), `enemies.json で id "${e.id}" が重複しています`);
    enemyIds.add(e.id);
  });

  const wavesFile = await loadJSON('data/waves.json');
  assert(Array.isArray(wavesFile.waves) && wavesFile.waves.length > 0, 'waves.json の waves は1つ以上の配列にしてください');
  wavesFile.waves.forEach((wave, i) => {
    assert(Array.isArray(wave.groups) && wave.groups.length > 0, `waves.json の waves[${i}] に groups がありません`);
    wave.groups.forEach((g) => {
      assert(enemyIds.has(g.enemy), `waves.json の waves[${i}] が存在しない敵 "${g.enemy}" を指定しています`);
      assert(Number.isInteger(g.count) && g.count > 0, `waves.json の waves[${i}] の count は1以上の整数にしてください`);
    });
    if (wave.maxAlive !== undefined) assert(Number.isInteger(wave.maxAlive) && wave.maxAlive > 0, `waves.json の waves[${i}] の maxAlive は1以上の整数にしてください`);
  });

  const indexFile = await loadJSON('data/levels/index.json');
  assert(Array.isArray(indexFile.levels) && indexFile.levels.length > 0, 'levels/index.json の levels は1つ以上の配列にしてください');
  const levels = [];
  for (const fileName of indexFile.levels) {
    assert(typeof fileName === 'string', 'levels/index.json にはファイル名を文字列で並べてください');
    const level = await loadJSON(`data/levels/${fileName}`);
    validateLevel(level, fileName);
    level.fileName = fileName;
    levels.push(level);
  }
  levels.sort((a, b) => (a.order || 0) - (b.order || 0));
  assert(new Set(levels.map((l) => l.id)).size === levels.length, 'レベルidが重複しています');

  DATA.config = config;
  DATA.weapons = weaponsFile.weapons;
  DATA.enemies = enemiesFile.enemies;
  DATA.waves = wavesFile.waves;
  DATA.levels = levels;
  return DATA;
}

export function getLevelById(id) {
  return DATA.levels.find((l) => l.id === id) || DATA.levels[0];
}

export function getEnemyById(id) {
  return DATA.enemies.find((e) => e.id === id);
}
