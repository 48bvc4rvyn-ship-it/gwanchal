// 일기 · 행동 · 마감 탭 (v0.2)
const DURATIONS = ['몇 분', '1시간 이내', '하루종일'];
const DEFAULT_REWARDS = ['인센스 피우며 노래 듣기', '화이트 와인 사서 마시기'];
const DEFAULT_KEYWORDS = [['SNS', ['인스타', '유튜브', '틱톡', '스레드', '트위터']], ['집안일', ['빨래', '설거지', '청소', '장보기', '세탁기', '분리수거']], ['과제', ['과제', '레포트', '발표', '공부', '세미나']], ['운동', ['산책', '운동', '요가', '헬스', '스트레칭']]];

async function loadExtra() {
  S.memos = await DB.all('memos');
  const kv = await DB.all('kv');
  S.days = {};
  S.weeks = {};
  for (const row of kv) {
    if (row.key.startsWith('day:')) S.days[row.key.slice(4)] = row.value;
    if (row.key.startsWith('week:')) S.weeks[row.key.slice(5)] = row.value;
  }
  S.rewards = await DB.getKV('rewards', null);
  if (!S.rewards) { S.rewards = DEFAULT_REWARDS.map((name) => ({ id: uid(), name })); await DB.setKV('rewards', S.rewards); }
  S.rewardBox = await DB.getKV('rewardBox', []);
  S.keywords = await DB.getKV('keywords', null);
  if (!S.keywords) { S.keywords = DEFAULT_KEYWORDS.map(([tag, words]) => ({ id: uid(), tag, words })); await DB.setKV('keywords', S.keywords); }
}
// ---------- 키워드 사전 ----------
function matchTags(text) {
  const low = (text || '').toLowerCase();
  return S.keywords.filter((k) => k.words.some((w) => w && low.includes(w.toLowerCase()))).map((k) => k.tag);
}
const tagChips = (tags) => (tags && tags.length ? ` ${tags.map((g) => `<span class="ktag">#${esc(g)}</span>`).join(' ')}` : '');
function tagPreviewHtml(text, offKey) {
  const tags = matchTags(text);
  if (!tags.length) return '';
  const off = S.ui.tagOff[offKey] || [];
  return `<p class="muted" style="font-size:11px">붙을 태그 · 눌러서 빼기</p><div class="chips">${tags.map((g) => `<button class="btn ${off.includes(g) ? '' : 'st-try'}" data-act="tag-toggle" data-id="${offKey}" data-v="${esc(g)}" aria-pressed="${!off.includes(g)}">#${esc(g)}</button>`).join('')}</div>`;
}
const keptTags = (text, offKey) => { const off = S.ui.tagOff[offKey] || []; return matchTags(text).filter((g) => !off.includes(g)); };
const getDay = (date) => S.days[date] || { facts: [], factsDone: false, reward: null };
async function saveDay(date, day) { S.days[date] = day; await DB.setKV(`day:${date}`, day); }
const memosOn = (date) => S.memos.filter((m) => m.date === date).sort((a, b) => b.ts - a.ts);
const hhmm = (ts) => new Date(ts).toTimeString().slice(0, 5);
const dayOrganized = (date) => { const d = S.days[date]; return !!(d && (d.factsDone || (d.facts && d.facts.length))); };

// ---------- 일기 ----------
function memoCard(m) {
  if (S.ui.memoEdit === m.id) {
    const ck = `memo:${m.id}`;
    return `<div class="card" style="gap:8px"><p class="muted">${hhmm(m.ts)} 메모 고치기</p>
      <label for="me-${m.id}" class="sr">메모 내용</label><textarea id="me-${m.id}" class="memo-input" rows="3">${esc(m.text)}</textarea>
      <div class="grid3"><button class="btn big" data-act="memo-del" data-id="${m.id}" style="color:#8A4A12">${S.ui.confirm === ck ? '정말 삭제' : '삭제'}</button><button class="btn big" data-act="memo-edit-cancel">취소</button><button class="btn primary big" data-act="memo-update" data-id="${m.id}">기록</button></div></div>`;
  }
  const moved = S.logs.some((l) => l.kind === 'action' && l.fromMemo === m.id);
  if (S.ui.toAction === m.id) {
    const type = S.ui.mvType || 'did';
    return `<div class="memo memo-open"><div class="memo-row"><span class="time">${hhmm(m.ts)}</span><span class="text">${esc(m.text)}</span></div>
      <div class="mv"><p class="muted">&gt; 행동으로 옮기기 · ${hhmm(m.ts)}에 기록돼</p>
      <div class="toggle"><button class="${type === 'did' ? 'on' : ''}" data-act="mv-type" data-v="did" aria-pressed="${type === 'did'}">했어</button><button class="${type === 'avoid' ? 'on' : ''}" data-act="mv-type" data-v="avoid" aria-pressed="${type === 'avoid'}">하기 싫었어</button></div>
      <label for="mv" class="sr">행동 내용</label><input id="mv" class="line-input" autocomplete="off" value="${esc(S.ui.mvDraft ?? m.text)}">
      <div id="tagPreviewMv">${tagPreviewHtml(S.ui.mvDraft ?? m.text, 'mv')}</div>
      <div class="grid2"><button class="btn big" data-act="mv-cancel">취소</button><button class="btn primary big" data-act="mv-add" data-id="${m.id}">행동에 추가</button></div></div></div>`;
  }
  return `<div class="memo"><button class="memo-row" data-act="memo-edit" data-id="${m.id}"><span class="time">${hhmm(m.ts)}</span><span class="text">${esc(m.text)}</span></button>
    <button class="btn mv-btn" data-act="mv-open" data-id="${m.id}">${moved ? '행동 ✓' : '행동으로 →'}</button></div>`;
}
function renderJournal() {
  const list = memosOn(S.today);
  let html = header('관찰하기');
  html += `<section class="card" style="border-color:var(--ink);gap:8px">
    <label for="memo" class="muted">너가 하는 모든 행동이 궁금해</label>
    <textarea id="memo" class="memo-input" rows="3" placeholder="판단 없이, 생각나는 대로">${esc(S.ui.memoDraft || '')}</textarea>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><p class="muted">시간 자동으로 저장됨</p><button class="btn primary big" data-act="memo-save" style="padding:0 20px">기록</button></div></section>`;
  html += `<section style="display:flex;flex-direction:column;gap:8px"><div class="card-head"><h2 style="margin:0;font-size:15px">오늘 · ${parseDay(S.today).getMonth() + 1}월 ${parseDay(S.today).getDate()}일</h2><p class="muted">메모 ${list.length}</p></div>`;
  html += list.length ? list.map(memoCard).join('') : `<p class="empty" style="background:var(--panel);border:2px solid var(--line)">아직 메모가 없어.</p>`;
  html += `</section>`;
  const dates = [...new Set(S.memos.map((m) => m.date))].filter((d) => d !== S.today).sort().reverse();
  if (dates.length) {
    html += `<section style="display:flex;flex-direction:column;gap:6px"><h2 style="margin:0 0 2px;font-size:15px">날짜별 파일</h2>`;
    for (const d of dates.slice(0, S.ui.allFiles ? 999 : 14)) {
      const n = S.memos.filter((m) => m.date === d).length;
      const ok = dayOrganized(d);
      html += `<button class="file" data-act="open-day" data-id="${d}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span class="t">${fmtLong(d)}</span><span class="d" style="${ok ? '' : 'color:var(--warn-ink)'}">메모 ${n} · ${ok ? '정리됨' : '정리 전'}</span></button>`;
    }
    if (dates.length > 14 && !S.ui.allFiles) html += `<button class="btn wide" data-act="all-files">전체 보기 (${dates.length})</button>`;
    html += `</section>`;
  }
  $view.innerHTML = html;
}
function renderMemoDay() {
  const d = S.ui.fileDate;
  const list = memosOn(d).slice().reverse();
  const day = getDay(d);
  let html = subHeader(fmtLong(d));
  html += `<section class="card"><div class="card-head"><h2>메모 ${list.length}</h2><p class="muted">${dayOrganized(d) ? '정리됨' : '정리 전'}</p></div>`;
  html += list.map((m) => `<div style="display:flex;gap:12px"><span class="muted" style="width:38px;flex:none;font-weight:700;color:var(--time)">${hhmm(m.ts)}</span><p style="margin:0;font-size:14.5px;line-height:1.6;white-space:pre-wrap">${esc(m.text)}</p></div>`).join('');
  html += `</section>`;
  if (day.facts.length) html += `<section class="card"><div class="card-head"><h2>관찰 정리</h2></div>${day.facts.map((f) => `<p style="margin:0;font-size:14px;padding:8px 12px;border:var(--border) solid var(--line);border-radius:11px">${esc(f.text)}</p>`).join('')}</section>`;
  html += `<button class="btn primary big wide" data-act="close-for" data-id="${d}">${dayOrganized(d) ? '이 날 정리 다시 보기' : '이 날 정리하기'}</button>`;
  $view.innerHTML = html;
}

// ---------- 행동 ----------
const actions = () => S.logs.filter((l) => l.kind === 'action');
function renderAction() {
  const all = actions();
  const today = all.filter((a) => a.date === S.today);
  const type = S.ui.actType || 'did';
  // 최근 7일
  const days = Array.from({ length: 7 }, (_, i) => addDays(S.today, i - 6));
  const counts = days.map((d) => ({ d, did: all.filter((a) => a.date === d && a.type === 'did').length, avoid: all.filter((a) => a.date === d && a.type === 'avoid').length }));
  const max = Math.max(4, ...counts.map((c) => Math.max(c.did, c.avoid)));
  let html = header('행동');
  html += `<section class="card"><div class="card-head"><h2 style="font-size:14px">최근 7일</h2><div class="legend"><span><i style="background:var(--title)"></i>했어</span><span><i style="background:var(--pink)"></i>하기 싫었어</span></div></div>
    <div class="week">${counts.map((c, i) => `<div class="day"><div class="bars"><span style="height:${Math.round((c.did / max) * 52) + 2}px;background:var(--title)" title="했어 ${c.did}"></span><span style="height:${Math.round((c.avoid / max) * 52) + 2}px;background:var(--pink)" title="하기 싫었어 ${c.avoid}"></span></div><p class="${i === 6 ? 'today' : ''}">${i === 6 ? '오늘' : WEEK[parseDay(c.d).getDay()]}</p></div>`).join('')}</div></section>`;
  // 자주 쓴 순 (같으면 최근에 쓴 것 먼저)
  const freq = new Map();
  for (const a of all.filter((x) => x.type === type && !x.parentId)) { const f = freq.get(a.text) || { n: 0, ts: 0 }; f.n++; f.ts = Math.max(f.ts, a.ts); freq.set(a.text, f); }
  const recent = [...freq.entries()].sort((x, y) => y[1].n - x[1].n || y[1].ts - x[1].ts).map(([text]) => text).slice(0, 6);
  html += `<section class="card" style="border-color:var(--ink)">
    <div class="toggle"><button class="${type === 'did' ? 'on' : ''}" data-act="act-type" data-v="did" aria-pressed="${type === 'did'}">했어</button><button class="${type === 'avoid' ? 'on' : ''}" data-act="act-type" data-v="avoid" aria-pressed="${type === 'avoid'}">하기 싫었어</button></div>
    <div style="display:flex;gap:8px"><label for="act" class="sr">${type === 'did' ? '뭐 했어?' : '뭐가 하기 싫었어?'}</label><input id="act" class="line-input" placeholder="${type === 'did' ? '산책 15분' : '설거지'}" autocomplete="off" value="${esc(S.ui.actDraft || '')}"><button class="btn primary" style="min-height:44px;padding:0 16px" data-act="act-add">추가</button></div>
    <div id="tagPreview">${tagPreviewHtml(S.ui.actDraft || '', 'act')}</div>
    ${recent.length ? `<div class="chips">${recent.map((t) => `<button class="btn" data-act="act-chip" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}</section>`;
  const roots = today.filter((a) => !a.parentId).sort((a, b) => b.ts - a.ts);
  html += `<section class="card" style="gap:0;padding:6px 16px">`;
  if (!roots.length) html += `<p class="empty">오늘 기록한 행동이 없어.</p>`;
  for (const a of roots) {
    const kids = today.filter((k) => k.parentId === a.id).sort((x, y) => x.ts - y.ts);
    html += `<div class="act-item">${actRow(a)}`;
    for (const k of kids) html += `<div class="act-row kid"><span class="time"></span><span class="sq" style="background:transparent;border-color:transparent"></span><button class="act-text" data-act="act-open" data-id="${k.id}">↳ ${esc(k.text)}${k.duration ? ` · <b style="color:var(--warn-ink)">${esc(k.duration)}</b>` : ''}${tagChips(k.tags)}</button></div>${actTools(k)}`;
    if (a.type === 'avoid') {
      if (S.ui.followFor === a.id) {
        html += `<div class="follow"><label for="fu" class="sr">이어서 한 것</label><input id="fu" class="line-input" placeholder="~했다" autocomplete="off" value="${esc(S.ui.followDraft || '')}"><div id="tagPreviewFu">${tagPreviewHtml(S.ui.followDraft || '', 'fu')}</div>
          <div class="chips">${DURATIONS.map((d) => `<button class="btn ${S.ui.followDur === d ? 'dark' : ''}" data-act="follow-dur" data-v="${d}" aria-pressed="${S.ui.followDur === d}">${d}</button>`).join('')}</div>
          <div class="grid2"><button class="btn big" data-act="follow-cancel">취소</button><button class="btn primary big" data-act="follow-add" data-id="${a.id}">추가</button></div></div>`;
      } else {
        html += `<button class="link" style="margin-left:60px" data-act="follow-open" data-id="${a.id}">+ 이어서 한 것</button>`;
      }
    }
    html += `</div>`;
  }
  html += `</section>`;
  $view.innerHTML = html;
}
function actRow(a) {
  return `<div class="act-row"><span class="time">${hhmm(a.ts)}</span><span class="sq" style="background:${a.type === 'did' ? 'var(--title)' : 'var(--pink)'}"></span><button class="act-text" data-act="act-open" data-id="${a.id}">${esc(a.text)}${tagChips(a.tags)}</button></div>${actTools(a)}`;
}
function actTools(a) {
  if (S.ui.actOpen !== a.id) return '';
  const ck = `act:${a.id}`;
  const tags = (a.tags || []).map((g) => `<button class="btn" data-act="tag-remove" data-id="${a.id}" data-v="${esc(g)}" aria-label="#${esc(g)} 태그 빼기">#${esc(g)} ×</button>`).join('');
  return `<div style="display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:4px;padding-bottom:6px">${tags}<button class="link" style="color:#8A4A12" data-act="act-del" data-id="${a.id}">${S.ui.confirm === ck ? '정말 삭제' : '삭제'}</button></div>`;
}

// ---------- 마감 ----------
const sentences = (text) => text.split(/\n+|(?<=[.!?。…~])\s+/).map((s) => s.trim()).filter(Boolean);
// ---------- 주간 정산 (일요일) ----------
const isSunday = (date) => parseDay(date).getDay() === 0;
const weekStart = (sun) => addDays(sun, -6);
function lastSunday(date) { const d = parseDay(date).getDay(); return addDays(date, d === 0 ? -7 : -d); }
const getWeek = (sun) => S.weeks[sun] || { reward: null };
async function saveWeek(sun, w) { S.weeks[sun] = w; await DB.setKV(`week:${sun}`, w); }
// 지난주 정산을 안 했고 지난주에 기록이 있으면 알려줘요 (다음 일요일 전까지)
function pendingWeek() {
  if (isSunday(S.today)) return null;
  const sun = lastSunday(S.today);
  if (getWeek(sun).reward) return null;
  const from = weekStart(sun);
  const had = S.logs.some((l) => (l.kind === 'routine' || l.kind === 'step') && l.date >= from && l.date <= sun);
  return had ? sun : null;
}
function stepper(n, date) {
  const sun = isSunday(date);
  const st = (k, label, done) => n === k ? `<p class="stp on">${label}</p>` : `<button class="stp" data-act="close-step" data-v="${k}">${label}${done ? ' ✓' : ''}</button>`;
  const items = [st(1, '① 메모 정리', n > 1), st(2, '② 계획 결과', n > 2)];
  if (sun) items.push(st(3, '③ 이번 주 정산', false));
  return `<div class="${sun ? 'grid3' : 'grid2'}">${items.join('')}</div>`;
}
function renderClose() {
  const date = S.closeDate || S.today;
  const isToday = date === S.today;
  const title = header('하루 마무리', { date: fmtLong(date) + (isToday ? '' : ' · 지난 날'), extra: isToday ? '' : `<button class="tb-btn" data-act="close-today">오늘로</button>` }) + (isToday ? weekBanner() : '');
  const step = S.closeStep || 1;
  if (step === 1) return renderCloseMemo(date, title);
  if (step === 3 && isSunday(date)) return renderWeekly(date, title);
  return renderCloseResult(date, title);
}
function renderCloseMemo(date, title) {
  const list = memosOn(date).slice().reverse();
  const day = getDay(date);
  const picks = S.ui.picks || [];
  let html = title + stepper(1, date);
  html += `<section class="card"><div class="card-head"><h2>${isTodayLabel(date)} 메모 ${list.length}</h2><p class="muted">문장을 눌러 고르기</p></div>`;
  if (!list.length) html += `<p class="empty">이 날 쓴 메모가 없어.</p>`;
  for (const m of list) {
    const ss = sentences(m.text);
    html += `<div style="display:flex;gap:10px"><span class="muted" style="width:38px;flex:none;font-weight:700;color:var(--time);padding-top:3px">${hhmm(m.ts)}</span><p style="margin:0;font-size:14px;line-height:1.8">${ss.map((s, i) => `<button class="sent ${picks.includes(`${m.id}:${i}`) ? 'on' : ''}" aria-pressed="${picks.includes(`${m.id}:${i}`)}" data-act="pick" data-id="${m.id}" data-v="${i}">${esc(s)}</button>`).join(' ')}</p></div>`;
  }
  if (list.length) html += `<div class="pickbar"><p>${picks.length ? `${picks.length}개 문장 선택됨` : '문장 여러 개 골라도 돼'}</p><button class="btn" data-act="pick-add" ${picks.length ? '' : 'disabled'}>데이터${picks.length ? ' ' + picks.length : ''}</button></div>`;
  html += `</section>`;
  html += `<section class="card"><div class="card-head"><h2>오늘의 관찰 정리</h2><p class="muted">선택 · 1–3개</p></div>`;
  if (!day.facts.length) html += `<p class="muted">아직 정리한 문장이 없어.</p>`;
  day.facts.forEach((f, i) => {
    html += `<div style="display:flex;gap:6px;align-items:center"><label for="fact-${f.id}" class="sr">관찰 정리 ${i + 1}</label><input id="fact-${f.id}" class="line-input" data-input="fact" data-id="${f.id}" value="${esc(f.text)}"><button class="link" style="color:var(--quiet)" data-act="fact-del" data-id="${f.id}" aria-label="삭제">삭제</button></div>`;
  });
  html += `<button class="link" style="align-self:flex-start" data-act="fact-new">+ 직접 쓰기</button><p class="muted">해석은 빼고 한 일이랑 느낀 것만 남겨</p></section>`;
  html += `<div class="grid2"><button class="btn big" data-act="close-next" data-v="skip">건너뛰기</button><button class="btn primary big" data-act="close-next">다음: 계획 결과</button></div>`;
  $view.innerHTML = html;
}
const isTodayLabel = (date) => (date === S.today ? '오늘' : fmtShort(date));
const RES_LABEL = { done: '완료', ten: '10초', skip: '안 함' };
function dayResults(date) {
  const items = [];
  for (const r of S.routines) {
    const l = S.logs.find((x) => x.id === `r:${date}:${r.id}`);
    items.push({ name: r.name, score: l ? { done: 100, ten: 10, skip: 0 }[l.result] : 0, label: l ? RES_LABEL[l.result] : '기록 없음', kind: l ? l.result : 'none' });
  }
  const sl = S.logs.filter((x) => x.kind === 'step' && x.date === date);
  for (const l of sl) {
    const st = S.steps.find((s) => s.id === l.refId);
    const name = st ? st.name : '삭제된 단계';
    if (l.result === 'progress') items.push({ name, score: l.pct, label: l.continued ? `10초 → 이어서 ${l.pct}%` : `이행 ${l.pct}%`, kind: 'done' });
    if (l.result === 'ten') items.push({ name, score: 10, label: '10초 시도', kind: 'ten' });
    if (l.result === 'postpone') items.push({ name, score: 0, label: `미룸 → ${fmtShort(l.to)}`, kind: 'skip' });
  }
  if (date === S.today) for (const st of todaySteps().filter((s) => !stepLog(s.id))) items.push({ name: st.name, score: 0, label: '기록 없음', kind: 'none' });
  const rate = items.length ? Math.round(items.reduce((a, b) => a + b.score, 0) / items.length) : 0;
  return { items, rate };
}
function renderCloseResult(date, title) {
  const { items, rate } = dayResults(date);
  const n = (k) => items.filter((i) => k.includes(i.kind)).length;
  let html = title + stepper(2, date);
  html += `<section class="card"><div class="card-head"><h2>${isTodayLabel(date)} 결과</h2><p class="muted">이행률 <b style="font-size:18px;color:var(--ink)">${rate}%</b></p></div>
    <div class="grid3">${[['완료·이행', n(['done'])], ['10초 시도', n(['ten'])], ['미룸·안 함', n(['skip', 'none'])]].map(([l, v]) => `<div class="stat"><p class="v">${v}</p><p class="l">${l}</p></div>`).join('')}</div>
    <div>${items.map((i) => `<div class="res-row"><span>${esc(i.name)}</span><span class="${i.kind}">${esc(i.label)}</span></div>`).join('')}</div></section>`;
  if (isSunday(date)) html += `<button class="btn primary big wide" data-act="close-step" data-v="3">다음: 이번 주 정산</button>`;
  else html += `<p class="muted" style="text-align:center">수고 많았어. 보상은 일요일에 한 주를 보고 정해.</p>`;
  html += rewardBoxHtml();
  $view.innerHTML = html;
}
function rewardBoxHtml() {
  const boxed = S.rewardBox.filter((b) => !b.usedDate);
  if (!boxed.length) return '';
  return `<section class="card"><div class="card-head"><h2>보상함 ${boxed.length}</h2></div>${boxed.map((b) => `<div class="res-row" style="border:0;padding:2px 0"><span>${esc(b.name)} <span class="muted">· ${fmtShort(b.earnedDate)}</span></span><button class="btn" data-act="box-use" data-id="${b.id}">받음</button></div>`).join('')}</section>`;
}
function weekDayRow(date) {
  const rDone = S.routines.filter((r) => S.logs.find((x) => x.id === `r:${date}:${r.id}`)?.result === 'done').length;
  const sl = S.logs.filter((x) => x.kind === 'step' && x.date === date);
  let sTot = sl.length; const sDone = sl.filter((l) => l.result === 'progress' && l.pct === 100).length;
  if (date === S.today) sTot += todaySteps().filter((s) => !stepLog(s.id)).length;
  const cls = (a, b) => (b && a === b ? 'done' : a === 0 && b ? 'skip' : '');
  const d = parseDay(date);
  return `<div class="wk-row"><b class="${d.getDay() === 0 ? 'sun' : ''}">${WEEK[d.getDay()]}</b><span class="muted">${fmtShort(date)}</span><span>루틴 <b class="${cls(rDone, S.routines.length)}">${rDone}/${S.routines.length}</b></span><span>할 일 <b class="${cls(sDone, sTot)}">${sDone}/${sTot}</b></span></div>`;
}
function weekPlans(sun) {
  const from = weekStart(sun);
  const logs = S.logs.filter((l) => l.kind === 'step' && l.date >= from && l.date <= sun);
  const by = new Map();
  for (const l of logs) { const k = l.planId || '?'; if (!by.has(k)) by.set(k, []); by.get(k).push(l); }
  return [...by.entries()].map(([pid, ls]) => {
    const p = S.plans.find((x) => x.id === pid);
    const full = ls.filter((l) => l.result === 'progress' && l.pct === 100).length;
    const part = ls.filter((l) => l.result === 'progress' && l.pct < 100);
    const ten = ls.filter((l) => l.result === 'ten').length;
    const pp = ls.filter((l) => l.result === 'postpone').sort((a, b) => a.ts - b.ts);
    const bits = [];
    if (full) bits.push(`<b class="done">완료 ${full}</b>`);
    if (part.length) bits.push(`<b>이어서 ${part.map((l) => l.pct + '%').join(', ')}</b>`);
    if (ten) bits.push(`<b>10초 ${ten}</b>`);
    if (pp.length) bits.push(`<b class="skip">미룸 ${pp.length}회 → ${fmtShort(pp[pp.length - 1].to)}</b>`);
    return `<div class="wk-plan"><p class="muted">[${esc(p ? p.area : '기타')}]</p><div><b>${esc(p ? p.name : '지운 큰 할 일')}</b><span>${bits.join(' ')}</span></div></div>`;
  }).join('');
}
function renderWeekly(sun, title) {
  const week = getWeek(sun);
  let html = title + stepper(3, sun);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart(sun), i));
  html += `<section class="card"><div class="card-head"><h2>이번 주</h2><p class="muted">${fmtShort(days[0])} – ${fmtShort(sun)}</p></div><div>${days.map(weekDayRow).join('')}</div></section>`;
  const plans = weekPlans(sun);
  html += `<section class="card"><div class="card-head"><h2>이번 주에 한 계획</h2></div>${plans || '<p class="muted">이번 주 할 일 기록이 없어.</p>'}</section>`;
  html += `<section class="card"><div class="card-head"><h2>이번 주 보상</h2><p class="muted">결과를 보고 직접 골라</p></div>`;
  if (week.reward) {
    const r = week.reward;
    html += `<div class="result"><span>${r.choice === 'give' ? `<b>${esc(r.name)}</b>${r.boxed ? ' · 보상함에 넣음' : ' · 받음'}` : '<b>수고많았어</b> · 이번 주는 넘어감'}</span><button class="link" data-act="reward-undo">취소</button></div>`;
  } else if (S.ui.rewardMode === 'give') {
    html += `<p class="muted">뭐 받을까?</p><div style="display:flex;flex-direction:column;gap:6px">`;
    html += S.rewards.map((r) => `<button class="choice ${S.ui.rewardPick === r.id ? 'on' : ''}" data-act="reward-pick" data-id="${r.id}" aria-pressed="${S.ui.rewardPick === r.id}"><span>${esc(r.name)}</span><span class="muted">${S.ui.rewardPick === r.id ? '선택됨' : ''}</span></button>`).join('');
    html += S.ui.rewardAdd
      ? `<div style="display:flex;gap:6px"><label for="rw-new" class="sr">새 보상</label><input id="rw-new" class="line-input" placeholder="새 보상" autocomplete="off"><button class="btn primary" style="min-height:44px" data-act="reward-add">추가</button></div>`
      : `<button class="btn dashed" data-act="reward-add-open">+ 보상 추가</button>`;
    html += `</div><div class="grid2"><button class="btn big" data-act="reward-give" data-v="box" ${S.ui.rewardPick ? '' : 'disabled'}>보상함에 넣기</button><button class="btn primary big" data-act="reward-give" data-v="now" ${S.ui.rewardPick ? '' : 'disabled'}>지금 받기</button></div>
      <button class="link" style="align-self:flex-start" data-act="reward-mode" data-v="">← 뒤로</button>`;
  } else {
    html += `<div class="grid2"><button class="btn primary big" data-act="reward-mode" data-v="give">보상을 받자</button><button class="btn big" data-act="reward-pass">수고많았어</button></div>`;
  }
  html += `</section>` + rewardBoxHtml();
  $view.innerHTML = html;
}
const weekBanner = () => { const sun = pendingWeek(); return sun ? `<div class="banner info"><p>지난주(${fmtShort(weekStart(sun))} – ${fmtShort(sun)}) 정산 아직 안 했어</p><button class="btn primary" data-act="week-open" data-id="${sun}">정산하기</button></div>` : ''; };

// ---------- 이벤트 ----------
async function handleTabsAct(act, id, v) {
  switch (act) {
    case 'memo-save': {
      const el = document.getElementById('memo');
      const text = el.value.trim();
      if (!text) { toast('메모를 적어 줘'); return true; }
      const now = Date.now();
      const m = { id: uid(), date: dayStr(new Date(now)), ts: now, text };
      S.memos.push(m); await DB.put('memos', m); S.ui.memoDraft = '';
      toast(`${hhmm(now)} 기록됨`);
      return true;
    }
    case 'memo-edit': S.ui.memoEdit = id; return true;
    case 'memo-edit-cancel': S.ui.memoEdit = null; return true;
    case 'memo-update': {
      const text = document.getElementById(`me-${id}`).value.trim();
      const m = S.memos.find((x) => x.id === id);
      if (text && m) { m.text = text; await DB.put('memos', m); }
      S.ui.memoEdit = null; return true;
    }
    case 'memo-del': {
      if (S.ui.confirm !== `memo:${id}`) { S.ui.confirm = `memo:${id}`; return true; }
      S.memos = S.memos.filter((x) => x.id !== id); await DB.del('memos', id); S.ui.memoEdit = null; S.ui.confirm = null; return true;
    }
    case 'open-day': S.view = 'memoday'; S.ui.fileDate = id; window.scrollTo(0, 0); return true;
    case 'all-files': S.ui.allFiles = true; return true;
    case 'close-for': S.view = null; S.tab = 'close'; S.closeDate = id; S.closeStep = 1; S.ui.picks = []; window.scrollTo(0, 0); return true;
    case 'close-today': S.closeDate = null; S.closeStep = 1; S.ui.picks = []; return true;

    case 'act-type': S.ui.actType = v; S.ui.actDraft = document.getElementById('act')?.value || ''; return true;
    case 'act-chip': S.ui.actDraft = v; S.ui.tagOff.act = []; return true;
    case 'tag-toggle': {
      const off = S.ui.tagOff[id] || [];
      S.ui.tagOff[id] = off.includes(v) ? off.filter((x) => x !== v) : off.concat(v);
      if (id === 'act') S.ui.actDraft = document.getElementById('act')?.value || '';
      if (id === 'fu') S.ui.followDraft = document.getElementById('fu')?.value || '';
      if (id === 'mv') S.ui.mvDraft = document.getElementById('mv')?.value ?? S.ui.mvDraft;
      return true;
    }
    case 'tag-remove': { const l = S.logs.find((x) => x.id === id); if (l) await putLog({ ...l, tags: (l.tags || []).filter((g) => g !== v) }); return true; }
    case 'act-add': {
      const text = document.getElementById('act').value.trim();
      if (!text) { toast('한 줄로 적어 줘'); return true; }
      const now = Date.now();
      await putLog({ id: `a:${uid()}`, date: dayStr(new Date(now)), ts: now, kind: 'action', type: S.ui.actType || 'did', text, tags: keptTags(text, 'act') });
      S.ui.actDraft = ''; S.ui.tagOff.act = []; return true;
    }
    case 'act-open': S.ui.actOpen = S.ui.actOpen === id ? null : id; return true;
    case 'act-del': {
      if (S.ui.confirm !== `act:${id}`) { S.ui.confirm = `act:${id}`; return true; }
      for (const k of S.logs.filter((l) => l.parentId === id)) await delLog(k.id);
      await delLog(id); S.ui.confirm = null; S.ui.actOpen = null; return true;
    }
    case 'follow-open': S.ui.followFor = id; S.ui.followDur = null; S.ui.followDraft = ''; S.ui.tagOff.fu = []; return true;
    case 'follow-cancel': S.ui.followFor = null; return true;
    case 'follow-dur': S.ui.followDur = S.ui.followDur === v ? null : v; S.ui.followDraft = document.getElementById('fu')?.value || ''; return true;
    case 'follow-add': {
      const text = document.getElementById('fu').value.trim();
      if (!text) { toast('이어서 한 걸 적어 줘'); return true; }
      const parent = S.logs.find((l) => l.id === id);
      await putLog({ id: `a:${uid()}`, date: parent.date, ts: Date.now(), kind: 'action', type: 'did', text, parentId: id, duration: S.ui.followDur || null, tags: keptTags(text, 'fu') });
      S.ui.followFor = null; S.ui.followDur = null; S.ui.followDraft = ''; S.ui.tagOff.fu = []; return true;
    }

    case 'close-step': S.closeStep = Number(v); window.scrollTo(0, 0); return true;
    case 'pick': { const k = `${id}:${v}`; const p = S.ui.picks || []; S.ui.picks = p.includes(k) ? p.filter((x) => x !== k) : p.concat(k); return true; }
    case 'pick-add': {
      const date = S.closeDate || S.today;
      const order = memosOn(date).slice().reverse().map((m) => m.id);
      const keys = (S.ui.picks || []).slice().sort((a, b) => { const [ma, ia] = a.split(':'); const [mb, ib] = b.split(':'); return order.indexOf(ma) - order.indexOf(mb) || ia - ib; });
      const add = [];
      for (const k of keys) { const [mid, i] = k.split(':'); const m = S.memos.find((x) => x.id === mid); const t = m && sentences(m.text)[Number(i)]; if (t) add.push({ id: uid(), text: t, memoId: mid }); }
      const day = getDay(date);
      await saveDay(date, { ...day, facts: day.facts.concat(add) });
      S.ui.picks = []; return true;
    }
    case 'fact-new': { const date = S.closeDate || S.today; const day = getDay(date); await saveDay(date, { ...day, facts: day.facts.concat({ id: uid(), text: '' }) }); S.ui.focusFact = true; return true; }
    case 'fact-del': { const date = S.closeDate || S.today; const day = getDay(date); await saveDay(date, { ...day, facts: day.facts.filter((f) => f.id !== id) }); return true; }
    case 'close-next': {
      const date = S.closeDate || S.today; const day = getDay(date);
      const facts = day.facts.filter((f) => f.text.trim());
      await saveDay(date, { ...day, facts, factsDone: v === 'skip' ? day.factsDone : facts.length > 0 });
      S.closeStep = 2; S.ui.picks = []; window.scrollTo(0, 0); return true;
    }
    case 'reward-mode': S.ui.rewardMode = v || null; S.ui.rewardPick = null; return true;
    case 'reward-pick': S.ui.rewardPick = S.ui.rewardPick === id ? null : id; return true;
    case 'reward-add-open': S.ui.rewardAdd = true; return true;
    case 'reward-add': {
      const name = document.getElementById('rw-new').value.trim();
      if (!name) return true;
      const r = { id: uid(), name }; S.rewards.push(r); await DB.setKV('rewards', S.rewards);
      S.ui.rewardAdd = false; S.ui.rewardPick = r.id; return true;
    }
    case 'reward-give': {
      const sun = S.closeDate || S.today; const r = S.rewards.find((x) => x.id === S.ui.rewardPick); if (!r) return true;
      const boxId = uid(); const boxed = v === 'box';
      S.rewardBox.push({ id: boxId, rewardId: r.id, name: r.name, earnedDate: sun, usedDate: boxed ? null : S.today });
      await DB.setKV('rewardBox', S.rewardBox);
      await saveWeek(sun, { ...getWeek(sun), reward: { choice: 'give', rewardId: r.id, name: r.name, boxId, boxed }, closedAt: Date.now() });
      S.ui.rewardMode = null; toast(boxed ? '보상함에 넣었어' : '보상 받았어'); return true;
    }
    case 'reward-pass': { const sun = S.closeDate || S.today; await saveWeek(sun, { ...getWeek(sun), reward: { choice: 'pass' }, closedAt: Date.now() }); toast('수고많았어'); return true; }
    case 'reward-undo': {
      const sun = S.closeDate || S.today; const w = getWeek(sun);
      if (w.reward?.boxId) { S.rewardBox = S.rewardBox.filter((b) => b.id !== w.reward.boxId); await DB.setKV('rewardBox', S.rewardBox); }
      await saveWeek(sun, { ...w, reward: null, closedAt: null }); return true;
    }
    case 'week-open': S.view = null; S.tab = 'close'; S.closeDate = id; S.closeStep = 3; S.ui.rewardMode = null; window.scrollTo(0, 0); return true;
    case 'mv-open': { const m = S.memos.find((x) => x.id === id); S.ui.toAction = id; S.ui.mvType = 'did'; S.ui.mvDraft = m ? m.text : ''; S.ui.tagOff.mv = []; S.ui.memoEdit = null; return true; }
    case 'mv-cancel': S.ui.toAction = null; return true;
    case 'mv-type': S.ui.mvType = v; S.ui.mvDraft = document.getElementById('mv')?.value ?? S.ui.mvDraft; return true;
    case 'mv-add': {
      const m = S.memos.find((x) => x.id === id); const text = (document.getElementById('mv')?.value || '').trim();
      if (!m) return true;
      if (!text) { toast('한 줄로 적어 줘'); return true; }
      await putLog({ id: `a:${uid()}`, date: m.date, ts: m.ts, kind: 'action', type: S.ui.mvType || 'did', text, tags: keptTags(text, 'mv'), fromMemo: m.id });
      S.ui.toAction = null; S.ui.mvDraft = null; S.ui.tagOff.mv = []; toast(`${hhmm(m.ts)} 행동에 추가했어`); return true;
    }
    case 'box-use': { const b = S.rewardBox.find((x) => x.id === id); if (b) { b.usedDate = S.today; await DB.setKV('rewardBox', S.rewardBox); } toast('보상 받았어'); return true; }
    case 'reward-del': {
      if (S.ui.confirm !== `rw:${id}`) { S.ui.confirm = `rw:${id}`; return true; }
      S.rewards = S.rewards.filter((r) => r.id !== id); await DB.setKV('rewards', S.rewards); S.ui.confirm = null; return true;
    }
  }
  return false;
}
async function handleTabsChange(el) {
  if (el.dataset.input === 'fact') {
    const date = S.closeDate || S.today; const day = getDay(date);
    await saveDay(date, { ...day, facts: day.facts.map((f) => (f.id === el.dataset.id ? { ...f, text: el.value.trim() } : f)) });
    return true;
  }
  return false;
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'act') { S.ui.actDraft = e.target.value; const p = document.getElementById('tagPreview'); if (p) p.innerHTML = tagPreviewHtml(e.target.value, 'act'); }
  if (e.target.id === 'mv') { S.ui.mvDraft = e.target.value; const p = document.getElementById('tagPreviewMv'); if (p) p.innerHTML = tagPreviewHtml(e.target.value, 'mv'); }
  if (e.target.id === 'fu') { S.ui.followDraft = e.target.value; const p = document.getElementById('tagPreviewFu'); if (p) p.innerHTML = tagPreviewHtml(e.target.value, 'fu'); }
});
function afterRender() {
  if (S.ui.focusFact) { S.ui.focusFact = false; const ins = document.querySelectorAll('[data-input=fact]'); if (ins.length) ins[ins.length - 1].focus(); }
}
