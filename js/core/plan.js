// 学習計画。試験日・始めるレベル・1日に使える時間から、その日の課題を毎回計算する(画面には依存しない)
import { byLine, UNIT, ERAS, WAZA, isKt } from './bank.js';
import { state, today, dueSkills, wrongList, mastery } from './store.js';
const DAY = 864e5, at = s => new Date(s + 'T00:00:00').getTime();
export const daysLeft = (p, now = new Date()) => Math.max(0, Math.round((at(p.date) - at(today(now))) / DAY));
/** 1周で進む順番。レベルの低い方から、文章の間に土台と記述をはさむ。記述を入れない計画では、二次型も出さない。共通テスト本番型は模試のためにとっておく */
export const planUnits = p => ERAS.slice(Math.max(0, ERAS.indexOf(p.lvl))).filter(e => p.essay || e !== '二次' || p.lvl === '二次').flatMap(e => {
  const Q = ['g', 'k', 'h', 'b', ...(p.essay ? ['c'] : [])].map(l => byLine[l].filter(u => u.era === e && !isKt(u))), n = Q.map(q => q.length), out = [];
  while (Q.some(q => q.length)) { let b = -1; Q.forEach((q, i) => { if (q.length && (b < 0 || q.length / n[i] > Q[b].length / n[b])) b = i; }); out.push(Q[b].shift().id); } return out;
});
/** 1周目が終わったとみなす単元 */
export const doneUnit = (p, id) => !!(p.done || {})['u:' + id];
/** いまの時期 0=1周目 1=読み直しと問題演習 2=仕上げ */
export function phase(p, now = new Date()) { const left = planUnits(p).filter(u => !doneUnit(p, u)).length, d = daysLeft(p, now); return d <= 30 ? 2 : left ? 0 : 1; }
export const PHASE = [['1周目・レベルを上げる', '文章と土台を、やさしい方から順に進めます。古文・漢文は、読んだあとに音読します。'], ['読み直しと問題演習', '弱かった文章をもう一度読み、模試で時間配分を身につけます。このころから過去問も始めましょう。'], ['仕上げ', '志望校の過去問が中心です。ここでは、模試とまちがえた問題の解き直しを使います。']];
/** 1日に進める新しい単元の数。試験までの日数の4割を、問題演習に残す */
export function pace(p, now = new Date()) { const left = planUnits(p).filter(u => !doneUnit(p, u)).length, d = Math.max(1, Math.floor(daysLeft(p, now) * .6)); return { left, days: d, per: left / d }; }
/** 計画どおりに進めるために必要な、1日の目安(分)。1単元40分・復習と音読15分で見積もる */
export const needMin = (p, now) => Math.round(pace(p, now).per * 40 + 15);
export function tasks(p, now = new Date()) {
  const d = today(now), ph = phase(p, now), out = [], T = (id, line, name, note, go) => out.push({ id: d + ':' + id, line, name, note, go }), day = Math.floor(at(d) / DAY);
  const due = dueSkills().filter(k => UNIT[k.split('.')[0]]).length + wrongList().length;
  if (due) T('rev', '', '復習', '前にまちがえた問題と、忘れるころの問題', 'review');
  if (ph === 0) {
    // 日数に余裕があるときは、週に数回だけ新しい単元を出す
    const left = planUnits(p).filter(u => !doneUnit(p, u)), doneToday = planUnits(p).filter(u => { const t = (p.done || {})['u:' + u]; return t && today(new Date(t)) === d; }), per = pace(p, now).per, n = Math.min(4, per >= .5 ? Math.max(1, Math.ceil(per - .15)) : 1);
    [...doneToday, ...left].slice(0, Math.max(n, doneToday.length)).forEach(u => out.push({ id: 'u:' + u, line: UNIT[u].line, name: UNIT[u].name, note: { n: '時間を計って読み、記述を通して書いて、観点ごとに採点する', g: '時間を計って読み、設問を解いて、要約する', k: '訳を見ずに読み、設問のあと、訳と見比べて音読する', h: '訓点で読み、設問のあと、書き下し文を音読する', b: '解説を赤シートで読み、10問テストで確かめる', c: '型を読んで、課題を1つ書く' }[UNIT[u].psg && UNIT[u].era === '二次' ? 'n' : UNIT[u].line], go: 'unit', u }));
  } else {
    const weak = [...byLine.g, ...byLine.k, ...byLine.h, ...byLine.b].sort((a, b) => mastery(a).m - mastery(b).m).slice(0, 6), u = weak[day % weak.length];
    out.push({ id: d + ':x', line: u.line, name: u.name, note: '弱かった単元をもう一度', go: 'unit', u: u.id });
    if (ph === 2 || day % 3 === 0) { const M = [['ka', '共通テスト 第1回'], ['kb', '共通テスト 第2回'], ['kc', '共通テスト 第3回'], ['kx', '共通テスト 組みかえ'], ['c', '古典だけの模試'], ['d', '難関の現代文'], ...(p.essay ? [['t', '東大型の模試'], ['ky', '京大型の模試'], ['hi', '一橋型の模試']] : [])], m = M[(ph === 2 ? day : Math.floor(day / 3)) % M.length]; T('mock', 'g', m[1], '時間を計って解き、まちがいを直す', 'mock:' + m[0]); }
    else if (p.essay) T('ess', 'c', '記述', '1題を書いて、観点ごとに採点する', 'ess');
  }
  const R = Object.entries(state().read).filter(([id, r]) => UNIT[id] && today(new Date(r.t)) !== d).sort((a, b) => a[1].t - b[1].t);
  if (R.length) { const id = R[day % Math.min(7, R.length)][0]; out.push({ id: d + ':again', line: UNIT[id].line, name: (UNIT[id].line === 'g' ? '読み直し ' : '音読 ') + UNIT[id].name, note: UNIT[id].line === 'g' ? '前に読んだ文章を、要約を思い出しながらもう一度' : '前に読んだ文章を、声に出してもう一度', go: 'unit', u: id }); }
  return out;
}
/** 日替わりの奥の手 */
export const tipOf = (now = new Date()) => { const n = Math.floor(at(today(now)) / DAY) * 2; return [WAZA[n % WAZA.length], WAZA[(n + 1) % WAZA.length]]; };
