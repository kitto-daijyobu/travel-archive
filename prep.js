// ===== 준비 탭: 사전 체크 · 짐 싸기 · 쇼핑 목록 · 위시 =====
// 항목은 묶음(RESERVATION, DOCUMENTS 같은 이름)으로 나눠요. 묶음 순서는 여행 문서의 groups에 저장해요.
// 개수·진행 숫자는 보여 주지 않아요.
import { DEFAULTS } from './defaults.js';

let C; // app.js에서 받은 도구들 (S, api, render, esc, newId, I, currentTrip)
export function init(ctx) {
  C = ctx;
}

const LISTS = ['check', 'pack', 'shop', 'wish'];
const CHECK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="square" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
const LINK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';

// ----- 기본 목록 넣기 -----
const seeding = new Set();
export async function seed(trip) {
  if (seeding.has(trip.id)) return;
  seeding.add(trip.id);
  const base = DEFAULTS[trip.kind] || DEFAULTS.abroad;
  const groups = {};
  const items = [];
  let order = 0;
  for (const list of LISTS) {
    groups[list] = Object.keys(base[list]);
    for (const [group, texts] of Object.entries(base[list])) {
      for (const text of texts) {
        items.push({ id: C.newId(), list, group, text, done: false, order: order++, detail: '', link: '', need: false });
      }
    }
  }
  await C.api.seedPrep(trip.id, groups, items);
}

// ----- 화면 -----
export function view(t, list) {
  const { S, esc } = C;
  const groups = t.groups?.[list] || [];
  const items = S.items.filter((i) => i.list === list);
  return `<div class="prep">
    ${groups.map((g) => groupView(g, items.filter((i) => i.group === g).sort((a, b) => a.order - b.order), list)).join('')}
    <button class="new-group" data-act="prep-new-group">${C.I.plus}NEW GROUP</button>
  </div>`;

  function groupView(g, rows) {
    const adding = S.adding && S.adding.list === list && S.adding.group === g;
    return `<section class="grp">
      <div class="grp-head">
        <button class="grp-name" data-act="prep-group-menu" data-g="${esc(g)}">${esc(g)}</button>
        <button class="addb" data-act="prep-add" data-g="${esc(g)}" aria-label="${esc(g)}에 추가">${C.I.plus}</button>
      </div>
      ${rows.map(row).join('')}
      ${adding ? `<div class="item"><span class="box-btn"><span class="box"></span></span><input class="add-input" id="prep-add" enterkeyhint="next" autocomplete="off" aria-label="새 항목"></div>` : ''}
    </section>`;
  }

  function row(it) {
    return `<div class="sw${S.swiped === it.id ? ' open' : ''}">
      <button class="sw-del" data-act="prep-del" data-id="${esc(it.id)}" tabindex="${S.swiped === it.id ? 0 : -1}">삭제</button>
      <div class="item sw-row" data-id="${esc(it.id)}">
        <button class="box-btn" data-act="prep-toggle" data-id="${esc(it.id)}" aria-pressed="${Boolean(it.done)}" aria-label="${esc(it.text)} 체크"><span class="box${it.done ? ' on' : ''}">${it.done ? CHECK : ''}</span></button>
        <button class="item-text" data-act="prep-edit" data-id="${esc(it.id)}">
          <span class="${it.done ? 'done' : ''}">${esc(it.text)}</span>
          ${it.need ? '<span class="badge">확인 필요</span>' : ''}
          ${it.detail ? `<span class="detail">${esc(it.detail)}</span>` : ''}
        </button>
        ${it.link ? `<a class="addb" href="${esc(it.link)}" target="_blank" rel="noopener" aria-label="링크 열기">${LINK}</a>` : ''}
      </div>
    </div>`;
  }
}

// ----- 아래에서 올라오는 칸 -----
export function sheet(sh) {
  const { esc } = C;
  if (sh.kind === 'prep-group-menu') {
    return `<div class="sheet-bg" data-act="close-sheet"><div class="sheet sheet-list" role="dialog" aria-label="묶음 메뉴">
      <h2 class="ttl" style="font-size: 16px; padding: 0 4px">${esc(sh.group)}</h2>
      <button data-act="prep-rename">이름 바꾸기</button>
      <button data-act="prep-del-group">묶음 지우기</button>
      <button data-act="close-sheet" style="border-bottom: none; color: #6B6B6B">닫기</button>
    </div></div>`;
  }
  if (sh.kind === 'prep-group') {
    return `<div class="sheet-bg" data-act="close-sheet"><form class="sheet" id="prep-form" role="dialog" aria-label="묶음 이름">
      <h2>${sh.group ? '묶음 이름 바꾸기' : '새 묶음'}</h2>
      <input class="field" id="g-name" value="${esc(sh.group || '')}" placeholder="SNACKS" autocomplete="off" style="text-transform: uppercase">
      <div class="acts"><button type="button" data-act="close-sheet">취소</button><button class="btn-main" type="submit">SAVE</button></div>
    </form></div>`;
  }
  // 항목 고치기
  const it = sh.item;
  const list = it.list;
  return `<div class="sheet-bg" data-act="close-sheet"><form class="sheet" id="prep-form" role="dialog" aria-label="항목 고치기">
    <label><span class="lab">ITEM</span><input class="field" id="i-text" value="${esc(it.text)}" required autocomplete="off"></label>
    <label><span class="lab">${list === 'check' ? 'DETAIL' : 'MEMO'}</span><input class="field" id="i-detail" value="${esc(it.detail)}" placeholder="${list === 'check' ? 'KE765 · FEB03 09:10' : ''}" autocomplete="off"></label>
    ${list === 'shop' || list === 'wish' ? `<label><span class="lab">LINK</span><input class="field" id="i-link" type="url" value="${esc(it.link)}" placeholder="https://" autocomplete="off"></label>` : ''}
    ${list === 'wish' ? `<div class="resv" style="padding: 4px 0"><button type="button" id="i-need" aria-pressed="${Boolean(it.need)}"><i></i>확인 필요</button></div>` : ''}
    <div class="acts"><button type="button" data-act="prep-del" data-id="${esc(it.id)}">지우기</button><button class="btn-main" type="submit">SAVE</button></div>
  </form></div>`;
}

// ----- 그린 뒤에 할 일: 입력칸 연결, 옆으로 밀기 -----
let justSwiped = false;
export function afterRender() {
  const { S, api } = C;
  const t = C.currentTrip();

  const input = document.getElementById('prep-add');
  if (input) {
    input.value = S.addDraft || '';
    input.focus();
    input.addEventListener('input', () => { S.addDraft = input.value; });
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return; // 한글 조합 중에는 기다려요
      if (e.key === 'Enter') {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) { S.adding = null; C.render(); return; }
        const item = { id: C.newId(), list: S.adding.list, group: S.adding.group, text, done: false, order: Date.now(), detail: '', link: '', need: false };
        S.items = [...S.items, item];
        S.addDraft = '';
        C.render();
        api.saveItem(t.id, item).catch(console.error);
      } else if (e.key === 'Escape') {
        S.adding = null; S.addDraft = ''; C.render();
      }
    });
    input.addEventListener('blur', () => {
      const cur = S.adding; // 다른 묶음의 +를 눌러 옮겨 간 경우엔 건드리지 않아요
      setTimeout(() => {
        if (document.activeElement?.id === 'prep-add' || S.adding !== cur) return;
        const text = (S.addDraft || '').trim();
        if (text) {
          const item = { id: C.newId(), list: S.adding.list, group: S.adding.group, text, done: false, order: Date.now(), detail: '', link: '', need: false };
          S.items = [...S.items, item];
          api.saveItem(t.id, item).catch(console.error);
        }
        S.adding = null; S.addDraft = ''; C.render();
      }, 150);
    });
  }

  // 옆으로 밀면 '삭제'가 나와요
  document.querySelectorAll('.sw-row').forEach((rowEl) => {
    let x0 = null, y0 = 0, dx = 0, moving = false;
    rowEl.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; dx = 0; moving = false; });
    rowEl.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (!moving && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y0)) moving = true;
      if (moving) {
        const base = S.swiped === rowEl.dataset.id ? -80 : 0;
        rowEl.style.transition = 'none';
        rowEl.style.transform = `translateX(${Math.max(-100, Math.min(0, base + dx))}px)`;
      }
    });
    const end = () => {
      if (x0 === null) return;
      x0 = null;
      if (!moving) return;
      justSwiped = true;
      setTimeout(() => { justSwiped = false; }, 50);
      const base = S.swiped === rowEl.dataset.id ? -80 : 0;
      S.swiped = base + dx < -40 ? rowEl.dataset.id : null;
      C.render();
    };
    rowEl.addEventListener('pointerup', end);
    rowEl.addEventListener('pointercancel', end);
  });

  // 항목 · 묶음 입력칸
  const form = document.getElementById('prep-form');
  if (form) {
    const need = document.getElementById('i-need');
    need?.addEventListener('click', () => need.setAttribute('aria-pressed', need.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (S.sheet.kind === 'prep-group') saveGroup(t, document.getElementById('g-name').value);
      else saveItem(t, need);
    });
    setTimeout(() => form.querySelector('input')?.focus(), 50);
  }
}

function saveItem(t, need) {
  const { S, api } = C;
  const val = (id) => document.getElementById(id)?.value.trim() ?? '';
  const it = S.sheet.item;
  const fields = { text: val('i-text') || it.text, detail: val('i-detail'), link: val('i-link'), need: need ? need.getAttribute('aria-pressed') === 'true' : false };
  S.items = S.items.map((x) => (x.id === it.id ? { ...x, ...fields } : x));
  S.sheet = null;
  C.render();
  api.updateItem(t.id, it.id, fields).catch(console.error);
}

function saveGroup(t, raw) {
  const { S, api } = C;
  const name = raw.trim().toUpperCase();
  const list = S.view.sub;
  const groups = { ...t.groups, [list]: [...(t.groups?.[list] || [])] };
  const old = S.sheet.group;
  if (!name || name === old) { S.sheet = null; C.render(); return; }
  if (groups[list].includes(name)) { alert('같은 이름의 묶음이 이미 있어요.'); return; }
  if (old) {
    groups[list] = groups[list].map((g) => (g === old ? name : g));
    S.items.filter((i) => i.list === list && i.group === old).forEach((i) => {
      i.group = name;
      api.updateItem(t.id, i.id, { group: name }).catch(console.error);
    });
  } else {
    groups[list].push(name);
  }
  S.sheet = null;
  t.groups = groups;
  C.render();
  api.updateTrip(t.id, { groups }).catch(console.error);
}

// ----- 누르기 -----
export function click(act, el, t) {
  const { S, api } = C;
  if (justSwiped) return;
  const id = el.dataset.id;
  const list = S.view.sub;
  // 밀어 둔 항목이 있으면 먼저 닫아요 ('삭제'를 누른 게 아니면)
  if (S.swiped && act !== 'prep-del') { S.swiped = null; C.render(); return; }

  switch (act) {
    case 'prep-add':
      S.adding = { list, group: el.dataset.g }; S.addDraft = ''; C.render(); break;
    case 'prep-toggle': {
      const it = S.items.find((x) => x.id === id);
      it.done = !it.done; C.render();
      api.updateItem(t.id, id, { done: it.done }).catch(console.error);
      break;
    }
    case 'prep-edit':
      S.sheet = { kind: 'prep-item', item: { ...S.items.find((x) => x.id === id) } }; C.render(); break;
    case 'prep-del':
      S.items = S.items.filter((x) => x.id !== id);
      S.swiped = null; S.sheet = null; C.render();
      api.deleteItem(t.id, id).catch(console.error);
      break;
    case 'prep-new-group':
      S.sheet = { kind: 'prep-group', group: null }; C.render(); break;
    case 'prep-group-menu':
      S.sheet = { kind: 'prep-group-menu', group: el.dataset.g }; C.render(); break;
    case 'prep-rename':
      S.sheet = { kind: 'prep-group', group: S.sheet.group }; C.render(); break;
    case 'prep-del-group': {
      const g = S.sheet.group;
      const ids = S.items.filter((i) => i.list === list && i.group === g).map((i) => i.id);
      if (ids.length && !confirm(`'${g}' 묶음과 그 안의 항목을 모두 지울까요?`)) return;
      const groups = { ...t.groups, [list]: (t.groups?.[list] || []).filter((x) => x !== g) };
      t.groups = groups;
      S.items = S.items.filter((i) => !ids.includes(i.id));
      S.sheet = null; C.render();
      api.updateTrip(t.id, { groups }).catch(console.error);
      if (ids.length) api.deleteItems(t.id, ids).catch(console.error);
      break;
    }
  }
}
