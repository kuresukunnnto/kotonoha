// 記録・弱点・学習計画の検査
import { ok, done } from './load.mjs';
const S = await import('../js/core/store.js'), B = await import('../js/core/bank.js'), W = await import('../js/core/weak.js'), P = await import('../js/core/plan.js');
S.record('g-machi.q', 1, { seed: 500, sec: 9 }); S.record('g-machi.q', 0, { seed: 1500 }); S.miss('g-machi.q', 'find', 'a'); S.miss('g-machi.q', 'word', 'a');
ok(S.bkMark('g-machi.q', 0) === 2 && S.bkMark('g-machi.q', 1) === 1 && S.bkMark('g-machi.q', 2) === 0, '項目ごとの印');
ok(S.wrongList().join() === 'g-machi.q#1500', '解き直しの一覧'); ok(S.state().miss.length === 1 && S.state().miss[0].c === 'word', '理由の選び直し'); ok(W.ranking()[0]?.k === 'g-machi.q', '弱点');
S.record('g-machi.q', 1, { seed: 1500 }); ok(!S.wrongList().length, '正解したら一覧から消える');
ok(S.readLog('g-machi', 150, 60) === 150 && S.state().read['g-machi'].n === 1, '読む速さ'); S.draft('g-machi', { a: { 0: '1' } }); ok(S.draft('g-machi').a[0] === '1', '途中の答え');
const J = S.exportJSON(); S.reset(); ok(!S.state().skills['g-machi.q'], '消す'); S.importJSON(J); ok(S.state().skills['g-machi.q'].n === 3 && S.state().read['g-machi'].wpm === 150, 'バックアップから戻す');
for (const app of ['moreira', 'lemma-chireki', 'folio-eigo']) { let e = 0; try { S.importJSON(JSON.stringify({ app, data: { v: 1 } })); } catch { e = 1; } ok(e, `${app} のバックアップは受けつけない`); }
const now = new Date(2026, 11, 26, 9), p = { date: '2030-01-19', lvl: '中学', min: 30, essay: true, done: {} }; S.setPlan(p);
ok(P.daysLeft(p, now) === 1120, `残り日数 ${P.daysLeft(p, now)}`); ok(new Set(P.planUnits(p)).size === B.UNITS.filter(u => !B.isKt(u)).length && P.planUnits(p).length === B.UNITS.filter(u => !B.isKt(u)).length, '計画の単元'); ok(P.planUnits({ ...p, lvl: '標準', essay: false }).every(i => ['標準', '難関'].includes(B.UNIT[i].era) && B.UNIT[i].line !== 'c'), '始めるレベル');
ok(P.phase(p, now) === 0 && P.tasks(p, now).filter(t => t.go === 'unit').length >= 1, '1周目'); P.planUnits(p).forEach(u => { p.done['u:' + u] = 1; });
for (let i = 0; i < 6; i++) { const d = new Date(2028, 3, 10 + i); ok(P.phase(p, d) === 1 && P.tasks(p, d).every(t => t.go !== 'unit' || B.UNIT[t.u]), '演習の時期'); const f = P.tasks(p, new Date(2030, 0, 5 + i)).find(t => t.go.startsWith('mock:')); ok(f && B.MOCKS.some(m => 'mock:' + m.id === f.go), '仕上げの時期'); }
ok(P.tasks(p, new Date(2030, 5, 1)).length > 0, '試験が終わった後も動く');
done('記録と計画');
