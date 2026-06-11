const Database = require('better-sqlite3');
const db = new Database('data/worldcup.sqlite');

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('tables:', tables.map(t => t.name));

const info = db.prepare('PRAGMA table_info(player_cache)').all();
console.log('player_cache cols:', info.map(c => c.name));

const del1 = db.prepare("DELETE FROM player_cache WHERE source = 'olympics'").run();
console.log('cleared olympics cache:', del1.changes);

const del2 = db.prepare("DELETE FROM player_cache WHERE source = 'radar-api-football'").run();
console.log('cleared radar cache:', del2.changes);

const del3 = db.prepare('DELETE FROM player_chinese_name_cache').run();
console.log('cleared chinese name cache:', del3.changes);

db.close();
