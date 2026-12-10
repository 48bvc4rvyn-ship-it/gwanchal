// 나 관찰 기록 앱 — 계획 탭(루틴, 오늘 할 일), 할 일 관리, 설정, 백업
const APP_VERSION = '0.4.1';
const DEFAULT_ROUTINES = [
  { id: 'air', name: '환기 5분' },
  { id: 'bed', name: '침대 돌돌이' },
  { id: 'floor', name: '바닥 머리카락 쓸기' },
  { id: 'shower', name: '샤워', towel: true }
];
const DEFAULT_AREAS = ['생활', '학업', '경력', '기타'];
const ATTEMPTS = ['done', 'ten', 'progress'];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const PRAISE = '수고 많았어 🫳';
const REMINDER_PLAN = '미리알림';

const S = {
  tab: 'journal', view: null, today: '', closeDate: null, closeStep: 1,
  plans: [], steps: [], logs: [], memos: [], days: {}, rewards: [], rewardBox: [], areas: [], routines: [], keywords: [],
  towel: { count: 0, limit: 3, changes: [] },
  lastBackup: null, firstUse: null, persisted: null,
  ui: { resist: {}, open: {}, postponeTo: {}, confirm: null, addStep: null, praise: null, rem: null, tagOff: {} }
};

// ---------- 날짜 ----------
const pad = (n) => String(n).padStart(2, '0');
function dayStr(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseDay(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parseDay(s); d.setDate(d.getDate() + n); return dayStr(d); }
function diffDays(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }
function fmtLong(s) { const d = parseDay(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`; }
function fmtShort(s) { const d = parseDay(s); return `${d.getMonth() + 1}/${d.getDate()}`; }
function dday(s) { const n = diffDays(S.today, s); return n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`; }

// ---------- 유틸 ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const $view = document.getElementById('view');
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
const PX = (w, body) => `<svg viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
const ICON = {
  title: PX(8, '<rect x="1" y="1" width="6" height="6" fill="#F7F1E8"/><rect x="2" y="4" width="1" height="1" fill="#5BA881"/><rect x="3" y="5" width="1" height="1" fill="#5BA881"/><rect x="4" y="4" width="1" height="1" fill="#5BA881"/><rect x="5" y="3" width="1" height="1" fill="#5BA881"/>'),
  gear: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3 3l2 2M11 11l2 2M3 13l2-2M11 5l2-2"/><rect x="5" y="5" width="6" height="6"/></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg>'
};
const INK = '#3D3B4F';
const ROUTINE_ICON = {
  air: PX(11, `<rect x="1" y="1" width="9" height="9" fill="${INK}"/><rect x="2" y="2" width="3" height="3" fill="#F7F1E8"/><rect x="6" y="2" width="3" height="3" fill="#F7F1E8"/><rect x="2" y="6" width="3" height="3" fill="#F7F1E8"/><rect x="6" y="6" width="3" height="3" fill="#F7F1E8"/>`),
  bed: PX(11, `<rect x="1" y="3" width="3" height="2" fill="#FFFDF9"/><rect x="1" y="5" width="9" height="3" fill="${INK}"/><rect x="1" y="8" width="1" height="2" fill="${INK}"/><rect x="9" y="8" width="1" height="2" fill="${INK}"/><rect x="4" y="4" width="6" height="1" fill="${INK}"/>`),
  floor: PX(11, `<rect x="7" y="1" width="1" height="5" fill="${INK}"/><rect x="6" y="5" width="3" height="1" fill="${INK}"/><rect x="5" y="6" width="5" height="3" fill="#F0A351"/><rect x="5" y="9" width="1" height="1" fill="${INK}"/><rect x="7" y="9" width="1" height="1" fill="${INK}"/><rect x="9" y="9" width="1" height="1" fill="${INK}"/><rect x="1" y="9" width="2" height="1" fill="${INK}"/>`),
  shower: PX(11, `<rect x="5" y="1" width="1" height="2" fill="#6B7A99"/><rect x="4" y="3" width="3" height="2" fill="#6B7A99"/><rect x="3" y="5" width="5" height="3" fill="#6B7A99"/><rect x="4" y="8" width="3" height="1" fill="#6B7A99"/><rect x="4" y="5" width="1" height="2" fill="#FFFDF9"/>`),
  other: PX(11, `<rect x="2" y="2" width="7" height="7" fill="#FFFDF9"/><rect x="2" y="2" width="7" height="1" fill="${INK}"/><rect x="2" y="8" width="7" height="1" fill="${INK}"/><rect x="2" y="2" width="1" height="7" fill="${INK}"/><rect x="8" y="2" width="1" height="7" fill="${INK}"/><rect x="4" y="5" width="1" height="1" fill="#5BA881"/><rect x="5" y="6" width="1" height="1" fill="#5BA881"/><rect x="6" y="4" width="1" height="2" fill="#5BA881"/>`)
};
const TILE_COLORS = ['#B3DFEB', '#D99D9D', '#E9F0B4', '#E7F5F9', '#E6E3F7', '#FED57D'];
const TILE_BY_ID = { air: '#B3DFEB', bed: '#D99D9D', floor: '#E9F0B4', shower: '#E7F5F9' };
// Y2K 루틴 칸: 이모지와 색
const Y2K_TILE = { air: '#A9E4F7', bed: '#F8C8F0', floor: '#FEF17A', shower: '#D9C9F6' };
const Y2K_TILE_MORE = ['#D6F8C6', '#FFF07A', '#A9E4F7', '#F6B9EC'];
const Y2K_EMOJI = { air: '🪟', bed: '🛏️', floor: '🧹', shower: '🚿' };
function praiseArt() {
  const star = (x, y, c) => `<rect x="${x}" y="${y - 1}" width="1" height="3" fill="${c}"/><rect x="${x - 1}" y="${y}" width="3" height="1" fill="${c}"/>`;
  const stars = [[3, 4, '#FED57D'], [30, 3, '#F2A9A9'], [6, 15, '#98C1E9'], [28, 14, '#FED57D'], [17, 2, '#98C1E9']].map((a) => star(...a)).join('');
  return `<svg viewBox="0 0 33 18" shape-rendering="crispEdges" aria-hidden="true">${stars}<rect x="11" y="6" width="11" height="9" fill="#FFFDF9"/><rect x="11" y="6" width="11" height="1" fill="${INK}"/><rect x="11" y="14" width="11" height="1" fill="${INK}"/><rect x="10" y="7" width="1" height="7" fill="${INK}"/><rect x="22" y="7" width="1" height="7" fill="${INK}"/><rect x="14" y="9" width="1" height="1" fill="${INK}"/><rect x="18" y="9" width="1" height="1" fill="${INK}"/><rect x="15" y="11" width="3" height="1" fill="${INK}"/><rect x="12" y="10" width="1" height="1" fill="#F2A9A9"/><rect x="20" y="10" width="1" height="1" fill="#F2A9A9"/></svg>`;
}

// ---------- 데이터 ----------
async function load() {
  S.today = dayStr();
  [S.plans, S.steps, S.logs] = await Promise.all([DB.all('plans'), DB.all('steps'), DB.all('logs')]);
  S.towel = await DB.getKV('towel', { count: 0, limit: 3, changes: [] });
  S.lastBackup = await DB.getKV('lastBackup', null);
  S.firstUse = await DB.getKV('firstUse', null);
  if (!S.firstUse) { S.firstUse = S.today; await DB.setKV('firstUse', S.today); }
  S.areas = await DB.getKV('areas', DEFAULT_AREAS.slice());
  S.celebrateImg = await DB.getKV('celebrateImg', null);
  S.planSort = await DB.getKV('planSort', 'mine');
  S.routines = await DB.getKV('routines', null);
  if (!S.routines) { S.routines = DEFAULT_ROUTINES.map((r) => ({ ...r })); await DB.setKV('routines', S.routines); }
  // 큰 할 일 순서: 없으면 만든 순서대로 채워요
  const unordered = S.plans.filter((p) => typeof p.order !== 'number');
  if (unordered.length) {
    let max = Math.max(-1, ...S.plans.filter((p) => typeof p.order === 'number').map((p) => p.order));
    for (const p of unordered.sort((a, b) => a.createdAt - b.createdAt)) { p.order = ++max; await DB.put('plans', p); }
  }
  await loadExtra();
}
const sortedPlans = () => S.plans.slice().sort((a, b) => a.order - b.order);
// 과정이 있고 모두 끝난 큰 할 일 = 완료 (화면에서만 접어 두고 데이터는 그대로)
function planDone(p) { const st = S.steps.filter((s) => s.planId === p.id); return st.length > 0 && st.every((s) => s.status === 'done'); }
const planOverdue = (p) => !!p.deadline && p.deadline < S.today && !planDone(p);
function viewPlans() {
  const list = sortedPlans();
  if (S.planSort !== 'deadline') return list;
  return list.sort((a, b) => (a.deadline ? 0 : 1) - (b.deadline ? 0 : 1) || (a.deadline || '').localeCompare(b.deadline || '') || a.order - b.order);
}
const ddayHtml = (p) => planOverdue(p) ? `<b class="overdue">마감 ${dday(p.deadline)}</b>` : `마감 ${dday(p.deadline)}`;
const routineLog = (rid) => S.logs.find((l) => l.id === `r:${S.today}:${rid}`);
const stepLog = (sid) => S.logs.find((l) => l.id === `s:${S.today}:${sid}`);
async function putLog(log) { S.logs = S.logs.filter((l) => l.id !== log.id).concat(log); await DB.put('logs', log); }
async function delLog(id) { S.logs = S.logs.filter((l) => l.id !== id); await DB.del('logs', id); }
async function putStep(step) { S.steps = S.steps.filter((s) => s.id !== step.id).concat(step); await DB.put('steps', step); }
async function putPlan(plan) { S.plans = S.plans.filter((p) => p.id !== plan.id).concat(plan); await DB.put('plans', plan); }
async function saveTowel() { await DB.setKV('towel', S.towel); }
async function saveRoutines() { await DB.setKV('routines', S.routines); }

function streak() {
  const days = new Set(S.logs.filter((l) => ATTEMPTS.includes(l.result)).map((l) => l.date));
  let d = days.has(S.today) ? S.today : addDays(S.today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function showPraise(key, title, sub) {
  S.ui.praise = { key, title, sub, until: Date.now() + 2500 };
  setTimeout(() => { if (S.ui.praise && Date.now() >= S.ui.praise.until) { S.ui.praise = null; render(); } }, 2600);
}
const praiseOn = (key) => S.ui.praise && S.ui.praise.key === key && Date.now() < S.ui.praise.until;
const praiseBox = () => `<div class="praise" role="status"><div class="emo" aria-hidden="true">🙌🏻 🥳 🙌🏻</div><p class="big">${esc(S.ui.praise.title)}</p><p class="muted">${esc(S.ui.praise.sub)}</p></div>`;

// ---------- 루틴 ----------
async function setRoutine(rid, result) {
  const prev = routineLog(rid);
  const wasDone = prev && prev.result === 'done';
  let willDone;
  if (prev && prev.result === result) { await delLog(prev.id); willDone = false; }
  else { await putLog({ id: `r:${S.today}:${rid}`, date: S.today, kind: 'routine', refId: rid, result, ts: Date.now() }); willDone = result === 'done'; }
  const r = S.routines.find((x) => x.id === rid);
  if (r && r.towel) {
    if (!wasDone && willDone) S.towel.count += 1;
    if (wasDone && !willDone) S.towel.count = Math.max(0, S.towel.count - 1);
    await saveTowel();
  }
  if (!wasDone && willDone && S.routines.length && S.routines.every((x) => routineLog(x.id)?.result === 'done')) {
    showPraise('routines', '루틴 다 끝냈어! ' + PRAISE, `루틴 ${S.routines.length}/${S.routines.length}`);
  }
}

// ---------- 오늘 할 일 ----------
function todaySteps() {
  const rank = new Map(viewPlans().map((p, i) => [p.id, i]));
  const order = (id) => rank.get(id) ?? 9999;
  return S.steps
    .filter((s) => stepLog(s.id) || (s.status === 'pending' && s.date <= S.today && S.plans.some((p) => p.id === s.planId)))
    .sort((a, b) => order(a.planId) - order(b.planId) || (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
}
async function logStep(sid, patch) {
  const step = S.steps.find((s) => s.id === sid);
  const prev = stepLog(sid);
  const log = { id: `s:${S.today}:${sid}`, date: S.today, kind: 'step', refId: sid, planId: step.planId, resistance: prev?.resistance ?? S.ui.resist[sid] ?? null, ts: Date.now(), ...patch };
  await putLog(log);
  if (log.result === 'progress' && log.pct === 100 && step.status !== 'done') await putStep({ ...step, status: 'done' });
  if (log.result === 'postpone') await putStep({ ...step, date: log.to, postponeCount: (step.postponeCount || 0) + 1 });
  if (log.result === 'progress' && log.pct === 100) showPraise(`step:${sid}`, PRAISE, `${step.name} · 100%`);
  S.ui.open[sid] = null;
}
async function undoStep(sid) {
  const log = stepLog(sid); if (!log) return;
  const step = S.steps.find((s) => s.id === sid);
  await delLog(log.id);
  if (log.result === 'postpone') await putStep({ ...step, date: log.from, postponeCount: Math.max(0, (step.postponeCount || 1) - 1) });
  else if (step.status === 'done') await putStep({ ...step, status: 'pending' });
  if (praiseOn(`step:${sid}`)) S.ui.praise = null;
}
function resultText(log) {
  if (log.result === 'progress') return log.continued ? `10초 → 이어서 <b>${log.pct}%</b>` : `완료 <b>${log.pct}%</b>`;
  if (log.result === 'ten') return '<b>10초 해봤어</b>';
  if (log.result === 'postpone') return `다음에 → <b>${fmtShort(log.to)}</b>`;
  return '';
}

// ---------- 미리알림 가져오기 ----------
function parseReminderText(text) {
  return [...new Set(text.split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•◦▪︎·]|\[ ?\]|\d+[.)])\s*/, '').trim())
    .filter(Boolean))].slice(0, 30);
}
async function readReminders() {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch (e) { text = ''; }
  const items = parseReminderText(text);
  S.ui.rem = { items: items.map((t) => ({ text: t, on: true })), manual: !items.length };
  if (!items.length) toast('복사된 목록이 없어. 직접 붙여 넣어 줘');
}
async function addReminders() {
  const picked = (S.ui.rem?.items || []).filter((i) => i.on).map((i) => i.text);
  if (!picked.length) { S.ui.rem = null; return; }
  let plan = S.plans.find((p) => p.name === REMINDER_PLAN && p.fromReminders);
  if (!plan) {
    plan = { id: uid(), name: REMINDER_PLAN, area: '기타', deadline: null, createdAt: Date.now(), order: Math.max(-1, ...S.plans.map((p) => p.order)) + 1, fromReminders: true };
    await putPlan(plan);
  }
  let added = 0;
  for (const name of picked) {
    if (S.steps.some((s) => s.planId === plan.id && s.name === name && s.date === S.today)) continue;
    await putStep({ id: uid(), planId: plan.id, name, date: S.today, status: 'pending', postponeCount: 0, createdAt: Date.now() + added });
    added++;
  }
  S.ui.rem = null;
  toast(added ? `오늘 할 일에 ${added}개 넣었어` : '이미 들어 있는 할 일이야');
}

// ---------- 백업 ----------
async function exportBackup() {
  const data = await DB.dump();
  const payload = { app: 'gwanchal', schema: 1, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), data };
  const name = `관찰기록-백업-${S.today}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    S.lastBackup = S.today; await DB.setKV('lastBackup', S.today);
    toast('백업 파일 만들었어');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast('백업을 못 만들었어');
  }
}
async function importBackup(file) {
  try {
    const json = JSON.parse(await file.text());
    if (json.app !== 'gwanchal' || !json.data) throw new Error('형식');
    await DB.restore(json.data);
    await load();
    toast('백업 불러왔어');
  } catch (e) { toast('이 파일은 못 불러와'); }
  render();
}
function needsBackup() {
  const base = S.lastBackup || S.firstUse;
  return S.logs.length > 0 && diffDays(base, S.today) >= 7;
}

// ---------- 하루 완료 축하 ----------
const BUDDY = '<svg viewBox="0 0 22 18" shape-rendering="crispEdges" role="img" aria-label="웃는 픽셀 개구리"><rect x="3" y="0" width="4" height="1" fill="#3D3B4F"/><rect x="15" y="0" width="4" height="1" fill="#3D3B4F"/><rect x="2" y="1" width="1" height="1" fill="#3D3B4F"/><rect x="3" y="1" width="4" height="1" fill="#8FCB7E"/><rect x="7" y="1" width="1" height="1" fill="#3D3B4F"/><rect x="14" y="1" width="1" height="1" fill="#3D3B4F"/><rect x="15" y="1" width="4" height="1" fill="#8FCB7E"/><rect x="19" y="1" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="2" width="1" height="1" fill="#3D3B4F"/><rect x="3" y="2" width="1" height="1" fill="#8FCB7E"/><rect x="4" y="2" width="2" height="1" fill="#FFFDF9"/><rect x="6" y="2" width="1" height="1" fill="#8FCB7E"/><rect x="7" y="2" width="1" height="1" fill="#3D3B4F"/><rect x="14" y="2" width="1" height="1" fill="#3D3B4F"/><rect x="15" y="2" width="1" height="1" fill="#8FCB7E"/><rect x="16" y="2" width="2" height="1" fill="#FFFDF9"/><rect x="18" y="2" width="1" height="1" fill="#8FCB7E"/><rect x="19" y="2" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="3" width="1" height="1" fill="#3D3B4F"/><rect x="3" y="3" width="1" height="1" fill="#8FCB7E"/><rect x="4" y="3" width="1" height="1" fill="#FFFDF9"/><rect x="5" y="3" width="1" height="1" fill="#3D3B4F"/><rect x="6" y="3" width="1" height="1" fill="#8FCB7E"/><rect x="7" y="3" width="8" height="1" fill="#3D3B4F"/><rect x="15" y="3" width="1" height="1" fill="#8FCB7E"/><rect x="16" y="3" width="1" height="1" fill="#3D3B4F"/><rect x="17" y="3" width="1" height="1" fill="#FFFDF9"/><rect x="18" y="3" width="1" height="1" fill="#8FCB7E"/><rect x="19" y="3" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="4" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="4" width="18" height="1" fill="#8FCB7E"/><rect x="20" y="4" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="5" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="5" width="18" height="1" fill="#8FCB7E"/><rect x="20" y="5" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="6" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="6" width="1" height="1" fill="#8FCB7E"/><rect x="3" y="6" width="2" height="1" fill="#F2A9A9"/><rect x="5" y="6" width="12" height="1" fill="#8FCB7E"/><rect x="17" y="6" width="2" height="1" fill="#F2A9A9"/><rect x="19" y="6" width="1" height="1" fill="#8FCB7E"/><rect x="20" y="6" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="7" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="7" width="5" height="1" fill="#8FCB7E"/><rect x="7" y="7" width="1" height="1" fill="#3D3B4F"/><rect x="8" y="7" width="6" height="1" fill="#8FCB7E"/><rect x="14" y="7" width="1" height="1" fill="#3D3B4F"/><rect x="15" y="7" width="5" height="1" fill="#8FCB7E"/><rect x="20" y="7" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="8" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="8" width="6" height="1" fill="#8FCB7E"/><rect x="8" y="8" width="6" height="1" fill="#3D3B4F"/><rect x="14" y="8" width="6" height="1" fill="#8FCB7E"/><rect x="20" y="8" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="9" width="1" height="1" fill="#3D3B4F"/><rect x="3" y="9" width="16" height="1" fill="#8FCB7E"/><rect x="19" y="9" width="1" height="1" fill="#3D3B4F"/><rect x="0" y="10" width="2" height="1" fill="#3D3B4F"/><rect x="3" y="10" width="2" height="1" fill="#3D3B4F"/><rect x="5" y="10" width="12" height="1" fill="#8FCB7E"/><rect x="17" y="10" width="2" height="1" fill="#3D3B4F"/><rect x="20" y="10" width="2" height="1" fill="#3D3B4F"/><rect x="0" y="11" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="11" width="1" height="1" fill="#8FCB7E"/><rect x="2" y="11" width="2" height="1" fill="#3D3B4F"/><rect x="4" y="11" width="1" height="1" fill="#8FCB7E"/><rect x="5" y="11" width="12" height="1" fill="#D6EFC7"/><rect x="17" y="11" width="1" height="1" fill="#8FCB7E"/><rect x="18" y="11" width="2" height="1" fill="#3D3B4F"/><rect x="20" y="11" width="1" height="1" fill="#8FCB7E"/><rect x="21" y="11" width="1" height="1" fill="#3D3B4F"/><rect x="1" y="12" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="12" width="3" height="1" fill="#8FCB7E"/><rect x="5" y="12" width="12" height="1" fill="#D6EFC7"/><rect x="17" y="12" width="3" height="1" fill="#8FCB7E"/><rect x="20" y="12" width="1" height="1" fill="#3D3B4F"/><rect x="2" y="13" width="2" height="1" fill="#3D3B4F"/><rect x="4" y="13" width="1" height="1" fill="#8FCB7E"/><rect x="5" y="13" width="12" height="1" fill="#D6EFC7"/><rect x="17" y="13" width="1" height="1" fill="#8FCB7E"/><rect x="18" y="13" width="2" height="1" fill="#3D3B4F"/><rect x="3" y="14" width="1" height="1" fill="#3D3B4F"/><rect x="4" y="14" width="2" height="1" fill="#8FCB7E"/><rect x="6" y="14" width="10" height="1" fill="#D6EFC7"/><rect x="16" y="14" width="2" height="1" fill="#8FCB7E"/><rect x="18" y="14" width="1" height="1" fill="#3D3B4F"/><rect x="4" y="15" width="1" height="1" fill="#3D3B4F"/><rect x="5" y="15" width="12" height="1" fill="#8FCB7E"/><rect x="17" y="15" width="1" height="1" fill="#3D3B4F"/><rect x="3" y="16" width="2" height="1" fill="#3D3B4F"/><rect x="5" y="16" width="2" height="1" fill="#8FCB7E"/><rect x="7" y="16" width="8" height="1" fill="#3D3B4F"/><rect x="15" y="16" width="2" height="1" fill="#8FCB7E"/><rect x="17" y="16" width="2" height="1" fill="#3D3B4F"/><rect x="3" y="17" width="5" height="1" fill="#3D3B4F"/><rect x="14" y="17" width="5" height="1" fill="#3D3B4F"/></svg>';
const CONFETTI = [[24, 70, '#FFF07A', 10], [330, 96, '#A9E4F7', 12], [60, 160, '#F6B9EC', 8], [300, 190, '#D6F8C6', 8], [40, 300, '#A9E4F7', 10], [342, 320, '#FFF07A', 8], [70, 560, '#D6F8C6', 10], [318, 600, '#F6B9EC', 12], [30, 700, '#FFF07A', 8], [352, 720, '#A9E4F7', 8], [180, 96, '#F6B9EC', 8], [200, 760, '#D9C9F6', 12], [130, 630, '#A9E4F7', 6], [250, 250, '#FFF07A', 6], [110, 220, '#D9C9F6', 10]];
async function checkCelebrate() {
  const day = getDay(S.today);
  if (day.celebratedAt || !S.routines.length) return;
  const allRoutines = S.routines.every((r) => routineLog(r.id)?.result === 'done');
  const steps = todaySteps().filter((s) => stepLog(s.id)?.result !== 'postpone');
  const allSteps = steps.every((s) => { const l = stepLog(s.id); return l && l.result === 'progress' && l.pct === 100; });
  if (!allRoutines || !allSteps) return;
  S.ui.praise = null;
  S.ui.celebrate = { r: S.routines.length, s: steps.length };
  await saveDay(S.today, { ...day, celebratedAt: Date.now() });
}
function renderCelebrate() {
  document.getElementById('celebrate')?.remove();
  const c = S.ui.celebrate;
  if (!c) return;
  const el = document.createElement('div');
  el.id = 'celebrate'; el.className = 'celebrate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '오늘 완료 축하');
  const W = Math.min(window.innerWidth, 560) / 390, H = window.innerHeight / 844;
  const conf = CONFETTI.map(([x, y, col, s], i) => `<span class="cf" style="left:${Math.round(x * W)}px;top:${Math.round(y * H)}px;width:${s}px;height:${s}px;background:${col};animation-delay:${(i % 5) * 0.3}s"></span>`).join('');
  el.innerHTML = `<div aria-hidden="true">${conf}</div><p class="badge">★ 오늘 할 일 끝 ★</p>${S.celebrateImg ? `<div class="buddy photo"><img src="${S.celebrateImg}" alt="축하 그림"></div>` : `<div class="buddy">${BUDDY}</div>`}
    <p class="big">너무 잘했어 !!</p><p class="muted">${fmtLong(S.today)}</p>
    <div class="chips2"><span style="background:var(--g-done)">루틴 ${c.r}/${c.r}</span>${c.s ? `<span style="background:var(--g-blue)">할 일 ${c.s}/${c.s}</span>` : ''}</div>
    <p class="hint">화면을 누르면 닫혀</p>`;
  el.addEventListener('click', () => { S.ui.celebrate = null; el.remove(); });
  document.body.appendChild(el);
}

// ---------- 화면 공통 ----------
function header(title, opts = {}) {
  const extra = opts.extra || '';
  const date = opts.date === false ? '' : `<p class="date">&gt; ${opts.date || fmtLong(S.today)}</p>`;
  const d = parseDay(S.today); const st = streak();
  const pills = `<p class="pill">${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${WEEK[d.getDay()]}</p>${st > 0 && !extra ? `<p class="pill">🍀 ${st}일째</p>` : ''}`;
  const gear = opts.gear ? `<button class="tb-btn" data-act="open-settings" aria-label="설정">${ICON.gear}</button>` : '';
  return `<div class="titlebar"><h1>@ ${esc(title)}</h1><span class="sp"></span>${pills}${extra}${gear}</div>${date}`;
}
function subHeader(title) {
  return `<div class="titlebar"><button class="tb-btn" data-act="back" aria-label="뒤로">${ICON.back}</button><h1>@ ${esc(title)}</h1></div>`;
}

// ---------- 계획 탭 ----------
function routineRow(r, i) {
  const log = routineLog(r.id);
  const res = log?.result;
  let sub = r.towel ? '' : '아직 기록 없음';
  if (res === 'done') sub = `${new Date(log.ts).toTimeString().slice(0, 5)} 완료`;
  if (res === 'ten') sub = `${new Date(log.ts).toTimeString().slice(0, 5)} 시도`;
  if (res === 'skip') sub = `${new Date(log.ts).toTimeString().slice(0, 5)} 안 함`;
  if (r.towel) sub += `${sub ? ' · ' : ''}수건 ${S.towel.count}/${S.towel.limit}`;
  const b = (v, label, cls) => `<button class="btn ${res === v ? cls : ''}" data-act="routine" data-id="${r.id}" data-v="${v}" aria-pressed="${res === v}">${label}</button>`;
  return `<div class="row"><div class="tile" aria-hidden="true" style="background:linear-gradient(#FFFFFF, ${Y2K_TILE[r.id] || Y2K_TILE_MORE[i % Y2K_TILE_MORE.length]})">${Y2K_EMOJI[r.id] || '✨'}</div><div class="name"><p class="t">${esc(r.name)}</p><p class="s">${sub}</p></div>
    <div class="seg">${b('done', '완료', 'st-done')}${b('ten', '시도', 'st-try')}${b('skip', '안 함', 'st-skip')}</div></div>`;
}
function stepBlock(step) {
  if (praiseOn(`step:${step.id}`)) return praiseBox();
  const plan = S.plans.find((p) => p.id === step.planId) || { name: '', area: '기타' };
  const log = stepLog(step.id);
  const meta = [`[${esc(plan.area)}] ${esc(plan.name)}`, plan.deadline ? ddayHtml(plan) : '', step.postponeCount ? `미룸 ${step.postponeCount}회` : '', step.date < S.today && !log ? `${fmtShort(step.date)}부터` : ''].filter(Boolean).join(' · ');
  let body;
  if (log) {
    const cont = log.result === 'ten'
      ? (S.ui.open[step.id] === 'cont'
        ? `<p class="label">이어서 얼마나 했어?</p><div class="grid4">${[25, 50, 75, 100].map((p) => `<button class="btn big" data-act="step-cont" data-id="${step.id}" data-v="${p}">${p}%</button>`).join('')}</div>`
        : `<button class="btn big wide" data-act="step-open" data-id="${step.id}" data-v="cont">이어서 했어</button>`)
      : '';
    body = `<div class="result"><span>${resultText(log)}${log.resistance ? ` · 하기 싫은 정도 ${log.resistance}` : ''}</span><button class="link" data-act="step-undo" data-id="${step.id}">취소</button></div>${cont}`;
  } else {
    const r = S.ui.resist[step.id];
    const open = S.ui.open[step.id];
    let extra = '';
    if (open === 'postpone') {
      extra = `<div class="grid2"><button class="btn st-later big" data-act="step-tomorrow" data-id="${step.id}">내일</button><button class="btn big" data-act="step-open" data-id="${step.id}" data-v="postpone-date">다른 날</button></div>`;
    } else if (open === 'postpone-date') {
      const to = S.ui.postponeTo[step.id] || addDays(S.today, 1);
      extra = `<div class="field"><label for="pp-${step.id}">언제 할까?</label><input type="date" id="pp-${step.id}" data-input="postpone" data-id="${step.id}" value="${to}" min="${addDays(S.today, 1)}"></div><button class="btn st-later big wide" data-act="step-postpone" data-id="${step.id}">이 날로 옮기기</button>`;
    }
    body = `<div class="resist"><p>하기 싫은 정도</p><div class="grid5">${[1, 2, 3, 4, 5].map((n) => `<button class="btn ${r === n ? 'dark' : ''}" data-act="resist" data-id="${step.id}" data-v="${n}" aria-pressed="${r === n}">${n}</button>`).join('')}</div></div>
      <div class="grid3"><button class="btn big" data-act="step-done" data-id="${step.id}">완료</button><button class="btn big" data-act="step-ten" data-id="${step.id}">10초만 해보자</button><button class="btn big ${open === 'postpone' || open === 'postpone-date' ? 'st-later' : ''}" data-act="step-open" data-id="${step.id}" data-v="${open === 'postpone-date' ? 'postpone-date' : 'postpone'}">다음에</button></div>${extra}`;
  }
  return `<div class="task"><p class="meta">${meta}</p><p class="title">${esc(step.name)}</p>${body}</div>`;
}
function remindersCard() {
  const rem = S.ui.rem;
  if (!rem) return '';
  let html = `<section class="card"><div class="card-head"><h2>미리알림에서 가져오기</h2></div>`;
  if (rem.manual) {
    html += `<p class="muted">단축어로 복사한 목록을 아래에 붙여 넣어 줘.</p>
      <label for="rem-paste" class="sr">미리알림 목록</label><textarea id="rem-paste" class="paste" placeholder="빨래 개기&#10;은행 서류 챙기기"></textarea>
      <div class="grid2"><button class="btn big" data-act="rem-cancel">취소</button><button class="btn primary big" data-act="rem-parse">목록 보기</button></div>`;
  } else {
    html += rem.items.map((it, i) => `<button class="check ${it.on ? 'on' : ''}" data-act="rem-toggle" data-v="${i}" aria-pressed="${it.on}"><span class="box">${it.on ? '✓' : ''}</span>${esc(it.text)}</button>`).join('');
    const n = rem.items.filter((i) => i.on).length;
    html += `<div class="grid2"><button class="btn big" data-act="rem-cancel">취소</button><button class="btn primary big" data-act="rem-add" ${n ? '' : 'disabled'}>오늘 할 일에 넣기 (${n})</button></div>`;
  }
  return html + `</section>`;
}
function renderTodo() {
  const rDone = S.routines.filter((r) => routineLog(r.id)?.result === 'done').length;
  const steps = todaySteps();
  const sDone = steps.filter((s) => { const l = stepLog(s.id); return l && l.result === 'progress' && l.pct === 100; }).length;
  const st = streak();
  const d = parseDay(S.today);
  let html = header('계획', { date: false, gear: true });
  html += `<div class="profile"><div class="tile-date"><p class="m">${MONTHS[d.getMonth()]}</p><p class="d">${pad(d.getDate())}</p></div>
    <div><p class="big">${fmtLong(S.today)}</p>${st > 0 ? `<p class="line"><span class="dot"></span>${st}일째</p>` : ''}<p class="line muted">루틴 ${rDone}/${S.routines.length} · 할 일 ${sDone}/${steps.length}</p></div></div>`;
  if (S.towel.count >= S.towel.limit) {
    html += `<div class="banner"><p><span class="bang">!</span> 수건 ${S.towel.count}/${S.towel.limit} · 다음 샤워 때 바꿔!!</p><button class="btn warn" data-act="towel-reset">교체 완료</button></div>`;
  }
  html += weekBanner();
  if (needsBackup()) {
    html += `<div class="banner info"><p>마지막 백업 후 7일 지났어</p><button class="btn primary" data-act="export">백업하기</button></div>`;
  }
  html += `<div class="routine-panel"><p class="sec" style="margin:0">∨ 루틴 (${rDone}/${S.routines.length})</p>`;
  if (praiseOn('routines')) html += praiseBox();
  html += S.routines.length ? S.routines.map(routineRow).join('') : `<p class="empty">루틴이 없어. 설정에서 추가할 수 있어.</p>`;
  html += `</div>`;
  html += `<p class="sec">∨ 오늘 할 일 (${sDone}/${steps.length})</p>`;
  html += remindersCard();
  html += steps.length ? steps.map(stepBlock).join('') : `<p class="empty">오늘 할 일이 없음 !</p>`;
  html += `<div class="grid2"><button class="btn big" data-act="open-plans">할 일 관리</button><button class="btn big" data-act="rem-read">미리알림 가져오기</button></div>`;
  $view.innerHTML = html;
}

// ---------- 할 일 관리 ----------
function planBlock(p, idx, n, movable) {
  const steps = S.steps.filter((s) => s.planId === p.id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  const doneN = steps.filter((s) => s.status === 'done').length;
  const isDone = planDone(p);
  const ck = `plan:${p.id}`;
  let html = `<div class="plan ${isDone ? 'plan-done' : ''}"><div class="plan-head"><div style="min-width:0;flex:1"><div class="tags"><span class="tag">${esc(p.area)}</span>${isDone ? '<span class="tag tag-done">완료</span>' : ''}<span class="muted">${p.deadline ? `${fmtShort(p.deadline)} · ${ddayHtml(p)}` : '마감 없음'} · 과정 ${doneN}/${steps.length}</span></div>
    <label for="pn-${p.id}" class="sr">큰 할 일 이름</label><input id="pn-${p.id}" class="plan-name" data-input="plan-name" data-id="${p.id}" value="${esc(p.name)}" autocomplete="off"></div>
    ${movable ? `<div class="order"><button class="btn" data-act="plan-move" data-id="${p.id}" data-v="-1" aria-label="위로" ${idx === 0 ? 'disabled' : ''}>▲</button><button class="btn" data-act="plan-move" data-id="${p.id}" data-v="1" aria-label="아래로" ${idx === n - 1 ? 'disabled' : ''}>▼</button></div>` : ''}</div>`;
  for (const s of steps) {
    const sk = `step:${s.id}`;
    html += `<div class="sub ${s.status === 'done' ? 'done' : ''}"><span class="t">${esc(s.name)}</span><span class="d">${fmtShort(s.date)}${s.postponeCount ? ` · 미룸 ${s.postponeCount}` : ''}</span><button class="link" style="color:var(--quiet)" data-act="del-step" data-id="${s.id}">${S.ui.confirm === sk ? '정말 삭제' : '삭제'}</button></div>`;
  }
  if (S.ui.addStep === p.id) {
    html += `<div class="fields2"><div class="field"><label for="ns-name">과정</label><input id="ns-name" placeholder="하루 안에 끝낼 크기로" autocomplete="off"></div><div class="field"><label for="ns-date">할 날짜</label><input type="date" id="ns-date" value="${S.ui.addStepDate || S.today}"></div></div>
      <div class="grid2"><button class="btn big" data-act="cancel-step">취소</button><button class="btn primary big" data-act="add-step" data-id="${p.id}">과정 추가</button></div>`;
  } else {
    html += `<div class="grid2"><button class="btn" data-act="open-add-step" data-id="${p.id}">+ 과정 추가</button><button class="btn" style="color:#8A4A12" data-act="del-plan" data-id="${p.id}">${S.ui.confirm === ck ? '정말 삭제' : '큰 할 일 삭제'}</button></div>`;
  }
  return html + `</div>`;
}
function renderPlans() {
  let html = subHeader('할 일 관리');
  const plans = sortedPlans();
  html += `<section class="card"><div class="card-head"><h2>새 큰 할 일</h2></div>
    <div class="field"><label for="np-name">이름</label><input id="np-name" placeholder="예: 세미나 발표 준비" autocomplete="off"></div>
    <div class="fields2"><div class="field"><label for="np-area">분야</label><select id="np-area">${S.areas.map((a) => `<option>${esc(a)}</option>`).join('')}</select></div>
    <div class="field"><label for="np-deadline">마감일 (선택)</label><input type="date" id="np-deadline"></div></div>
    <button class="btn primary big wide" data-act="add-plan">만들기</button></section>`;
  const all = viewPlans();
  const active = all.filter((p) => !planDone(p));
  const done = all.filter(planDone);
  const mine = S.planSort !== 'deadline';
  html += `<section class="card"><div class="card-head"><h2>큰 할 일</h2><p class="muted">${active.length}개${mine ? ' · ▲▼로 순서 바꾸기' : ''}</p></div>
    <div class="grid2"><button class="btn ${mine ? 'dark' : ''}" data-act="plan-sort" data-v="mine" aria-pressed="${mine}">내 순서</button><button class="btn ${mine ? '' : 'dark'}" data-act="plan-sort" data-v="deadline" aria-pressed="${!mine}">마감 순</button></div>`;
  if (!active.length) html += `<p class="empty">${done.length ? '진행 중인 큰 할 일이 없어.' : '아직 큰 할 일이 없어.'}</p>`;
  active.forEach((p, idx) => { html += planBlock(p, idx, active.length, mine); });
  if (done.length) {
    html += `<button class="btn wide" data-act="plans-done-toggle" aria-expanded="${!!S.ui.showDonePlans}">${S.ui.showDonePlans ? '∧' : '∨'} 완료한 큰 할 일 (${done.length})</button>`;
    if (S.ui.showDonePlans) done.forEach((p) => { html += planBlock(p, 0, 0, false); });
  }
  html += `</section>`;
  $view.innerHTML = html;
}

// ---------- 설정 ----------
function renderSettings() {
  let html = subHeader('설정');
  html += `<section class="card"><div class="card-head"><h2>백업</h2></div>
    <p class="muted">기록은 이 기기 안에만 저장돼. 일주일에 한 번 백업 파일을 만들어서 AirDrop으로 Mac에 옮겨 줘. 저장할 땐 iCloud Drive 말고 '나의 iPhone'을 골라.</p>
    <p style="font-size:13px">마지막 백업: <b>${S.lastBackup ? fmtLong(S.lastBackup) : '아직 없음'}</b></p>
    <button class="btn primary big wide" data-act="export">백업 파일 만들기</button>
    <button class="btn big wide" data-act="import">${S.ui.confirm === 'import' ? '지금 기록 덮어쓰기 · 파일 고르기' : '백업 불러오기'}</button></section>`;
  html += `<section class="card"><div class="card-head"><h2>루틴 관리</h2><p class="muted">이름은 고치면 바로 저장돼</p></div>`;
  S.routines.forEach((r, i) => {
    const ck = `routine:${r.id}`;
    html += `<div class="edit-row"><label for="rt-${r.id}" class="sr">루틴 이름</label><input id="rt-${r.id}" class="line-input" data-input="routine-name" data-id="${r.id}" value="${esc(r.name)}">
      <button class="btn ${r.towel ? 'st-try' : ''}" data-act="routine-towel" data-id="${r.id}" aria-pressed="${!!r.towel}" title="수건 카운트">수건</button>
      <button class="btn" data-act="routine-move" data-id="${r.id}" data-v="-1" aria-label="위로" ${i === 0 ? 'disabled' : ''}>▲</button><button class="btn" data-act="routine-move" data-id="${r.id}" data-v="1" aria-label="아래로" ${i === S.routines.length - 1 ? 'disabled' : ''}>▼</button>
      <button class="btn" style="color:#8A4A12" data-act="routine-del" data-id="${r.id}">${S.ui.confirm === ck ? '정말' : '삭제'}</button></div>`;
  });
  html += `<div style="display:flex;gap:6px"><label for="rt-new" class="sr">새 루틴</label><input id="rt-new" class="line-input" placeholder="새 루틴 (예: 물 한 컵)" autocomplete="off"><button class="btn primary" style="min-height:44px" data-act="routine-add">추가</button></div>
    <p class="muted">'수건'을 켠 루틴을 완료하면 수건 횟수가 올라가. 지운 루틴의 지난 기록은 남아 있어.</p></section>`;
  html += `<section class="card"><div class="card-head"><h2>축하 화면 그림</h2></div>
    <p class="muted">하루 할 일을 다 끝냈을 때 나오는 그림이야. 고른 사진은 이 iPhone 안에만 저장돼. 흰 배경은 알아서 지워져.</p>
    <div style="display:flex;gap:10px;align-items:center"><div style="width:72px;height:72px;flex:none;border:2px solid var(--line);background:#FCECED;display:grid;place-items:center">${S.celebrateImg ? `<img src="${S.celebrateImg}" alt="" style="max-width:100%;max-height:100%">` : `<span style="width:60px;height:50px;display:block">${BUDDY}</span>`}</div>
    <div class="grid2" style="flex:1"><button class="btn big" data-act="img-pick">사진 고르기</button><button class="btn big" data-act="img-reset" ${S.celebrateImg ? '' : 'disabled'}>기본 개구리</button></div></div></section>`;
  html += `<section class="card"><div class="card-head"><h2>키워드 사전</h2></div>
    <p class="muted">행동 탭에 쓴 문장에 아래 단어가 있으면 태그가 알아서 붙어. 단어는 쉼표(,)로 나눠서 적어줘.</p>`;
  for (const k of S.keywords) {
    const ck = `kw:${k.id}`;
    html += `<div class="plan" style="padding:8px 0"><div style="display:flex;gap:5px;align-items:center"><span style="font-weight:700">#</span><label for="kt-${k.id}" class="sr">태그 이름</label><input id="kt-${k.id}" class="line-input" style="min-height:38px" data-input="kw-tag" data-id="${k.id}" value="${esc(k.tag)}"><button class="btn" style="min-height:38px;color:#8A4A12" data-act="kw-del" data-id="${k.id}">${S.ui.confirm === ck ? '정말' : '삭제'}</button></div>
      <label for="kw-${k.id}" class="sr">#${esc(k.tag)} 단어</label><input id="kw-${k.id}" class="line-input" style="min-height:38px" data-input="kw-words" data-id="${k.id}" value="${esc(k.words.join(', '))}"></div>`;
  }
  html += `<div class="fields2"><div class="field"><label for="kw-new-tag">새 태그</label><input id="kw-new-tag" placeholder="예: 영상" autocomplete="off"></div><div class="field"><label for="kw-new-words">단어</label><input id="kw-new-words" placeholder="넷플릭스, 드라마" autocomplete="off"></div></div>
    <button class="btn primary big wide" data-act="kw-add">태그 추가</button></section>`;
  html += `<section class="card"><div class="card-head"><h2>수건</h2></div>
    <div class="field"><label for="towel-limit">교체 기준 (횟수)</label><select id="towel-limit" data-input="towel-limit">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === S.towel.limit ? 'selected' : ''}>${n}회</option>`).join('')}</select></div>
    <p class="muted">교체 기록: ${S.towel.changes.length ? S.towel.changes.slice(-5).map(fmtShort).join(' · ') : '없음'}</p></section>`;
  html += `<section class="card"><div class="card-head"><h2>분야</h2></div><p class="muted">큰 할 일을 만들 때 고르는 분야야. 지운 분야도 이미 만든 큰 할 일에는 그대로 남아.</p>
    ${S.areas.map((a) => `<div class="res-row"><span>${esc(a)}</span><button class="link" style="color:var(--quiet)" data-act="area-del" data-v="${esc(a)}">${S.ui.confirm === `area:${a}` ? '정말 삭제' : '삭제'}</button></div>`).join('')}
    <div style="display:flex;gap:6px"><label for="area-new" class="sr">새 분야</label><input id="area-new" class="line-input" placeholder="새 분야 (예: 행정, 여행)" autocomplete="off"><button class="btn primary" style="min-height:44px" data-act="area-add">추가</button></div></section>`;
  html += `<section class="card"><div class="card-head"><h2>보상 목록</h2></div>
    ${S.rewards.map((r) => `<div class="res-row"><span>${esc(r.name)}</span><button class="link" style="color:var(--quiet)" data-act="reward-del" data-id="${r.id}">${S.ui.confirm === `rw:${r.id}` ? '정말 삭제' : '삭제'}</button></div>`).join('') || '<p class="muted">보상이 없어.</p>'}
    <p class="muted">새 보상은 일요일 주간 정산의 '+ 보상 추가'에서 넣을 수 있어.</p></section>`;
  html += `<section class="card"><div class="card-head"><h2>저장 상태</h2></div>
    <p class="muted">${S.persisted === true ? '이 기기에 영구 저장으로 설정돼 있어.' : S.persisted === false ? '브라우저가 영구 저장을 허락 안 했어. 홈 화면에 추가한 앱으로 쓰고 백업 자주 해 줘.' : '저장 상태 확인하는 중.'}</p>
    <p class="muted">메모 ${S.memos.length}개 · 기록 ${S.logs.length}개 · 큰 할 일 ${S.plans.length}개 · 과정 ${S.steps.length}개 · 버전 ${APP_VERSION}</p></section>`;
  $view.innerHTML = html;
}

function render() {
  try { render1(); } catch (e) { showFatal(e); }
}
function showFatal(e) {
  // 하얀 화면 대신 무슨 문제인지 보여줘요
  const msg = (e && (e.message || e.name)) || String(e);
  $view.innerHTML = `<section class="card" style="margin-top:24px;gap:10px"><h2 style="margin:0;font-size:16px">앱을 여는 중에 문제가 생겼어</h2><p class="muted">기록은 기기 안에 그대로 있어. 다시 열어 보고, 계속 이러면 아래 글을 캡처해서 알려줘.</p><p style="margin:0;font-size:12px;padding:8px;border:2px solid var(--line);background:var(--warn-bg);word-break:break-all">v${APP_VERSION} · ${esc(msg)}</p><button class="btn primary big wide" onclick="location.reload()">다시 열기</button></section>`;
}
window.addEventListener('error', (ev) => { if (!$view.innerHTML.trim()) showFatal(ev.error || ev.message); });
window.addEventListener('unhandledrejection', (ev) => { if (!$view.innerHTML.trim()) showFatal(ev.reason); });
function render1() {
  document.querySelectorAll('.tab').forEach((b) => {
    const on = b.dataset.tab === S.tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  if (S.view === 'plans') renderPlans();
  else if (S.view === 'settings') renderSettings();
  else if (S.view === 'memoday') renderMemoDay();
  else if (S.tab === 'todo') renderTodo();
  else if (S.tab === 'journal') renderJournal();
  else if (S.tab === 'action') renderAction();
  else if (S.tab === 'close') renderClose();
  afterRender();
  renderCelebrate();
}

// ---------- 이벤트 ----------
const CONFIRM_ACTS = ['del-plan', 'del-step', 'import', 'memo-del', 'act-del', 'reward-del', 'area-del', 'routine-del', 'kw-del'];
document.addEventListener('click', async (e) => {
  const tab = e.target.closest('.tab');
  if (tab) {
    if (S.tab === 'journal' && document.getElementById('memo')) S.ui.memoDraft = document.getElementById('memo').value;
    S.tab = tab.dataset.tab; S.view = null; S.ui.confirm = null; render(); window.scrollTo(0, 0); return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id, v } = el.dataset;
  if (!CONFIRM_ACTS.includes(act)) S.ui.confirm = null;
  if (await handleTabsAct(act, id, v)) { render(); return; }
  switch (act) {
    case 'area-add': {
      const name = document.getElementById('area-new').value.trim();
      if (!name) return;
      if (!S.areas.includes(name)) { S.areas.push(name); await DB.setKV('areas', S.areas); toast(`'${name}' 분야 추가했어`); }
      break;
    }
    case 'area-del': {
      if (S.ui.confirm !== `area:${v}`) { S.ui.confirm = `area:${v}`; break; }
      S.areas = S.areas.filter((a) => a !== v); await DB.setKV('areas', S.areas); S.ui.confirm = null;
      break;
    }
    case 'routine': await setRoutine(id, v); await checkCelebrate(); break;
    case 'routine-add': {
      const name = document.getElementById('rt-new').value.trim();
      if (!name) { toast('루틴 이름을 적어 줘'); return; }
      S.routines.push({ id: 'r' + uid(), name }); await saveRoutines(); toast('루틴 추가했어');
      break;
    }
    case 'routine-move': {
      const i = S.routines.findIndex((r) => r.id === id); const j = i + Number(v);
      if (i < 0 || j < 0 || j >= S.routines.length) break;
      [S.routines[i], S.routines[j]] = [S.routines[j], S.routines[i]]; await saveRoutines();
      break;
    }
    case 'routine-towel': {
      const r = S.routines.find((x) => x.id === id);
      const on = !r.towel;
      S.routines.forEach((x) => { x.towel = false; });
      r.towel = on; await saveRoutines();
      break;
    }
    case 'routine-del': {
      if (S.ui.confirm !== `routine:${id}`) { S.ui.confirm = `routine:${id}`; break; }
      S.routines = S.routines.filter((r) => r.id !== id); await saveRoutines(); S.ui.confirm = null;
      break;
    }
    case 'kw-add': {
      const tag = document.getElementById('kw-new-tag').value.trim().replace(/^#/, '');
      const words = document.getElementById('kw-new-words').value.split(',').map((w) => w.trim()).filter(Boolean);
      if (!tag || !words.length) { toast('태그 이름이랑 단어를 적어 줘'); return; }
      S.keywords.push({ id: uid(), tag, words }); await DB.setKV('keywords', S.keywords); toast(`#${tag} 태그 추가했어`);
      break;
    }
    case 'kw-del': {
      if (S.ui.confirm !== `kw:${id}`) { S.ui.confirm = `kw:${id}`; break; }
      S.keywords = S.keywords.filter((k) => k.id !== id); await DB.setKV('keywords', S.keywords); S.ui.confirm = null;
      break;
    }
    case 'img-pick': document.getElementById('imgFile').click(); return;
    case 'img-reset': S.celebrateImg = null; await DB.setKV('celebrateImg', null); toast('기본 개구리로 바꿨어'); break;
    case 'towel-reset': S.towel.count = 0; S.towel.changes.push(S.today); await saveTowel(); toast('수건 교체 기록했어'); break;
    case 'resist': S.ui.resist[id] = S.ui.resist[id] === Number(v) ? undefined : Number(v); break;
    case 'step-open': S.ui.open[id] = S.ui.open[id] === v ? null : v; break;
    case 'step-done': await logStep(id, { result: 'progress', pct: 100, continued: false }); await checkCelebrate(); break;
    case 'step-ten': await logStep(id, { result: 'ten' }); break;
    case 'step-cont': await logStep(id, { result: 'progress', pct: Number(v), continued: true }); await checkCelebrate(); break;
    case 'step-postpone': {
      const step = S.steps.find((s) => s.id === id);
      const to = S.ui.postponeTo[id] || addDays(S.today, 1);
      if (to <= S.today) { toast('내일 이후 날짜로 골라 줘'); return; }
      await logStep(id, { result: 'postpone', from: step.date, to });
      break;
    }
    case 'step-tomorrow': {
      const step = S.steps.find((s) => s.id === id);
      await logStep(id, { result: 'postpone', from: step.date, to: addDays(S.today, 1) });
      break;
    }
    case 'plan-sort': S.planSort = v; await DB.setKV('planSort', v); break;
    case 'plans-done-toggle': S.ui.showDonePlans = !S.ui.showDonePlans; break;
    case 'step-undo': await undoStep(id); break;
    case 'rem-read': await readReminders(); break;
    case 'rem-parse': {
      const items = parseReminderText(document.getElementById('rem-paste').value);
      if (!items.length) { toast('목록이 비어 있어'); return; }
      S.ui.rem = { items: items.map((t) => ({ text: t, on: true })), manual: false };
      break;
    }
    case 'rem-toggle': { const it = S.ui.rem?.items[Number(v)]; if (it) it.on = !it.on; break; }
    case 'rem-cancel': S.ui.rem = null; break;
    case 'rem-add': await addReminders(); break;
    case 'open-plans': S.view = 'plans'; window.scrollTo(0, 0); break;
    case 'open-settings': S.view = 'settings'; requestPersist(); window.scrollTo(0, 0); break;
    case 'back': S.view = null; S.ui.addStep = null; S.ui.memoEdit = null; window.scrollTo(0, 0); break;
    case 'add-plan': {
      const name = document.getElementById('np-name').value.trim();
      if (!name) { toast('큰 할 일 이름을 적어 줘'); return; }
      const plan = { id: uid(), name, area: document.getElementById('np-area').value, deadline: document.getElementById('np-deadline').value || null, createdAt: Date.now(), order: Math.max(-1, ...S.plans.map((p) => p.order)) + 1 };
      await putPlan(plan); S.ui.addStep = plan.id;
      break;
    }
    case 'plan-move': {
      const plans = sortedPlans().filter((p) => !planDone(p)); const i = plans.findIndex((p) => p.id === id); const j = i + Number(v);
      if (i < 0 || j < 0 || j >= plans.length) break;
      const a = plans[i], b = plans[j]; const t = a.order; a.order = b.order; b.order = t;
      await putPlan(a); await putPlan(b);
      break;
    }
    case 'open-add-step': S.ui.addStep = id; S.ui.addStepDate = null; break;
    case 'cancel-step': S.ui.addStep = null; break;
    case 'add-step': {
      const name = document.getElementById('ns-name').value.trim();
      const date = document.getElementById('ns-date').value || S.today;
      if (!name) { toast('과정 이름을 적어 줘'); return; }
      await putStep({ id: uid(), planId: id, name, date, status: 'pending', postponeCount: 0, createdAt: Date.now() });
      S.ui.addStepDate = date; toast('과정 추가했어');
      break;
    }
    case 'del-step': {
      if (S.ui.confirm !== `step:${id}`) { S.ui.confirm = `step:${id}`; break; }
      S.steps = S.steps.filter((s) => s.id !== id); await DB.del('steps', id); S.ui.confirm = null;
      break;
    }
    case 'del-plan': {
      if (S.ui.confirm !== `plan:${id}`) { S.ui.confirm = `plan:${id}`; break; }
      for (const s of S.steps.filter((x) => x.planId === id)) await DB.del('steps', s.id);
      S.steps = S.steps.filter((x) => x.planId !== id);
      S.plans = S.plans.filter((p) => p.id !== id); await DB.del('plans', id); S.ui.confirm = null;
      break;
    }
    case 'export': await exportBackup(); break;
    case 'import': {
      if (S.ui.confirm !== 'import') { S.ui.confirm = 'import'; break; }
      S.ui.confirm = null; document.getElementById('importFile').click();
      break;
    }
  }
  render();
  if ((act === 'add-step' || act === 'add-plan' || act === 'open-add-step') && document.getElementById('ns-name')) document.getElementById('ns-name').focus();
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (await handleTabsChange(el)) return;
  if (el.id === 'importFile' && el.files[0]) { await importBackup(el.files[0]); el.value = ''; return; }
  if (el.id === 'imgFile' && el.files[0]) {
    try { S.celebrateImg = await shrinkImage(el.files[0], 640); await DB.setKV('celebrateImg', S.celebrateImg); toast('축하 그림 바꿨어'); }
    catch (err) { toast('이 사진은 못 써'); }
    el.value = ''; render(); return;
  }
  if (el.dataset.input === 'postpone') { S.ui.postponeTo[el.dataset.id] = el.value; }
  if (el.dataset.input === 'towel-limit') { S.towel.limit = Number(el.value); await saveTowel(); toast('수건 교체 기준 바꿨어'); }
  if (el.dataset.input === 'kw-tag' || el.dataset.input === 'kw-words') {
    const k = S.keywords.find((x) => x.id === el.dataset.id);
    if (k) {
      if (el.dataset.input === 'kw-tag') { const t = el.value.trim().replace(/^#/, ''); if (t) k.tag = t; else el.value = k.tag; }
      else k.words = el.value.split(',').map((w) => w.trim()).filter(Boolean);
      await DB.setKV('keywords', S.keywords); toast('키워드 사전 저장했어');
    }
  }
  if (el.dataset.input === 'plan-name') {
    const p = S.plans.find((x) => x.id === el.dataset.id); const name = el.value.trim();
    if (p && name && name !== p.name) { await putPlan({ ...p, name }); toast('이름 바꿨어'); } else if (p) el.value = p.name;
  }
  if (el.dataset.input === 'routine-name') {
    const r = S.routines.find((x) => x.id === el.dataset.id); const name = el.value.trim();
    if (r && name) { r.name = name; await saveRoutines(); toast('루틴 이름 바꿨어'); } else if (r) el.value = r.name;
  }
});

function shrinkImage(file, max) {
  // 흰 배경은 투명하게 바꾸고, 그림이 있는 부분만 남기도록 잘라요
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h); const p = d.data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const lo = Math.min(p[i], p[i + 1], p[i + 2]);
        if (lo > 238) p[i + 3] = 0;
        else if (lo > 220) p[i + 3] = Math.round(255 * (238 - lo) / 18);
        if (p[i + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      g.putImageData(d, 0, 0);
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
      const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      URL.revokeObjectURL(url); resolve(o.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}
async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persisted) {
      S.persisted = await navigator.storage.persisted();
      if (!S.persisted && navigator.storage.persist) S.persisted = await navigator.storage.persist();
    } else S.persisted = false;
  } catch { S.persisted = false; }
  if (S.view === 'settings') render();
}

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  if (dayStr() !== S.today) {
    try { await load(); S.ui.resist = {}; S.ui.open = {}; render(); } catch (e) { showFatal(e); }
  }
});

(async function init() {
  try { await load(); }
  catch (e) { try { await new Promise((r) => setTimeout(r, 500)); await load(); } catch (e2) { showFatal(e2); return; } }
  render();
  requestPersist();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
