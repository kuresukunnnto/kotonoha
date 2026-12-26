// 文章の画面: 本文(縦書き・語注・段落ごとの要点や訳・読む速さ)、設問、精読、要約
import { $, $$, esc, rich, tabs, tabOf, setTab, toast, fmtTime } from './dom.js';
import { problem, grade, plain, evPara, isText, isNiji, ESS_BY_ID } from '../core/bank.js';
import * as store from '../core/store.js';
import { CAUSE, guess } from '../core/weak.js';
const st = store.state;

/* ---------- 本文 ---------- */
/** 本文を、分けられない単位(1字、ふりがなつきの語、訓点つきの漢字)に切る。under は傍線部の [始め, 終わり, 記号] */
function atoms(b, kun) {
  if (b.t === 'k') return { A: b.k.T.map(t => ({ at: t.at, n: t.len, h: t.p ? esc(t.p) : kun ? kanji(t) : esc(t.w) })), under: b.k.under, src: b.k.white };
  const A = [], under = []; let src = '', open = null;
  for (const m of b.tx.matchAll(/\{(.+?)\|(.+?)\}|_([ア-ンa-e]):|(_)|([\s\S])/gu)) {
    if (m[1]) { A.push({ at: src.length, n: m[1].length, h: `<ruby>${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>` }); src += m[1]; }
    else if (m[3]) open = [src.length, m[3]]; else if (m[4]) { if (open) under.push([open[0], src.length, open[1]]); open = null; }
    else if (m[5] === '／') A.push({ at: src.length, n: 0, h: '<br>' });
    else { A.push({ at: src.length, n: m[5].length, h: esc(m[5]) }); src += m[5]; }
  }
  return { A, under, src };
}
/** 送りがなは右、返り点は左下。再読文字の2度目の送りがなは左 */
const kanji = t => { const [a, b = ''] = t.ok.split('|'), y = t.yomi?.includes('|') ? t.yomi.split('|')[1] : ''; return `<span class="kj">${esc(t.w)}${a || b || t.mk ? `<span class="kt"><i>${esc(a)}</i><i>${esc(t.mk)}${b && y ? `<s>${esc(b)}</s>` : ''}</i></span>` : ''}</span>`; };
/** 段落をHTMLにする。空所・傍線・語注・根拠の印をつける。印が重なるときは、区切りごとに包み直す */
function textHTML(b, gloss, evs = [], kun = true) {
  const { A, under, src } = atoms(b, kun), M = [];
  under.forEach(([a, z, n]) => M.push({ a, z, o: '<u>', c: '</u>', first: `<small class="un">${n}</small>` }));
  evs.forEach(([n, ev]) => { const a = src.indexOf(ev); if (a >= 0) M.push({ a, z: a + ev.length, o: `<mark data-n="${n}">`, c: '</mark>' }); });
  for (const m of src.matchAll(/\[(\d)\]/g)) M.push({ a: m.index, z: m.index + 3, o: '<span class="blank">', c: '</span>' });
  gloss.forEach((g, i) => { const a = g.used ? -1 : src.indexOf(g.w); if (a >= 0) { g.used = 1; M.push({ a, z: a + g.w.length, o: `<span class="gl" role="button" tabindex="0" data-gl="${i}">`, c: '</span>' }); } });
  let out = '', key = '', cur = [], tag = '';
  for (const x of A) {
    const on = M.filter(m => x.at >= m.a && x.at < m.z), k = on.map(m => M.indexOf(m)).join();
    if (k !== key) { out += cur.map(m => m.c).reverse().join(''); on.forEach(m => { out += m.o; if (m.first && !m.said) { tag += m.first; m.said = 1; } }); cur = on; key = k; }
    // 傍線の記号だけが行の終わりに残らないように、次の字とつなぐ
    out += tag ? `<span class="nb">${tag}${x.h}</span>` : x.h; tag = '';
  }
  return out + cur.map(m => m.c).reverse().join('');
}
export const tableHTML = b => `<div class="tbw"><table class="dt"><caption>${esc(b.title)}</caption><thead><tr>${b.rows[0].map(c => `<th scope="col">${rich(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.slice(1).map(r => `<tr>${r.map((c, i) => i ? `<td>${rich(c)}</td>` : `<th scope="row">${rich(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const barHTML = b => { const mx = Math.max(...b.data.map(d => d[1])); return `<figure class="hb"><figcaption>${esc(b.title)}<small>(${esc(b.unit)})</small></figcaption>${b.data.map(([n, v]) => `<div title="${esc(n)}: ${v}"><span>${esc(n)}</span><i><b style="width:${v / mx * 100}%"></b></i><em>${v}</em></div>`).join('')}</figure>`; };
export const tate = () => st().settings.tate !== 'yoko';
const kunOn = () => st().settings.kun !== 'off';
const isPoem = u => ['漢詩', '近代詩'].includes(u.form);
/** 段落につくのが、要点(現代文)か、訳(古典と近代文語文)か */
const hasYaku = u => u.line !== 'g' || u.form === '近代文語文';
/** 本文。ja=要点・訳のボタンをつける、evs=[[設問番号, 根拠の文]] */
export function bodyHTML(u, { ja = false, evs = [], gloss = true, yoko = false } = {}) {
  const G = gloss ? u.gloss.map(g => ({ ...g })) : [], word = hasYaku(u) ? '訳' : '要点', v = tate() && !yoko; let n = 0;
  const one = (b, i) => { const t = isText(b); return `<div class="para${t ? '' : ' fig'}${b.t === 'k' ? ' kb' : ''}" data-p="${i}">${t ? `<p>${isPoem(u) ? '' : `<small class="pn2">${++n}</small>`}${b.who ? `<b class="who">${esc(b.who)}</b>` : ''}${textHTML(b, G, evs, kunOn())}</p>` : b.t === 'table' ? tableHTML(b) : barHTML(b)}${ja && b.ja ? `<button class="jb" data-ja="${i}" aria-expanded="false">${word}</button><p class="ja" hidden>${b.k ? `<span class="kd">${esc(b.k.kaki)}</span>` : ''}${esc(b.ja)}</p>` : ''}</div>`; };
  // 表やグラフは縦書きにできないので、文章の下に横書きで置く
  const T = u.body.map((b, i) => [b, i]), fig = T.filter(([b]) => !isText(b));
  return `<div class="passage l-${u.line} ${v ? 'tate' : 'yoko'}${isPoem(u) ? ' poem' : ''} fz${st().settings.fz ?? 1}" ${v ? 'tabindex="0" role="region" aria-label="本文。左へ動かして読みます"' : ''}>${(v ? T.filter(([b]) => isText(b)) : T).map(([b, i]) => one(b, i)).join('')}</div>${v && fig.length ? `<div class="passage yoko figs">${fig.map(([b, i]) => one(b, i)).join('')}</div>` : ''}`;
}

/* ---------- 画面 ---------- */
let U = null, tm = null, showTxt = false, T0 = 0, pos = { t: 0, q: 0 }, sx = 0;
const T = u => [['text', '本文'], ['qs', isNiji(u) ? `記述<small>${u.rs.length}</small>` : `設問<small>${u.qs.length}</small>`], ['deep', '精読'], ['all', hasYaku(u) ? '訳・要約' : '要約']];
export function leave() { if (tm) { clearInterval(tm.id); tm = null; } }
/** hero は、単元の見出しを返す関数(app.js) */
export function render(main, u, hero) {
  if (U !== u) { showTxt = false; pos = { t: 0, q: 0 }; sx = 0; } U = u; leave(); T0 = Date.now(); const tb = T(u).some(t => t[0] === tabOf('r', 'text')) ? tabOf('r', 'text') : 'text';
  main.innerHTML = `${hero()}${tabs('r', T(u), tb)}<div class="wrap rd l-${u.line}">${{ text, qs, deep, all }[tb](u)}</div>`; bind(main, u, hero);
  const p = $('.tate', main); if (p) { p.scrollLeft = sx; p.onscroll = () => { sx = p.scrollLeft; unbub(); }; }
}
const title = u => `<header class="rt1"><p class="src">${esc(u.src)}</p>${u.set ? `<p>${rich(u.set)}</p>` : ''}</header>`;
const tools = (u, ja) => `<div class="rtool"><button class="chip" data-r="tate" aria-label="縦書きと横書きを切りかえる">${tate() ? '横書きにする' : '縦書きにする'}</button><button class="chip" data-r="fz" aria-label="文字の大きさを変える">文字 ${['小', '中', '大'][st().settings.fz ?? 1]}</button>${u.line === 'h' ? `<button class="chip" data-r="kun" aria-pressed="${kunOn()}">訓点</button>` : ''}${ja ? `<button class="chip" data-r="allja" aria-pressed="false">${hasYaku(u) ? '訳を全部' : '要点を全部'}</button>` : ''}</div>`;
function text(u) {
  const r = st().read[u.id];
  return `${tools(u, true)}${title(u)}<article id="psg">${bodyHTML(u, { ja: true })}</article>
  <p class="lead">${tate() ? '右から左へ読みます。' : ''}点線の語を押すと、意味が出ます。</p>
  <div class="rfoot"><p id="rst"><b>${u.words}字</b>${r ? `　${r.n}回読んだ${r.wpm ? `　前回 1分${r.wpm}字` : ''}` : ''}</p><button class="btn" data-r="time">時間を計って読む</button><button class="btn pri" data-r="toq">${isNiji(u) ? '記述へ' : '設問へ'}</button></div>`;
}
/** 設問の採点状態 {a:{番号:選んだ番号}, seed, done, mid:{番号:[理由,記録id]}} */
const D = u => store.draft(u.id) || { a: {}, seed: 499, done: 0 };
const prob = (u, d, i) => problem({ k: u.id + '.q', seed: i * 1000 + d.seed });
const swap = () => `<button class="swp" data-r="swap">${showTxt ? '設問を見る' : '本文を見る'}</button>`;
/** 二次型の大問。小問ごとに書くことも、通して書くこともできる */
function essays(u) {
  return `<div class="split${showTxt ? ' txt' : ''}"><div class="sp-t">${tools(u, false)}${title(u)}<article id="psg">${bodyHTML(u)}</article></div><div class="sp-q">
    <p class="lead">紙に書いて、採点だけここですることもできます。1題を通して${niMin(u)}分が目安です。</p><div class="row"><button class="btn pri" data-all="${u.id}">${u.rs.length}問を通して書く</button></div>
    <ol class="qlist">${u.ess.map((id, i) => { const e = ESS_BY_ID[id], r = st().ess[id]; return `<li class="qi"><p class="qk">問${i + 1}　${esc(e.kind)}${r ? `<b>${r.best >= 1 ? '○' : Math.round(r.best * 100) + '点'}</b>` : ''}</p><div class="q">${rich(e.q)}<small>　${limText(e)}</small></div><div class="row"><a class="btn" href="#e-${id}">この問いを書く</a></div></li>`; }).join('')}</ol></div></div>${swap()}`;
}
/** 1題にかける時間の目安(分)。東大型の配分に合わせる */
export const niMin = u => u.form === '近代文語文' ? 25 : u.line === 'g' ? u.rs.length === 5 ? 50 : 35 : 30;
/** 字数の示し方。二次の解答欄は1行が30字ほどなので、行数もそえる */
export const limText = e => e.kind === '漢字' ? '番号順に書く' : e.lim >= 100 ? `${e.lim}字以内` : `${e.lim}字以内(${Math.ceil(e.lim / 35)}行)`;
function qs(u) {
  if (isNiji(u)) return essays(u);
  const d = D(u), P = u.qs.map((_, i) => prob(u, d, i)), ok = P.filter((p, i) => grade(d.a[i], p.fields[0]) === 'ok').length, evs = d.done ? u.qs.map((q, i) => [i + 1, plain(q.ev)]).filter(e => e[1] !== '*') : [];
  return `<div class="split${showTxt ? ' txt' : ''}"><div class="sp-t">${tools(u, false)}${title(u)}<article id="psg">${bodyHTML(u, { evs })}</article></div><div class="sp-q">
    ${d.done ? `<div class="scr"><p class="big">${ok}<small>/ ${P.length}問</small>${P[0].pt ? `　${P.reduce((a, p, i) => a + (grade(d.a[i], p.fields[0]) === 'ok' ? p.pt : 0), 0)}<small>/ ${P.reduce((a, p) => a + p.pt, 0)}点</small>` : ''}</p><p>${ok === P.length ? '全問正解です。「精読」で読み方も確かめましょう。' : '根拠の文に、本文で印をつけました。どこを読めばよかったかを確かめましょう。'}</p><button class="btn" data-r="again">もう一度解く</button></div>` : ''}
    <ol class="qlist">${P.map((p, i) => { const f = p.fields[0], v = d.a[i], good = v === f.ans, m = d.mid?.[i], pa = evPara(u, u.qs[i]); return `<li class="qi${d.done ? good ? ' ok' : ' ng' : ''}"><p class="qk">問${i + 1}　${esc(u.qs[i].kind)}${u.qs[i].pt ? `　${u.qs[i].pt}点` : ''}${d.done ? `<b>${good ? '○' : v === undefined ? '空欄' : '✓'}</b>` : ''}</p><div class="q">${rich(p.q)}</div><div class="choices">${f.choices.map((c, j) => `<button class="choice${d.done ? String(j) === f.ans ? ' good' : String(j) === v ? ' bad' : '' : ''}" data-qc="${i}|${j}" aria-pressed="${v === String(j)}" ${d.done ? 'disabled' : ''}>${rich(c)}</button>`).join('')}</div>${d.done ? `<div class="exp"><p>${rich(u.qs[i].s)}</p>${pa ? `<button class="evb" data-r="ev" data-n="${i + 1}">根拠　第${pa}段落を見る</button>` : ''}${m ? `<div class="why"><p>つまずいたのは?</p><div class="chips">${Object.entries(CAUSE).map(([c, [n]]) => `<button class="chip" data-qw="${i}|${c}" aria-pressed="${m[0] === c}">${n}</button>`).join('')}</div></div>` : ''}</div>` : ''}</li>`; }).join('')}</ol>
    ${d.done ? '<div class="row"><button class="btn pri" data-tb="r|deep">精読へ</button><button class="btn" data-go="t">ほかの文章</button></div>' : `<div class="row"><button class="btn pri" data-r="mark">答え合わせ</button></div>`}</div></div>${swap()}`;
}
function deep(u) {
  return `<section><h2>読み方</h2>${u.syn.map(([e, s]) => `<div class="syn"><p class="qt">${esc(e)}</p><p>${rich(s)}</p></div>`).join('')}</section>
  ${u.trans.length ? `<section><h2>記述の練習</h2>${u.trans.map((t, i) => `<div class="syn"><p class="qt">${rich(t.q)}<small>(${t.lim}字以内)</small></p><textarea class="tra" rows="4" data-lim="${t.lim}" id="tr${i}" aria-label="自分の答え" placeholder="先に自分で書いてみましょう"></textarea><p class="cnt">0 / ${t.lim}字</p><details><summary>解答例とポイント</summary><p class="model">${esc(t.a)}</p><div class="gd"><p><b>採点のポイント</b>${rich(t.pt)}</p></div></details></div>`).join('')}</section>` : ''}
  <section><h2>この文章の語句<small>${u.gloss.length}</small></h2><dl class="wl2">${u.gloss.map(g => `<div><dt>${esc(g.d)}</dt><dd>${esc(g.m)}</dd></div>`).join('')}</dl></section>`;
}
const sumLim = u => Math.ceil(u.sum.length / 10) * 10;
function all(u) {
  const lim = sumLim(u), g = !hasYaku(u), X = u.body.filter(isText);
  return `<section><h2>要約</h2><p>この文章を、${lim}字以内でまとめてみましょう。</p><textarea id="sumt" rows="4" data-lim="${lim}" aria-label="自分の要約"></textarea><p class="cnt">0 / ${lim}字</p><details><summary>要約の例</summary><p class="model">${esc(u.sum)}</p></details></section>
  <section><h2>${g ? '文章の組み立て' : u.line === 'h' ? '書き下し文と現代語訳' : '現代語訳'}</h2>${g ? `<ol class="steps">${X.filter(b => b.ja).map(b => `<li>${rich(b.ja)}</li>`).join('')}</ol>` : `<div class="pair">${X.map(b => `<div><p class="orig">${textHTML(b, [], [], false)}${b.k ? `<span class="kd">${esc(b.k.kaki)}</span>` : ''}</p><p>${esc(b.ja)}</p></div>`).join('')}</div>`}</section><div class="row"><button class="btn" data-act="psheet" data-u="${u.id}">本文と設問をプリントにする</button></div>`;
}

/* ---------- 操作 ---------- */
let bub = null;
function bubble(btn, g) { bub?.remove(); bub = document.createElement('div'); bub.className = 'bub'; bub.setAttribute('role', 'status'); bub.innerHTML = `<b>${esc(g.d)}</b>　${esc(g.m)}`; document.body.append(bub); const r = btn.getBoundingClientRect(), w = bub.offsetWidth, h = bub.offsetHeight; bub.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; bub.style.top = (r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8) + scrollY + 'px'; }
const unbub = () => { bub?.remove(); bub = null; };
/** 縦書きの中で、印のある所まで動かす */
export function reveal(m) { const box = m?.closest('.tate'); if (!box) { m?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } const r = m.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollBy({ left: r.right - b.right + b.width * .25, behavior: 'smooth' }); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function bind(main, u, hero) {
  const again = () => { const y = scrollY; render(main, u, hero); scrollTo(0, y); };
  unbub();
  main.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.gl) { e.preventDefault(); bubble(e.target, u.gloss[+e.target.dataset.gl]); } };
  main.onclick = e => {
    const gl = e.target.closest('[data-gl]'); if (gl) { bubble(gl, u.gloss[+gl.dataset.gl]); return; } unbub();
    const ja = e.target.closest('[data-ja]'); if (ja) { const p = ja.nextElementSibling; p.hidden = !p.hidden; ja.setAttribute('aria-expanded', !p.hidden); return; }
    const c = e.target.closest('[data-qc]'); if (c) { const [i, j] = c.dataset.qc.split('|'), d = D(u); d.a[i] = j; store.draft(u.id, d); $$('.choice', c.parentElement).forEach(b => b.setAttribute('aria-pressed', b === c)); return; }
    const w = e.target.closest('[data-qw]'); if (w) { const [i, cs] = w.dataset.qw.split('|'), d = D(u); d.mid[i][0] = cs; store.draft(u.id, d); store.miss(u.id + '.q', cs, d.mid[i][1]); $$('[data-qw]', w.parentElement).forEach(b => b.setAttribute('aria-pressed', b === w)); return; }
    const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r;
    if (['tate', 'fz', 'kun'].includes(a)) { if (tm) { toast('時間を計っている間は変えられません'); return; } if (a === 'tate') { sx = 0; store.setting('tate', tate() ? 'yoko' : 'tate'); } else if (a === 'fz') store.setting('fz', ((st().settings.fz ?? 1) + 1) % 3); else store.setting('kun', kunOn() ? 'off' : 'on'); again(); }
    else if (a === 'allja') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); $$('.para .ja', main).forEach(p => { p.hidden = !on; p.previousElementSibling.setAttribute('aria-expanded', on); }); }
    else if (a === 'time') { if (tm) { const sec = Math.round((Date.now() - tm.t) / 1000), wpm = u.words / sec * 60; clearInterval(tm.id); tm = null; if (wpm > 1500) { toast('速すぎるので、記録しませんでした'); again(); return; } const v = store.readLog(u.id, u.words, sec); again(); toast(`1分${v}字(${fmtTime(sec)})。記録しました`); } else { const o = $('#rst'); tm = { t: Date.now() }; const f = () => { o.innerHTML = `<b>${fmtTime((Date.now() - tm.t) / 1000)}</b>　読み終わったら押す`; }; f(); tm.id = setInterval(f, 1000); b.textContent = '読み終えた'; b.classList.add('pri'); const p = $('.tate', main); if (p) p.scrollLeft = 0; $('#psg').scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
    else if (a === 'toq') { setTab('r', 'qs'); again(); scrollTo(0, 0); }
    else if (a === 'swap') { pos[showTxt ? 't' : 'q'] = scrollY; showTxt = !showTxt; $('.split').classList.toggle('txt', showTxt); b.textContent = showTxt ? '設問を見る' : '本文を見る'; const p = $('.tate', main); if (showTxt && p) p.scrollLeft = sx; scrollTo(0, pos[showTxt ? 't' : 'q'] || $('.split').offsetTop - 60); }
    else if (a === 'ev') { const wide = matchMedia('(min-width:960px)').matches; if (!wide && !showTxt) $('[data-r=swap]').click(); $$('mark.hit').forEach(x => x.classList.remove('hit')); const L = $$(`mark[data-n="${b.dataset.n}"]`); L.forEach(x => x.classList.add('hit')); requestAnimationFrame(() => reveal(L[0])); }
    else if (a === 'mark') { const d = D(u), left = u.qs.filter((_, i) => d.a[i] === undefined).length; if (left && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = `空欄が${left}問。このまま採点する`; return; }
      const sec = Math.min(1800, Math.round((Date.now() - T0) / 1000 / u.qs.length)); d.mid = {};
      u.qs.forEach((_, i) => { const p = prob(u, d, i), ok = grade(d.a[i], p.fields[0]) === 'ok', k = u.id + '.q', seed = i * 1000 + d.seed; store.record(k, ok ? 1 : 0, { seed, sec }); if (!ok) { const id = Date.now() + '-' + i, cs = guess(k, { inputs: [d.a[i]] }); d.mid[i] = [cs, id]; store.miss(k, cs, id); } });
      if (!st().read[u.id]) store.readLog(u.id, u.words, 0); if (st().plan) store.planDone('u:' + u.id); d.done = 1; store.draft(u.id, d); showTxt = false; again(); scrollTo(0, 0); }
    else if (a === 'again') { store.draft(u.id, { a: {}, seed: 1 + Math.floor(Math.random() * 998), done: 0 }); T0 = Date.now(); again(); scrollTo(0, 0); }
  };
  main.oninput = e => { const t = e.target, lim = +t.dataset?.lim; if (!lim) return; const n = t.value.replace(/\s/g, '').length, c = t.nextElementSibling; c.textContent = `${n} / ${lim}字`; c.classList.toggle('ov', n > lim); };
}
addEventListener('scroll', () => { if (bub) unbub(); }, { passive: true });
// マウスのホイールでも、縦書きの本文を読み進められるようにする
document.addEventListener('wheel', e => { const p = e.target.closest?.('.tate'); if (!p || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.ctrlKey) return; const x = p.scrollLeft; p.scrollLeft -= e.deltaY; if (p.scrollLeft !== x) e.preventDefault(); }, { passive: false });
