// 教材をまとめて読みこむ
import { parse, plain } from './parse.js';
import g1 from './gen1.js'; import g2 from './gen2.js'; import g3 from './gen3.js';
import meisaku from './meisaku.js'; import kobun1 from './kobun1.js'; import kobun2 from './kobun2.js';
import kanbun1 from './kanbun1.js'; import kanbun2 from './kanbun2.js';
import dodai from './dodai.js'; import chugaku from './chugaku.js';
import niji1 from './niji1.js'; import niji2 from './niji2.js'; import niji3 from './niji3.js'; import niji4 from './niji4.js';
import kt1 from './kt1.js'; import kt2 from './kt2.js'; import kt3 from './kt3.js'; import kt4 from './kt4.js'; import kt5 from './kt5.js';
import { TEXT, ESSAYS } from './kijutsu.js';
export { plain };
/** 学習レベル。「中学」は中学範囲の復習、「二次」は国公立二次型の長い文章と記述 */
export const ERAS = ['中学', '中3', '高1', '高2', '共通テスト', '標準', '難関', '二次'];
const ALL = parse(g1, g2, g3, meisaku, kobun1, kobun2, kanbun1, kanbun2, dodai, TEXT, chugaku, niji1, niji2, niji3, niji4, kt1, kt2, kt3, kt4, kt5), rank = u => 'gkhbc'.indexOf(u.line) * 10 + ERAS.indexOf(u.era);
/** 路線・レベルの順にそろえる。同じレベルの中は、書いた順 */
export const UNITS = ALL.map((u, i) => [rank(u), i, u]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
/** 記述の課題。文章についた R の行は、その文章の大問の小問になる(二次型) */
export const ESS = [...ESSAYS, ...UNITS.flatMap(u => (u.rs || []).map((r, i) => ({ ...r, id: `${u.id}-${i + 1}`, unit: u.id, pass: u.id, lvl: 4, words: [] })))];
UNITS.forEach(u => {
  u.ess = ESS.filter(e => e.unit === u.id).map(e => e.id);
  u.words = u.body.filter(b => b.t === 'p' || b.t === 'k').reduce((a, b) => a + plain(b.tx).length, 0);
});
