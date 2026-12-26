// 教材をまとめて読みこむ
import { parse, plain } from './parse.js';
import g1 from './gen1.js'; import g2 from './gen2.js'; import g3 from './gen3.js';
import meisaku from './meisaku.js'; import kobun1 from './kobun1.js'; import kobun2 from './kobun2.js';
import kanbun1 from './kanbun1.js'; import kanbun2 from './kanbun2.js';
import dodai from './dodai.js';
import { TEXT, ESSAYS } from './kijutsu.js';
export { plain };
export const ERAS = ['中3', '高1', '高2', '共通テスト', '標準', '難関'];
const ALL = parse(g1, g2, g3, meisaku, kobun1, kobun2, kanbun1, kanbun2, dodai, TEXT), rank = u => 'gkhbc'.indexOf(u.line) * 10 + ERAS.indexOf(u.era);
/** 路線・レベルの順にそろえる。同じレベルの中は、書いた順 */
export const UNITS = ALL.map((u, i) => [rank(u), i, u]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
export const ESS = ESSAYS;
UNITS.forEach(u => {
  u.ess = ESS.filter(e => e.unit === u.id).map(e => e.id);
  u.words = u.body.filter(b => b.t === 'p' || b.t === 'k').reduce((a, b) => a + plain(b.tx).length, 0);
});
