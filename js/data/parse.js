// 教材の本文(gen*.js、kobun*.js、kanbun*.js、dodai.js、kijutsu.js)を読みこむ。1行に1項目、「 | 」で区切る
// 文章の単元
//   # id | 路線(g現代文 k古文 h漢文) | レベル | 題 | 形式 | 分野 | 出典
//   S リード文(場面の説明)
//   B 本文の段落。{漢字|かんじ}=ふりがな、_ア:語句_=傍線部(記号はア〜ン、a〜e)、[1]=空所、／=改行
//   C 漢文の段落。1字ずつ「字<よみ>(送りがな)[返り点]」。くわしくは kunten.js
//   D 話し手 | 発言      G 題 | 列;列 | 値;値 …(表)      Z 題 | 単位 | 項目:値;項目:値(棒グラフ)
//   J 直前の段落の、要点(現代文)か現代語訳(古文・漢文)
//   W 本文での形=見出し | 意味
//   Q 種類 | 問い | 正解 | 誤答 // 誤答 // 誤答 | 根拠になる本文(表やグラフなら *) | 解説 | 配点(共通テスト型だけ)
//   K 本文の一節 | 読み方の解説
//   V 記述の問い | 字数 | 解答例 | 採点のポイント      M 要約
//   R 種類 | 字数 | 問い | 模範解答 | 解説 | 観点=語,語=点 // 観点=語=点 …(二次型の記述。点の合計は100。語のうち1つが答案にあれば○)
// 土台・記述の単元
//   @ id | 路線(b土台 c記述) | レベル | 単元名
//   P 見出し | 本文(**太字**は赤シートで隠れる)     H 題 | 列;列 | 値;値 …(活用表など)
//   N まちがえやすい所
//   X レベル | 問題 | 正解 | 誤答 // 誤答 // 誤答 | 指針 | 解説 | 注意
//   O 問い | 語句 / 語句 / 語句(正しい順) | 解説(読む順番の並べかえなど)
//   E 語 | 意味
// 学習記録は「単元.種類.番号」で残るので、Q・R・X・O・E を足すときは単元の最後に足すこと
import { parseKunten } from './kunten.js';
/** 記号を外した、読むための本文 */
export const plain = s => s.replace(/\{(.+?)\|.+?\}/g, '$1').replace(/_[ア-ンa-e]:(.+?)_/g, '$1').replace(/／/g, '');
export function parse(...texts) {
  const out = []; let u = null;
  texts.forEach((text, n) => text.split('\n').forEach((raw, i) => {
    const l = raw.trim(); if (!l) return;
    const t = l[0], f = l.slice(2).split(' | ').map(s => s.trim()), bad = m => { throw new Error(`教材${n + 1}の${i + 1}行目: ${m}: ${l.slice(0, 70)}`); };
    const need = (...c) => { if (!c.includes(f.length)) bad(`${t}は${c.join('か')}項目(いまは${f.length})`); };
    const rows = L => { const r = L.map(x => x.split(';')); if (r.length < 2 || r.some(x => x.length !== r[0].length)) bad('表の列の数'); return r; };
    if (l[1] !== ' ') bad('行の種類');
    if (t === '#') { need(7); u = { id: f[0], line: f[1], era: f[2], name: f[3], form: f[4], topic: f[5], src: f[6], psg: true, set: '', body: [], gloss: [], qs: [], syn: [], trans: [], rs: [], sum: '', pts: [], tbl: [], ng: [], xs: [], os: [], exs: [] }; out.push(u); return; }
    if (t === '@') { need(4); u = { id: f[0], line: f[1], era: f[2], name: f[3], psg: false, pts: [], tbl: [], ng: [], xs: [], os: [], exs: [], qs: [], body: [], gloss: [] }; out.push(u); return; }
    if (!u) bad('単元の前に項目がある');
    const last = u.body.at(-1), three = s => { const w = s.split(' // '); if (w.length !== 3) bad('誤答は3つ'); return w; };
    if (t === 'S') u.set = l.slice(2);
    else if (t === 'B') u.body.push({ t: 'p', tx: l.slice(2), ja: '' });
    else if (t === 'C') { const k = parseKunten(l.slice(2)); u.body.push({ t: 'k', tx: k.white, k, ja: '' }); }
    else if (t === 'D') { need(2); u.body.push({ t: 'p', who: f[0], tx: f[1], ja: '' }); }
    else if (t === 'G') u.body.push({ t: 'table', title: f[0], rows: rows(f.slice(1)), ja: '' });
    else if (t === 'Z') { need(3); u.body.push({ t: 'bar', title: f[0], unit: f[1], data: f[2].split(';').map(x => x.split(':')).map(([a, v]) => [a, +v]), ja: '' }); }
    else if (t === 'J') { if (!last || last.ja) bad('要点・訳の相手がない'); last.ja = l.slice(2); }
    else if (t === 'W') { need(2); const [w, d = w] = f[0].split('='); u.gloss.push({ w, d, m: f[1] }); }
    else if (t === 'Q') { need(6, 7); u.qs.push({ kind: f[0], q: f[1].replace(/\\n/g, '\n'), a: f[2], w: three(f[3]), ev: f[4], s: f[5], pt: +f[6] || 0 }); }
    else if (t === 'K') { need(2); u.syn.push(f); }
    else if (t === 'V') { need(4); u.trans.push({ q: f[0], lim: +f[1], a: f[2], pt: f[3] }); }
    else if (t === 'R') { need(6); u.rs.push({ kind: f[0], lim: +f[1], q: f[2].replace(/\\n/g, '\n'), model: f[3], ja: f[4], pts: f[5].split(' // ').map(p => p.match(/^(.+)=([^=]+)=(\d+)$/) || bad('観点の書き方')).map(([, n, w, s]) => { if (!(+s > 0)) bad('観点の点数'); return [n, w.split(','), +s]; }) }); }
    else if (t === 'M') u.sum = l.slice(2);
    else if (t === 'P') { need(2); u.pts.push(f); }
    else if (t === 'H') u.tbl.push({ title: f[0], rows: rows(f.slice(1)) });
    else if (t === 'N') u.ng.push(l.slice(2));
    else if (t === 'X') { need(7); u.xs.push({ lv: +f[0], q: f[1].replace(/\\n/g, '\n'), a: f[2], w: three(f[3]), g: f[4], s: f[5], n: f[6] }); }
    else if (t === 'O') { need(3); u.os.push({ ja: f[0], parts: f[1].split(' / '), s: f[2] }); }
    else if (t === 'E') { need(2); u.exs.push(f); }
    else bad('行の種類');
  }));
  return out;
}
