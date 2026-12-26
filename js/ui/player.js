// 演習画面(練習・復習・模試・60秒ダッシュ・記述に共通)
import { $, $$, esc, rich, ansHTML, icon, toast, fmtTime, ask } from './dom.js';
import { plain, problem, choose, newSeed, LV, ERAS, validItem, GEN, EXNO, wazaOf, grade, essCheck, itemOf, orderText, wordCount, usesWord, UNIT, DAI, daiOf } from '../core/bank.js';
import { record, regrade, miss, planDone, saveSession, loadSession, toggleFav, isFav, addMock, state, setting } from '../core/store.js';
import { CAUSE, guess } from '../core/weak.js';
import { bodyHTML, limText } from './read.js';

let S = null, P = null, inputs = [], phase = 'answer', tick = 0, root = null, go = null, psg = { id: '', y: 0 };
const cur = () => S.items[S.i], R = () => S.res[S.i] ||= { inputs: [], tries: 0, hints: 0, sec: 0, score: null };
const isMock = () => S.mode === 'mock', isSprint = () => S.mode === 'sprint';
export const hasSession = () => { const s = loadSession(); return s && s.items && s.items.length && s.items.every(validItem) && !s.done ? s : null; };

export function start(spec) { S = { i: 0, res: [], t0: Date.now(), used: 0, mode: 'practice', title: '演習', back: 'home', limit: 0, ...spec }; saveSession(S); location.hash = '#play'; if (root) render(root, go); }
const persist = () => { saveSession(S); };

export function render(el, nav) {
  root = el; go = nav; if (!S) S = hasSession() || loadSession(); if (!S || !S.items || !S.items.every(validItem)) { S = null; nav('home'); return; }
  if (S.done) return results(); clearInterval(tick); tick = setInterval(onTick, 1000); show();
}
export function leave() { clearInterval(tick); if (S) persist(); root = null; }

function onTick() {
  if (!S || S.done || document.hidden) return; S.used++; if (phase === 'answer' || isMock()) R().sec++;
  const t = $('#clock', root); if (t) { const left = S.limit ? Math.max(0, S.limit - S.used) : R().sec; t.textContent = fmtTime(left); t.classList.toggle('low', !!S.limit && left <= Math.min(60, S.limit / 6)); }
  if (S.limit && S.used >= S.limit) { toast('時間になりました'); finish(); } else if (S.used % 10 === 0) persist();
}

/** 読解の設問につける本文。模試では、同じ文章の続きから読めるように位置を覚えておく */
export const passHTML = (p, open = true) => p.pass ? `<details class="psgd" ${open ? 'open' : ''} data-pid="${p.pass.id}"><summary>${esc(p.pass.name)}<small>　${esc(p.pass.src)}</small></summary><div class="psgs">${p.pass.set ? `<p class="cite">${rich(p.pass.set)}</p>` : ''}<div>${bodyHTML(p.pass, { gloss: false, evs: phase === 'done' && !isMockNow() ? p.ev && p.ev !== '*' ? [[1, plain(p.ev)]] : [] : [] })}</div></div></details>` : '';
const isMockNow = () => !!S && S.mode === 'mock' && !S.done;
const typed = (v, f) => f.type === 'choice' ? f.choices[+v] : orderText(v, f);
const filled = r => (r?.inputs || []).some(v => v !== '' && v != null);
function show() {
  P = problem(cur()); const r = R(); phase = r.score !== null && !isMock() ? 'done' : 'answer'; inputs = P.ess ? [r.inputs[0] ?? ''] : P.fields.map((_, i) => r.inputs[i] ?? '');
  const n = S.items.length, fk = cur().k + '#' + cur().seed, dai = i => S.max ? daiOf(UNIT[S.items[i].k.split('.')[0]]) : 0;
  root.innerHTML = `<div class="play l-${P.u.line}${isMock() ? ' mock' : ''}${P.pass ? ' hp' : ''}">
    <header class="ptop"><button class="ib" data-a="quit" aria-label="演習をやめる">${icon('close')}</button>
      <div class="ptitle"><b>${esc(S.title)}</b><span>${S.more ? `${S.i + 1}問目` : `${S.i + 1} / ${n}`}</span></div>
      <span id="clock" class="clock" aria-label="${S.limit ? '残り時間' : '経過時間'}">${fmtTime(S.limit ? Math.max(0, S.limit - S.used) : r.sec)}</span>
      ${isSprint() || P.ess ? '' : `<button class="ib" data-a="fav" aria-label="お気に入り" aria-pressed="${isFav(fk)}">${icon('star')}</button>`}</header>
    ${S.more ? '' : `<div class="pbar"><i style="width:${(S.i / n) * 100}%"></i></div>`}
    ${isMock() ? `<div class="pal">${S.items.map((x, i) => `${dai(i) && (!i || dai(i) !== dai(i - 1)) ? `<button class="dj" data-jump="${i}">第${dai(i)}問</button>` : ''}<button data-jump="${i}" aria-label="${i + 1}問目" aria-current="${i === S.i}" class="${filled(S.res[i]) ? 'on' : ''}">${i + 1}</button>`).join('')}</div>` : ''}
    <div class="pmain"><section class="qa" id="qa"><p class="qmeta"><span class="dot"></span>${esc(P.u.name)}${isMock() ? '' : '　' + esc(P.name)}<span class="lv">${isMock() && P.pt ? P.pt + '点' : LV[P.lv]}</span></p>
      ${passHTML(P)}<div class="q">${rich(P.q)}</div>${P.ess ? `<p class="cite">${limText(P.ess)}${P.ess.words.length ? '。次の言葉が手がかりになります。' : ''}</p>${P.ess.words.length ? `<div class="wds">${P.ess.words.map(w => `<span data-wd="${esc(w)}">${esc(w)}</span>`).join('')}</div>` : ''}` : ''}
      <div id="hints"></div><div id="after"></div></section>
      <section class="dock" id="dock">${P.ess ? essBox() : `<div class="fields n1">${P.fields.map(fieldHTML).join('')}</div>`}<p class="msg" id="msg" role="status"></p><div class="acts" id="acts"></div></section></div></div>`;
  const ps = $('.psgs', root); if (ps) { if (psg.id === P.pass.id) ps.scrollTop = psg.y; else psg = { id: P.pass.id, y: 0, x: 0 }; keepX(); ps.onscroll = () => { psg.y = ps.scrollTop; }; }
  bind(); acts(); hintsUI(); if (P.ess) count(); if (phase === 'done') after(true);
  $('.pal [aria-current=true]', root)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
/** 縦書きの本文の、読んでいた位置を保つ */
function keepX() { const b = $('.psgs .tate', root); if (!b) return; b.scrollLeft = psg.x || 0; b.onscroll = () => { psg.x = b.scrollLeft; }; }
const essBox = () => `<textarea class="esa" id="esa" aria-label="記述の答案" placeholder="ここに答案を書きます。紙に書いて、下のボタンから採点することもできます。">${esc(inputs[0])}</textarea><p class="cnt" id="cnt"></p>`;
function count() { const n = wordCount(inputs[0]), c = $('#cnt', root); if (c) { c.textContent = `${n} / ${P.ess.lim}字`; c.classList.toggle('ov', n > P.ess.lim); } $$('[data-wd]', root).forEach(e => e.classList.toggle('on', usesWord(inputs[0], e.dataset.wd))); }
function fieldHTML(f, i) {
  if (f.type === 'choice') return `<div class="field ch" data-f="${i}"><div class="choices">${f.choices.map((c, j) => `<button type="button" class="choice" data-c="${j}" aria-pressed="${inputs[i] === String(j)}">${rich(c)}</button>`).join('')}</div></div>`;
  const on = inputs[i] ? inputs[i].split(',') : [];
  return `<div class="field od" data-f="${i}"><div class="odl" aria-label="並べた語句">${on.map(x => `<button type="button" class="wd" data-o="${x}">${esc(f.parts[+x])}</button>`).join('') || '<span>下の語句を、順番に押します</span>'}</div><div class="odb">${f.parts.map((p, j) => `<button type="button" class="wd" data-o="${j}" ${on.includes(String(j)) ? 'disabled' : ''}>${esc(p)}</button>`).join('')}</div></div>`;
}

function acts() {
  const a = $('#acts', root), r = R(); if (!a) return; const last = !S.more && S.i === S.items.length - 1;
  if (isMock()) { a.innerHTML = `<button class="btn" data-a="prev" ${S.i ? '' : 'disabled'}>前へ</button><button class="btn" data-a="finish">終了して採点</button><button class="btn pri" data-a="next">${last ? '最初に戻る' : '次へ'}</button>`; return; }
  if (phase === 'done') { a.innerHTML = `<button class="btn pri" data-a="next">${last ? '結果を見る' : '次の問題'}</button>`; return; }
  if (P.ess) { a.innerHTML = `<button class="btn pri" data-a="model">模範解答と見比べて採点する</button>`; return; }
  const h = `<button class="btn" data-a="hint" ${r.hints ? 'disabled' : ''}>ヒント</button>`, ch = P.fields[0].type === 'choice';
  a.innerHTML = isSprint() ? '<button class="btn" data-a="reveal">とばす</button>' : `${h}<button class="btn" data-a="reveal">わからない</button>${ch ? '' : '<button class="btn pri" data-a="check">答え合わせ</button>'}`;
}
function hintsUI() { $('#hints', root).innerHTML = R().hints ? `<div class="hint"><b>ヒント</b><div>${rich(P.hint)}</div></div>` : ''; }

function check() {
  const r = R(), f = P.fields[0], g = grade(inputs[0], f), msg = $('#msg', root); if (g === 'err') { msg.textContent = f.type === 'order' ? '語句を全部並べてください。' : '答えを入れてください。'; return; }
  r.inputs = [...inputs]; if (g === 'ok') return end(r.hints || r.tries ? .7 : 1, true);
  if (f.type === 'order' && !r.tries) { r.tries++; msg.innerHTML = '<b>ちがいます。</b> もう一度だけ考えてみましょう。返る順番を確かめてください。'; $('.field', root).classList.add('ng'); stamp(false); persist(); return; }
  stamp(false); end(0, false);
}
function end(score, right) {
  const r = R(), it = cur(); r.score = score; r.right = right; phase = 'done';
  if (P.ess) record(it.k.slice(2), score, { sec: r.sec, kind: 'ess' }); else record(it.k, score, { seed: it.seed, sec: r.sec });
  if (!P.ess && score < .7 && !isSprint()) { r.mid = S.t0 + '-' + S.i; r.c = guess(it.k, r); miss(it.k, r.c, r.mid); } persist();
  if (isSprint()) { marks(); if (right) stamp(true); setTimeout(() => { if (S && !S.done && root) next(); }, right ? 300 : 1100); return; }
  if (right) stamp(true); after(false); acts();
}
/** 選択肢に正誤の色をつける */
function marks() { const f = P.fields[0]; if (f?.type !== 'choice') return; $$('.choice', root).forEach(b => { b.disabled = true; if (b.dataset.c === f.ans) b.classList.add('good'); else if (b.dataset.c === inputs[0]) b.classList.add('bad'); }); }
/** 赤ペンの○ / ✓ */
function stamp(ok) { const q = $('#qa', root); $('.stamp', q)?.remove(); const d = document.createElement('div'); d.className = 'stamp ' + (ok ? 'o' : 'x'); d.setAttribute('aria-hidden', 'true'); d.innerHTML = ok ? '<svg viewBox="0 0 100 100"><path d="M55 9C25 7 8 28 9 53s20 40 45 38 39-22 37-45S70 11 42 12"/></svg>' : '<svg viewBox="0 0 100 100"><path d="M20 52l22 28L84 16"/></svg>'; q.append(d); if (!ok) setTimeout(() => d.remove(), 1100); }
const solHTML = p => `<ol class="steps">${p.sol.map(s => `<li>${rich(s)}</li>`).join('')}</ol>`;
export const rubHTML = (e, on, i = '') => `<fieldset class="rub" data-i="${i}"><legend>書けていたものにチェック</legend>${e.pts.map(([n, , w], j) => `<label><input type="checkbox" data-r="${j}" ${on[j] ? 'checked' : ''}><span>${esc(n)}<small>　${w}点</small></span></label>`).join('')}</fieldset>`;
export const essScore = (e, on) => { const t = e.pts.reduce((a, p) => a + p[2], 0); return e.pts.reduce((a, p, i) => a + (on[i] ? p[2] : 0), 0) / t; };
function after(restored) {
  const r = R(), el = $('#after', root), k = cur().k, m = $('#msg', root); if (m) m.textContent = '';
  if (P.ess) { el.innerHTML = `<div class="sol"><p class="verdict ${r.right ? 'ok' : ''}">自己採点 ${Math.round((r.score || 0) * 100)}点</p>${filled(r) ? `<h3>自分の答案</h3><p class="model">${esc(r.inputs[0]).replace(/\n/g, '<br>')}</p>` : ''}<h3>模範解答</h3><p class="model">${esc(P.ess.model).replace(/\n/g, '<br>')}</p><p class="cite">${esc(P.ess.ja)}</p></div>`; $('#esa', root)?.remove(); $('#cnt', root)?.remove(); return; }
  marks(); $$('.wd', root).forEach(b => { b.disabled = true; }); $('.field', root)?.classList.remove('ng'); if (P.fields[0].type === 'order') $('.field', root)?.classList.add(r.right ? 'ok' : 'ng');
  if (!restored && P.pass) { const d = $('.psgd', root), y = psg.y; d.outerHTML = passHTML(P); $('.psgs', root).scrollTop = y; keepX(); $$('.psgs mark', root).forEach(m => m.classList.add('hit')); const bx = $('.psgs .tate', root), mk = $('.psgs mark', root); if (bx && mk) { const r = mk.getBoundingClientRect(), b = bx.getBoundingClientRect(); bx.scrollLeft += r.right - b.right + b.width * .25; } } if (restored && r.right) stamp(true);
  const w = wazaOf(k), kk = P.kind === 'gen' && GEN[k].g.ex;
  el.innerHTML = `<div class="sol"><p class="verdict ${r.right ? 'ok' : ''}">${r.right ? (r.score >= 1 ? '正解' : '正解。次はヒントなしで') : '解説'}</p>
    <div class="ans"><b>答え</b><span>${ansHTML(P.fields[0])}</span></div>${solHTML(P)}
    ${P.warn ? `<div class="gd warn"><p><b>注意</b>${rich(P.warn)}</p></div>` : ''}
    ${r.mid ? `<div class="why"><p>つまずいたのは?</p><div class="chips">${Object.entries(CAUSE).map(([c, [n]]) => `<button class="chip" data-why="${c}" aria-pressed="${r.c === c}">${n}</button>`).join('')}</div></div>` : ''}
    ${w.map(x => `<p class="more wl"><a href="#w-${x.id}">奥の手　${esc(x.name)}</a></p>`).join('')}${kk ? `<p class="more"><a href="#x-${k}">例題${EXNO[k]}として読む</a></p>` : ''}<p class="more"><a href="#u-${P.u.id}">「${esc(P.u.name)}」を開く</a></p></div>`;
  if (!restored) requestAnimationFrame(() => { const v = $('.verdict', el); if (v && matchMedia('(max-width:959px)').matches) v.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
}
/** 論述の採点。言葉が入っているかを先に見て、最後は自分で決める */
function model() {
  const r = R(); r.inputs = [...inputs]; const on = r.rub || essCheck(P.ess, inputs[0]); r.rub = on; persist();
  $('#after', root).innerHTML = `<div class="sol"><p class="verdict">模範解答</p><p class="model">${esc(P.ess.model).replace(/\n/g, '<br>')}</p><p class="cite">${wordCount(P.ess.model)}字。${esc(P.ess.ja)}</p><p class="cite">${inputs[0].trim() ? '答案に入っていた言葉から、先にチェックをつけました。文の意味やつながりが正しいかまでは判定できないので、自分で確かめて直してください。' : '紙に書いた答案と見比べて、書けていたものにチェックしてください。'}</p>${rubHTML(P.ess, on)}</div>`;
  $('#acts', root).innerHTML = '<button class="btn pri" data-a="self">この採点で記録する</button>'; $('#after', root).scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function next() {
  if (isMock()) { S.i = S.i === S.items.length - 1 ? 0 : S.i + 1; persist(); show(); scrollTo(0, 0); return; }
  if (S.more && S.i === S.items.length - 1) { const k = choose(S.more.keys, S.more.lvs, cur().k); S.items.push({ k, seed: newSeed(k, S.items.filter(x => x.k === k).slice(-8).map(x => itemOf(x.seed))) }); }
  if (S.i === S.items.length - 1) { finish(); return; } S.i++; persist(); show(); scrollTo(0, 0);
}
async function quit() {
  if (isMock() && !await ask('模試を中断しますか? 続きはホームから再開できます。', '中断する', '続ける')) return;
  const any = S.res.some(r => r && r.score !== null), bk = S.back;
  if ((S.more || isSprint()) && any) { finish(); return; }
  if (S.more || isSprint() || (!isMock() && !any)) { S = null; saveSession(null); } else persist();
  go(bk);
}
const keep = () => { R().inputs = [...inputs]; persist(); };

function bind() {
  root.onclick = async e => {
    const c = e.target.closest('[data-c]'); if (c) { if (phase !== 'answer') return; inputs[0] = c.dataset.c; $$('.choice', c.parentElement).forEach(b => b.setAttribute('aria-pressed', b === c)); keep(); if (isMock()) $(`[data-jump="${S.i}"]:not(.dj)`, root)?.classList.add('on'); else check(); return; }
    const o = e.target.closest('[data-o]'); if (o) { if (phase !== 'answer') return; const L = inputs[0] ? inputs[0].split(',') : [], x = o.dataset.o; inputs[0] = (L.includes(x) ? L.filter(v => v !== x) : [...L, x]).join(','); $('.field.od', root).outerHTML = fieldHTML(P.fields[0], 0); $('#msg', root).textContent = ''; keep(); if (isMock()) $(`[data-jump="${S.i}"]:not(.dj)`, root)?.classList.toggle('on', !!inputs[0]); return; }
    const y = e.target.closest('[data-why]'); if (y) { const r = R(); r.c = y.dataset.why; miss(cur().k, r.c, r.mid); $$('[data-why]', root).forEach(b => b.setAttribute('aria-pressed', b === y)); persist(); return; }
    const j = e.target.closest('[data-jump]'); if (j) { keep(); S.i = +j.dataset.jump; show(); return; }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'check') check(); else if (a === 'next') { if (isMock()) keep(); next(); } else if (a === 'prev') { keep(); S.i--; show(); }
    else if (a === 'hint') { R().hints = 1; hintsUI(); acts(); persist(); $('#hints', root).lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else if (a === 'reveal') { inputs = ['']; R().inputs = []; end(0, false); } else if (a === 'model') model();
    else if (a === 'self') { const on = $$('[data-r]', root).map(x => x.checked), s = essScore(P.ess, on); R().rub = on; end(+s.toFixed(3), s >= 1); scrollTo(0, 0); }
    else if (a === 'fav') { const on = toggleFav(cur().k + '#' + cur().seed); b.setAttribute('aria-pressed', on); toast(on ? 'お気に入りに入れました' : 'お気に入りから外しました'); }
    else if (a === 'finish') { keep(); const left = S.items.filter((_, i) => !filled(S.res[i])).length; if (await ask(left ? `まだ${left}問が空欄です。終了して採点しますか?` : '終了して採点しますか?', '採点する', '続ける')) finish(); }
    else if (a === 'quit') quit();
  };
  root.oninput = e => { if (e.target.id === 'esa') { inputs[0] = e.target.value; count(); R().inputs = [...inputs]; if (isMock()) persist(); return; } };
  root.onchange = e => { if (e.target.dataset.r !== undefined) { R().rub = $$('[data-r]', root).map(x => x.checked); persist(); } };
  // 日本語の変換を確定するEnterでは採点しない
  root.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229 || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Enter' && !['BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); if (phase === 'done' && !isSprint()) next(); else if (isMock()) { keep(); next(); } else if (P.fields[0]?.type === 'order') check(); return; }
    if (/^[1-4]$/.test(e.key) && e.target.tagName !== 'INPUT' && phase === 'answer') $(`[data-c="${+e.key - 1}"]`, root)?.click();
  };
}

/* ---------- 結果 ---------- */
function finish() {
  clearInterval(tick);
  if (isMock()) S.items.forEach((it, i) => { const p = problem(it), r = S.res[i] ||= { inputs: [], tries: 0, hints: 0, sec: 0, score: null }; if (p.ess) { r.rub = essCheck(p.ess, r.inputs[0] || ''); r.score = +essScore(p.ess, r.rub).toFixed(3); r.right = r.score === 1; record(it.k.slice(2), r.score, { sec: r.sec, kind: 'ess' }); return; } r.right = grade(r.inputs[0], p.fields[0]) === 'ok'; r.score = r.right ? 1 : 0; if (!r.right) miss(it.k, guess(it.k, r), S.t0 + '-' + i); record(it.k, r.score, { seed: it.seed, sec: r.sec }); });
  else if (R().score === null) { S.items.pop(); S.res.length = S.items.length; S.i = Math.max(0, S.items.length - 1); }
  if (S.plan && S.res.length === S.items.length && S.res.every(r => r && r.score !== null)) planDone(S.plan);
  S.done = 1; if (isSprint()) { const ok = S.res.filter(r => r && r.right).length, k = 'sprint-' + S.sid; S.best = state().settings[k] || 0; if (ok > S.best) setting(k, ok); }
  if (isMock()) S.mid = logMock(); persist(); results(); scrollTo(0, 0);
}
/** 共通テスト型は配点どおり、ほかの模試は100点満点に直した点 */
const full = () => S.max || 100, points = () => S.max ? S.items.reduce((a, it, i) => a + (S.res[i]?.right ? problem(it).pt : 0), 0) : Math.round(S.res.reduce((a, r) => a + (r?.score || 0), 0) / S.items.length * 100);
function logMock() { addMock({ name: S.title, score: points(), max: full(), sec: S.used }); return state().mocks[0].t; }
/** 実力診断の結果から、始めるレベルをすすめる。6割に届かなかった、いちばんやさしいレベル */
function levelHTML(ps) { const by = {}; ps.forEach((p, i) => { if (p.pass) (by[p.u.era] ||= []).push(S.res[i]?.right ? 1 : 0); }); const L = ERAS.filter(e => by[e]), lv = L.find(e => by[e].filter(Boolean).length / by[e].length < .6) || '標準'; return `<div class="lvb"><p>始めるなら <b>${lv}</b> がよさそうです。4問ずつの目安なので、読んでみて合わなければ変えてください。${lv === '中3' ? '文法や語句に不安があれば、「中学」の復習から始めるのも近道です。' : ''}</p><button class="btn pri" data-lvset="${lv}">${lv}から始める</button></div>`; }
/** 大問ごとの得点と、かかった時間 */
function daiHTML(ps) {
  const by = {}; ps.forEach((p, i) => { const d = daiOf(p.u), b = by[d] ||= { u: p.u, s: 0, sec: 0 }; b.s += S.res[i]?.right ? p.pt : 0; b.sec += S.res[i]?.sec || 0; });
  const L = Object.entries(by), slow = L.filter(([d, b]) => b.sec > DAI[d - 1][3] * 60 + 60).map(([d]) => DAI[d - 1][0]);
  return `<div class="dais"><table class="mk"><thead><tr><th>大問</th><th>得点</th><th>時間</th><th>目安</th></tr></thead><tbody>${L.map(([d, b]) => { const [n, , m, t] = DAI[d - 1]; return `<tr><td class="l-${b.u.line}"><b>${n}</b> <a href="#u-${b.u.id}">${esc(b.u.name)}</a></td><td><b>${b.s}</b>/${m}</td><td>${fmtTime(b.sec)}</td><td>${t}分</td></tr>`; }).join('')}</tbody></table>${slow.length ? `<p class="cite">${slow.join('・')}で、目安より1分以上長くかかりました。目安は全体の時間を配点と文章の量で分けたもので、得意な大問で時間をうかせてもかまいません。</p>` : ''}</div>`;
}
function results() {
  clearInterval(tick); phase = 'done'; const n = S.items.length; if (!n) { const b = S.back; S = null; saveSession(null); go(b); return; } const right = S.res.filter(r => r && r.right).length, ps = S.items.map(problem), sc = points();
  const wrong = S.items.filter((it, i) => !it.k.startsWith('e.') && !S.res[i]?.right), by = {}; ps.forEach((p, i) => { const b = by[p.u.id] ||= { u: p.u, s: 0, n: 0 }; b.s += S.res[i]?.score || 0; b.n++; });
  const weak = Object.values(by).sort((a, b) => a.s / a.n - b.s / b.n)[0], ess = ps.some(p => p.ess), pts = isMock() || ps.every(p => p.ess);
  root.innerHTML = `<div class="res"><header class="ptop"><button class="ib" data-a="home" aria-label="閉じる">${icon('close')}</button><div class="ptitle"><b>${esc(S.title)}</b><span>結果</span></div></header>
    <div class="rhead"><p class="big">${pts ? `${sc}<small>/ ${full()}点</small>` : `${right}<small>${isSprint() ? '問正解' : `/ ${n}問`}</small>`}</p><p>${isSprint() ? (right > S.best ? `自己ベスト更新(前回 ${S.best}問)` : `自己ベストは ${S.best}問`) : `かかった時間 ${fmtTime(S.used)}　${weak && weak.s < weak.n ? `次に伸ばすなら <a href="#u-${weak.u.id}">${esc(weak.u.name)}</a>` : '全問正解です。'}`}</p>
      <div class="row">${wrong.length ? `<button class="btn pri" data-a="retry">まちがえた${wrong.length}問を解き直す</button>` : ''}${isSprint() ? '<button class="btn" data-a="re">もう一度</button>' : isMock() || ess ? '' : '<button class="btn" data-a="cont">もっと解く</button>'}<button class="btn" data-a="home">終わる</button></div></div>
    ${S.sid === 'dx' ? levelHTML(ps) : ''}${S.max ? daiHTML(ps) : Object.keys(by).length > 1 ? `<div class="bars">${Object.values(by).map(b => `<div class="bar l-${b.u.line}"><span>${esc(b.u.name)}</span><i><b style="width:${b.s / b.n * 100}%"></b></i><em>${+(b.s).toFixed(1)}/${b.n}</em></div>`).join('')}</div>` : ''}
    <ol class="rlist">${ps.map((p, i) => { const r = S.res[i] || {}, v = r.inputs?.[0]; return `<li class="${r.right ? 'ok' : 'ng'}"><details ${p.ess ? 'open' : ''}><summary><span class="mk">${r.right ? '○' : r.score > 0 ? '△' : '✓'}</span><span class="rt">${S.max ? `${i + 1}　` : ''}${esc(p.u.name)}　${esc(p.pt ? `${p.tag}(${p.pt}点)` : p.name)}</span><time>${fmtTime(r.sec || 0)}</time></summary><div class="rb">${passHTML(p, false)}<div class="q">${rich(p.q)}</div>${p.ess ? `${v ? `<h3>自分の答案</h3><p class="model">${esc(v)}</p>` : ''}<h3>模範解答</h3><p class="model">${esc(p.ess.model)}</p><p class="cite">${esc(p.ess.ja)}</p>${isMock() ? rubHTML(p.ess, r.rub || [], i) : ''}` : `<div class="ans"><b>あなたの答え</b><span>${v ? rich(typed(v, p.fields[0])) : '空欄'}</span></div><div class="ans"><b>答え</b><span>${ansHTML(p.fields[0])}</span></div>${solHTML(p)}`}</div></details></li>`; }).join('')}</ol></div>`;
  root.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, o = S; if (a === 'home') { S = null; saveSession(null); go(o.back); } else if (a === 'retry') start({ title: '解き直し', items: wrong, back: o.back }); else if (a === 're') { S = null; go('sprint-' + o.sid); } else if (a === 'cont') { const keys = o.more ? o.more.keys : [...new Set(o.items.map(x => x.k))].filter(k => GEN[k]), k = choose(keys, o.more?.lvs); start({ title: o.title.replace(/ 続き$/, '') + ' 続き', back: o.back, more: { keys, lvs: o.more?.lvs }, items: [{ k, seed: newSeed(k) }] }); } };
  root.onchange = e => { const f = e.target.closest('.rub'); if (!f) return; const i = +f.dataset.i, on = $$('[data-r]', f).map(x => x.checked), r = S.res[i], p = problem(S.items[i]); r.rub = on; r.score = +essScore(p.ess, on).toFixed(3); r.right = r.score >= 1; regrade(S.items[i].k.slice(2), r.score); const m = state().mocks.find(x => x.t === S.mid); if (m) m.score = points(); persist(); $('.rhead .big', root).innerHTML = `${points()}<small>/ ${full()}点</small>`; };
  root.oninput = root.onkeydown = null;
}
