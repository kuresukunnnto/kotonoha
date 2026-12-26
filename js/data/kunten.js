// 漢文の訓読。訓点つきの1行から、白文・訓読文・書き下し文をつくる
//   字<よみ>(オクリ)[返り点]     句読点はそのまま書く
//   <>     置き字(読まない)         <ず> かなで読む字(助詞・助動詞)   <未だ|ず> 再読文字(1度目|2度目)
//   {字字} まとめて読む熟語(返り点は全体につく)     _ア:…_ 傍線部
//   再読文字の送りがなは (1度目|2度目) と書く
//   会話の終わりの「と」は 'ト と書く。書き下し文では、かぎの外に出る(「…なり」と。)
// 返り点: レ 一 二 三 四 上 中 下 甲 乙 と、「一レ」「上レ」
const PUNC = /[、。「」『』・！？\s]/;
const HIRA = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const PREV = { 一: '二', 二: '三', 三: '四', 上: ['中', '下'], 中: '下', 甲: '乙', 乙: '丙' };
export function parseKunten(src) {
  const T = [], under = []; let i = 0, white = '';
  const until = c => { const j = src.indexOf(c, i); if (j < 0) throw new Error(`訓点の「${c}」が閉じていない: ${src.slice(i, i + 20)}`); const s = src.slice(i, j); i = j + 1; return s; };
  let open = null;
  while (i < src.length) {
    const c = src[i];
    if (c === '_') { if (open) { under.push([open.at, white.length, open.n]); open = null; i++; } else { open = { n: src[i + 1], at: white.length }; i += 3; } continue; }
    if (PUNC.test(c)) { T.push({ p: c, at: white.length, len: 1 }); white += c; i++; continue; }
    let w = c; i++; if (c === '{') w = until('}');
    const t = { w, at: white.length, len: w.length, yomi: null, ok: '', mk: '' }; white += w;
    if (src[i] === '<') { i++; t.yomi = until('>'); } if (src[i] === '(') { i++; t.ok = until(')'); t.to = t.ok.includes("'"); t.ok = t.ok.replace("'", ''); } if (src[i] === '[') { i++; t.mk = until(']'); }
    T.push(t);
  }
  return { T, under, white, kaki: kaki(T, src) };
}
/** 返り点にしたがって読む順に並べる。読み終わらない字が残ったら、返り点のつけまちがい */
function kaki(T, src) {
  const out = [], done = new Set(); let tail = '';
  const chars = T.map((t, i) => i).filter(i => !T[i].p), pos = new Map(chars.map((t, n) => [t, n]));
  const say = (i, second) => { const t = T[i], [o1, o2] = t.ok.split('|'), y = t.yomi === null ? t.w : t.yomi.includes('|') ? t.yomi.split('|')[second ? 1 : 0] : t.yomi; const o = HIRA(second ? o2 || '' : o1), last = t.to && (second || !t.yomi?.includes('|')); out.push(y + (last ? o.slice(0, -1) + '\u0001' : o)); };
  const re = t => t.yomi?.includes('|');
  const emit = i => {
    if (done.has(i)) throw new Error(`二度読んだ字: ${T[i].w} (${src.slice(0, 30)})`); done.add(i); say(i, re(T[i]) && T[i].mk);
    const n = pos.get(i), b = chars[n - 1], nx = T[i].mk.replace('レ', ''); // 直前の字にレ点があれば、そこへ返る
    if (b !== undefined && !done.has(b) && T[b].mk.includes('レ')) emit(b);
    const want = PREV[nx]; if (want) for (let m = n - 1; m >= 0; m--) { const j = chars[m]; if (!done.has(j) && [].concat(want).includes(T[j].mk.replace('レ', ''))) return emit(j); }
  };
  const flush = i => { if (!done.has(i) && T[i].mk && (T[i].mk !== '一' && T[i].mk !== '上' && T[i].mk !== '甲')) { if (re(T[i])) say(i, false); return; } if (re(T[i]) && !T[i].mk) say(i, false); if (!done.has(i)) emit(i); };
  T.forEach((t, i) => { if (t.p) { const left = chars.filter(j => j < i && !done.has(j)); if (left.length && !/[「『]/.test(t.p)) { tail += /[。」』]/.test(t.p) ? t.p : ''; return; } out.push((tail + t.p)); tail = ''; } else { flush(i); if (tail && !chars.some(j => j <= i && !done.has(j))) { out.push(tail); tail = ''; } } });
  const left = chars.filter(j => !done.has(j)); if (left.length) throw new Error(`返り点で読み残した字: ${left.map(j => T[j].w + '[' + T[j].mk + ']').join('')} (${src.slice(0, 40)})`);
  return out.join('').replace(/\u0001([。、]?)([」』])/g, '$2と$1').replace(/\u0001/g, 'と');
}
