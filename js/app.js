// 画面の切りかえと各ページ
import { $, $$, esc, rich, icon, toast, ask, copy, saveFile, fmtTime, ansHTML, tabs, tabOf, setTab } from './ui/dom.js';
import { UNITS, UNIT, GEN, EX, EXNO, ESS, ESS_BY_ID, ERAS, FORMS, formOf, WAZA, WAZA_BY_ID, LINES, LV, MOCKS, SPRINT, BOOKS, TOTAL, byLine, READ, wazaOf, wazaUnit, makeMock, makeSet, newSeed, problem, choose, unitKeys, valid, validItem, pages, bookItem, norm, plain, passItems, examplesOf, essItems, isNiji, isKt, ktUnits, kaiOf, DAI, daiMock } from './core/bank.js';
import * as store from './core/store.js';
import * as player from './ui/player.js';
import * as reader from './ui/read.js';
import * as WK from './core/weak.js';
import * as plan from './ui/plan.js';
import { pull } from './core/share.js';
import { planUnits, tipOf } from './core/plan.js';
import { installHTML, promptInstall, standalone, onInstallChange } from './ui/install.js';
const st = store.state, main = $('#main'), nav = $('#nav');
const ST = ['未学習', '学習中', 'もう少し', '定着'], TX = UNITS.filter(u => u.psg), WORDS = TX.reduce((a, u) => a + u.words, 0);
const neigh = u => { const a = byLine[u.line], i = a.indexOf(u); return [a[i - 1], a[i + 1]]; };
export const go = h => { if (location.hash === '#' + h) route(); else location.hash = '#' + h; };
const theme = () => { const t = st().settings.theme; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
const split = k => { const [a, b] = k.split('#'); return { k: a, seed: +b }; };
const wrongs = () => store.wrongList().filter(k => validItem(split(k))), favs = () => store.favList().filter(k => validItem(split(k)));

/* ---------- ホーム ---------- */
/** 次におすすめの単元。開いたまま解いていない文章があればそれ、なければ選んだレベルから順に */
function nextUnit() {
  const last = UNIT[st().last]; if (last?.psg && !store.level(last)) return last;
  const L = planUnits(st().plan || { lvl: st().settings.lvl || '中3', essay: st().settings.lvl === '二次' }).map(i => UNIT[i]); return L.find(u => !store.level(u)) || L.find(u => store.level(u) < 3) || L[0];
}
const LVN = { 中学: '中学範囲の復習', 中3: '高校入試まで', 高1: '高校の基礎', 高2: '高校の標準', 共通テスト: '資料・読み比べ', 標準: '国公立・私大', 難関: '難関大', 二次: '東大・京大型' };
const lvPick = attr => `<div class="sel6">${ERAS.map(e => `<button ${attr}="${e}" aria-pressed="${st().settings.lvl === e}"><b>${e}</b><span>${LVN[e]}</span></button>`).join('')}</div>`;
const planned = u => u.psg ? `${u.form}　${u.words}字` : u.era;
function home() {
  const s = st(), u = nextUnit(), d = s.days[store.today()] || { n: 0 }, goal = s.settings.goal, nr = store.dueSkills().filter(valid).length + wrongs().length, ses = player.hasSession(), sk = store.streak();
  const Q = [['復習', 'review', 'data-act="review"', nr], ['文章', 'note', 'data-go="t"'], ['弱点', 'diag', 'data-go="weak"'], ['計画', 'cal', 'data-go="plan"'], ['問題集', 'book', 'data-go="b"'], ['模試', 'clock', 'data-act="mocks"'], ['記述', 'pen', 'data-go="e"'], standalone() ? ['土台', 'card', 'data-go="x"'] : ['アプリ追加', 'phone', 'data-go="app"']];
  main.innerHTML = `<div class="hero home"><div class="wrap"><div class="brand"><b><span class="wm">Kotonoha</span><small>国語</small></b><p class="day"><b>${d.n}</b>/${goal}問${sk ? `<small>${sk}日連続</small>` : ''}</p><button class="ib" data-go="search" aria-label="文章・用例・文法をさがす">${icon('search')}</button></div><div class="dayb" role="img" aria-label="きょうの目標${goal}問のうち${d.n}問"><i style="width:${Math.min(100, d.n / goal * 100)}%"></i></div>
    ${!s.settings.lvl ? `<div class="pickg"><p>どのレベルから読み始めますか?(あとから変えられます)</p>${lvPick('data-lvset')}<button class="btn gh" data-act="diag">わからないので、実力診断を受ける</button></div>` : `
    <div class="next l-${u.line}"><a href="#u-${u.id}"><small>${LINES[u.line]}　${u.era}　${u.psg ? planned(u) : ST[store.level(u)]}</small><b>${esc(u.name)}</b></a><a class="btn pri" href="#u-${u.id}">${u.psg ? '読む' : '学ぶ'}</a></div>`}</div></div>
  <div class="wrap board2">
    ${ses ? `<button class="resume" data-go="play"><b>${esc(ses.title)}の続きから</b><span>${ses.more ? `${ses.i + 1}問目` : `${ses.i + 1} / ${ses.items.length}問目`}${ses.limit ? `　残り ${fmtTime(Math.max(0, ses.limit - ses.used))}` : ''}</span></button>` : ''}
    <div class="quick">${Q.map(([n, ic, a, c]) => `<button ${a}>${icon(ic)}<span>${n}</span>${c ? `<em>${c > 99 ? '99+' : c}</em>` : ''}</button>`).join('')}</div>
    ${plan.homeCard()}<section><h2>きょうの奥の手</h2><div class="shelf wz2">${tipOf().map(wzCard).join('')}</div></section>
    <section class="full"><h2>路線図</h2>${railmap()}</section></div>`;
  const e = $(`.hg[data-e="${s.settings.lvl || u.era}"]`), h = $('.hmap'); if (e) h.scrollLeft = e.offsetLeft - h.offsetLeft - 16;
}
/** 横に走る路線図。現代文・古文・漢文・土台・記述を、レベルをそろえて上下に並べる */
function railmap() {
  const lines = Object.keys(LINES), cell = (l, e) => byLine[l].filter(u => u.era === e), col = ERAS.map(e => Math.max(...lines.map(l => cell(l, e).length)));
  return `<div class="legend">${lines.map(l => `<span class="l-${l}"><i class="ln"></i>${LINES[l]}</span>`).join('')}<span>${[0, 1, 2, 3].map(i => `<i class="st s${i}"></i>`).join('')} 右ほど定着</span></div><div class="hmap" tabindex="0" role="region" aria-label="路線図。横に動かせます"><div class="hm-in" style="grid-template-columns:repeat(${col.reduce((a, b) => a + b)},var(--sw))">${ERAS.map((e, i) => `<b class="hg" data-e="${e}" style="grid-column:span ${col[i]}"><span>${e}</span></b>`).join('')}${lines.map(l => { const A = byLine[l], last = A.at(-1), z = ERAS.indexOf(last.era), a = ERAS.indexOf(A[0].era); return ERAS.map((e, i) => { const U = cell(l, e); return Array.from({ length: col[i] }, (_, k) => { const u = U[k]; return u ? `<a href="#u-${u.id}" class="hs l-${l}${u === A[0] ? ' a' : ''}${u === last ? ' z' : ''}"><i class="st s${store.level(u)}"></i><span>${esc(u.name)}</span></a>` : `<span class="hs l-${l}${i >= z || i < a ? ' no' : ''}" aria-hidden="true"></span>`; }).join(''); }).join(''); }).join('')}</div></div>`;
}

/* ---------- 文章の一覧 ---------- */
const TF = { l: '', lv: null, f: '', s: '' };
const rdCard = u => { const l = store.level(u), r = st().read[u.id]; return `<a class="rdc l-${u.line}" href="#u-${u.id}"><small><i class="st s${l}"></i>${LINES[u.line]}　${u.era}　${esc(u.form)}　${u.words}字</small><b>${esc(u.name)}</b><span>${esc(u.src)}</span><em>${esc(u.topic)}${r ? `　${r.n}回読んだ` : ''}</em></a>`; };
const rdStat = { '': () => true, 0: u => !st().read[u.id], 1: u => !!st().read[u.id] && store.level(u) < 3, 2: u => store.level(u) === 3 };
function texts() {
  TF.lv ??= st().settings.lvl || ''; const L = TX.filter(u => (!TF.l || u.line === TF.l) && (!TF.lv || u.era === TF.lv) && (!TF.f || formOf(u) === TF.f) && rdStat[TF.s](u));
  const chips = (k, items) => `<div class="chips sw">${items.map(([v, n]) => `<button class="chip${k === 'l' && v ? ' l-' + v : ''}" data-tf="${k}|${v}" aria-pressed="${TF[k] === v}">${n}</button>`).join('')}</div>`;
  main.innerHTML = head('文章', `${TX.length}本、${WORDS.toLocaleString()}字。分野・レベル・形式でさがせます`) + `<div class="fbar"><div class="wrap">${chips('l', [['', 'すべて'], ...READ.map(l => [l, LINES[l]])])}${chips('lv', [['', 'すべてのレベル'], ...ERAS.map(e => [e, e])])}${chips('f', [['', 'すべての形式'], ...Object.keys(FORMS).filter(f => TX.some(u => formOf(u) === f && (!TF.l || u.line === TF.l))).map(f => [f, { 論説: '論説・説明', 物語: '小説・物語', 随筆: '随筆・日記', 資料: '複数資料・討論', 思想: '思想・文章', 史話: '故事・史話', 詩: '漢詩・近代詩', 文語: '近代文語文' }[f]])])}</div></div><div class="wrap"><div class="lh"><h2>${L.length}本</h2><select data-tsel aria-label="読んだかどうか">${[['', 'すべて'], ['0', 'まだ読んでいない'], ['1', '読んだ・練習中'], ['2', '定着']].map(([v, n]) => `<option value="${v}" ${TF.s === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${L.length ? `<div class="rdl">${L.map(rdCard).join('')}</div>` : '<p class="empty">あてはまる文章はありません。レベルや形式を広げてみてください。</p>'}</div>`;
}

/* ---------- 単元 ---------- */
const topbar = (t = '') => `<div class="brand"><button class="ib" data-act="back" aria-label="戻る">${icon('back')}</button><b>${esc(t)}</b><button class="ib" data-go="search" aria-label="さがす">${icon('search')}</button></div>`;
const tile = (h, t, d, l = '') => `<a class="tile ${l ? 'l-' + l : ''}" href="#${h}"><b>${esc(t)}</b><span>${esc(d)}</span></a>`;
const head = (t, d = '') => `<div class="phead"><div class="wrap"><h1>${esc(t)}</h1>${d ? `<p>${esc(d)}</p>` : ''}</div></div>`;
const hero = u => `<div class="hero slim uh1"><div class="wrap">${topbar()}<div class="uhd l-${u.line}"><p><i class="st s${store.level(u)}"></i>${LINES[u.line]}　${u.era}${u.psg ? `　${esc(u.form)}` : ''}</p><h1>${esc(u.name)}</h1>${u.psg ? '' : `<button class="btn lt" data-start="${u.id}">解く</button>`}</div><div class="nbs">${neigh(u).map((x, i) => x ? `<a href="#u-${x.id}">${i ? '' : icon('left')}<span>${esc(x.name)}</span>${i ? icon('right') : ''}</a>` : '<span></span>').join('')}</div></div></div>`;
function unit(id) {
  const u = UNIT[id]; if (!u) return home(); st().last = id; store.save(); if (u.psg) return reader.render(main, u, () => hero(u));
  const wz = wazaUnit(id), es = ESS.filter(e => e.unit === id), xs = EX.filter(e => e.u === u), red = !!st().settings.red, c = u.line === 'c';
  const T = [['read', '解説'], ['ex', `例題<small>${xs.length}</small>`], ...(u.exs.length ? [['say', `語句<small>${u.exs.length}</small>`]] : []), c ? ['es', `課題<small>${es.length}</small>`] : ['go', '演習']], tb = T.some(t => t[0] === tabOf('u', 'read')) ? tabOf('u', 'read') : 'read';
  const body = {
    read: () => `<div class="sheetbar"><h2>ポイント</h2><button class="chip" data-act="red" aria-pressed="${red}">赤シート</button></div><section class="rs"><div class="shelf read">${u.pts.map(([t, b], i) => `<article class="pt"><h3><small>${i + 1}/${u.pts.length}</small>${esc(t)}</h3><p>${rich(b)}</p></article>`).join('')}</div></section>
    ${u.tbl.length ? `<section class="rs"><h2>表で確かめる</h2><div class="tbls">${u.tbl.map(reader.tableHTML).join('')}</div></section>` : ''}<section class="rs"><h2>まちがえやすい所</h2><ul class="ngl g2">${u.ng.map(t => `<li>${rich(t)}</li>`).join('')}</ul></section>${wz.length ? `<section><h2>奥の手</h2><div class="wzs">${wz.map(wzCard).join('')}</div></section>` : ''}`,
    ex: () => `<section>${exRows(xs)}</section>`,
    say: () => `<section><dl class="say">${u.exs.map(([w, m]) => `<div><dt>${esc(w)}</dt><dd>${esc(m)}</dd></div>`).join('')}</dl></section><div class="row"><button class="btn pri" data-skill="${id}.e">クイズで確かめる</button></div>`,
    es: () => `<section>${essRows(es)}</section>`,
    go: () => `<div class="quick q3"><button data-start="${id}">${icon('drill')}<span>おまかせ</span></button><button data-act="ten" data-u="${id}">${icon('clock')}<span>まとめテスト</span></button><button data-go="b-1-${id}">${icon('book')}<span>問題集</span></button></div><section><h2>種類をしぼる</h2><ul class="skills">${u.gens.filter(g => !g.ex).map(g => { const k = st().skills[u.id + '.' + g.id]; return `<li><button data-skill="${u.id}.${g.id}"><span class="lvt v${g.lv}">${LV[g.lv]}</span><b>${esc(g.name)}</b><span class="mt" aria-label="定着度${Math.round((k?.s || 0) * 100)}%"><i style="width:${(k?.s || 0) * 100}%"></i></span><em>${k ? `${k.ok}/${k.n}` : '未'}</em></button></li>`; }).join('')}</ul></section>`,
  };
  main.innerHTML = `${hero(u)}${tabs('u', T, tb)}<div class="wrap unit l-${u.line}">${body[tb]()}</div>`;
}
const startUnit = id => { const u = UNIT[id], keys = unitKeys(u), k = choose(keys); player.start({ title: u.name, back: 'u-' + id, more: { keys }, items: [{ k, seed: newSeed(k) }] }); };

/* ---------- 例題集 ---------- */
const MK = ['', '×', '△', '○'], no3 = n => String(n).padStart(3, '0');
const exRows = L => `<ul class="exl">${L.map(({ k, u, g, no }) => { const m = store.exMark(k); return `<li><a href="#x-${k}" class="l-${u.line}"><span class="exn">${no3(no)}</span><b>${rich(g.name)}</b><span class="lvt v${g.lv}">${LV[g.lv]}</span><em class="mk${m}">${MK[m]}</em></a></li>`; }).join('')}</ul>`;
let xm = -1, xu = '';
const subChips = (cur, attr, all, L = Object.keys(LINES)) => `<div class="chips sw">${all ? `<button class="chip" ${attr}="" aria-pressed="${cur === ''}">すべて</button>` : ''}${L.map(l => `<button class="chip l-${l}" ${attr}="${l}" aria-pressed="${l === cur}">${LINES[l]}</button>`).join('')}</div>`;
function examples() {
  const US = [...byLine.b, ...byLine.c], u = US.find(x => x.id === xu) || US.find(x => x.id === st().last) || US.find(x => x.era === st().settings.lvl) || US[0], L = EX.filter(e => e.u === u), F = L.filter(e => xm < 0 || (xm === 0 ? !store.exMark(e.k) : store.exMark(e.k) === 1 || store.exMark(e.k) === 2)), ok = x => EX.filter(e => e.u === x && store.exMark(e.k) === 3).length;
  main.innerHTML = head('土台', `文法・句形・語彙・記述の基本を、${EX.length}の例題で。答えの理由を言えるようにしてから指針へ`) + `<div class="fbar"><div class="wrap"><div class="chips sw us">${US.map(x => `<button class="chip l-${x.line}" data-xu="${x.id}" aria-pressed="${x === u}">${esc(x.name)}<small>${ok(x)}/${x.xs.length}</small></button>`).join('')}</div></div></div><div class="wrap"><div class="lh"><h2 class="uh l-${u.line}"><a href="#u-${u.id}">${esc(u.name)}</a></h2><select data-xsel aria-label="表示する例題">${[[-1, 'すべて'], [0, 'まだ読んでいない'], [1, '×と△だけ']].map(([v, n]) => `<option value="${v}" ${xm === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${F.length ? exRows(F) : '<p class="empty">あてはまる例題はありません。</p>'}</div>`;
  const b = $('.us [aria-pressed=true]'), r = b?.parentElement; if (b) r.scrollLeft = b.offsetLeft - r.offsetLeft - (r.clientWidth - b.clientWidth) / 2;
}
function example(k) {
  if (!EXNO[k]) return examples(); const { u, g } = GEN[k], p = problem({ k, seed: 7 }), f = p.fields[0], w = wazaOf(k), i = EX.findIndex(e => e.k === k), a = EX[i - 1], b = EX[i + 1], m = store.exMark(k);
  main.innerHTML = `<div class="hero slim"><div class="wrap">${topbar()}<p class="exh"><span>${LINES[u.line]}　例題 ${no3(EXNO[k])}</span><small>${esc(u.name)}　${LV[g.lv]}</small></p></div></div><div class="wrap ex l-${u.line}"><div>
    <div class="q">${rich(p.q)}</div><ul class="exch">${f.choices.map((c, j) => `<li>${'①②③④'[j]} ${rich(c)}</li>`).join('')}</ul></div>
    <div><section class="gd big"><p><b>指針</b>${rich(p.guide)}</p></section>
    <details class="exa"><summary>解答を見る</summary><div class="ans"><b>答え</b><span>${'①②③④'[+f.ans]} ${ansHTML(f)}</span></div><p>${rich(p.sol[0])}</p><p class="gd warn"><b>注意</b>${rich(p.warn)}</p></details>
    ${w.map(wzCard).join('')}
    <div class="exm" role="group" aria-label="この例題の理解度"><span>自分の理解度</span>${[1, 2, 3].map(x => `<button class="mk${x}" data-xk="${k}" data-m="${x}" aria-pressed="${m === x}" aria-label="${['', '解けない', 'あやしい', '自力で解ける'][x]}">${MK[x]}</button>`).join('')}</div>
    <div class="row"><button class="btn pri" data-start="${u.id}">この単元の問題を解く</button><a class="btn" href="#u-${u.id}">解説を読む</a></div>
    </div><nav class="pn">${a ? `<a href="#x-${a.k}">${icon('left')}<span>${no3(a.no)} ${esc(a.u.name)}</span></a>` : '<span></span>'}${b ? `<a href="#x-${b.k}"><span>${no3(b.no)} ${esc(b.u.name)}</span>${icon('right')}</a>` : ''}</nav></div>`;
}

/* ---------- 奥の手 ---------- */
const wzCard = w => `<a class="wz l-${UNIT[w.unit].line}" href="#w-${w.id}"><b>${esc(w.name)}</b><span>${rich(w.claim)}</span></a>`;
let wl = '';
function waza() {
  const WL = Object.keys(LINES).filter(l => WAZA.some(w => UNIT[w.unit].line === l)), S = wl ? [wl] : WL;
  main.innerHTML = head('奥の手', `文章を速く正しく読み、設問を落とさないための${WAZA.length}の手筋`) + `<div class="wrap"><div class="filters">${subChips(wl, 'data-wl', true, WL)}</div>${S.map(l => { const x = WAZA.filter(w => UNIT[w.unit].line === l); return `<section><h2>${LINES[l]}<small>${x.length}</small></h2><div class="shelf wz2">${x.map(wzCard).join('')}</div></section>`; }).join('')}</div>`;
}
function wazaPage(id) {
  const w = WAZA_BY_ID[id]; if (!w) return waza(); const u = UNIT[w.unit], i = WAZA.indexOf(w), a = WAZA[i - 1], b = WAZA[i + 1], sk = st().skills[w.drill], p = problem({ k: w.drill, seed: 7 }), f = p.fields[0];
  main.innerHTML = `<div class="hero slim"><div class="wrap">${topbar()}<p class="exh"><span>奥の手</span>${esc(w.name)}<small>${LINES[u.line]}　${esc(u.name)}</small></p></div></div><div class="wrap wp l-${u.line}"><div>
    <section><h2>使う合図</h2><p>${rich(w.cue)}</p></section><div class="claim">${rich(w.claim)}</div>
    <section><h2>なぜ効くか</h2><ol class="steps">${w.why.map(s => `<li>${rich(s)}</li>`).join('')}</ol></section>
    <section class="gd warn big"><p><b>気をつけること</b>${rich(w.note)}</p></section></div>
    <div><section><h2>使ってみる</h2><div class="exq">${player.passHTML(p, false)}<div class="q">${rich(p.q)}</div><ul class="exch">${f.choices ? f.choices.map(c => `<li>${rich(c)}</li>`).join('') : `<li>${esc(f.parts.join(' / '))}</li>`}</ul><details><summary>解き方を見る</summary><div class="ans"><b>答え</b><span>${ansHTML(f)}</span></div><ol class="steps">${p.sol.map(s => `<li>${rich(s)}</li>`).join('')}</ol></details></div>
    <div class="row"><button class="btn pri" data-skill="${w.drill}">自分で解く</button><a class="btn" href="#u-${u.id}">${u.psg ? 'この文章を読む' : '単元の解説'}</a></div>${sk ? `<p class="lead">これまで ${sk.n}問中 ${sk.ok}問正解</p>` : ''}</section></div>
    <nav class="pn">${a ? `<a href="#w-${a.id}">${icon('left')}<span>${esc(a.name)}</span></a>` : '<span></span>'}${b ? `<a href="#w-${b.id}"><span>${esc(b.name)}</span>${icon('right')}</a>` : ''}</nav></div>`;
}

/* ---------- 演習メニュー ---------- */
const cfg = { units: new Set(), n: 10 };
function drill() {
  main.innerHTML = head('演習', `読解の設問、文法・句形、語句、記述。番号つきの問題が${TOTAL}問`) + `<div class="wrap">
    <section><h2>問題集<small>${TOTAL}問</small></h2><div class="spines s4">${BOOKS.map(b => `<a class="b${b.id}" href="#b-${b.id}"><i>${b.mark}</i><b>${b.name}</b></a>`).join('')}<a class="b4" href="#e"><i>赤</i><b>記述</b></a></div></section>
    <section><h2>共通テスト</h2><div class="tiles">${tile('kt', '共通テスト対策', '90分・200点の本番型模試、大問ごとの練習、解き方')}</div></section>
    <section id="mocks"><h2>模試</h2><div class="shelf">${MOCKS.filter(m => !m.max).map(m => `<button class="tile" data-mock="${m.id}"><b>${esc(m.name)}</b><span>${esc(m.note)}</span><em>${m.n}題・${m.min}分</em></button>`).join('')}</div></section>
    <section><h2>60秒ダッシュ</h2><div class="shelf sm">${Object.keys(SPRINT).map(l => `<a class="tile" href="#sprint-${l}"><b>${SPRINT[l][0]}</b><span>自己ベスト ${st().settings['sprint-' + l] || 0}問</span></a>`).join('')}</div></section>
    <section><h2>弱点と計画</h2><div class="tiles">${tile('weak', '弱点分析', 'まちがえ方の傾向から、次の問題を選ぶ')}${tile('plan', '学習計画', '試験日から逆算して、毎日の課題を出す')}</div></section>
    <section><h2>自分で組み合わせる</h2><form id="cf"><fieldset><legend>範囲(選ばなければ全部)</legend>${[...READ, 'b'].map(l => `<div class="ug"><b class="ugh">${LINES[l]}</b>${ERAS.filter(e => byLine[l].some(u => u.era === e && u.gens.length)).map(e => `<button type="button" class="chip l-${l}" data-cu="${l}|${e}" aria-pressed="${cfg.units.has(l + '|' + e)}">${e}</button>`).join('')}</div>`).join('')}</fieldset>
      <fieldset><legend>問題数</legend><div class="chips">${[5, 10, 15, 20, 30].map(n => `<button type="button" class="chip" data-cn="${n}" aria-pressed="${cfg.n === n}">${n}問</button>`).join('')}</div></fieldset>
      <div class="row"><button class="btn pri" data-act="custom" type="button">この内容で解く</button><button class="btn" data-act="sheet" type="button">プリントにする</button></div></form></section></div>`;
}
/* ---------- 共通テスト ---------- */
function kt() {
  const M = MOCKS.filter(m => m.max), best = n => Math.max(-1, ...st().mocks.filter(m => m.name === n).map(m => +m.score)), rec = m => { const b = best(m.name); return b < 0 ? '' : `　最高 ${b}点`; };
  main.innerHTML = head('共通テスト対策', '2027年度の配点(近代以降の文章110点、古文45点、漢文45点)と、90分の時間に合わせた練習') + `<div class="wrap">
    <section><h2>本番型の模試</h2><div class="tiles">${M.map(m => `<button class="tile" data-mock="${m.id}"><b>${esc(m.name.replace('共通テスト ', ''))}</b><span>${esc(m.note)}</span><em>${m.min}分・${m.max}点満点${rec(m)}</em></button>`).join('')}</div><p class="lead">初めて読む文章で力を試すために、大問ごとの練習より先に受けるのがおすすめです。紙で解くときは、プリントにできます。</p><div class="row">${M.filter(m => m.id !== 'kx').map(m => `<button class="btn" data-msheet="${m.id}">${m.name.slice(-3)}をプリントに</button>`).join('')}</div></section>
    <section><h2>解き方を学ぶ</h2><p class="pre">${byLine.b.filter(u => /^b-t\d$/.test(u.id)).map(u => `<a class="l-b" href="#u-${u.id}"><i class="st s${store.level(u)}"></i>${esc(u.name)}</a>`).join('')}</p></section>
    ${DAI.map(([n, what, p, t], i) => `<section><h2>${n}　${what}<small>${p}点・${t}分</small></h2><div class="tiles">${ktUnits(i + 1).map(u => `<button class="tile l-${u.line}" data-mock="${u.id}"><b>${esc(u.name)}</b><span>${esc(u.src)}</span><em>${kaiOf(u)}・${u.words}字・${u.qs.length}問${rec(daiMock(u))}</em></button>`).join('')}</div></section>`).join('')}
    <p class="lead">大問は、時間を計って解きます。時間を気にせずに読むときは、<a href="#t">文章の一覧</a>から開けます。</p></div>`;
}
const cfgKeys = () => UNITS.filter(u => u.line !== 'c' && (!cfg.units.size || cfg.units.has(u.line + '|' + u.era))).flatMap(unitKeys);
/** 同じ本文の設問が続くように並べる */
const cfgItems = () => makeSet(cfgKeys(), cfg.n).sort((a, b) => UNITS.indexOf(GEN[a.k].u) - UNITS.indexOf(GEN[b.k].u) || a.seed - b.seed);
function sheet(items, back = 'drill', title = '国語プリント') {
  const ps = items.map(problem);
  main.innerHTML = `<div class="wrap sheet"><div class="noprint row"><button class="btn" data-go="${back}">戻る</button><button class="btn pri" data-act="print">印刷・PDFで保存</button>${back === 'drill' ? '<button class="btn" data-act="sheet">問題を作り直す</button>' : ''}</div>
    <h1>${esc(title)}</h1><p class="nm">名前　　　　　　　　　　　　　　　　月　　日　　　／${ps.length}</p><ol class="pq">${ps.map((p, i) => `<li>${p.pass && p.pass !== ps[i - 1]?.pass ? `<div class="ppass"><h3>${esc(p.pass.name)}<small>　${esc(p.pass.src)}</small></h3>${p.pass.set ? `<p class="ps">${esc(p.pass.set)}</p>` : ''}<div class="pps">${reader.bodyHTML(p.pass, { gloss: false, yoko: true })}</div></div>` : ''}<div class="q">${rich(p.q)}${p.pt ? `(${p.pt}点)` : ''}</div>${p.ess ? `<div class="pe" style="--n:${Math.min(8, Math.ceil(p.ess.lim / 30))}"></div>` : p.fields[0].type === 'choice' ? `<div class="pc">${p.fields[0].choices.map((c, j) => `<span>${j + 1}. ${rich(c)}</span>`).join('')}</div>` : `<div class="pc">( ${p.fields[0].parts.map(esc).join(' / ')} )</div><p>答え　＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿</p>`}</li>`).join('')}</ol>
    <h2 class="pb">解答</h2><ol class="pa">${ps.map(p => p.ess ? `<li><p>${esc(p.ess.model)}</p><p class="ps">${esc(p.ess.ja)}<br>採点: ${p.ess.pts.map(x => `${esc(x[0])}(${x[2]})`).join('、')}</p></li>` : `<li><div class="ans"><span>${p.fields[0].type === 'choice' ? `${+p.fields[0].ans + 1}. ` : ''}${ansHTML(p.fields[0])}</span></div><p class="ps">${rich(p.sol[0])}</p></li>`).join('')}</ol></div>`; scrollTo(0, 0);
}
const mockOf = id => MOCKS.find(x => x.id === id) || (UNIT[id] && isKt(UNIT[id]) ? daiMock(UNIT[id]) : null);
const startMock = id => { const m = mockOf(id); player.start({ mode: 'mock', sid: id, title: m.name, back: id === 'dx' ? 'home' : m.max ? 'kt' : 'drill', max: m.max, limit: m.min * 60, items: makeMock(m, 1 + Math.floor(Math.random() * 2e9)) }); };
const askMock = async id => { const m = mockOf(id); if (m && await ask(`${m.name}：${m.n}問・${m.min}分${m.max ? `・${m.max}点満点` : ''}。始めますか?`, '始める')) startMock(id); };
const startSprint = id => { const c = SPRINT[id]; if (!c) return go('drill'); const k = choose(c[1]); player.start({ mode: 'sprint', sid: id, title: c[0], back: 'drill', limit: 60, more: { keys: c[1] }, items: [{ k, seed: newSeed(k) }] }); };
function review() { const wr = wrongs().slice(0, 12).map(split), due = store.dueSkills().filter(k => GEN[k] && !wr.some(w => w.k === k)).slice(0, 20 - wr.length).map(k => ({ k, seed: newSeed(k) })), items = [...due, ...wr]; if (!items.length) return toast('いまは復習する問題がありません'); player.start({ title: '復習', back: 'home', items }); }

/* ---------- 問題集 ---------- */
function books() { main.innerHTML = head('問題集', '番号順に、1問ずつつぶしていく') + `<div class="wrap"><div class="bks">${BOOKS.map(b => { const P0 = b.lines.flatMap(l => byLine[l]).flatMap(u => pages(b, u.id)), ok = P0.filter(p => store.bkMark(p.k, p.i) === 2).length; return `<a class="bk b${b.id}" href="#b-${b.id}"><i>${b.mark}</i><b>${b.name}</b><span>${b.note}</span><em>${P0.length}問<small>${ok}問できた</small></em></a>`; }).join('')}<a class="bk b4" href="#e"><i>赤</i><b>記述</b><span>字数の中で、必要な要素をそろえて書く</span><em>${ESS.length}題</em></a></div></div>`; }
function book(i, id) {
  const b = BOOKS.find(x => x.id === i); if (!b) return books(); const u = UNIT[id], num = u ? pages(b, id) : [], done = x => pages(b, x.id).filter(p => store.bkMark(p.k, p.i) === 2).length;
  if (!u || !num.length) { main.innerHTML = head(`問題集　${b.name}`, b.note) + `<div class="wrap"><ul class="bul" style="margin-top:16px">${b.lines.flatMap(l => byLine[l]).filter(x => pages(b, x.id).length).map(x => { const n = pages(b, x.id).length, d = done(x); return `<li><a href="#b-${i}-${x.id}" class="l-${x.line}"><b>${esc(x.name)}</b><span class="mt"><i style="width:${d / n * 100}%"></i></span><em>${d}/${n}</em></a></li>`; }).join('')}</ul></div>`; return; }
  main.innerHTML = `<div class="hero slim uh1"><div class="wrap">${topbar()}<div class="uhd l-${u.line}"><p>問題集　${b.name}</p><h1>${esc(u.name)}</h1></div></div></div><div class="wrap l-${u.line}"><div class="nums2">${num.map((p, n) => { const m = store.bkMark(p.k, p.i); return `<button data-bg="${i}|${id}|${n}" class="m${m}" aria-label="${n + 1}番${['', ' まちがえた', ' できた'][m]}">${n + 1}</button>`; }).join('')}</div><p class="lead">緑は最後にできた問題、赤い枠は最後にまちがえた問題です。</p><div class="row"><button class="btn pri" data-bgo="${i}|${id}">できていない問題を10問</button><a class="btn" href="#u-${id}">${u.psg ? '本文を読む' : '解説を読む'}</a></div></div>`;
}
const startBook = (i, id, from) => { const b = BOOKS.find(x => x.id === i), P0 = pages(b, id), L = from === undefined ? P0.filter(p => store.bkMark(p.k, p.i) !== 2).slice(0, 10) : P0.slice(from, from + 10); player.start({ title: `${b.name}　${UNIT[id].name}`, back: `b-${i}-${id}`, items: (L.length ? L : P0.slice(0, 10)).map(bookItem) }); };

/* ---------- 記述 ---------- */
const essRows = L => `<ul class="hard">${L.map(e => { const r = st().ess[e.id]; return `<li><a href="#e-${e.id}" class="l-c"><span class="stars" aria-label="難度${e.lvl}">${'★'.repeat(e.lvl)}</span><b>${rich(e.q)}</b><span class="hm">${esc(UNIT[e.unit].name)}　${e.lim}字</span><em class="${r ? r.best >= 1 ? 'ok' : 'mid' : ''}">${r ? r.best >= 1 ? '○' : `${Math.round(r.best * 100)}点` : ''}</em></a></li>`; }).join('')}</ul>`;
/** 二次型の大問の分け方 [見出し, 説明, あてはまる文章] */
const NI = [['二次型　評論', '傍線部の説明、全体をふまえた100〜120字、漢字の書き取り。1題50分', u => u.line === 'g' && u.rs.length === 5], ['二次型　文学的文章', '小説・随筆の心情と表現を、短く言い切る。1題35分', u => u.line === 'g' && u.rs.length === 4], ['二次型　近代文語文', '明治の文語の評論を読む、一橋型。1題25分', u => u.form === '近代文語文'], ['二次型　古文', '現代語訳と、理由・心情・和歌の説明。1題30分', u => u.line === 'k'], ['二次型　漢文', '訳と、筆者の考えの説明。1題30分', u => u.line === 'h']];
function essays() { main.innerHTML = head('記述', `${ESS.length}題。観点ごとに点がつくので、何が書けていないかがわかります`) + `<div class="wrap"><section><h2>書き方を学ぶ</h2><p class="pre">${byLine.c.map(u => `<a class="l-c" href="#u-${u.id}"><i class="st s${store.level(u)}"></i>${esc(u.name)}</a>`).join('')}</p></section>${NI.map(([n, note, f]) => { const L = TX.filter(u => isNiji(u) && f(u)); return `<section><h2>${n}<small>${L.length}題</small></h2><p class="lead">${note}</p><div class="rdl">${L.map(rdCard).join('')}</div></section>`; }).join('')}<section><h2>1問ずつの課題</h2>${essRows(ESS.filter(e => !e.kind))}</section></div>`; }

/* ---------- 弱点分析 ---------- */
const startWeak = (back = 'weak', planId) => { const L = WK.drill(10); if (!L.length) return toast('まだ弱点が見つかっていません'); const bad = wrongs(); player.start({ title: '弱点つぶし', back, plan: planId, items: L.map(k => { const i = bad.findIndex(b => b.startsWith(k + '#')); return i >= 0 ? split(bad.splice(i, 1)[0]) : { k, seed: newSeed(k) }; }) }); };
function weak() {
  const R = WK.ranking(), C = WK.causes(), U = WK.units().slice(0, 4), n = (st().miss || []).length, tot = Object.keys(st().skills).length;
  main.innerHTML = head('弱点分析', 'まちがえ方と定着度から、次に解く問題を選びます') + `<div class="wrap">${!tot ? '<p class="empty">問題を解くと、ここに弱点が出ます。まずは実力診断から始めるのが近道です。</p><div class="row"><button class="btn pri" data-act="diag">実力診断を受ける</button></div>' : `
    <div class="row"><button class="btn pri" data-act="weakgo" ${R.length ? '' : 'disabled'}>弱点つぶしを始める</button><button class="btn" data-act="diag">実力診断</button></div>
    <section><h2>つまずき方<small>${n ? `最近のまちがい${n}件から` : ''}</small></h2>${C.length ? `<div class="bars">${C.map(x => `<div class="bar"><span>${WK.CAUSE[x.c][0]}</span><i><b style="width:${x.p * 100}%"></b></i><em>${Math.round(x.p * 100)}%</em></div>`).join('')}</div><div class="gd warn"><p><b>「${WK.CAUSE[C[0].c][0]}」が多いとき</b>${WK.CAUSE[C[0].c][1]}</p></div>` : '<p class="lead">まちがえた問題の解説で、つまずいた理由を選ぶと、傾向がたまっていきます。</p>'}</section>
    <section><h2>弱い単元</h2>${U.length ? `<ul class="wku">${U.map(x => `<li class="l-${x.u.line}"><a href="#u-${x.u.id}"><b>${esc(x.u.name)}</b></a><p>${x.L.slice(0, 3).map(y => esc(y.g.ex ? '例題' + EXNO[y.k] : y.g.name)).join('、')}</p>${x.before ? `<p class="rt0">前の<a href="#u-${x.before.id}">${esc(x.before.name)}</a>から見直すと、わかりやすくなります</p>` : ''}</li>`).join('')}</ul>` : '<p class="lead">いまのところ、目立った弱点はありません。1つ上のレベルの文章に進みましょう。</p>'}</section>
    ${R.length ? `<section><h2>弱い種類</h2><ul class="skills">${R.slice(0, 10).map(x => `<li><button data-skill="${x.k}"><span class="lvt v${x.g.lv}">${LV[x.g.lv]}</span><b>${esc(x.u.name)}　${esc(x.g.ex ? '例題' + EXNO[x.k] : x.g.name)}</b><span class="mt" aria-label="定着度${Math.round(x.s * 100)}%"><i style="width:${x.s * 100}%"></i></span><em>${Math.round(x.s * 100)}%</em></button></li>`).join('')}</ul><p class="lead">3週間前のまちがいは、重みを半分にして数えています。正解が続けば、自然に一覧から消えます。</p></section>` : ''}`}</div>`;
}

/* ---------- 記録 ---------- */
let nt = 'rec';
function stats() {
  const s = st(), days = Object.values(s.days), tot = days.reduce((a, d) => a + d.n, 0), sec = days.reduce((a, d) => a + d.sec, 0), ok = days.reduce((a, d) => a + d.ok, 0), words = Object.values(s.read).reduce((a, r) => a + r.words, 0), sp = Object.entries(s.read).filter(([id]) => UNIT[id]).flatMap(([id, r]) => (r.log || []).map(([t, w]) => ({ id, t, w }))).sort((a, b) => b.t - a.t).slice(0, 10), mx = Math.max(400, ...sp.map(x => x.w)), wL = wrongs(), fl = favs();
  const now = new Date(), cells = []; for (let i = 97; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); cells.push([store.today(d), s.days[store.today(d)]?.n || 0]); }
  const row = k => { const p = problem(split(k)); return `<li><details><summary><span class="rt l-${p.u.line}"><i class="dot"></i> ${esc(p.u.name)}　${esc(p.name)}</span></summary><div class="rb">${player.passHTML(p, false)}<div class="q">${rich(p.q)}</div><div class="row"><button class="btn pri" data-one="${esc(k)}">解く</button>${nt === 'wrong' ? `<button class="btn" data-clear="${esc(k)}">もう大丈夫</button>` : `<button class="btn" data-unfav="${esc(k)}">外す</button>`}</div></div></details></li>`; };
  const opt = (v, n, c) => `<option value="${v}" ${v === c ? 'selected' : ''}>${n}</option>`;
  main.innerHTML = head('記録') + `<div class="wrap"><div class="tabs" role="tablist">${[['rec', '記録'], ['wrong', `解き直し ${wL.length}`], ['fav', `星 ${fl.length}`], ['set', '設定']].map(([k, n]) => `<button role="tab" aria-selected="${nt === k}" data-nt="${k}">${n}</button>`).join('')}</div>${nt === 'rec' ? `
    <section class="nums"><p><b>${tot}</b>解いた問題</p><p><b>${tot ? Math.round(ok / tot * 100) : 0}<small>%</small></b>正答率</p><p><b>${words.toLocaleString()}<small>字</small></b>読んだ文章</p><p><b>${sec >= 3600 ? (sec / 3600).toFixed(1) + '<small>時間</small>' : Math.round(sec / 60) + '<small>分</small>'}</b>学習時間</p><p><b>${store.streak()}<small>日</small></b>連続</p></section>
    <section><h2>この14週間</h2><div class="cal" role="img" aria-label="日ごとの学習量">${cells.map(([d, n]) => `<i class="c${n === 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : 3}" title="${d} ${n}問"></i>`).join('')}</div></section>
    <section><h2>読む速さ<small>1分に読んだ字数</small></h2>${sp.length ? `<div class="bars l-g">${sp.map(x => `<div class="bar"><span>${new Date(x.t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}　${esc(UNIT[x.id].name)}</span><i><b style="width:${x.w / mx * 100}%"></b></i><em>${x.w}字</em></div>`).join('')}</div><p class="lead">新しい順に10回分です。古文・漢文は、現代文よりずっと遅くてかまいません。</p>` : '<p class="empty">文章の「時間を計って読む」を使うと、ここに速さが並びます。</p>'}</section><section><h2>分野ごとの定着度</h2><div class="bars">${Object.keys(LINES).map(l => { const v = byLine[l].reduce((a, u) => a + store.mastery(u).m, 0) / byLine[l].length; return `<div class="bar l-${l}"><span>${LINES[l]}</span><i><b style="width:${v * 100}%"></b></i><em>${Math.round(v * 100)}%</em></div>`; }).join('')}</div></section><div class="row"><button class="btn" data-go="weak">弱点分析を見る</button></div>
    <section><h2>模試の記録</h2>${s.mocks.length ? `<table class="mk"><thead><tr><th>日付</th><th>模試</th><th>得点</th><th>時間</th></tr></thead><tbody>${s.mocks.slice(0, 20).map(m => `<tr><td>${new Date(m.t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}</td><td>${esc(m.name)}</td><td><b>${+m.score}</b>/${+m.max}</td><td>${fmtTime(+m.sec || 0)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">模試を受けると、ここに得点が並びます。<a href="#drill">模試を選ぶ</a></p>'}</section>`
    : nt === 'set' ? `<section><h2>読むレベル</h2><div class="chips">${ERAS.map(e => `<button class="chip" data-lvset="${e}" aria-pressed="${s.settings.lvl === e}">${e}</button>`).join('')}</div></section><section><h2>設定</h2><div class="set"><label>1日の目標<select data-set="goal">${[10, 20, 30, 50, 80].map(n => opt(n, n + '問', s.settings.goal)).join('')}</select></label><label>画面の明るさ<select data-set="theme">${[['', '端末に合わせる'], ['light', '明るい'], ['dark', '暗い']].map(([v, n]) => opt(v, n, s.settings.theme)).join('')}</select></label></div>
      <div class="row"><button class="btn" data-act="export">記録をバックアップ</button><button class="btn" data-act="copyb">バックアップをコピー</button><button class="btn" data-act="import">読み込む</button><button class="btn" data-act="reset">記録を消す</button></div><div id="imp" hidden><textarea id="impt" rows="4" placeholder="バックアップの内容を貼り付け" aria-label="バックアップの内容"></textarea><div class="row"><input type="file" id="impf" accept=".json,application/json" aria-label="バックアップファイル"><button class="btn pri" data-act="doimport">統合する</button></div></div>
      <p class="lead">記録はこの端末のブラウザだけに保存されます。機種変更の前にバックアップしてください。${standalone() ? '' : ' <a href="#app">ホーム画面に追加する</a>'}</p><p class="cite"><a href="https://kuresukunnnto.github.io/Moreira/">Lemma 数学</a>　<a href="https://kuresukunnnto.github.io/jiji-note/">Atlas 地歴公民</a>　<a href="https://kuresukunnnto.github.io/folio-english/">Folio 英語</a>　記録は別々に保存されます。</p></section>`
    : (nt === 'wrong' ? wL : fl).length ? `${nt === 'wrong' ? '<div class="row"><button class="btn pri" data-act="allwrong">まとめて解き直す</button></div>' : ''}<ul class="plist">${(nt === 'wrong' ? wL : fl).slice(0, 60).map(row).join('')}</ul>` : `<p class="empty">${nt === 'wrong' ? 'まちがえた問題は、正解するまでここに残ります。' : '演習中に星を押した問題が、ここに並びます。'}</p>`}</div>`;
}

/* ---------- さがす ---------- */
const hitHTML = ({ u, s, hit }) => { const i = s.indexOf(hit); return `<li><a href="#u-${u.id}"><p>${esc(s.slice(0, i))}<b>${esc(hit)}</b>${esc(s.slice(i + hit.length))}</p><span>${u.era}　${esc(u.name)}</span></a></li>`; };
function search() {
  main.innerHTML = `<div class="hero slim"><div class="wrap">${topbar('さがす')}<input id="sq" class="sq" type="search" placeholder="例：いとほし、使役、言語" aria-label="さがす言葉"></div></div><div class="wrap" id="sr"></div>`;
  const f = () => { const v = $('#sq').value.trim(), q = norm(v), r = $('#sr'); if (!q) { r.innerHTML = `<section><h2>覚えた言葉を、文章の中でさがす</h2><p class="lead">古語や漢字を入れると、その言葉が使われている文が、出典つきで出ます。古語は、活用しない部分(「をかし」なら「をかし」、「おどろく」なら「おどろ」)でさがすのがこつです。</p><div class="chips">${['いと', 'あはれ', 'けり', '不', '言語', '芸術', '係り結び', '反語'].map(w => `<button class="chip" data-w="${w}">${w}</button>`).join('')}</div></section>`; return; } const has = s => norm(s).includes(q);
    const ex = examplesOf(v), rs = TX.filter(u => has(u.name) || has(u.src) || has(u.topic) || has(u.form)).slice(0, 12), us = [...byLine.b, ...byLine.c].filter(u => has(u.name) || (q.length > 1 && u.pts.some(p => has(p[0]) || has(p[1])))).slice(0, 10), ws = WAZA.filter(w => has(w.name) || has(w.cue)).slice(0, 6), xs = EX.filter(({ g }) => q.length > 1 && (has(g.ex.q) || has(g.ex.a))).slice(0, 8), gl = TX.flatMap(u => u.gloss.map(g => ({ u, g }))).filter(({ g }) => q.length > 1 && (has(g.d) || has(g.m))).slice(0, 10), sec = (n, h) => h ? `<section><h2>${n}</h2>${h}</section>` : '';
    r.innerHTML = sec('文章での使われ方', ex.length && `<ul class="hits">${ex.map(hitHTML).join('')}</ul>`) + sec('語注', gl.length && `<dl class="wl2">${gl.map(({ u, g }) => `<div><dt>${esc(g.d)}</dt><dd>${esc(g.m)}<a href="#u-${u.id}">${esc(u.name)}</a></dd></div>`).join('')}</dl>`) + sec('文章', rs.length && `<div class="rdl">${rs.map(rdCard).join('')}</div>`) + sec('土台・記述', us.length && `<p class="pre">${us.map(u => `<a class="l-${u.line}" href="#u-${u.id}"><i class="st s${store.level(u)}"></i>${esc(u.name)}</a>`).join('')}</p>`) + sec('奥の手', ws.length && `<div class="wzs">${ws.map(wzCard).join('')}</div>`) + sec('例題', xs.length && exRows(xs)) || '<p class="empty">見つかりませんでした。短い言葉でさがしてみてください。</p>'; };
  $('#sq').oninput = f; $('#sr').onclick = e => { const w = e.target.closest('[data-w]'); if (w) { $('#sq').value = w.dataset.w; f(); } }; f(); $('#sq').focus();
}
function appPage() { main.innerHTML = head('ホーム画面に追加', 'アプリのように、アイコンから開けます') + `<div class="wrap">${installHTML()}</div>`; }

/* ---------- ルーター ---------- */
let prev = '', hist = [];
const TAB = [[/^(x|x-.*|u-b-.*)$/, 'x'], [/^(t|u-[gkh]-.*)$/, 't'], [/^(w|w-.*)$/, 'w'], [/^stats/, 'stats'], [/^(drill|sprint.*|b|b-.*|e|e-.*|u-c-.*|kt|weak|mock.*)$/, 'drill'], [/^play/, '']];
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home'; if (prev === 'play' && h !== 'play') player.leave(); reader.leave(); if (h !== prev) { hist.push(prev); hist = hist.slice(-30); } prev = h;
  main.onclick = main.oninput = main.onchange = main.onkeydown = null; document.body.classList.toggle('playing', h === 'play'); document.body.classList.toggle('redon', !!st().settings.red);
  const tab = (TAB.find(([r]) => r.test(h)) || [0, 'home'])[1]; $$('a', nav).forEach(a => a.setAttribute('aria-current', a.hash === '#' + tab ? 'page' : 'false'));
  const swap = to => { history.replaceState(null, '', '#' + to); hist.pop(); prev = to; }, i = h.indexOf('-'), [a, r] = i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)];
  if (h === 'play') player.render(main, go); else if (r && a === 'u') unit(r); else if (r && a === 'x') example(r); else if (r && a === 'w') wazaPage(r);
  else if (r && a === 'b') { const [n, ...id] = r.split('-'); book(+n, id.join('-')); }
  else if (r && a === 'e') { const e = ESS_BY_ID[r]; if (!e) return essays(); swap('e'); player.start({ title: '記述', back: 'e', items: [{ k: 'e.' + r, seed: 0 }] }); }
  else if (r && a === 'sprint') { swap('drill'); startSprint(r); } else if (r && a === 'mock') { swap('drill'); drill(); askMock(r); }
  else ({ home, drill, stats, search, t: texts, x: examples, kt, w: waza, b: books, e: essays, weak, plan: () => plan.page(main), app: appPage }[h] || home)();
  if (h !== 'play') scrollTo(0, 0);
}
addEventListener('hashchange', route);
const planGo = (g, id, u) => { if (g === 'review') review(); else if (g === 'unit') { if (id.endsWith(':again')) setTab('r', 'text'); go('u-' + u); } else if (g.startsWith('mock:')) askMock(g.slice(5)); else if (g === 'ess') { const L = [...ESS].sort((x, y) => (st().ess[x.id]?.best ?? -1) - (st().ess[y.id]?.best ?? -1)); go('e-' + L[0].id); } };
document.addEventListener('click', async e => {
  const rb = e.target.closest('.redon .rs b'); if (rb) { rb.classList.toggle('op'); return; }
  const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset, press = s => $$(s).forEach(b => b.setAttribute('aria-pressed', b === t));
  if (d.plan) { if (await plan.click(d, planGo)) { const y = scrollY; prev === 'home' ? home() : plan.page(main); scrollTo(0, y); } return; }
  if (d.all) { const u = UNIT[d.all]; if (!st().read[u.id]) store.readLog(u.id, u.words, 0); player.start({ title: u.name, back: 'u-' + u.id, plan: st().plan ? 'u:' + u.id : undefined, items: essItems(u) }); return; }
  if (d.go) go(d.go); else if (d.start) startUnit(d.start); else if (d.skill) { const { u, g } = GEN[d.skill]; player.start({ title: g.ex ? `${u.name}　例題` : `${u.name}　${g.name}`, back: ['stats', 'weak'].includes(prev) || /^[wx]-/.test(prev) ? prev : 'u-' + u.id, ...(g.count > 1 ? { more: { keys: [d.skill] } } : {}), items: [{ k: d.skill, seed: newSeed(d.skill) }] }); }
  else if (d.lvset) { store.setting('lvl', d.lvset); if (st().plan?.auto) { st().plan.lvl = d.lvset; store.save(); } TF.lv = d.lvset; if (prev === 'stats') stats(); else go('home'); }
  else if (d.mock) askMock(d.mock); else if (d.msheet) sheet(makeMock(mockOf(d.msheet), 1), 'kt', mockOf(d.msheet).name); else if (d.bgo) { const [i, id] = d.bgo.split('|'); startBook(+i, id); } else if (d.bg) { const [i, id, n] = d.bg.split('|'); startBook(+i, id, +n); }
  else if (d.cu) { cfg.units.has(d.cu) ? cfg.units.delete(d.cu) : cfg.units.add(d.cu); t.setAttribute('aria-pressed', cfg.units.has(d.cu)); } else if (d.cn) { cfg.n = +d.cn; press('[data-cn]'); }
  else if (d.nt) { nt = d.nt; stats(); } else if (d.tb) { const [n, v] = d.tb.split('|'); setTab(n, v); const y = scrollY, r = $('.tabs.stick'), top = r ? r.previousElementSibling.offsetHeight : 0; route(); scrollTo(0, t.closest('.tabs') ? Math.min(y, top) : 0); }
  else if (d.tf) { const [k, v] = d.tf.split('|'), x = $$('.fbar .chips').map(c => c.scrollLeft); TF[k] = v; texts(); $$('.fbar .chips').forEach((c, i) => { c.scrollLeft = x[i]; }); }
  else if (d.xu) { xu = d.xu; examples(); }
  else if (d.xk) { const m = +d.m === store.exMark(d.xk) ? 0 : +d.m; store.markEx(d.xk, m); $$('[data-xk]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m)); }
  else if (d.wl !== undefined) { wl = d.wl; waza(); }
  else if (d.one) player.start({ title: nt === 'fav' ? 'お気に入り' : '解き直し', back: 'stats', items: [split(d.one)] }); else if (d.clear) { store.clearWrong(d.clear); stats(); } else if (d.unfav) { store.toggleFav(d.unfav); stats(); }
  else if (d.act) ({
    back: () => { let p = hist.pop(); while (p && (p === prev || p === 'play')) p = hist.pop(); go(p || 'home'); hist.pop(); }, review, weakgo: () => startWeak(), diag: () => askMock('dx'), sheet: () => sheet(cfgItems()), psheet: () => sheet(isNiji(UNIT[d.u]) ? essItems(UNIT[d.u]) : passItems(UNIT[d.u]), 'u-' + d.u), print: () => print(),
    mocks: () => { go('drill'); setTimeout(() => $('#mocks')?.scrollIntoView(), 80); }, install: async () => { if (!await promptInstall()) appPage(); },
    red: () => { const on = !st().settings.red; store.setting('red', on); document.body.classList.toggle('redon', on); t.setAttribute('aria-pressed', on); $$('.rs b.op').forEach(b => b.classList.remove('op')); toast(on ? '太字を隠しました。押すと1つずつ見えます' : '赤シートを外しました'); },
    ten: () => player.start({ title: UNIT[d.u].name + ' まとめテスト', back: 'u-' + d.u, plan: st().plan ? 'u:' + d.u : undefined, items: makeSet(unitKeys(UNIT[d.u]), 10) }), custom: () => player.start({ title: '組み合わせ演習', back: 'drill', items: cfgItems() }),
    allwrong: () => player.start({ title: '解き直し', back: 'stats', items: wrongs().slice(0, 20).map(split) }),
    export: () => saveFile(`kotonoha-${store.today()}.json`, store.exportJSON()), copyb: () => copy(store.exportJSON()), import: () => { $('#imp').hidden = !$('#imp').hidden; }, doimport: async () => { try { const f = $('#impf').files[0]; store.importJSON(f ? await f.text() : $('#impt').value); theme(); stats(); toast('記録を統合しました'); } catch (x) { toast(x instanceof SyntaxError ? 'バックアップとして読めませんでした' : x.message); } },
    reset: async () => { if (await ask('この端末の、国語の学習記録をすべて消しますか? 元には戻せません。', '消す')) { store.reset(); theme(); stats(); } },
  }[d.act] || (() => {}))();
});
document.addEventListener('change', e => { if (e.target.dataset?.xsel !== undefined) { xm = +e.target.value; examples(); return; } if (e.target.dataset?.tsel !== undefined) { TF.s = e.target.value; texts(); return; } const k = e.target.dataset?.set; if (!k) return; store.setting(k, k === 'goal' ? +e.target.value : e.target.value); theme(); });
onInstallChange(() => { if (prev === 'app') appPage(); else if (prev === 'home') home(); });
// Astrolabe の一括設定が変わっていたら、計画に写す。ほかの画面で変えてもどってきたときも同じ
const shared = () => { if (pull() && (prev === 'home' || (prev === 'plan' && !$('#pn')))) route(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) shared(); }); addEventListener('storage', e => { if (e.key === 'astrolabe-share-v1') shared(); });
pull(); theme(); route();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { /* オフライン機能なしで続行 */ });
