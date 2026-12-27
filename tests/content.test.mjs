// 教材の検査: 本文と設問の食いちがい、選択肢の重複、模試の題数、オフライン用の一覧
import fs from 'node:fs'; import { ROOT, ok, done } from './load.mjs';
const B = await import('../js/core/bank.js'), { plain } = B;
ok(new Set(B.UNITS.map(u => u.id)).size === B.UNITS.length, '単元の名前の重複');
for (const u of B.UNITS.filter(B.isRead)) {
  const paras = u.body.filter(b => b.tx).map(b => plain(b.tx)), all = paras.join('\n'), raw = u.body.map(b => b.tx || '').join('\n');
  ok(B.formOf(u), `${u.id} 形式の分類 ${u.form}`); ok(u.body.every(b => b.t === 'g' || b.t === 'z' || b.ja), `${u.id} 要点・訳の抜け`); ok(u.sum && u.syn.length && (B.isNiji(u) ? u.rs.length >= 3 : u.qs.length >= 4 && u.trans.length), `${u.id} 要約・精読・設問・記述`);
  u.gloss.forEach(g => ok(all.includes(plain(g.w)), `${u.id} 語注が本文にない: ${g.w}`));
  u.qs.forEach((q, i) => { ok(q.ev === '*' || paras.some(p => p.includes(plain(q.ev))), `${u.id} 設問${i + 1}の根拠が本文にない`); ok(q.w.length === 3 && new Set([q.a, ...q.w]).size === 4, `${u.id} 設問${i + 1}の選択肢`); ok(q.s, `${u.id} 設問${i + 1}の解説`); });
  u.trans.forEach((t, i) => ok(t.a.replace(/\s/g, '').length <= t.lim, `${u.id} 記述${i + 1}の解答例が字数をこえる(${t.a.length}/${t.lim})`));
  for (const m of raw.matchAll(/\[(\d)\]/g)) ok(u.qs.some(q => q.q.includes(`[${m[1]}]`)), `${u.id} 空所${m[1]}の設問`);
  for (const m of raw.matchAll(/_([ア-オa-e]):/g)) ok((u.qs.some(q => (q.q + q.s).includes(m[1])) || u.rs.some(r => r.q.includes(m[1]) || (r.kind === '漢字' && /[a-e]/.test(m[1])))), `${u.id} 傍線部${m[1]}の設問`);
}
// 選択肢は毎回並べかえるので、解説で「3つめの選択肢」のように順番を指さない。「○字以上」の問いは、模範解答も守る
for (const u of B.UNITS) for (const [k, i, s] of [...(u.qs || []).map((q, i) => ['設問', i, q.s]), ...(u.xs || []).map((x, i) => ['例題', i, `${x.s} ${x.n || ''}`])])
  ok(!/([一二三四1-4]つ[目め]|最初|最後|初め)の?(選択肢|誤答)|[二三四2-4]つ[目め]の?「/.test(s), `${u.id} ${k}${i + 1}の解説が選択肢の順番を指している`);
for (const u of B.UNITS.filter(B.isNiji)) u.rs.forEach((r, i) => { const m = r.q.match(/(\d+)字以上/); ok(!m || B.wordCount(r.model) >= +m[1], `${u.id} 記述${i + 1}の模範解答が${m?.[1]}字に足りない`); });
// 返り点: すぐ下の一字から返るときは、一二点や上下点ではなくレ点を使う
for (const u of B.UNITS.filter(u => u.line === 'h' && B.isRead(u))) u.body.filter(b => b.t === 'k').forEach(b => { const T = b.k.T.filter(t => !t.p); T.forEach((t, i) => ok(!(T[i + 1]?.w.length === 1 && ((t.mk === '二' && T[i + 1].mk === '一') || (t.mk === '下' && T[i + 1].mk === '上'))), `${u.id} レ点にする所: ${t.w}${T[i + 1]?.w}`)); });
// 出典と照合した原文(古文・漢文・小説)が、うっかり変わっていないか
const G = JSON.parse(fs.readFileSync(ROOT + 'tests/genbun/genbun.json', 'utf8')), textOf = u => u.body.filter(b => b.tx).map(b => plain(b.tx)).join('\n');
for (const u of B.UNITS.filter(u => /^[kh]2?-/.test(u.id) || G[u.id])) ok(G[u.id]?.本文 === textOf(u), `${u.id} 照合ずみの原文とちがう(直すときは出典を見て、tests/genbun/genbun.json もそろえる)`);
for (const [k, { g }] of Object.entries(B.GEN)) for (let i = 0; i < g.count; i++) for (const r of [1, 500, 998]) {
  const p = B.problem({ k, seed: i * 1000 + r }), f = p.fields[0]; ok(p.q && p.hint && p.sol[0], `${k} ${i} 問題文・ヒント・解説`);
  if (f.type === 'choice') ok(f.choices.length === 4 && new Set(f.choices).size === 4 && B.grade(f.ans, f) === 'ok', `${k} ${i} 選択肢`);
  else { const left = f.parts.map((x, j) => j), out = []; let s = f.ans; const go = () => { if (!s) return true; for (const j of [...left]) if (s === f.parts[j] || s.startsWith(f.parts[j] + ' ')) { const o = s; s = s.slice(f.parts[j].length + 1); left.splice(left.indexOf(j), 1); out.push(j); if (go()) return true; s = o; left.push(j); out.pop(); } return false; }; ok(go() && B.grade(out.join(','), f) === 'ok' && f.parts.join(' ') !== f.ans, `${k} ${i} 並べかえ`); }
}
for (const m of B.MOCKS) for (let s = 1; s < 40; s++) { const L = B.makeMock(m, s); ok(L.length === m.n && L.every(B.validItem) && new Set(L.map(x => x.k + '#' + B.itemOf(x.seed))).size === m.n, `模試 ${m.id} ${s}`); }
// 共通テスト型: 大問は3回分ずつ、配点は大問ごとに決まった点、1回で200点
B.DAI.forEach(([n, , pt], i) => { const L = B.ktUnits(i + 1); ok(L.length === 3, `${n} の回数`); L.forEach(u => ok(u.qs.reduce((a, q) => a + q.pt, 0) === pt, `${u.id} 配点`)); });
for (const m of B.MOCKS.filter(m => m.max)) for (let s = 1; s < 20; s++) ok(B.makeMock(m, s).reduce((a, it) => a + B.problem(it).pt, 0) === m.max, `模試 ${m.id} の満点`);
B.ESS.forEach(e => { ok(e.pts.reduce((a, p) => a + p[2], 0) === 100, `${e.id} 配点`); ok(B.essCheck(e, e.model).every(Boolean), `${e.id} 模範解答が観点を満たす`); ok(B.wordCount(e.model) <= e.lim, `${e.id} 模範解答の字数`); });
B.WAZA.forEach(w => ok(B.UNIT[w.unit] && B.GEN[w.drill], `奥の手 ${w.id}`)); ok(B.examplesOf('いと').length > 0, '用例の検索');
const walk = d => fs.readdirSync(ROOT + d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []), sw = fs.readFileSync(ROOT + 'sw.js', 'utf8'), list = JSON.parse(sw.match(/const APP=(\[[^\]]*\])/)[1]);
walk('js').forEach(f => ok(list.includes(f), `sw.js の一覧にない: ${f}`)); list.filter(f => f !== './').forEach(f => ok(fs.existsSync(ROOT + f), `ファイルがない: ${f}`));
// 同じ住所(github.io)のほかのアプリと混ざらないようにする
ok(JSON.parse(fs.readFileSync(ROOT + 'manifest.webmanifest', 'utf8')).id === '/kotonoha/', 'manifest の id'); ok(sw.includes('k.startsWith("kotonoha-")&&k!==CACHE'), '消すキャッシュは自分の古い版だけ');
done('教材');
