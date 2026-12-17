// ===== Archive · 여행 앱 =====
// 로그인, 여행 목록(ARCHIVE), 새 여행 만들기, 여행 상세(상단바), 상세 일정, 준비 탭.
import { watchAuth, login, logout, useAccount, watchTrips, watchPlans, watchItems, remote } from './cloud.js';
import { COUNTRIES, CITIES, countryOf } from './places.js';
import * as prep from './prep.js';

const APP_VERSION = { version: '0.2.0', updated: '2026-12-18 02:39' };

// 시험 모드: 내 컴퓨터(localhost)에서 주소 끝에 ?demo를 붙이면, 로그인 없이 예시 여행으로 화면을 확인해요.
// 저장소에는 아무것도 쓰지 않아요.
const DEMO = location.hostname === 'localhost' && new URLSearchParams(location.search).has('demo');
const demoPlans = {};
const demoApi = {
  saveTrip: async (t) => { S.trips = [...S.trips.filter((x) => x.id !== t.id), t]; render(); },
  deleteTrip: async (id) => { S.trips = S.trips.filter((x) => x.id !== id); render(); },
  watchPlans: (id, cb) => { demoPlans.cb = () => cb([...(demoPlans[id] ||= [])]); demoPlans.cb(); return () => {}; },
  savePlan: async (tid, p) => { demoPlans[tid] = [...(demoPlans[tid] || []).filter((x) => x.id !== p.id), p]; demoPlans.cb(); },
  updatePlan: async (tid, id, f) => { demoPlans[tid] = demoPlans[tid].map((x) => (x.id === id ? { ...x, ...f } : x)); demoPlans.cb(); },
  deletePlan: async (tid, id) => { demoPlans[tid] = demoPlans[tid].filter((x) => x.id !== id); demoPlans.cb(); },
  updateTrip: async (id, f) => { S.trips = S.trips.map((x) => (x.id === id ? { ...x, ...f } : x)); render(); },
  watchItems: (id, cb) => { demoItems.cb = () => cb([...(demoItems[id] ||= [])]); demoItems.cb(); return () => {}; },
  seedPrep: async (tid, groups, items) => { demoItems[tid] = items; await demoApi.updateTrip(tid, { groups }); demoItems.cb?.(); },
  saveItem: async (tid, it) => { demoItems[tid] = [...(demoItems[tid] || []).filter((x) => x.id !== it.id), it]; demoItems.cb(); },
  updateItem: async (tid, id, f) => { demoItems[tid] = demoItems[tid].map((x) => (x.id === id ? { ...x, ...f } : x)); demoItems.cb(); },
  deleteItem: async (tid, id) => { demoItems[tid] = demoItems[tid].filter((x) => x.id !== id); demoItems.cb(); },
  deleteItems: async (tid, ids) => { demoItems[tid] = demoItems[tid].filter((x) => !ids.includes(x.id)); demoItems.cb(); },
};
const demoItems = {};
const api = DEMO ? demoApi : { ...remote, watchPlans, watchItems };

const $app = document.getElementById('app');
const S = {
  user: undefined, // undefined = 확인 중, null = 로그아웃
  trips: [],
  plans: [],
  view: { name: 'list' }, // list | new | trip | soon
  menu: false,
  open: new Set(), // 펼친 일정
  sheet: null, // 아래에서 올라오는 칸
  stopTrips: null,
  stopPlans: null,
  stopItems: null,
  plansFor: null,
  items: [],
  adding: null, // { list, group } 항목을 적는 중인 묶음
  swiped: null, // 옆으로 밀어서 '삭제'가 보이는 항목
};


// ----- 작은 도구 -----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, '0');
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const dayDiff = (a, b) => Math.round((b - a) / 86400000);
const md = (s) => { const d = parseD(s); return MON[d.getMonth()] + pad(d.getDate()); };
const monYear = (s) => { const d = parseD(s); return `${MON[d.getMonth()]} ${d.getFullYear()}`; };
const nights = (t) => dayDiff(parseD(t.from), parseD(t.to));
const stayText = (from, to) => { const n = dayDiff(parseD(from), parseD(to)); return n > 0 ? `${n}N ${n + 1}D` : '1D'; };
function ddayText(t) {
  const n = dayDiff(today(), parseD(t.from));
  if (n > 0) return `D-${n}`;
  if (n === 0) return 'D-DAY';
  return `DAY ${1 - n}`; // 여행 중
}
function tripDates(t) {
  const out = [];
  for (let d = parseD(t.from); d <= parseD(t.to); d.setDate(d.getDate() + 1)) out.push(iso(d));
  return out;
}
const isPast = (t) => parseD(t.to) < today();
const flag = (cc, w = 27, h = 18) =>
  `<img class="flag" src="https://flagcdn.com/w80/${esc(cc.toLowerCase())}.png" width="${w}" height="${h}" alt="${esc(countryOf(cc)[1])} 국기">`;
const money = (cc, n) => (n || n === 0) && n !== '' ? `${countryOf(cc)[2]} ${Number(n).toLocaleString('ko-KR')}` : '—';

// 그림 (선 아이콘)
const I = {
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  close: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  chevron: (deg) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="2.4" stroke-linecap="square" aria-hidden="true" style="transform: rotate(${deg}deg)"><path d="m6 9 6 6 6-6"/></svg>`,
  plane: '<svg width="26" height="26" viewBox="0 0 24 24" fill="#14244A" aria-hidden="true" style="transform: rotate(90deg)"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>',
  pin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  tip: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M5 3h14v18l-7-4-7 4z"/></svg>',
  star: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  train: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" role="img" aria-label="이동"><rect x="5" y="3" width="14" height="14"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/></svg>',
  phone: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" role="img" aria-label="연락처"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  memo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" role="img" aria-label="메모"><path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/></svg>',
  ticket: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14244A" stroke-width="1.8" stroke-linecap="square" role="img" aria-label="예약" style="margin-top: 8px"><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/></svg>',
};

// 여행마다 늘 같은 모양으로 나오는 바코드
function barcode(seed) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let x = 0, bars = '';
  while (x < 296) {
    h = (h * 1103515245 + 12345) >>> 0;
    const w = [1.5, 2, 3, 4][h % 4];
    bars += `<rect x="${x}" width="${w}" height="26"/>`;
    x += w + 2 + ((h >> 8) % 3);
  }
  return `<svg width="100%" height="26" viewBox="0 0 300 26" preserveAspectRatio="none" fill="#1E1E1E" aria-hidden="true">${bars}</svg>`;
}

// 도시 약자: 코드가 있으면 코드, 없으면 이름 앞부분
const codeOf = (t) => t.code || t.place.slice(0, 3);

// ===== 화면 그리기 =====
function render() {
  if (S.user === undefined) { $app.innerHTML = ''; return; }
  if (!S.user) { $app.innerHTML = loginView(); return; }
  const v = S.view;
  let html = '';
  if (v.name === 'list') html = listView();
  else if (v.name === 'new') html = tripFormView();
  else if (v.name === 'trip') html = tripView();
  else if (v.name === 'soon') html = soonView();
  $app.innerHTML = html + sheetView();
  if (v.name === 'new') bindTripForm();
  if (S.sheet?.kind === 'plan') bindPlanForm();
  if (v.name === 'trip' && v.tab === 'prep') prep.afterRender();
}

function loginView() {
  return `<div class="login">
    <h1 class="ttl">ARCHIVE</h1>
    <button class="btn-main" data-act="login">SIGN IN WITH GOOGLE</button>
    <p class="note">투두 앱과 같은 구글 계정으로 들어가요.</p>
  </div>`;
}

// ----- 목록 -----
function listView() {
  const trips = [...S.trips];
  const upcoming = trips.filter((t) => !isPast(t)).sort((a, b) => a.from.localeCompare(b.from));
  const past = trips.filter(isPast).sort((a, b) => b.from.localeCompare(a.from));
  const [next, ...later] = upcoming;
  return `<div class="list">
    <div class="list-head">
      <button class="archive-btn" data-act="menu" aria-expanded="${S.menu}">ARCHIVE${I.chevron(S.menu ? 180 : 0)}</button>
      <button class="sq-add" data-act="new-trip" aria-label="새 여행">${I.plus}</button>
    </div>
    ${S.menu ? menuView() : ''}
    ${next ? passCard(next) : `<button class="first-trip" data-act="new-trip">첫 여행 만들기</button>`}
    ${later.map(stubCard).join('')}
    ${past.length ? `<div class="past">${past.map(pastRow).join('')}</div>` : ''}
  </div>`;
}

function menuView() {
  return `<div class="menu">
    <button data-act="soon" data-what="MAP">${I.pin}<span class="lab">MAP</span><span>다녀온 곳 지도</span></button>
    <button data-act="soon" data-what="TIPS">${I.tip}<span class="lab">TIPS</span><span>나라별 팁 · 링크</span></button>
    <button data-act="soon" data-what="BUCKET">${I.star}<span class="lab">BUCKET</span><span>버킷리스트 모음</span></button>
    <div class="menu-foot"><span class="mono" style="font-size: 11px; color: #6B6B6B">v${APP_VERSION.version} · ${APP_VERSION.updated.replaceAll('-', '.')}</span><button data-act="logout">로그아웃</button></div>
  </div>`;
}

function passCard(t) {
  const code = codeOf(t);
  return `<button class="pass" data-act="open-trip" data-id="${esc(t.id)}">
    <div class="pass-cover"></div>
    <div class="pass-body">
      <span class="ttl" style="font-size: 15px; font-weight: 700">TRIP ${parseD(t.from).getFullYear()}</span>
      <div class="pass-rule"></div>
      <div class="pass-row"><span class="lab">FROM</span><span class="lab">TO</span></div>
      <div class="pass-row" style="margin-top: 6px"><span class="code">SEL</span>${I.plane}<span class="code${code.length > 3 ? ' long' : ''}">${esc(code)}</span></div>
      <div class="pass-row" style="margin-top: 6px; font-size: 13px; font-weight: 700"><span>서울</span><span>${esc(t.place)}</span></div>
      <div class="pass-info">
        <span class="lab">DATE</span><span class="lab">STAY</span><span class="lab">BOARDING</span>
        <span class="val">${md(t.from)}–${md(t.to)}</span><span class="val">${stayText(t.from, t.to)}</span><span class="val" style="font-weight: 700">${ddayText(t)}</span>
      </div>
    </div>
    <div class="pass-tear">${barcode(t.id)}</div>
  </button>`;
}

function stubCard(t) {
  return `<button class="stub" data-act="open-trip" data-id="${esc(t.id)}">
    <span class="stub-main">${flag(t.country)}<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><b>${esc(t.place)}</b><span class="mono navy" style="font-size: 13px; font-weight: 500">${md(t.from)}–${md(t.to)}</span></span></span>
    <span class="stub-dday">${ddayText(t)}</span>
  </button>`;
}

const pastRow = (t) => `<button data-act="open-trip" data-id="${esc(t.id)}">${flag(t.country, 24, 16)}<span class="place">${esc(t.place)}</span><span class="mono navy" style="font-size: 13px; font-weight: 500">${monYear(t.from)}</span></button>`;

function soonView() {
  return `<div class="page-head"><button class="icon-btn" data-act="go-list" aria-label="목록으로">${I.back}</button><h1 class="ttl">${esc(S.view.what)}</h1></div>
    <div class="soon">다음 단계에서 만들어요.</div>`;
}

// ----- 새 여행 / 여행 고치기 -----
let F = null; // 입력 중인 여행

function tripFormView() {
  const editing = Boolean(F.id);
  return `<div class="page-head"><button class="icon-btn" data-act="${editing ? 'back-trip' : 'go-list'}" aria-label="닫기">${I.close}</button><h1 class="ttl">${editing ? 'EDIT TRIP' : 'NEW TRIP'}</h1></div>
  <div class="form">
    <section><span class="lab">TYPE</span>
      <div class="seg"><button data-kind="domestic" aria-pressed="${F.kind === 'domestic'}">국내</button><button data-kind="abroad" aria-pressed="${F.kind === 'abroad'}">해외</button></div>
    </section>
    <section><span class="lab">DESTINATION</span>
      <input class="field" id="f-place" placeholder="${F.kind === 'domestic' ? '경주, 강릉 · 속초' : '삿포로 · 오타루'}" value="${esc(F.place)}" autocomplete="off">
      <div class="sugg" id="f-sugg"></div>
      <div class="row2">
        ${F.kind === 'abroad' ? `<select class="field" id="f-country" aria-label="나라">${COUNTRIES.filter((c) => c[0] !== 'KR').map((c) => `<option value="${c[0]}"${c[0] === F.country ? ' selected' : ''}>${c[1]}</option>`).join('')}</select>` : ''}
        <input class="field mono" id="f-code" placeholder="CODE" maxlength="4" value="${esc(F.code)}" aria-label="도시 약자" style="text-transform: uppercase${F.kind === 'abroad' ? '' : '; grid-column: 1 / -1'}">
      </div>
    </section>
    <section><span class="lab">DATES</span>
      <div class="dates">
        <label><span class="lab" style="font-size: 11px">DEPART</span><input type="date" id="f-from" value="${esc(F.from)}"></label>
        <label><span class="lab" style="font-size: 11px">RETURN</span><input type="date" id="f-to" value="${esc(F.to)}"></label>
      </div>
      <span class="stay-out" id="f-stay"></span>
    </section>
  </div>
  <div class="form-foot"><button class="btn-main" id="f-save" data-act="save-trip">${editing ? 'SAVE' : 'ISSUE PASS'}</button></div>`;
}

function bindTripForm() {
  const place = document.getElementById('f-place');
  const sugg = document.getElementById('f-sugg');
  const code = document.getElementById('f-code');
  const country = document.getElementById('f-country');
  const from = document.getElementById('f-from');
  const to = document.getElementById('f-to');
  const stay = document.getElementById('f-stay');
  const save = document.getElementById('f-save');

  const check = () => {
    const ok = F.place.trim() && F.from && F.to && F.to >= F.from;
    save.disabled = !ok;
    stay.textContent = F.from && F.to && F.to >= F.from ? stayText(F.from, F.to) : '';
  };
  const showSugg = () => {
    const q = F.place.trim();
    const list = q
      ? CITIES.filter((c) => (F.kind === 'domestic' ? c[1] === 'KR' : c[1] !== 'KR') && c[0].includes(q) && c[0] !== q).slice(0, 5)
      : [];
    sugg.innerHTML = list
      .map((c) => `<button type="button" data-city="${esc(c[0])}" data-cc="${c[1]}" data-code="${c[2]}">${flag(c[1], 24, 16)}<span>${esc(c[0])}</span><span class="mono navy" style="flex: none; font-size: 13px">${c[2]}</span></button>`)
      .join('');
  };
  place.addEventListener('input', () => { F.place = place.value; showSugg(); check(); });
  sugg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-city]');
    if (!b) return;
    F.place = b.dataset.city; F.code = b.dataset.code;
    if (F.kind === 'abroad') F.country = b.dataset.cc;
    render();
  });
  code.addEventListener('input', () => { F.code = code.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  country?.addEventListener('change', () => { F.country = country.value; });
  from.addEventListener('change', () => { F.from = from.value; if (!F.to || F.to < F.from) { F.to = F.from; to.value = F.from; } check(); });
  to.addEventListener('change', () => { F.to = to.value; check(); });
  $app.querySelectorAll('[data-kind]').forEach((b) =>
    b.addEventListener('click', () => {
      if (F.kind === b.dataset.kind) return;
      F.kind = b.dataset.kind;
      F.country = F.kind === 'domestic' ? 'KR' : 'JP';
      F.place = ''; F.code = '';
      render();
    })
  );
  showSugg();
  check();
}

async function saveTrip() {
  const t = {
    id: F.id || newId(),
    kind: F.kind,
    country: F.kind === 'domestic' ? 'KR' : F.country,
    place: F.place.trim(),
    code: (F.code || '').toUpperCase(),
    from: F.from,
    to: F.to,
    createdAt: F.createdAt || Date.now(),
    ...(F.groups ? { groups: F.groups } : {}),
  };
  const wasEditing = Boolean(F.id);
  F = null;
  S.view = wasEditing ? { ...S.view, name: 'trip', tripId: t.id } : { name: 'list' };
  render();
  try {
    await api.saveTrip(t);
    if (!wasEditing) await prep.seed(t); // 새 여행에는 기본 목록을 넣어요
  } catch (e) { alert('저장하지 못했어요. 인터넷 연결을 확인해 주세요.'); console.error(e); }
}

// ----- 여행 상세 -----
const TABS = [['prep', '준비'], ['plan', '일정'], ['budget', '예산'], ['record', '기록']];
const SUBS = {
  prep: [['check', '사전 체크'], ['pack', '짐 싸기'], ['shop', '쇼핑 목록'], ['wish', '위시']],
  plan: [['detail', '상세 일정'], ['coordi', '코디']],
  budget: [['pre', '사전 예산'], ['ledger', '가계부']],
  record: [['gallery', '갤러리'], ['diary', '일기']],
};

const currentTrip = () => S.trips.find((t) => t.id === S.view.tripId);

function tripView() {
  const t = currentTrip();
  if (!t) return `<div class="soon">여행을 불러오는 중…</div>`;
  const v = S.view;
  const body =
    v.tab === 'plan' && v.sub === 'detail' ? timelineView(t)
    : v.tab === 'prep' ? prep.view(t, v.sub)
    : `<div class="soon">다음 단계에서 만들어요.</div>`;
  return `<div class="trip-head">
      <button class="icon-btn" data-act="go-list" aria-label="목록으로">${I.back}</button>
      ${flag(t.country)}
      <div class="meta"><h1>${esc(t.place)}</h1><span class="mono navy" style="font-size: 13px; font-weight: 500">${md(t.from)}–${md(t.to)} · ${stayText(t.from, t.to)}</span></div>
      <span class="dday">${ddayText(t)}</span>
      <button class="icon-btn" data-act="trip-menu" aria-label="여행 메뉴">${I.more}</button>
    </div>
    <nav class="tabs">${TABS.map(([k, n]) => `<button data-act="tab" data-tab="${k}"${v.tab === k ? ' aria-current="page"' : ''}>${n}</button>`).join('')}</nav>
    <div class="subtabs">${SUBS[v.tab].map(([k, n]) => `<button data-act="sub" data-sub="${k}"${v.sub === k ? ' aria-current="page"' : ''}>${n}</button>`).join('')}</div>
    ${body}`;
}

function timelineView(t) {
  const dates = tripDates(t);
  if (!dates.includes(S.view.day)) S.view.day = dates.includes(iso(today())) ? iso(today()) : dates[0];
  const day = S.view.day;
  const plans = S.plans.filter((p) => p.date === day).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  return `<div class="days">${dates
    .map((d) => `<button data-act="day" data-day="${d}" aria-pressed="${d === day}" aria-label="${md(d)}"><span class="m">${MON[parseD(d).getMonth()]}</span><span class="d">${pad(parseD(d).getDate())}</span></button>`)
    .join('')}</div>
  <div class="timeline">
    ${plans.map((p) => planView(t, p)).join('')}
    <button class="round-add" data-act="add-plan" aria-label="일정 추가">${I.plus}</button>
  </div>`;
}

function planView(t, p) {
  const open = S.open.has(p.id);
  const route = [p.from && p.to ? `${p.from} → ${p.to}` : p.from || p.to || '', p.stops ? `${p.stops}정거장` : ''].filter(Boolean).join(' · ');
  return `<div class="plan">
    <span class="time">${esc(p.time || '')}</span>
    <span class="dot"><span></span></span>
    <div class="body">
      <button class="plan-btn" data-act="toggle-plan" data-id="${esc(p.id)}" aria-expanded="${open}">
        <span style="flex: 1; min-width: 0"><span class="t">${esc(p.title)}</span>${p.place ? `<span class="p">${esc(p.place)}</span>` : ''}</span>
        ${p.resv === 'need' ? '<span class="badge">예약 필요</span>' : p.resv === 'done' ? '<span class="badge done">예약 완료</span>' : ''}
      </button>
      ${open ? `<div class="panel">
        ${I.train}<span>${p.line ? `<b style="font-weight: 600">${esc(p.line)}</b> ` : ''}${esc(route) || '—'}</span>
        <span class="yen" aria-label="예상 예산">${esc(countryOf(t.country)[2])}</span><span class="mono">${money(t.country, p.budget).replace(/^\S+ /, '') }</span>
        ${I.phone}<span>${esc(p.contact) || '—'}</span>
        ${I.memo}<span style="white-space: pre-line">${esc(p.note) || '—'}</span>
        ${I.ticket}<span class="resv">
          <button data-act="resv" data-id="${esc(p.id)}" data-v="need" aria-pressed="${p.resv === 'need'}"><i></i>예약 필요</button>
          <button data-act="resv" data-id="${esc(p.id)}" data-v="done" aria-pressed="${p.resv === 'done'}"><i></i>예약 완료</button>
        </span>
        <div class="panel-actions"><button data-act="edit-plan" data-id="${esc(p.id)}">수정</button><button data-act="del-plan" data-id="${esc(p.id)}">삭제</button></div>
      </div>` : ''}
    </div>
  </div>`;
}

// ----- 아래에서 올라오는 칸 (일정 입력, 여행 메뉴) -----
function sheetView() {
  const sh = S.sheet;
  if (!sh) return '';
  if (sh.kind.startsWith('prep')) return prep.sheet(sh);
  if (sh.kind === 'trip-menu') {
    return `<div class="sheet-bg" data-act="close-sheet"><div class="sheet sheet-list" role="dialog" aria-label="여행 메뉴">
      <button data-act="edit-trip">여행 고치기</button>
      <button data-act="del-trip">여행 지우기</button>
      <button data-act="close-sheet" style="border-bottom: none; color: #6B6B6B">닫기</button>
    </div></div>`;
  }
  const p = sh.plan;
  const f = (id, label, val, extra = '') => `<label><span class="lab">${label}</span><input class="field" id="${id}" value="${esc(val ?? '')}" ${extra}></label>`;
  return `<div class="sheet-bg" data-act="close-sheet"><form class="sheet" id="plan-form" role="dialog" aria-label="일정">
    <h2>${p.id ? '일정 고치기' : '일정 추가'} <span class="mono navy" style="font-size: 13px; font-weight: 500; margin-left: 6px">${md(p.date)}</span></h2>
    <div class="row2">${f('p-time', 'TIME', p.time, 'type="time"')}${f('p-budget', 'BUDGET', p.budget, 'type="number" inputmode="numeric" min="0"')}</div>
    ${f('p-title', '할 일', p.title, 'required')}
    ${f('p-place', '장소', p.place)}
    ${f('p-line', '이동수단', p.line, 'placeholder="도자이선, 도보, 버스"')}
    <div class="row2">${f('p-from', '탈 역', p.from)}${f('p-to', '내릴 역', p.to)}</div>
    ${f('p-stops', '정거장 수', p.stops, 'type="number" inputmode="numeric" min="0"')}
    ${f('p-contact', '비상 연락처', p.contact, 'type="tel"')}
    <label><span class="lab">비고</span><textarea class="field" id="p-note">${esc(p.note ?? '')}</textarea></label>
    <div class="acts"><button type="button" data-act="close-sheet">취소</button><button class="btn-main" type="submit">SAVE</button></div>
  </form></div>`;
}

function bindPlanForm() {
  const form = document.getElementById('plan-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (id) => document.getElementById(id).value.trim();
    const t = currentTrip();
    const p = {
      ...S.sheet.plan,
      id: S.sheet.plan.id || newId(),
      time: val('p-time'),
      title: val('p-title'),
      place: val('p-place'),
      line: val('p-line'),
      from: val('p-from'),
      to: val('p-to'),
      stops: val('p-stops') ? Number(val('p-stops')) : '',
      budget: val('p-budget') ? Number(val('p-budget')) : '',
      contact: val('p-contact'),
      note: val('p-note'),
      resv: S.sheet.plan.resv || 'none',
    };
    if (!p.title) return;
    S.sheet = null;
    S.open.add(p.id);
    render();
    try { await api.savePlan(t.id, p); } catch (err) { alert('저장하지 못했어요.'); console.error(err); }
  });
  setTimeout(() => document.getElementById(S.sheet?.plan.id ? 'p-time' : 'p-title')?.focus(), 50);
}

// ===== 누르기 =====
$app.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  // 칸 바깥(어두운 곳)을 눌렀을 때만 닫고, 칸 안을 누른 건 무시해요
  if (el.dataset.act === 'close-sheet' && el.classList.contains('sheet-bg') && e.target !== el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  const t = currentTrip();
  if (act.startsWith('prep-')) { prep.click(act, el, t); return; }

  switch (act) {
    case 'login':
      login().catch((err) => { console.error(err); alert('로그인하지 못했어요.'); });
      break;
    case 'logout':
      if (confirm('로그아웃할까요?')) { S.menu = false; logout(); }
      break;
    case 'menu':
      S.menu = !S.menu; render(); break;
    case 'soon':
      S.menu = false; S.view = { name: 'soon', what: el.dataset.what }; render(); break;
    case 'go-list':
      S.view = { name: 'list' }; S.menu = false; F = null; render(); break;
    case 'new-trip':
      S.menu = false;
      F = { kind: 'abroad', country: 'JP', place: '', code: '', from: '', to: '' };
      S.view = { name: 'new' }; render(); break;
    case 'open-trip':
      openTrip(id); break;
    case 'back-trip':
      F = null; S.view = { ...S.view, name: 'trip' }; render(); break;
    case 'save-trip':
      saveTrip(); break;
    case 'tab':
      S.view = { ...S.view, tab: el.dataset.tab, sub: SUBS[el.dataset.tab][0][0] }; render(); break;
    case 'sub':
      S.view = { ...S.view, sub: el.dataset.sub }; render(); break;
    case 'day':
      S.view = { ...S.view, day: el.dataset.day }; render(); break;
    case 'toggle-plan':
      S.open.has(id) ? S.open.delete(id) : S.open.add(id); render(); break;
    case 'resv': {
      const p = S.plans.find((x) => x.id === id);
      const v = p.resv === el.dataset.v ? 'none' : el.dataset.v;
      p.resv = v; render();
      api.updatePlan(t.id, id, { resv: v }).catch(console.error);
      break;
    }
    case 'add-plan':
      S.sheet = { kind: 'plan', plan: { date: S.view.day } }; render(); break;
    case 'edit-plan':
      S.sheet = { kind: 'plan', plan: { ...S.plans.find((x) => x.id === id) } }; render(); break;
    case 'del-plan': {
      const p = S.plans.find((x) => x.id === id);
      if (!confirm(`'${p.title}' 일정을 지울까요?`)) break;
      S.plans = S.plans.filter((x) => x.id !== id); render();
      api.deletePlan(t.id, id).catch(console.error);
      break;
    }
    case 'trip-menu':
      S.sheet = { kind: 'trip-menu' }; render(); break;
    case 'close-sheet':
      S.sheet = null; render(); break;
    case 'edit-trip':
      S.sheet = null;
      F = { ...t };
      S.view = { ...S.view, name: 'new' }; render(); break;
    case 'del-trip':
      if (!confirm(`'${t.place}' 여행과 그 안의 일정을 모두 지울까요? 되돌릴 수 없어요.`)) break;
      S.sheet = null; S.view = { name: 'list' }; render();
      api.deleteTrip(t.id).catch((err) => { console.error(err); alert('지우지 못했어요.'); });
      break;
  }
});

function openTrip(id) {
  S.view = { name: 'trip', tripId: id, tab: 'plan', sub: 'detail', day: null };
  S.open = new Set();
  if (S.plansFor !== id) {
    S.stopPlans?.();
    S.plans = [];
    S.plansFor = id;
    S.stopPlans = api.watchPlans(id, (plans) => { S.plans = plans; if (S.view.name === 'trip' && !S.sheet) render(); }, console.error);
    S.stopItems?.();
    S.items = [];
    S.stopItems = api.watchItems(id, (items) => {
      S.items = items;
      // 1단계 때 만든 여행처럼 기본 목록이 아직 없으면 한 번 넣어요
      const trip = S.trips.find((x) => x.id === id);
      if (trip && !trip.groups && !items.length) prep.seed(trip).catch(console.error);
      if (S.view.name === 'trip' && !S.sheet) render();
    }, console.error);
  }
  render();
}

prep.init({ S, api, render, esc, newId, I, currentTrip });

// ===== 시작 =====
if (DEMO) {
  const add = (n) => { const d = today(); d.setDate(d.getDate() + n); return iso(d); };
  S.user = { uid: 'demo' };
  S.trips = [
    { id: 'spk', kind: 'abroad', country: 'JP', place: '삿포로 · 오타루', code: 'SPK', from: add(48), to: add(52), createdAt: 1 },
    { id: 'gj', kind: 'domestic', country: 'KR', place: '경주', code: 'GJU', from: add(114), to: add(115), createdAt: 2 },
    { id: 'kz', kind: 'abroad', country: 'JP', place: '가나자와', code: 'KMQ', from: '2026-10-08', to: '2026-10-11', createdAt: 3 },
    { id: 'tp', kind: 'abroad', country: 'TW', place: '타이베이', code: 'TPE', from: '2026-06-12', to: '2026-06-15', createdAt: 4 },
  ];
  demoPlans.spk = [
    { id: 'a', date: add(48), time: '14:00', title: '숙소 체크인', place: '스스키노', line: '난보쿠선', from: '삿포로', to: '스스키노', stops: 2, budget: '', contact: '', note: '', resv: 'done' },
    { id: 'b', date: add(48), time: '16:00', title: '미술관 관람', place: '홋카이도립 근대미술관', line: '도자이선', from: '오도리', to: '니시주핫초메', stops: 2, budget: 1500, contact: '', note: '월요일 휴관', resv: 'need' },
  ];
  render();
} else watchAuth((user) => {
  S.stopTrips?.();
  S.stopItems?.();
  S.stopPlans?.();
  S.plansFor = null;
  S.user = user;
  if (user) {
    useAccount(user.uid);
    S.stopTrips = watchTrips((trips) => {
      S.trips = trips;
      if (S.view.name !== 'new' && !S.sheet) render();
    }, (err) => console.error(err));
  } else {
    S.trips = []; S.plans = []; S.view = { name: 'list' };
  }
  render();
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js');
}
