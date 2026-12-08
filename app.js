// 나 관찰 기록 앱 — 할일 탭 (루틴, 수건 카운트, 프로젝트 계획), 백업, 설정
const APP_VERSION = '0.2.0';
const ROUTINES = [
  { id: 'air', name: '환기 5분' },
  { id: 'bed', name: '침대 돌돌이' },
  { id: 'floor', name: '바닥 머리카락 쓸기' },
  { id: 'shower', name: '샤워', towel: true }
];
const DEFAULT_AREAS = ['생활', '학업', '경력', '기타'];
const ATTEMPTS = ['done', 'ten', 'progress'];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const S = {
  tab: 'journal', view: null, today: '', closeDate: null, closeStep: 1,
  plans: [], steps: [], logs: [], memos: [], days: {}, rewards: [], rewardBox: [], areas: [],
  towel: { count: 0, limit: 3, changes: [] },
  lastBackup: null, firstUse: null, persisted: null,
  ui: { resist: {}, open: {}, postponeTo: {}, confirm: null, addStep: null }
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
const ICON = {
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
};

// ---------- 데이터 ----------
async function load() {
  S.today = dayStr();
  [S.plans, S.steps, S.logs] = await Promise.all([DB.all('plans'), DB.all('steps'), DB.all('logs')]);
  S.towel = await DB.getKV('towel', { count: 0, limit: 3, changes: [] });
  S.lastBackup = await DB.getKV('lastBackup', null);
  S.firstUse = await DB.getKV('firstUse', null);
  if (!S.firstUse) { S.firstUse = S.today; await DB.setKV('firstUse', S.today); }
  S.areas = await DB.getKV('areas', DEFAULT_AREAS.slice());
  await loadExtra();
}
const logsOn = (date) => S.logs.filter((l) => l.date === date);
const routineLog = (rid) => S.logs.find((l) => l.id === `r:${S.today}:${rid}`);
const stepLog = (sid) => S.logs.find((l) => l.id === `s:${S.today}:${sid}`);
async function putLog(log) { S.logs = S.logs.filter((l) => l.id !== log.id).concat(log); await DB.put('logs', log); }
async function delLog(id) { S.logs = S.logs.filter((l) => l.id !== id); await DB.del('logs', id); }
async function putStep(step) { S.steps = S.steps.filter((s) => s.id !== step.id).concat(step); await DB.put('steps', step); }
async function saveTowel() { await DB.setKV('towel', S.towel); }

function streak() {
  const days = new Set(S.logs.filter((l) => ATTEMPTS.includes(l.result)).map((l) => l.date));
  let d = days.has(S.today) ? S.today : addDays(S.today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---------- 루틴 ----------
async function setRoutine(rid, result) {
  const prev = routineLog(rid);
  const wasDone = prev && prev.result === 'done';
  let willDone;
  if (prev && prev.result === result) { await delLog(prev.id); willDone = false; }
  else { await putLog({ id: `r:${S.today}:${rid}`, date: S.today, kind: 'routine', refId: rid, result, ts: Date.now() }); willDone = result === 'done'; }
  const r = ROUTINES.find((x) => x.id === rid);
  if (r.towel) {
    if (!wasDone && willDone) S.towel.count += 1;
    if (wasDone && !willDone) S.towel.count = Math.max(0, S.towel.count - 1);
    await saveTowel();
  }
}
// ---------- 프로젝트 단계 ----------
function todaySteps() {
  return S.steps
    .filter((s) => stepLog(s.id) || (s.status === 'pending' && s.date <= S.today && S.plans.some((p) => p.id === s.planId)))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
}
async function logStep(sid, patch) {
  const step = S.steps.find((s) => s.id === sid);
  const prev = stepLog(sid);
  const log = { id: `s:${S.today}:${sid}`, date: S.today, kind: 'step', refId: sid, planId: step.planId, resistance: prev?.resistance ?? S.ui.resist[sid] ?? null, ts: Date.now(), ...patch };
  await putLog(log);
  if (log.result === 'progress' && log.pct === 100 && step.status !== 'done') await putStep({ ...step, status: 'done' });
  if (log.result === 'postpone') await putStep({ ...step, date: log.to, postponeCount: (step.postponeCount || 0) + 1 });
  S.ui.open[sid] = null;
}
async function undoStep(sid) {
  const log = stepLog(sid); if (!log) return;
  const step = S.steps.find((s) => s.id === sid);
  await delLog(log.id);
  if (log.result === 'postpone') await putStep({ ...step, date: log.from, postponeCount: Math.max(0, (step.postponeCount || 1) - 1) });
  else if (step.status === 'done') await putStep({ ...step, status: 'pending' });
}
function resultText(log) {
  if (log.result === 'progress') return log.continued ? `10초 → 이어서 <b>${log.pct}%</b>` : `이행 <b>${log.pct}%</b>`;
  if (log.result === 'ten') return '<b>10초 시도</b>';
  if (log.result === 'postpone') return `미룸 → <b>${fmtShort(log.to)}</b>`;
  return '';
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
    toast('백업 파일을 만들었어요');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast('백업을 만들지 못했어요');
  }
}
async function importBackup(file) {
  try {
    const json = JSON.parse(await file.text());
    if (json.app !== 'gwanchal' || !json.data) throw new Error('형식');
    await DB.restore(json.data);
    await load();
    toast('백업을 불러왔어요');
  } catch (e) { toast('이 파일은 불러올 수 없어요'); }
  render();
}
function needsBackup() {
  const base = S.lastBackup || S.firstUse;
  return S.logs.length > 0 && diffDays(base, S.today) >= 7;
}

// ---------- 화면 ----------
function header(title, extra = '') {
  return `<div class="head"><div><p class="date">${fmtLong(S.today)}</p><h1>${title}</h1></div><div style="display:flex;align-items:center;gap:4px">${extra}<button class="icon-btn" data-act="open-settings" aria-label="설정">${ICON.gear}</button></div></div>`;
}
function subHeader(title) {
  return `<div class="head"><div style="display:flex;align-items:center;gap:4px"><button class="icon-btn" data-act="back" aria-label="뒤로">${ICON.back}</button><h1 style="margin:0">${title}</h1></div></div>`;
}

function routineRow(r) {
  const log = routineLog(r.id);
  const res = log?.result;
  let sub = '아직 기록 없음', subCls = '';
  if (res === 'done') { sub = `완료 · ${new Date(log.ts).toTimeString().slice(0, 5)}`; subCls = 'ok'; }
  if (res === 'ten') sub = '10초 시도';
  if (res === 'skip') sub = '안 함';
  if (r.towel) sub += ` · 수건 ${S.towel.count}/${S.towel.limit}`;
  const doneBtn = `<button class="btn ${res === 'done' ? 'on' : ''}" data-act="routine" data-id="${r.id}" data-v="done" aria-pressed="${res === 'done'}">완료</button>`;
  return `<div class="row"><div class="name"><p class="t">${r.name}</p><p class="s ${subCls}">${sub}</p></div>
    <div class="seg">${doneBtn}<button class="btn ${res === 'ten' ? 'soft-on' : ''}" data-act="routine" data-id="${r.id}" data-v="ten" aria-pressed="${res === 'ten'}">10초</button><button class="btn ${res === 'skip' ? 'dark' : ''}" data-act="routine" data-id="${r.id}" data-v="skip" aria-pressed="${res === 'skip'}">안 함</button></div></div>`;
}

function stepBlock(step) {
  const plan = S.plans.find((p) => p.id === step.planId) || { name: '', area: '기타' };
  const log = stepLog(step.id);
  const meta = [plan.deadline ? `마감 ${dday(plan.deadline)}` : '', step.postponeCount ? `미룸 ${step.postponeCount}회` : '', step.date < S.today && !log ? `${fmtShort(step.date)}부터` : ''].filter(Boolean).join(' · ');
  let body;
  if (log) {
    const cont = log.result === 'ten'
      ? (S.ui.open[step.id] === 'cont'
        ? `<p class="label">이어서 얼마나 했나요?</p><div class="grid4">${[25, 50, 75, 100].map((p) => `<button class="btn big" data-act="step-cont" data-id="${step.id}" data-v="${p}">${p}%</button>`).join('')}</div>`
        : `<button class="btn outline big wide" data-act="step-open" data-id="${step.id}" data-v="cont">이어서 했어요</button>`)
      : '';
    body = `<div class="result"><span>${resultText(log)}${log.resistance ? ` · 하기 싫은 정도 ${log.resistance}` : ''}</span><button class="link" data-act="step-undo" data-id="${step.id}">되돌리기</button></div>${cont}`;
  } else {
    const r = S.ui.resist[step.id];
    const open = S.ui.open[step.id];
    let extra = '';
    if (open === 'pct') extra = `<p class="label">얼마나 했나요?</p><div class="grid4">${[25, 50, 75, 100].map((p) => `<button class="btn big" data-act="step-pct" data-id="${step.id}" data-v="${p}">${p}%</button>`).join('')}</div>`;
    if (open === 'postpone') {
      const to = S.ui.postponeTo[step.id] || addDays(S.today, 1);
      extra = `<div class="field"><label for="pp-${step.id}">언제로 미룰까요?</label><input type="date" id="pp-${step.id}" data-input="postpone" data-id="${step.id}" value="${to}" min="${addDays(S.today, 1)}"></div><button class="btn dark big wide" data-act="step-postpone" data-id="${step.id}">미루기</button>`;
    }
    body = `<div><p class="label">하기 싫은 정도</p><div class="grid5">${[1, 2, 3, 4, 5].map((n) => `<button class="btn ${r === n ? 'dark' : ''}" data-act="resist" data-id="${step.id}" data-v="${n}" aria-pressed="${r === n}">${n}</button>`).join('')}</div></div>
      <div class="grid3"><button class="btn big ${open === 'pct' ? 'on' : 'primary'}" data-act="step-open" data-id="${step.id}" data-v="pct">이행</button><button class="btn big outline" data-act="step-ten" data-id="${step.id}">10초 시도</button><button class="btn big ${open === 'postpone' ? 'dark' : ''}" data-act="step-open" data-id="${step.id}" data-v="postpone">미루기</button></div>${extra}`;
  }
  return `<div class="step"><div class="tags"><span class="tag">${esc(plan.area)}</span><span class="muted">${esc(plan.name)}${meta ? ` · ${meta}` : ''}</span></div><p class="title">${esc(step.name)}</p>${body}</div>`;
}

function renderTodo() {
  const done = ROUTINES.filter((r) => routineLog(r.id)?.result === 'done').length;
  const steps = todaySteps();
  const stepsDone = steps.filter((s) => stepLog(s.id)).length;
  const st = streak();
  let html = header('할일', st > 0 ? `<p class="pill">시도 연속 ${st}일</p>` : '');
  if (S.towel.count >= S.towel.limit) {
    html += `<div class="banner"><p>수건 ${S.towel.count}/${S.towel.limit} · 다음 샤워 전에 교체</p><button class="btn warn" data-act="towel-reset">교체함</button></div>`;
  }
  if (needsBackup()) {
    html += `<div class="banner info"><p>마지막 백업 후 7일이 지났어요</p><button class="btn primary" data-act="export">백업하기</button></div>`;
  }
  html += `<section class="card" style="padding-bottom:6px"><div class="card-head"><h2>루틴</h2><p class="muted">${done} / ${ROUTINES.length}</p></div><div>${ROUTINES.map(routineRow).join('')}</div></section>`;
  html += `<section class="card"><div class="card-head"><h2>오늘의 프로젝트 단계</h2><p class="muted">${steps.length ? `${stepsDone} / ${steps.length}` : ''}</p></div>`;
  html += steps.length ? `<div>${steps.map(stepBlock).join('')}</div>` : `<p class="empty">오늘 할 단계가 없어요.<br>프로젝트를 만들고 단계를 나눠 보세요.</p>`;
  html += `<button class="btn big wide" data-act="open-plans">프로젝트 관리</button></section>`;
  $view.innerHTML = html;
}

function renderPlans() {
  let html = subHeader('프로젝트');
  const plans = S.plans.slice().sort((a, b) => (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1);
  html += `<section class="card"><div class="card-head"><h2>새 프로젝트</h2></div>
    <div class="field"><label for="np-name">이름</label><input id="np-name" placeholder="예: 세미나 발표 준비" autocomplete="off"></div>
    <div class="fields2"><div class="field"><label for="np-area">분야</label><select id="np-area">${S.areas.map((a) => `<option>${esc(a)}</option>`).join('')}</select></div>
    <div class="field"><label for="np-deadline">마감일 (선택)</label><input type="date" id="np-deadline"></div></div>
    <button class="btn primary big wide" data-act="add-plan">만들기</button></section>`;
  html += `<section class="card"><div class="card-head"><h2>진행 중</h2><p class="muted">${plans.length}개</p></div>`;
  if (!plans.length) html += `<p class="empty">아직 프로젝트가 없어요.</p>`;
  for (const p of plans) {
    const steps = S.steps.filter((s) => s.planId === p.id).sort((a, b) => (a.date < b.date ? -1 : 1));
    const doneN = steps.filter((s) => s.status === 'done').length;
    const confirmKey = `plan:${p.id}`;
    html += `<div class="plan"><div class="plan-head"><div><div class="tags"><span class="tag">${esc(p.area)}</span><span class="muted">${p.deadline ? `마감 ${fmtShort(p.deadline)} · ${dday(p.deadline)}` : '마감 없음'} · 단계 ${doneN}/${steps.length}</span></div><p style="font-size:15px;font-weight:600;margin-top:6px">${esc(p.name)}</p></div>
      <button class="link" style="color:var(--warn)" data-act="del-plan" data-id="${p.id}">${S.ui.confirm === confirmKey ? '정말 삭제' : '삭제'}</button></div>`;
    for (const s of steps) {
      const ck = `step:${s.id}`;
      html += `<div class="sub ${s.status === 'done' ? 'done' : ''}"><span class="t">${esc(s.name)}</span><span class="d">${fmtShort(s.date)}${s.postponeCount ? ` · 미룸 ${s.postponeCount}` : ''}</span><button class="link" style="color:var(--quiet)" data-act="del-step" data-id="${s.id}">${S.ui.confirm === ck ? '정말 삭제' : '삭제'}</button></div>`;
    }
    if (S.ui.addStep === p.id) {
      html += `<div class="fields2"><div class="field"><label for="ns-name">과정</label><input id="ns-name" placeholder="하루 안에 끝낼 크기로" autocomplete="off"></div><div class="field"><label for="ns-date">할 날짜</label><input type="date" id="ns-date" value="${S.today}"></div></div>
        <div class="grid2"><button class="btn big" data-act="cancel-step">취소</button><button class="btn primary big" data-act="add-step" data-id="${p.id}">단계 추가</button></div>`;
    } else {
      html += `<button class="btn wide" data-act="open-add-step" data-id="${p.id}">+ 단계 추가</button>`;
    }
    html += `</div>`;
  }
  html += `</section>`;
  $view.innerHTML = html;
}

async function renderSettings() {
  const counts = { logs: S.logs.length, plans: S.plans.length, steps: S.steps.length };
  let html = subHeader('설정');
  html += `<section class="card"><div class="card-head"><h2>백업</h2></div>
    <p class="muted">기록은 이 기기 안에만 저장돼요. 주 1회 백업 파일을 만들어 AirDrop으로 Mac에 옮겨 주세요. 저장할 때는 iCloud Drive가 아닌 '나의 iPhone'을 골라요.</p>
    <p style="margin:0;font-size:14px">마지막 백업: <b>${S.lastBackup ? fmtLong(S.lastBackup) : '아직 없음'}</b></p>
    <button class="btn primary big wide" data-act="export">백업 파일 만들기</button>
    <button class="btn big wide" data-act="import">${S.ui.confirm === 'import' ? '지금 기록을 덮어써요 · 파일 고르기' : '백업 불러오기'}</button></section>`;
  html += `<section class="card"><div class="card-head"><h2>수건</h2></div>
    <div class="field"><label for="towel-limit">교체 기준 (샤워 횟수)</label><select id="towel-limit" data-input="towel-limit">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === S.towel.limit ? 'selected' : ''}>${n}회</option>`).join('')}</select></div>
    <p class="muted">교체 기록: ${S.towel.changes.length ? S.towel.changes.slice(-5).map(fmtShort).join(' · ') : '없음'}</p></section>`;
  html += `<section class="card"><div class="card-head"><h2>분야</h2></div><p class="muted">프로젝트를 만들 때 고르는 분야예요. 지운 분야도 이미 만든 프로젝트에는 그대로 남아요.</p>
    ${S.areas.map((a) => `<div class="res-row"><span>${esc(a)}</span><button class="link" style="color:var(--quiet)" data-act="area-del" data-v="${esc(a)}">${S.ui.confirm === `area:${a}` ? '정말 삭제' : '삭제'}</button></div>`).join('')}
    <div style="display:flex;gap:6px"><label for="area-new" class="sr">새 분야</label><input id="area-new" class="line-input" placeholder="새 분야 (예: 행정, 여행)" autocomplete="off"><button class="btn primary" style="min-height:44px" data-act="area-add">추가</button></div></section>`;
  html += `<section class="card"><div class="card-head"><h2>보상 목록</h2></div>
    ${S.rewards.map((r) => `<div class="res-row"><span>${esc(r.name)}</span><button class="link" style="color:var(--quiet)" data-act="reward-del" data-id="${r.id}">${S.ui.confirm === `rw:${r.id}` ? '정말 삭제' : '삭제'}</button></div>`).join('') || '<p class="muted">보상이 없어요.</p>'}
    <p class="muted">새 보상은 마감 탭의 '+ 보상 추가'에서 넣을 수 있어요.</p></section>`;
  html += `<section class="card"><div class="card-head"><h2>저장 상태</h2></div>
    <p class="muted">${S.persisted === true ? '이 기기에 영구 저장으로 설정돼 있어요.' : S.persisted === false ? '브라우저가 영구 저장을 허락하지 않았어요. 홈 화면에 추가한 앱으로 쓰고 백업을 자주 해 주세요.' : '저장 상태를 확인하는 중이에요.'}</p>
    <p class="muted">메모 ${S.memos.length}개 · 기록 ${counts.logs}개 · 프로젝트 ${counts.plans}개 · 단계 ${counts.steps}개 · 버전 ${APP_VERSION}</p></section>`;
  $view.innerHTML = html;
}


function render() {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab && !S.view));
  document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === S.tab ? 'page' : 'false'));
  if (S.view === 'plans') renderPlans();
  else if (S.view === 'settings') renderSettings();
  else if (S.view === 'memoday') renderMemoDay();
  else if (S.tab === 'todo') renderTodo();
  else if (S.tab === 'journal') renderJournal();
  else if (S.tab === 'action') renderAction();
  else if (S.tab === 'close') renderClose();
  afterRender();
}

// ---------- 이벤트 ----------
document.addEventListener('click', async (e) => {
  const tab = e.target.closest('.tab');
  if (tab) {
    if (S.tab === 'journal' && document.getElementById('memo')) S.ui.memoDraft = document.getElementById('memo').value;
    S.tab = tab.dataset.tab; S.view = null; S.ui.confirm = null; render(); window.scrollTo(0, 0); return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id, v } = el.dataset;
  if (!['del-plan', 'del-step', 'import', 'memo-del', 'act-del', 'reward-del', 'area-del'].includes(act)) S.ui.confirm = null;
  if (await handleTabsAct(act, id, v)) { render(); return; }
  switch (act) {
    case 'area-add': {
      const name = document.getElementById('area-new').value.trim();
      if (!name) return;
      if (!S.areas.includes(name)) { S.areas.push(name); await DB.setKV('areas', S.areas); toast(`'${name}' 분야를 추가했어요`); }
      break;
    }
    case 'area-del': {
      if (S.ui.confirm !== `area:${v}`) { S.ui.confirm = `area:${v}`; break; }
      S.areas = S.areas.filter((a) => a !== v); await DB.setKV('areas', S.areas); S.ui.confirm = null;
      break;
    }
    case 'routine': await setRoutine(id, v); break;
    case 'towel-reset': S.towel.count = 0; S.towel.changes.push(S.today); await saveTowel(); toast('수건 교체를 기록했어요'); break;
    case 'resist': S.ui.resist[id] = S.ui.resist[id] === Number(v) ? undefined : Number(v); break;
    case 'step-open': S.ui.open[id] = S.ui.open[id] === v ? null : v; break;
    case 'step-pct': await logStep(id, { result: 'progress', pct: Number(v), continued: false }); break;
    case 'step-ten': await logStep(id, { result: 'ten' }); break;
    case 'step-cont': await logStep(id, { result: 'progress', pct: Number(v), continued: true }); break;
    case 'step-postpone': {
      const step = S.steps.find((s) => s.id === id);
      const to = S.ui.postponeTo[id] || addDays(S.today, 1);
      if (to <= S.today) { toast('내일 이후 날짜를 골라 주세요'); return; }
      await logStep(id, { result: 'postpone', from: step.date, to });
      break;
    }
    case 'step-undo': await undoStep(id); break;
    case 'open-plans': S.view = 'plans'; window.scrollTo(0, 0); break;
    case 'open-settings': S.view = 'settings'; requestPersist(); window.scrollTo(0, 0); break;
    case 'back': S.view = null; S.ui.addStep = null; S.ui.memoEdit = null; window.scrollTo(0, 0); break;
    case 'add-plan': {
      const name = document.getElementById('np-name').value.trim();
      if (!name) { toast('프로젝트 이름을 적어 주세요'); return; }
      const plan = { id: uid(), name, area: document.getElementById('np-area').value, deadline: document.getElementById('np-deadline').value || null, createdAt: Date.now() };
      S.plans.push(plan); await DB.put('plans', plan); S.ui.addStep = plan.id;
      break;
    }
    case 'open-add-step': S.ui.addStep = id; break;
    case 'cancel-step': S.ui.addStep = null; break;
    case 'add-step': {
      const name = document.getElementById('ns-name').value.trim();
      const date = document.getElementById('ns-date').value || S.today;
      if (!name) { toast('단계 이름을 적어 주세요'); return; }
      await putStep({ id: uid(), planId: id, name, date, status: 'pending', postponeCount: 0, createdAt: Date.now() });
      toast('단계를 추가했어요');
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
  if (el.dataset.input === 'postpone') { S.ui.postponeTo[el.dataset.id] = el.value; }
  if (el.dataset.input === 'towel-limit') { S.towel.limit = Number(el.value); await saveTowel(); toast('수건 교체 기준을 바꿨어요'); }
});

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
  const changed = dayStr() !== S.today;
  if (changed) { await load(); S.ui.resist = {}; S.ui.open = {}; }
  if (changed) render();
});

(async function init() {
  await load();
  render();
  requestPersist();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
