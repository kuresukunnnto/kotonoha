// 問題の台帳: 教材から問題を組み立て、文章・土台・模試・記述を同じ形で取り出す(画面には依存しない)
import { UNITS, ESS, ERAS, plain } from '../data/index.js';
import { WAZA, WAZA_BY_ID } from '../data/waza.js';
import { state } from './store.js';
export { UNITS, ESS, ERAS, WAZA, WAZA_BY_ID, plain };
export const LINES = { g: '現代文', k: '古文', h: '漢文', b: '土台', c: '記述' };
/** 本文を読む路線 */
export const READ = ['g', 'k', 'h'];
export const isRead = u => u.psg;
export const LV = ['', '基本', '標準', '発展', '難関'];
/** 学習レベルを、問題の難しさ4段階に直す */
const eraLv = e => [1, 1, 1, 2, 2, 3, 4, 4][ERAS.indexOf(e)];
export const UNIT = Object.fromEntries(UNITS.map(u => [u.id, u]));
export const byLine = Object.fromEntries(Object.keys(LINES).map(l => [l, UNITS.filter(u => u.line === l)]));
/** 文章の形式を、さがしやすい形にまとめる */
export const FORMS = { 論説: ['論説', '説明文'], 物語: ['小説', '物語', '説話', '歌物語', '軍記', '歴史物語'], 随筆: ['随筆', '日記', '紀行'], 資料: ['複数資料', '討論', '読み比べ'], 思想: ['思想', '古文評論', '文章'], 史話: ['故事', '史伝', '小話'], 詩: ['漢詩', '近代詩', '短歌・俳句'], 文語: ['近代文語文'] };
export const formOf = u => Object.keys(FORMS).find(k => FORMS[k].includes(u.form));
export const ESS_BY_ID = Object.fromEntries(ESS.map(e => [e.id, e]));
export const cut = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
export const wordCount = s => String(s).replace(/\s/g, '').length;

/** 同じ種(seed)からは、いつも同じ問題をつくる */
export function rng(seed) {
  let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { f, int: n => Math.floor(f() * n), shuffle: L => { const o = [...L]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; } };
}
const choice = (r, ans, wrong) => { const c = r.shuffle([ans, ...wrong]); return { type: 'choice', choices: c, ans: String(c.indexOf(ans)) }; };

export const isText = b => b.t === 'p' || b.t === 'k';
/** 根拠の文がある段落の番号(1から)。表やグラフなら0 */
export const evPara = (u, q) => q.ev === '*' ? 0 : u.body.filter(isText).findIndex(b => plain(b.tx).includes(plain(q.ev))) + 1;
const TIP = { 図表: '条件に番号をつけて、表やグラフに1つずつ当てはめましょう。', 指示語: '直前の1〜2文から候補を選び、「それ」に入れて読んでみましょう。', 空所: '空所の前後の文が、逆・理由・言いかえ・例のどれでつながるかを決めましょう。', 主旨: '具体例ではなく、くり返し出てくる主張と、最後の段落を見ましょう。', 心情: '「出来事→気持ち→行動」の3つに分けて、本文に書いてある行動や様子から考えましょう。', 理由: '「なぜか」の答えは、傍線部の前後にある「〜から」「〜ので」や、対になる説明にあります。', 主語: '敬語があるか、「を・に・ば・ど」で主語が変わっていないかを確かめましょう。', 解釈: '助動詞と重要語を先に訳し、それに合わない選択肢を消しましょう。', 文法: '下の語が何形かと、上の語の活用形を確かめましょう。', 句形: '返り点にしたがって読み、決まった形(句形)の意味をあてはめましょう。', 表現: '「どんな効果か」は、その場面の気持ちや展開と結びつけて選びましょう。', 漢字: '傍線部の熟語を、文の意味から思いうかべ、選択肢も1つずつ漢字に直してみましょう。', 和歌: '五七五七七に切り、だれが、だれに、何を伝えようとした歌かを、前後の文から決めましょう。', 比較: '「両方に書かれていること」と「片方だけに書かれていること」を分けてから、選択肢を見ましょう。', 会話: '空所の前後の発言が、何の話をしているかを決め、資料にもどって確かめましょう。', ノート: 'ノートの見出しと、空所の前後の言葉から、本文のどの部分のまとめかを決めましょう。', 語句: '前後の文脈に入れてみて、意味が通るかを確かめましょう。' };
const ALLEX = UNITS.flatMap(u => u.exs);
const G = {
  q: { name: '読解の設問', n: u => u.qs.length, make(u, i, r) { const q = u.qs[i], p = evPara(u, q); return { pass: u, tag: q.kind, pt: q.pt, ev: q.ev, q: q.q, fields: [choice(r, q.a, q.w)], hint: TIP[q.kind] || (p ? `第${p}段落をもう一度読みましょう。` : '表やグラフを見直しましょう。'), sol: [q.s, ...(p ? [`根拠(第${p}段落): ${plain(q.ev)}`] : [])] }; } },
  o: { name: '順番に並べる', n: u => u.os.length, make(u, i, r) { const o = u.os[i]; let c = r.shuffle(o.parts); for (let t = 0; t < 9 && c.join(' ') === o.parts.join(' '); t++) c = r.shuffle(o.parts); return { q: o.ja, fields: [{ type: 'order', parts: c, ans: o.parts.join(' '), jp: 1 }], hint: `最初は「${o.parts[0]}」です。`, sol: [o.s] }; } },
  e: { name: '語句の意味', n: u => u.exs.length, make(u, i, r) { const [w, m] = u.exs[i], near = u.exs.filter(x => x[1] !== m), o = r.shuffle(near.length >= 3 ? near : ALLEX.filter(x => x[1] !== m)).slice(0, 3); return { q: `「${w}」の意味として正しいものはどれか。`, fields: [choice(r, m, o.map(x => x[1]))], hint: '漢字をあてたり、にている現代語とのちがいを考えたりしてみましょう。', sol: [`**${w}**…${m}`, 'ほかの選択肢: ' + o.map(x => `${x[0]}…${x[1]}`).join('　')] }; } },
};
/** 例題の型。1題ずつ、指針・解説・注意がつく */
const exGen = (x, i) => ({ id: 'x' + (i + 1), ex: x, lv: x.lv, name: cut(x.q, 46), count: 1, make: (u, _, r) => ({ q: x.q, fields: [choice(r, x.a, x.w)], hint: x.g, sol: [x.s], warn: x.n, guide: x.g }) });
UNITS.forEach(u => {
  u.lv = eraLv(u.era);
  u.gens = [...Object.entries(G).filter(([, g]) => g.n(u) > 0).map(([id, g]) => ({ id, name: g.name, lv: u.lv, count: g.n(u), make: g.make })), ...u.xs.map(exGen)];
});
export const GEN = {}; UNITS.forEach(u => u.gens.forEach(g => { GEN[u.id + '.' + g.id] = { u, g }; }));
export const COUNT = Object.values(GEN).reduce((a, { g }) => a + g.count, 0);
/** 例題の通し番号 */
export const EX = []; export const EXNO = {};
UNITS.forEach(u => u.gens.filter(g => g.ex).forEach(g => { const k = u.id + '.' + g.id; EXNO[k] = EX.length + 1; EX.push({ k, u, g, no: EX.length + 1 }); }));
export const wazaOf = k => WAZA.filter(w => w.drill === k);
export const wazaUnit = id => WAZA.filter(w => w.unit === id);

/** 種(seed)は「項目番号*1000+乱数」。まだ解いていない項目と、まちがえた項目を多めに選ぶ */
export function newSeed(k, avoid = []) {
  const n = GEN[k]?.g.count || 1, bk = state().bk[k] || {}, W = Array.from({ length: n }, (_, i) => avoid.includes(i) ? 0.001 : bk[i] === 2 ? .25 : bk[i] === 1 ? 2 : 1.2);
  let x = Math.random() * W.reduce((a, b) => a + b, 0), i = 0; while (i < n - 1 && (x -= W[i]) > 0) i++; return i * 1000 + 1 + Math.floor(Math.random() * 998);
}
export const itemOf = seed => Math.floor(seed / 1000);
export const valid = k => k.startsWith('e.') ? !!ESS_BY_ID[k.slice(2)] : !!GEN[k];
export const validItem = ({ k, seed }) => valid(k) && (k.startsWith('e.') || itemOf(seed) < GEN[k].g.count);
export function problem({ k, seed }) {
  if (k.startsWith('e.')) { const e = ESS_BY_ID[k.slice(2)]; return { kind: 'ess', ess: e, q: e.q, name: e.kind || '記述', pass: e.pass ? UNIT[e.pass] : undefined, ev: '', u: UNIT[e.unit], lv: e.lvl, fields: [], hint: '', sol: [e.model] }; }
  const { u, g } = GEN[k], i = itemOf(seed); if (!(i < g.count)) throw new Error(`${k} に項目${i}はない`);
  return { ...g.make(u, i, rng(seed)), kind: 'gen', name: g.ex ? '例題' + EXNO[k] : g.name, u, lv: g.lv };
}

// ---- 採点 ----
export const norm = s => String(s).normalize('NFKC').replace(/[\s・「」『』“”"‘’'()（）.,、。?!-]/g, '').toLowerCase();
/** 並べかえの答え「2,0,1」を文に直す */
export const orderText = (v, f) => v ? String(v).split(',').map(i => f.parts[+i]).join(' ') : '';
/** 答えの判定 'ok' | 'ng' | 'err'(空欄、並べかけ) */
export function grade(v, f) {
  if (v === '' || v == null) return 'err'; if (f.type === 'choice') return String(v) === f.ans ? 'ok' : 'ng';
  return String(v).split(',').length < f.parts.length ? 'err' : orderText(v, f) === f.ans ? 'ok' : 'ng';
}
/** 記述で、観点ごとに必要な言葉が入っているかを見る */
const flat = t => String(t).normalize('NFKC').replace(/\s+/g, '');
export const essCheck = (e, text) => { const t = flat(text); return e.pts.map(([, ws]) => ws.some(w => t.includes(flat(w)))); };
export const usesWord = (text, w) => flat(text).includes(flat(w));

/** 苦手・復習時期・レベルを考えて次の問題を選ぶ */
export function choose(keys, lvs, prev) {
  const sk = state().skills, now = Date.now(); let ks = keys.filter(k => GEN[k] && (!lvs || lvs.includes(GEN[k].g.lv))); if (!ks.length) ks = keys.filter(k => GEN[k]); if (ks.length > 1) ks = ks.filter(k => k !== prev);
  const w = ks.map(k => { const s = sk[k], b = GEN[k].g.count > 1 ? 2.2 : 1; return b * (!s ? 1.2 : 0.35 + (1 - s.s) * 1.4 + (s.due <= now ? 0.6 : 0)); }); let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ks.length; i++) if ((x -= w[i]) <= 0) return ks[i]; return ks[ks.length - 1];
}
export const unitKeys = u => u.gens.map(g => u.id + '.' + g.id);
/** 文章1題分の設問 */
export const passItems = (u, n = 99, r = null) => u.qs.slice(0, n).map((_, i) => ({ k: u.id + '.q', seed: i * 1000 + 1 + (r ? r.int(998) : 499) }));
/** 二次型の大問。文章1題分の記述 */
export const isNiji = u => !!u.rs?.length;
/** 共通テスト型の大問。id は「路線-t大問番号+回」(g-t1a = 第1回の第1問)。設問には配点がつく */
export const isKt = u => /^[gkh]-t\d[abc]$/.test(u.id);
/** 大問の [名前, 中身, 配点, 目安の分]。2027年度の配点(近代以降の文章110点、古典90点)に合わせる。残りの5分は見直し */
export const DAI = [['第1問', '評論', 45, 21], ['第2問', '小説', 45, 19], ['第3問', '実用文・資料', 20, 11], ['第4問', '古文', 45, 17], ['第5問', '漢文', 45, 17]];
export const KAI = { a: '第1回', b: '第2回', c: '第3回' };
export const daiOf = u => isKt(u) ? +u.id[3] : 0;
export const kaiOf = u => KAI[u.id[4]];
export const ktUnits = n => UNITS.filter(u => daiOf(u) === n).sort((a, b) => a.id < b.id ? -1 : 1);
export const essItems = u => u.ess.map(id => ({ k: 'e.' + id, seed: 0 }));
/** n問の組。同じ項目が2回出ないようにする */
export function makeSet(keys, n, lvs) {
  const out = [], seen = new Set(); let prev = null;
  for (let i = 0; i < n; i++) { let it = null; for (let t = 0; t < 40; t++) { const k = choose(keys, lvs, prev), seed = newSeed(k), id = k + '#' + itemOf(seed); if (!seen.has(id)) { seen.add(id); it = { k, seed }; break; } } if (!it) break; out.push(it); prev = it.k; }
  return out;
}

// ---- 模試のかたち ----
const reads = (l, ...e) => byLine[l].filter(u => !isKt(u) && (!e.length || e.includes(u.era))), base = (...e) => byLine.b.filter(u => !e.length || e.includes(u.era));
const passes = (r, us, n) => r.shuffle(us.filter(u => u.qs.length >= 4)).slice(0, n).sort((a, b) => UNITS.indexOf(a) - UNITS.indexOf(b)).flatMap(u => passItems(u, 4, r));
const daimon = (r, l, n, f = () => true) => r.shuffle(byLine[l].filter(u => u.ess.length === n && isNiji(u) && f(u)))[0], bun = u => ['小説', '随筆'].includes(u.form);
const HY = r => essItems(daimon(r, 'g', 5)), BU = r => essItems(daimon(r, 'g', 4, bun)), KO = r => essItems(daimon(r, 'k', 4)), KA = r => essItems(daimon(r, 'h', 4)), BG = r => essItems(daimon(r, 'g', 3, u => u.form === '近代文語文')), YO = r => [{ k: 'e.' + r.shuffle(ESS.filter(e => e.unit === 'c-200ji'))[0].id, seed: 0 }];
/** 共通テストの1回分。回を決めないときは、大問ごとに別の回から選ぶ */
const KT = (r, kai) => DAI.flatMap((_, i) => { const L = ktUnits(i + 1); return passItems(kai ? L.find(u => u.id.endsWith(kai)) : L[r.int(L.length)], 99, r); });
const gr = (r, us, n) => r.shuffle(us.flatMap(u => u.xs.map((_, i) => ({ k: `${u.id}.x${i + 1}`, seed: 1 + r.int(998) })))).slice(0, n);
export const MOCKS = [
  { id: 'c3', name: '中学範囲の確認テスト', note: '口語文法・漢字・語句と、やさしい文章2題', n: 20, min: 25, make: r => [...gr(r, base('中学'), 12), ...passes(r, reads('g', '中学'), 1), ...passes(r, [...reads('k', '中学'), ...reads('h', '中学')], 1)] },
  { id: 'j', name: '高校入試レベル', note: '現代文・古文・漢文を1題ずつ', n: 12, min: 20, make: r => READ.flatMap(l => passes(r, reads(l, '中3'), 1)) },
  { id: 'h', name: '高1・高2の実力', note: '3分野の文章と、古典文法・句形', n: 18, min: 35, make: r => [...gr(r, base('高1', '高2'), 6), ...READ.flatMap(l => passes(r, reads(l, '高1', '高2'), 1))] },
  ...Object.keys(KAI).map(k => ({ id: 'k' + k, name: `共通テスト 本番型 ${KAI[k]}`, note: '大問5つを通して解く。構成・配点・時間を本番にそろえた', n: 37, min: 90, max: 200, make: r => KT(r, k) })),
  { id: 'kx', name: '共通テスト 本番型 組みかえ', note: '3回分の大問を、入れかえて出す。2周目に', n: 37, min: 90, max: 200, make: r => KT(r) },
  { id: 'k', name: '共通テスト 短縮版', note: '現代文2題と古文・漢文を、4問ずつ', n: 16, min: 45, make: r => [...passes(r, reads('g', '高2', '共通テスト', '標準'), 2), ...passes(r, reads('k', '高2', '共通テスト', '標準'), 1), ...passes(r, reads('h', '高2', '共通テスト', '標準'), 1)] },
  { id: 'd', name: '難関 現代文', note: '抽象度の高い文章を2題', n: 8, min: 35, make: r => passes(r, reads('g', '標準', '難関'), 2) },
  { id: 'c', name: '古典だけ', note: '古文・漢文を2題ずつ', n: 16, min: 35, make: r => [...passes(r, reads('k', '高1', '高2', '共通テスト', '標準', '難関'), 2), ...passes(r, reads('h', '高1', '高2', '共通テスト', '標準', '難関'), 2)] },
  { id: 'g', name: '文法・句形 総合', note: '例題を全範囲から', n: 20, min: 15, make: r => gr(r, base(), 20) },
  { id: 'e', name: '記述', note: '2題。自動の判定と自己採点', n: 2, min: 35, make: r => r.shuffle(ESS.filter(e => e.lvl >= 2 && !e.kind)).slice(0, 2).map(e => ({ k: 'e.' + e.id, seed: 0 })) },
  { id: 't', name: '東大型(文科)', note: '評論・古文・漢文・文学的文章の4題を、全部記述で', n: 17, min: 150, make: r => [...HY(r), ...KO(r), ...KA(r), ...BU(r)] },
  { id: 'ky', name: '京大型', note: '評論・文学的文章・古文の3題。長めに説明する', n: 13, min: 120, make: r => [...HY(r), ...BU(r), ...KO(r)] },
  { id: 'hi', name: '一橋型', note: '評論・近代文語文・200字要約', n: 9, min: 100, make: r => [...HY(r), ...BG(r), ...YO(r)] },
  { id: 'os', name: '阪大型(文学部)', note: '東大型と同じ4題を、より短い時間で', n: 17, min: 120, make: r => [...HY(r), ...BU(r), ...KO(r), ...KA(r)] },
  { id: 'dx', name: '実力診断', note: '中3から共通テストまでの現代文で、始めるレベルを決める', n: 16, min: 25, make: r => ['中3', '高1', '高2', '共通テスト'].flatMap(e => passes(r, reads('g', e), 1)) },
];
/** 大問1つだけの模試 */
export const daiMock = u => { const [n, , max, min] = DAI[daiOf(u) - 1]; return { id: u.id, name: `${n} ${u.name}`, n: u.qs.length, min, max, make: r => passItems(u, 99, r) }; };
export const makeMock = (m, seed) => m.make(rng(seed));
/** 60秒ダッシュ。すぐ答えられる文法の四択だけを使う */
const quick = u => !/^b-t[1-5]$/.test(u.id);
export const SPRINT = { a: ['古文の文法・語句', byLine.b.filter(u => u.id.startsWith('b-k')).flatMap(u => u.gens.filter(g => g.id !== 'o').map(g => u.id + '.' + g.id))], b: ['漢文・現代文の知識', byLine.b.filter(u => !u.id.startsWith('b-k') && quick(u)).flatMap(u => u.gens.filter(g => g.id !== 'o').map(g => u.id + '.' + g.id))] };

// ---- 問題集(番号つき) ----
export const BOOKS = [
  { id: 1, name: '土台', mark: '白', note: '文法・句形・語彙を4択で。指針と注意つき', lines: ['b'], kinds: ['x', 'o'] },
  { id: 2, name: '語句', mark: '黄', note: '古文単語、漢文の語、評論の言葉', lines: ['b'], kinds: ['e'] },
  { id: 3, name: '読解', mark: '青', note: '設問を1問ずつ。本文を見ながら解ける', lines: READ, kinds: ['q'] },
];
/** 1冊の1単元分 [{k, i}]。i は項目番号なので、教材を足しても記録はずれない */
export const pages = (b, uid) => !b.lines.includes(UNIT[uid].line) ? [] : UNIT[uid].gens.filter(g => b.kinds.includes(g.ex ? 'x' : g.id)).flatMap(g => Array.from({ length: g.count }, (_, i) => ({ k: uid + '.' + g.id, i })));
export const bookItem = p => ({ k: p.k, seed: p.i * 1000 + 500 });
export const TOTAL = BOOKS.reduce((a, b) => a + UNITS.reduce((c, u) => c + pages(b, u.id).length, 0), 0) + ESS.length;

// ---- 用例をさがす ----
/** 文章の中から、言葉をふくむ文をさがす。漢文は白文と書き下し文の両方を見る */
export function examplesOf(word, max = 14) {
  const w = word.trim(), out = []; if (!w || /^[ぁ-ん]$/.test(w)) return [];
  for (const u of UNITS.filter(isRead)) for (const b of u.body) { if (!isText(b)) continue; for (const t of b.k ? [b.k.white, b.k.kaki] : [plain(b.tx)]) for (const s of sentences(t)) if (s.includes(w) && out.length < max) out.push({ u, s, hit: w }); }
  return out;
}
/** 段落を文に分ける(検索に使う) */
export const sentences = t => t.match(/[^。！？]+[。！？]*[」』]*/g) || [t];
