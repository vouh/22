/* 22 — the year of the first million.
   Two backends behind one interface:
   - Local (default): any email signs in; data is stored by serve.js in data/users/.
   - Firebase: used automatically once firebase-config.js is filled in
     (Auth for sign-in, Firestore collection "year22" for data).
   A localStorage copy is kept either way for instant loads. */

import {
  configured, auth, db, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  sendPasswordResetEmail, doc, getDoc, setDoc, serverTimestamp
} from './firebase.js';

const SESSION_KEY = '22.session';

async function api(path, opts = {}) {
  const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  const res = await fetch('/api' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(s ? { Authorization: 'Bearer ' + s.token } : {}) }
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.error || res.statusText), { code: body?.code || `local/http-${res.status}`, status: res.status });
  return body;
}

const firebaseBackend = {
  label: 'cloud',
  watch: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
  signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
  signUp: (email, password) => createUserWithEmailAndPassword(auth, email, password),
  signOut: () => signOut(auth),
  resetPassword: (email) => sendPasswordResetEmail(auth, email),
  async load(u) {
    const snap = await getDoc(doc(db, 'year22', u.uid));
    return snap.exists() ? JSON.parse(snap.data().state) : null;
  },
  save: (u, state) => setDoc(doc(db, 'year22', u.uid), { state: JSON.stringify(state), email: u.email, updatedAt: serverTimestamp() })
};

// Stable id for an email (FNV-1a, two passes) — used when there's no server to hand one out.
function emailId(email) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (const ch of email) { a = Math.imul(a ^ ch.charCodeAt(0), 16777619); b = Math.imul(b ^ ch.charCodeAt(0), 2246822519); }
  return 'b' + (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
const session = () => JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
// No 22 server behind this page (e.g. opened with Live Server or as a file) → keep data in this browser only.
const noServer = (err) => !err.status || [404, 405, 501].includes(err.status);

let localListener = () => {};
const localBackend = {
  get label() { return session()?.browserOnly ? 'this device' : 'server'; },
  watch(cb) {
    localListener = cb;
    const s = session();
    cb(s ? { uid: s.uid, email: s.email } : null);
  },
  async signIn(email, password) {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw Object.assign(new Error('email'), { code: 'local/invalid-email' });
    let s;
    try {
      s = await api('/login', { method: 'POST', body: JSON.stringify({ email: clean, password }) });
    } catch (err) {
      if (!noServer(err)) throw err;
      s = { uid: emailId(clean), email: clean, token: null, browserOnly: true };
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    localListener({ uid: s.uid, email: s.email });
  },
  signUp(email, password) { return this.signIn(email, password); },
  async signOut() {
    if (!session()?.browserOnly) await api('/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem(SESSION_KEY);
    localListener(null);
  },
  async resetPassword() { throw Object.assign(new Error('local'), { code: 'local/no-reset' }); },
  async load() {
    if (session()?.browserOnly) return null; // loadUserData falls back to this browser's copy
    try { return (await api('/data')).state; } catch (err) { if (err.status === 404) return null; throw err; }
  },
  async save(u, state) {
    if (session()?.browserOnly) return; // already written to localStorage by save()
    await api('/data', { method: 'PUT', body: JSON.stringify({ state }) });
  }
};

const backend = configured ? firebaseBackend : localBackend;

const KEY = '22.v1';
const DAY = 864e5;
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const QUOTES = [
  'A million is just 1,000 × 1,000. Win today\'s thousand.',
  'Discipline is choosing what you want most over what you want now.',
  'Small daily wins compound into a big year.',
  'You don\'t need more time. You need more focus.',
  'Sell before you\'re ready. Improve as you go.',
  'Your income grows to the size of the problems you solve.',
  'Consistency beats intensity.',
  'Make the plan. Work the plan. Adjust the plan.',
  'Spend less than you earn. Invest the difference. Repeat.',
  'Twenty-two is the year. Today is the day.'
];

// ---------- helpers ----------
const $ = (s) => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const keyOf = (d = new Date()) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
const today = () => keyOf();
const fromKey = (k) => new Date(k + 'T00:00');
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const dow = (k) => fromKey(k).getDay();
const fmtDate = (k) => fromKey(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const nowHM = () => new Date().toTimeString().slice(0, 5);
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (S.profile.currency || '$') + Math.round(n).toLocaleString();
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);

// ---------- state ----------
const DEFAULT = {
  profile: { name: '', birthday: '2026-12-13', currency: '$', target: 1000000 },
  goals: [], habits: [], reminders: [], money: [], fired: {}
};

function seed() {
  const g = uid();
  return {
    ...structuredClone(DEFAULT),
    goals: [{
      id: g, title: 'Make my first million', category: 'Money', why: 'Freedom for me and my family.',
      target: 1000000, current: 0, unit: '$', deadline: '2027-12-13', createdAt: today(),
      steps: [
        'Write down exactly how the million will be made (which business / income streams)',
        'Track every coin in and out for 30 days',
        'Pick ONE main income stream and go all in',
        'Hit my first 1,000 month',
        'Hit my first 10,000 month',
        'Build a second income stream',
        'Invest at least 20% of everything I earn'
      ].map((text) => ({ id: uid(), text, done: false }))
    }],
    habits: [
      { id: uid(), title: 'Review my goals (5 min)', goalId: g, days: [0, 1, 2, 3, 4, 5, 6], time: '07:00', remind: true, treat: 'My favourite coffee', every: 7, claimed: 0, log: {} },
      { id: uid(), title: '1 focused hour on my money project', goalId: g, days: [1, 2, 3, 4, 5, 6], time: '09:00', remind: true, treat: 'Movie night', every: 7, claimed: 0, log: {} },
      { id: uid(), title: 'Track today\'s money', goalId: g, days: [0, 1, 2, 3, 4, 5, 6], time: '21:00', remind: true, treat: 'A guilt-free day off', every: 14, claimed: 0, log: {} }
    ]
  };
}

const normalize = (d) => ({ ...structuredClone(DEFAULT), ...d, profile: { ...DEFAULT.profile, ...d.profile } });
const readLocal = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

let user = null;
let S = null;
let saveTimer = null;

function setSync(text) { document.querySelectorAll('.sync').forEach((el) => { el.textContent = text; }); }

function save() {
  if (!user || !S) return;
  localStorage.setItem(`${KEY}.${user.uid}`, JSON.stringify(S));
  setSync(navigator.onLine ? 'Saving…' : 'Offline · will sync');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await backend.save(user, S);
      setSync(`✓ Saved to ${backend.label}`);
    } catch (err) {
      console.error('[22] save failed', err);
      if (err.status === 401) return backend.signOut();
      setSync('⚠ Save failed · kept on this device');
    }
  }, 600);
}

async function loadUserData(u) {
  const local = readLocal(`${KEY}.${u.uid}`);
  try {
    const remote = await backend.load(u);
    if (remote) return { data: normalize(remote), fresh: false };
  } catch (err) {
    console.error('[22] load failed', err);
    if (local) { toast(`Couldn't reach the ${backend.label}. Showing data saved on this device.`); return { data: normalize(local), fresh: false }; }
    toast(`Couldn't reach the ${backend.label}. Your changes stay on this device for now.`);
  }
  // First sign-in: reuse this device's data from before login existed, otherwise start fresh.
  const legacy = local || readLocal(KEY);
  return { data: legacy ? normalize(legacy) : seed(), fresh: true };
}

let view = 'today';
const openGoals = new Set();
let currentDay = today();

// ---------- derived ----------
function yearInfo() {
  const start = fromKey(S.profile.birthday);
  const end = new Date(start); end.setFullYear(start.getFullYear() + 1);
  const now = new Date();
  const total = Math.round((end - start) / DAY);
  const day = Math.min(total, Math.max(1, Math.floor((now - start) / DAY) + 1));
  const left = Math.max(0, Math.ceil((end - now) / DAY));
  return { day, total, left, pct: pct(now - start, end - start), end };
}

const netWorth = () => S.money.reduce((t, m) => t + (m.type === 'out' ? -m.amount : m.amount), 0);
const scheduled = (h, k) => h.days.includes(dow(k));

function streak(h) {
  let k = today(), s = 0;
  if (!h.log[k]) k = addDays(k, -1);
  for (let i = 0; i < 1000; i++) {
    if (scheduled(h, k)) { if (h.log[k]) s++; else break; }
    k = addDays(k, -1);
  }
  return s;
}

function treatInfo(h) {
  const done = Object.keys(h.log).length;
  const every = Math.max(1, +h.every || 7);
  const earned = Math.floor(done / every);
  return { done, every, available: Math.max(0, earned - (h.claimed || 0)), toNext: every - (done % every) };
}

function goalProgress(g) {
  if (+g.target > 0) return pct(+g.current || 0, +g.target);
  return pct(g.steps.filter((s) => s.done).length, g.steps.length);
}

// ---------- UI primitives ----------
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2800);
}

function confetti() {
  const colors = ['#2FBF84', '#A9DCC0', '#1D4940', '#F2F6F1'];
  for (let i = 0; i < 40; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.4 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2200);
  }
}

const field = (label, name, value = '', type = 'text', extra = '') =>
  `<label class="field"><span>${label}</span><input class="input" name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const area = (label, name, value = '') =>
  `<label class="field"><span>${label}</span><textarea class="input" name="${name}" rows="2">${esc(value)}</textarea></label>`;
const dayPicker = (days = [0, 1, 2, 3, 4, 5, 6]) =>
  `<div class="field"><span>Days</span><div class="flex justify-between">${DAYS.map((d, i) =>
    `<label class="day-chip relative"><input type="checkbox" name="days" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>`;

let onSubmit = null;
function openModal(title, body, submit, okLabel = 'Save', danger = false) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = body;
  const ok = $('#modal-ok');
  ok.textContent = okLabel;
  ok.style.background = danger ? '#b42318' : '';
  onSubmit = submit;
  $('#modal').showModal();
  $('#modal-body').querySelector('input,textarea,select')?.focus();
}
const closeModal = () => $('#modal').close();
const confirmModal = (title, text, yes) => openModal(title, `<p class="text-forest">${esc(text)}</p>`, yes, 'Delete', true);

$('#modal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  if (onSubmit && onSubmit(fd) === false) return;
  closeModal(); save(); render();
});

// ---------- views ----------
function viewToday() {
  const y = yearInfo();
  const nw = netWorth();
  const target = +S.profile.target || 1000000;
  const k = today();
  const habits = S.habits.filter((h) => scheduled(h, k));
  const doneCount = habits.filter((h) => h.log[k]).length;
  const treats = S.habits.map((h) => ({ h, t: treatInfo(h) })).filter((x) => x.t.available > 0);
  const steps = S.goals.flatMap((g) => g.steps.filter((s) => !s.done).slice(0, 1).map((s) => ({ g, s })));
  const quote = QUOTES[(y.day - 1) % QUOTES.length];
  const bestStreak = S.habits.reduce((m, h) => Math.max(m, streak(h)), 0);
  const avgGoal = S.goals.length ? S.goals.reduce((t, g) => t + goalProgress(g), 0) / S.goals.length : 0;
  const stat = (label, value, sub) => `
    <div class="card"><p class="text-xs font-semibold text-forest/70 uppercase tracking-wide">${label}</p>
    <p class="text-2xl lg:text-3xl font-extrabold mt-1">${value}</p><p class="text-xs text-forest/60 mt-0.5">${sub}</p></div>`;

  return `
  <section class="card-dark relative overflow-hidden lg:p-8">
    <svg class="absolute -right-10 -top-10 w-56 h-56 lg:w-80 lg:h-80 text-leaf/20" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="6"><path d="M20 80 A45 45 0 0 1 80 20"/><path d="M35 80 A30 30 0 0 1 80 35"/></svg>
    <div class="relative lg:flex lg:items-end lg:justify-between lg:gap-10">
      <div class="flex-1">
        <p class="text-mint/80 text-sm font-semibold">Day ${y.day} of ${y.total} · ${y.left} days left in year 22</p>
        <p class="mt-1 text-3xl lg:text-5xl font-extrabold tracking-tight">${money(nw)} <span class="text-mint/60 text-lg lg:text-2xl font-semibold">/ ${money(target)}</span></p>
        <div class="bar mt-4"><i style="width:${pct(nw, target)}%"></i></div>
        <div class="flex justify-between text-xs text-mint/70 mt-2 font-medium">
          <span>${pct(nw, target).toFixed(1)}% to the million</span>
          <span>Year ${y.pct.toFixed(0)}% gone</span>
        </div>
      </div>
      <p class="mt-5 lg:mt-0 lg:max-w-xs italic font-semibold text-mint lg:text-lg">“${esc(quote)}”</p>
    </div>
  </section>

  <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
    ${stat('Today', `${doneCount}/${habits.length}`, 'habits done')}
    ${stat('Best streak', `🔥 ${bestStreak}`, 'days')}
    ${stat('Goals', `${Math.round(avgGoal)}%`, `${S.goals.length} active`)}
    ${stat('Treats', `🎁 ${treats.reduce((t, x) => t + x.t.available, 0)}`, 'ready to claim')}
  </section>

  <div class="grid lg:grid-cols-5 gap-6 mt-6">
  <section class="lg:col-span-3">
    <div class="flex items-end justify-between mb-3">
      <h2 class="text-lg font-bold">Today's habits</h2>
      <button data-a="addHabit" class="text-sm font-semibold text-leaf">+ Add habit</button>
    </div>
    ${habits.length ? `<div class="space-y-2">${habits.map(habitRow).join('')}</div>` :
      `<div class="card text-center text-forest/80"><p>No habits scheduled today.</p><button data-a="addHabit" class="btn btn-sm mt-3">Add a habit</button></div>`}
  </section>

  <div class="lg:col-span-2 space-y-6">
  ${treats.length ? `
  <section>
    <h2 class="text-lg font-bold mb-3">🎁 Treats ready</h2>
    <div class="space-y-2">${treats.map(({ h, t }) => `
      <div class="card flex items-center gap-3 border-2 border-leaf">
        <div class="flex-1"><p class="font-bold">${esc(h.treat || 'A treat')}</p><p class="text-xs text-forest/70">Earned from “${esc(h.title)}”${t.available > 1 ? ` · ×${t.available}` : ''}</p></div>
        <button data-a="claimTreat" data-id="${h.id}" class="btn btn-leaf btn-sm">Claim</button>
      </div>`).join('')}</div>
  </section>` : ''}

  <section>
    <div class="flex items-end justify-between mb-3">
      <h2 class="text-lg font-bold">Next steps</h2>
      <button data-a="nav" data-id="goals" class="text-sm font-semibold text-leaf">All goals →</button>
    </div>
    ${steps.length ? `<div class="space-y-2">${steps.map(({ g, s }) => `
      <div class="card flex items-center gap-3">
        <button data-a="toggleStep" data-id="${g.id}:${s.id}" class="check" aria-label="Mark step done"><svg fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path d="M5 12l5 5L19 7"/></svg></button>
        <div class="min-w-0"><p class="font-semibold">${esc(s.text)}</p><p class="text-xs text-forest/70">${esc(g.title)}</p></div>
      </div>`).join('')}</div>` :
      `<div class="card text-center text-forest/80"><p>Every plan step is done. Time for bigger goals.</p><button data-a="addGoal" class="btn btn-sm mt-3">Add a goal</button></div>`}
  </section>
  </div>
  </div>`;
}

function habitRow(h) {
  const k = today();
  const done = !!h.log[k];
  const t = treatInfo(h);
  const st = streak(h);
  return `
  <div class="card flex items-center gap-3">
    <button data-a="toggleHabit" data-id="${h.id}" class="check ${done ? 'done' : ''}" aria-pressed="${done}" aria-label="Mark ${esc(h.title)} done">
      <svg fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path d="M5 12l5 5L19 7"/></svg>
    </button>
    <div class="flex-1 min-w-0">
      <p class="font-semibold ${done ? 'line-through text-forest/50' : ''}">${esc(h.title)}</p>
      <p class="text-xs text-forest/70 mt-0.5">
        ${st ? `🔥 ${st} day streak · ` : ''}${h.treat ? `🎁 ${t.toNext} to “${esc(h.treat)}”` : ''}${h.remind && h.time ? ` · ⏰ ${h.time}` : ''}
      </p>
    </div>
  </div>`;
}

function viewGoals() {
  return `
  <div class="flex items-center justify-between mb-4">
    <p class="text-forest/80">Write the goal, then break it into steps you can do this week.</p>
    <button data-a="addGoal" class="btn btn-sm whitespace-nowrap">+ New goal</button>
  </div>
  ${S.goals.length ? `<div class="grid md:grid-cols-2 gap-4 items-start">${S.goals.map(goalCard).join('')}</div>` :
    `<div class="card text-center py-10"><p class="font-semibold">No goals yet.</p><p class="text-sm text-forest/70 mt-1">Write down what 22 is going to look like.</p><button data-a="addGoal" class="btn mt-4">Add your first goal</button></div>`}`;
}

function goalCard(g) {
  const p = goalProgress(g);
  const open = openGoals.has(g.id);
  const doneSteps = g.steps.filter((s) => s.done).length;
  const daysLeft = g.deadline ? Math.ceil((fromKey(g.deadline) - fromKey(today())) / DAY) : null;
  return `
  <article class="card">
    <button data-a="toggleGoal" data-id="${g.id}" class="w-full text-left" aria-expanded="${open}">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          ${g.category ? `<span class="inline-block text-[11px] font-bold uppercase tracking-wide bg-mint/50 text-forest px-2 py-0.5 rounded-full mb-1">${esc(g.category)}</span>` : ''}
          <h3 class="font-bold text-lg leading-snug">${esc(g.title)}</h3>
        </div>
        <span class="text-2xl font-extrabold text-leaf">${Math.round(p)}%</span>
      </div>
      <div class="bar mt-3"><i style="width:${p}%"></i></div>
      <p class="text-xs text-forest/70 mt-2 font-medium">
        ${+g.target > 0 ? `${esc(g.unit || '')}${(+g.current || 0).toLocaleString()} of ${esc(g.unit || '')}${(+g.target).toLocaleString()} · ` : ''}${doneSteps}/${g.steps.length} steps${daysLeft !== null ? ` · ${daysLeft >= 0 ? daysLeft + ' days left' : 'overdue'}` : ''}
      </p>
    </button>
    ${open ? `
    <div class="mt-4 border-t border-deep/10 pt-4">
      ${g.why ? `<p class="text-sm italic text-forest mb-3">Why: ${esc(g.why)}</p>` : ''}
      <h4 class="text-sm font-bold mb-2">The plan</h4>
      <ol class="space-y-1">${g.steps.map((s, i) => `
        <li class="flex items-center gap-2 group">
          <input type="checkbox" data-a="toggleStep" data-id="${g.id}:${s.id}" ${s.done ? 'checked' : ''} class="w-5 h-5 accent-[#2FBF84]" aria-label="Step ${i + 1}">
          <span class="flex-1 text-sm ${s.done ? 'line-through text-forest/50' : ''}">${esc(s.text)}</span>
          <button data-a="moveStep" data-id="${g.id}:${s.id}:-1" class="text-forest/40 hover:text-deep px-1" aria-label="Move up">↑</button>
          <button data-a="delStep" data-id="${g.id}:${s.id}" class="text-forest/40 hover:text-red-700 px-1" aria-label="Delete step">✕</button>
        </li>`).join('')}</ol>
      <form data-form="step" data-id="${g.id}" class="flex gap-2 mt-3">
        <input name="text" class="input text-sm" placeholder="Add a step to the plan…" required>
        <button class="btn btn-sm">Add</button>
      </form>
      <div class="flex gap-2 mt-4">
        <button data-a="editGoal" data-id="${g.id}" class="btn-ghost btn-sm flex-1">Edit / update progress</button>
        <button data-a="delGoal" data-id="${g.id}" class="btn-ghost btn-sm text-red-700">Delete</button>
      </div>
    </div>` : ''}
  </article>`;
}

function viewHabits() {
  const k = today();
  const dots = (h) => Array.from({ length: 14 }, (_, i) => addDays(k, i - 13)).map((d) =>
    `<i class="dot ${h.log[d] ? 'on' : scheduled(h, d) ? '' : 'off'} ${d === k ? 'today' : ''}" title="${d}"></i>`).join('');
  return `
  <div class="flex items-center justify-between mb-4">
    <p class="text-forest/80">Check in every day. Every few check-ins earns you a treat.</p>
    <button data-a="addHabit" class="btn btn-sm whitespace-nowrap">+ New habit</button>
  </div>
  ${S.habits.length ? `<div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">${S.habits.map((h) => {
    const t = treatInfo(h);
    const g = S.goals.find((x) => x.id === h.goalId);
    return `
    <article class="card">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="font-bold">${esc(h.title)}</h3>
          <p class="text-xs text-forest/70 mt-0.5">${h.days.length === 7 ? 'Every day' : h.days.map((d) => DAYS[d]).join(' ')}${h.remind && h.time ? ` · ⏰ ${h.time}` : ''}${g ? ` · ${esc(g.title)}` : ''}</p>
        </div>
        <span class="text-sm font-bold whitespace-nowrap">🔥 ${streak(h)}</span>
      </div>
      <div class="grid gap-1 mt-3" style="grid-template-columns:repeat(14,1fr)">${dots(h)}</div>
      ${h.treat ? `
      <div class="mt-3 bg-paper rounded-xl p-3">
        <div class="flex justify-between text-xs font-semibold"><span>🎁 ${esc(h.treat)}</span><span>${t.every - t.toNext}/${t.every}</span></div>
        <div class="bar mt-2"><i style="width:${pct(t.every - t.toNext, t.every)}%"></i></div>
        ${t.available ? `<button data-a="claimTreat" data-id="${h.id}" class="btn btn-leaf btn-sm w-full mt-2">Claim your treat${t.available > 1 ? ` (×${t.available})` : ''}</button>` : ''}
      </div>` : ''}
      <div class="flex gap-2 mt-3">
        <button data-a="editHabit" data-id="${h.id}" class="btn-ghost btn-sm flex-1">Edit</button>
        <button data-a="delHabit" data-id="${h.id}" class="btn-ghost btn-sm text-red-700">Delete</button>
      </div>
    </article>`;
  }).join('')}</div>` : `<div class="card text-center py-10"><p class="font-semibold">No habits yet.</p><button data-a="addHabit" class="btn mt-4">Add a habit</button></div>`}

  <div class="flex items-center justify-between mt-8 mb-3">
    <h2 class="text-lg font-bold">Reminders</h2>
    <button data-a="addReminder" class="btn btn-sm">+ Reminder</button>
  </div>
  ${notifBanner()}
  ${S.reminders.length ? `<div class="grid md:grid-cols-2 gap-2">${S.reminders.map((r) => `
    <div class="card flex items-center gap-3">
      <div class="flex-1 min-w-0">
        <p class="font-semibold ${r.enabled ? '' : 'text-forest/40'}">${esc(r.title)}</p>
        <p class="text-xs text-forest/70">⏰ ${r.time} · ${r.date ? fmtDate(r.date) : r.days.length === 7 ? 'Every day' : r.days.map((d) => DAYS[d]).join(' ')}</p>
      </div>
      <button data-a="toggleReminder" data-id="${r.id}" class="btn-ghost btn-sm">${r.enabled ? 'On' : 'Off'}</button>
      <button data-a="editReminder" data-id="${r.id}" class="text-forest/60 px-1" aria-label="Edit">✎</button>
      <button data-a="delReminder" data-id="${r.id}" class="text-forest/40 hover:text-red-700 px-1" aria-label="Delete">✕</button>
    </div>`).join('')}</div>` :
    `<p class="text-sm text-forest/70">Add reminders for anything: calls, deadlines, “send invoices”, “check investments”.</p>`}`;
}

function notifBanner() {
  if (!('Notification' in window)) return `<div class="card mb-3 text-sm">This browser doesn't support notifications.</div>`;
  if (Notification.permission === 'granted') return '';
  return `<div class="card-dark mb-3 flex items-center gap-3">
    <p class="flex-1 text-sm">${Notification.permission === 'denied' ? 'Notifications are blocked. Allow them in your browser\'s site settings.' : 'Turn on notifications so your habits and reminders can ping you.'}</p>
    ${Notification.permission === 'default' ? '<button data-a="enableNotif" class="btn btn-leaf btn-sm">Turn on</button>' : ''}
  </div>`;
}

function viewMoney() {
  const nw = netWorth();
  const target = +S.profile.target || 1000000;
  const y = yearInfo();
  const monthsLeft = Math.max(1, y.left / 30.44);
  const perMonth = Math.max(0, (target - nw) / monthsLeft);
  const month = today().slice(0, 7);
  const thisMonth = S.money.filter((m) => m.date.startsWith(month)).reduce((t, m) => t + (m.type === 'out' ? -m.amount : m.amount), 0);
  const list = [...S.money].sort((a, b) => b.date.localeCompare(a.date));
  return `
  <div class="grid lg:grid-cols-5 gap-6 items-start">
  <div class="lg:col-span-2 lg:sticky lg:top-6">
  <section class="card-dark lg:p-7">
    <p class="text-mint/80 text-sm font-semibold">Net total</p>
    <p class="text-4xl font-extrabold tracking-tight">${money(nw)}</p>
    <div class="bar mt-3"><i style="width:${pct(nw, target)}%"></i></div>
    <p class="text-xs text-mint/70 mt-2 font-medium">${money(Math.max(0, target - nw))} to go · ${pct(nw, target).toFixed(2)}%</p>
  </section>
  <div class="grid grid-cols-2 gap-3 mt-3">
    <div class="card"><p class="text-xs font-semibold text-forest/70">This month</p><p class="text-xl font-extrabold ${thisMonth < 0 ? 'text-red-700' : ''}">${money(thisMonth)}</p></div>
    <div class="card"><p class="text-xs font-semibold text-forest/70">Needed / month</p><p class="text-xl font-extrabold text-leaf">${money(perMonth)}</p></div>
  </div>
  <div class="flex gap-2 mt-4">
    <button data-a="addMoney" data-id="in" class="btn flex-1">+ Money in</button>
    <button data-a="addMoney" data-id="out" class="btn-ghost flex-1">− Money out</button>
  </div>
  </div>
  <div class="lg:col-span-3">
  <h3 class="text-lg font-bold mb-3">History</h3>
  ${list.length ? `<div class="card divide-y divide-deep/5 p-0">${list.map((m) => `
    <div class="flex items-center gap-3 px-4 py-3">
      <div class="flex-1 min-w-0"><p class="font-semibold truncate">${esc(m.note || (m.type === 'out' ? 'Money out' : 'Money in'))}</p><p class="text-xs text-forest/70">${fmtDate(m.date)}</p></div>
      <p class="font-bold ${m.type === 'out' ? 'text-red-700' : 'text-leaf'}">${m.type === 'out' ? '−' : '+'}${money(m.amount)}</p>
      <button data-a="delMoney" data-id="${m.id}" class="text-forest/40 hover:text-red-700 px-1" aria-label="Delete">✕</button>
    </div>`).join('')}</div>` : `<p class="text-sm text-forest/70">Log what you earn, save and invest. Every entry moves the bar.</p>`}
  </div>
  </div>`;
}

function viewSettings() {
  const p = S.profile;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `
  <div class="grid lg:grid-cols-2 gap-4 items-start">
  <div>
  <section class="card space-y-3 mb-3">
    <h3 class="font-bold">Account</h3>
    <p class="text-sm text-forest/80">Signed in as <b>${esc(user?.email || '')}</b>. ${configured ? 'Your data syncs to the cloud, so you can sign in from any device.' : 'Local mode: your data is saved by the 22 server on this computer. Connect Firebase later to sync across devices.'}</p>
    <div class="flex gap-2">
      <button data-a="resetPassword" class="btn-ghost btn-sm flex-1">Email me a password reset</button>
      <button data-a="signOut" class="btn btn-sm flex-1">Sign out</button>
    </div>
  </section>
  <form data-form="profile" class="card space-y-3">
    ${field('Your name', 'name', p.name, 'text', 'placeholder="What should 22 call you?"')}
    <div class="grid grid-cols-2 gap-3">
      ${field('Birthday (start of year 22)', 'birthday', p.birthday, 'date', 'required')}
      ${field('Currency symbol', 'currency', p.currency, 'text', 'maxlength="5"')}
    </div>
    ${field('Money target', 'target', p.target, 'number', 'min="1" step="any"')}
    <button class="btn w-full">Save</button>
  </form>
  </div>
  <div>
  <section class="card space-y-3">
    <h3 class="font-bold">Notifications</h3>
    <p class="text-sm text-forest/80">Status: <b>${perm}</b>. Reminders fire while 22 is open or installed and running in the background.</p>
    <div class="flex gap-2">
      ${perm !== 'granted' && perm !== 'unsupported' ? '<button data-a="enableNotif" class="btn btn-sm flex-1">Turn on</button>' : ''}
      <button data-a="testNotif" class="btn-ghost btn-sm flex-1">Send a test</button>
    </div>
  </section>
  <section class="card mt-3 space-y-3">
    <h3 class="font-bold">Your data</h3>
    <p class="text-sm text-forest/80">Saved to your account in the cloud. You can also download a backup file.</p>
    <div class="flex gap-2">
      <button data-a="exportData" class="btn-ghost btn-sm flex-1">Export backup</button>
      <button data-a="importData" class="btn-ghost btn-sm flex-1">Import backup</button>
    </div>
    <button data-a="resetData" class="btn-ghost btn-sm w-full text-red-700">Erase everything</button>
  </section>
  </div>
  </div>`;
}

// ---------- render ----------
const TITLES = { today: 'Today', goals: 'Goals & plans', habits: 'Habits & reminders', money: 'The million tracker', settings: 'Settings' };

function render() {
  if (!S) return;
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('#greet').textContent = `${part}${S.profile.name ? ', ' + S.profile.name : ''}`;
  $('#page-title').textContent = TITLES[view] || 'Today';
  document.title = `${TITLES[view] || 'Today'} · 22`;
  $('#view').innerHTML = ({ today: viewToday, goals: viewGoals, habits: viewHabits, money: viewMoney, settings: viewSettings }[view] || viewToday)();
  document.querySelectorAll('.nav-btn, .side-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === view));
}

// ---------- forms ----------
function goalForm(g = {}) {
  const isNew = !g.id;
  openModal(isNew ? 'New goal' : 'Edit goal', `
    ${field('Goal', 'title', g.title, 'text', 'required placeholder="e.g. Launch my business"')}
    <div class="grid grid-cols-2 gap-3">
      ${field('Category', 'category', g.category, 'text', 'placeholder="Money, Health…" list="cats"')}
      ${field('Deadline', 'deadline', g.deadline || yearInfo().end.toLocaleDateString('en-CA'), 'date')}
    </div>
    <datalist id="cats"><option>Money</option><option>Business</option><option>Health</option><option>Learning</option><option>Relationships</option><option>Personal</option></datalist>
    <div class="grid grid-cols-3 gap-3">
      ${field('Unit', 'unit', g.unit ?? '', 'text', 'placeholder="$, kg…"')}
      ${field('Now', 'current', g.current ?? 0, 'number', 'step="any"')}
      ${field('Target', 'target', g.target ?? '', 'number', 'step="any" placeholder="optional"')}
    </div>
    ${area('Why does this matter?', 'why', g.why)}
    ${isNew ? area('Plan — one step per line', 'steps', '') : ''}`, (fd) => {
    const data = {
      title: fd.get('title').trim(), category: fd.get('category').trim(), deadline: fd.get('deadline'),
      unit: fd.get('unit').trim(), current: +fd.get('current') || 0, target: +fd.get('target') || 0, why: fd.get('why').trim()
    };
    if (isNew) {
      const steps = (fd.get('steps') || '').split('\n').map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false }));
      const ng = { id: uid(), createdAt: today(), steps, ...data };
      S.goals.push(ng); openGoals.add(ng.id);
      toast('Goal added. Now go get it.');
    } else Object.assign(g, data);
  });
}

function habitForm(h = {}) {
  const isNew = !h.id;
  openModal(isNew ? 'New habit' : 'Edit habit', `
    ${field('Habit', 'title', h.title, 'text', 'required placeholder="e.g. Read 10 pages"')}
    <label class="field"><span>Supports goal</span><select class="input" name="goalId"><option value="">— none —</option>${S.goals.map((g) => `<option value="${g.id}" ${g.id === h.goalId ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>
    ${dayPicker(h.days)}
    <div class="grid grid-cols-2 gap-3 items-end">
      ${field('Reminder time', 'time', h.time || '08:00', 'time')}
      <label class="flex items-center gap-2 pb-3 font-semibold text-sm"><input type="checkbox" name="remind" class="w-5 h-5 accent-[#2FBF84]" ${h.remind !== false ? 'checked' : ''}> Notify me</label>
    </div>
    <div class="grid grid-cols-3 gap-3">
      <div class="col-span-2">${field('Treat 🎁', 'treat', h.treat, 'text', 'placeholder="e.g. Pizza night"')}</div>
      ${field('Every N check-ins', 'every', h.every || 7, 'number', 'min="1"')}
    </div>`, (fd) => {
    const days = fd.getAll('days').map(Number);
    if (!days.length) { toast('Pick at least one day'); return false; }
    const data = {
      title: fd.get('title').trim(), goalId: fd.get('goalId'), days, time: fd.get('time'),
      remind: fd.get('remind') === 'on', treat: fd.get('treat').trim(), every: Math.max(1, +fd.get('every') || 7)
    };
    if (isNew) { S.habits.push({ id: uid(), claimed: 0, log: {}, ...data }); toast('Habit added. Show up every day.'); }
    else Object.assign(h, data);
    if (data.remind) askPermission();
  });
}

function reminderForm(r = {}) {
  const isNew = !r.id;
  openModal(isNew ? 'New reminder' : 'Edit reminder', `
    ${field('Remind me to…', 'title', r.title, 'text', 'required placeholder="e.g. Send invoices"')}
    <div class="grid grid-cols-2 gap-3">
      ${field('Time', 'time', r.time || '09:00', 'time', 'required')}
      ${field('One-off date (optional)', 'date', r.date || '', 'date')}
    </div>
    ${dayPicker(r.days)}
    <p class="text-xs text-forest/70">If you set a date, it fires once on that date. Otherwise it repeats on the chosen days.</p>`, (fd) => {
    const days = fd.getAll('days').map(Number);
    const data = { title: fd.get('title').trim(), time: fd.get('time'), date: fd.get('date'), days };
    if (!data.date && !days.length) { toast('Pick a date or at least one day'); return false; }
    if (isNew) S.reminders.push({ id: uid(), enabled: true, ...data });
    else Object.assign(r, data);
    if (S.fired['r:' + (r.id || '')]) delete S.fired['r:' + r.id];
    askPermission();
  });
}

function moneyForm(type) {
  openModal(type === 'out' ? 'Money out' : 'Money in', `
    ${field(`Amount (${esc(S.profile.currency)})`, 'amount', '', 'number', 'required min="0.01" step="any" inputmode="decimal"')}
    ${field('What for?', 'note', '', 'text', `placeholder="${type === 'out' ? 'e.g. Rent, stock' : 'e.g. Client payment, sales'}"`)}
    ${field('Date', 'date', today(), 'date', 'required')}`, (fd) => {
    S.money.push({ id: uid(), type, amount: Math.abs(+fd.get('amount')), note: fd.get('note').trim(), date: fd.get('date') });
    if (type === 'in') toast('Stacking. Keep going.');
  });
}

// ---------- actions ----------
function markHabit(id, force) {
  const h = S.habits.find((x) => x.id === id);
  if (!h) return;
  const k = today();
  const was = !!h.log[k];
  const now = force ?? !was;
  if (now) h.log[k] = true; else delete h.log[k];
  save(); render();
  if (now && !was) {
    const t = treatInfo(h);
    if (h.treat && t.done % t.every === 0) { confetti(); toast(`🎁 Treat unlocked: ${h.treat}!`); return; }
    const due = S.habits.filter((x) => scheduled(x, k));
    if (due.length && due.every((x) => x.log[k])) { confetti(); toast('Perfect day. Every habit done. 💚'); return; }
    const st = streak(h);
    toast(st > 1 ? `🔥 ${st} day streak!` : 'Done. One step closer.');
  }
}

const findStep = (ref) => {
  const [gid, sid] = ref.split(':');
  const g = S.goals.find((x) => x.id === gid);
  return { g, s: g?.steps.find((x) => x.id === sid) };
};

const actions = {
  nav: (id) => { view = id; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  closeModal,
  toggleHabit: (id) => markHabit(id),
  claimTreat: (id) => {
    const h = S.habits.find((x) => x.id === id);
    h.claimed = (h.claimed || 0) + 1; save(); render(); confetti();
    toast(`Enjoy it: ${h.treat}. You earned it.`);
  },
  addGoal: () => goalForm(),
  editGoal: (id) => goalForm(S.goals.find((g) => g.id === id)),
  delGoal: (id) => {
    const g = S.goals.find((x) => x.id === id);
    confirmModal('Delete goal?', `“${g.title}” and its plan will be removed.`, () => { S.goals = S.goals.filter((x) => x.id !== id); });
  },
  toggleGoal: (id) => { openGoals.has(id) ? openGoals.delete(id) : openGoals.add(id); render(); },
  toggleStep: (ref) => {
    const { g, s } = findStep(ref);
    if (!s) return;
    s.done = !s.done; save(); render();
    if (s.done) {
      if (g.steps.every((x) => x.done)) { confetti(); toast(`Plan complete: ${g.title}! 🏆`); }
      else toast('Step done. Next!');
    }
  },
  moveStep: (ref) => {
    const { g, s } = findStep(ref);
    const i = g.steps.indexOf(s);
    if (i > 0) { [g.steps[i - 1], g.steps[i]] = [g.steps[i], g.steps[i - 1]]; save(); render(); }
  },
  delStep: (ref) => { const { g, s } = findStep(ref); g.steps = g.steps.filter((x) => x !== s); save(); render(); },
  addHabit: () => habitForm(),
  editHabit: (id) => habitForm(S.habits.find((h) => h.id === id)),
  delHabit: (id) => {
    const h = S.habits.find((x) => x.id === id);
    confirmModal('Delete habit?', `“${h.title}” and its history will be removed.`, () => { S.habits = S.habits.filter((x) => x.id !== id); });
  },
  addReminder: () => reminderForm(),
  editReminder: (id) => reminderForm(S.reminders.find((r) => r.id === id)),
  toggleReminder: (id) => { const r = S.reminders.find((x) => x.id === id); r.enabled = !r.enabled; save(); render(); },
  delReminder: (id) => { S.reminders = S.reminders.filter((x) => x.id !== id); save(); render(); },
  addMoney: (type) => moneyForm(type),
  delMoney: (id) => confirmModal('Delete entry?', 'This entry will be removed from your total.', () => { S.money = S.money.filter((x) => x.id !== id); }),
  enableNotif: () => askPermission(true),
  testNotif: async () => {
    if (await askPermission(true)) notify('22 is with you 💚', 'This is what your reminders will look like.', 'test');
  },
  exportData: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `22-backup-${today()}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  },
  importData: () => $('#import-file').click(),
  resetData: () => confirmModal('Erase everything?', 'All your goals, habits, reminders and money entries will be deleted from your account. Export a backup first if unsure.', () => {
    S = structuredClone(DEFAULT); view = 'today';
  }),
  signOut: async () => {
    clearTimeout(saveTimer);
    if (user && S) await backend.save(user, S).catch(() => {});
    await backend.signOut();
  },
  resetPassword: async () => {
    try { await backend.resetPassword(user.email); toast(`Reset link sent to ${user.email}`); }
    catch (err) { toast(authMessage(err.code)); }
  }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.tagName !== 'INPUT') e.preventDefault();
  actions[el.dataset.a]?.(el.dataset.id, el, e);
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const fd = new FormData(f);
  if (f.dataset.form === 'step') {
    const g = S.goals.find((x) => x.id === f.dataset.id);
    g.steps.push({ id: uid(), text: fd.get('text').trim(), done: false });
    save(); render();
    document.querySelector(`[data-form="step"][data-id="${g.id}"] input`)?.focus();
  } else if (f.dataset.form === 'profile') {
    Object.assign(S.profile, {
      name: fd.get('name').trim(), birthday: fd.get('birthday') || S.profile.birthday,
      currency: fd.get('currency').trim() || '$', target: +fd.get('target') || 1000000
    });
    save(); render(); toast('Saved.');
  }
});

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.goals) || !Array.isArray(d.habits)) throw new Error('bad');
    S = { ...structuredClone(DEFAULT), ...d, profile: { ...DEFAULT.profile, ...d.profile } };
    save(); render(); toast('Backup restored.');
  } catch { toast('That file isn\'t a 22 backup.'); }
  e.target.value = '';
});

// ---------- notifications ----------
async function askPermission(loud = false) {
  if (!('Notification' in window)) { if (loud) toast('Notifications aren\'t supported here.'); return false; }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') { if (loud) toast('Notifications are blocked in your browser settings.'); return false; }
  const p = await Notification.requestPermission();
  render();
  if (p === 'granted') toast('Notifications on. 22 will keep you on track.');
  return p === 'granted';
}

async function notify(title, body, tag, data = {}, actionsList = []) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body, tag, data, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', renotify: true, actions: actionsList };
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) reg.showNotification(title, opts);
  else new Notification(title, { body, tag, icon: opts.icon });
}

function checkDue() {
  if (!S) return;
  const k = today();
  if (k !== currentDay) { currentDay = k; render(); }
  const hm = nowHM();
  let changed = false;

  for (const h of S.habits) {
    const fk = 'h:' + h.id;
    if (!h.remind || !h.time || !scheduled(h, k) || h.log[k] || S.fired[fk] === k || hm < h.time) continue;
    S.fired[fk] = k; changed = true;
    const st = streak(h);
    notify(h.title, st ? `Keep your 🔥 ${st} day streak alive.` : h.treat ? `Every check-in gets you closer to: ${h.treat}` : 'Time to show up for year 22.',
      fk, { habit: h.id }, [{ action: 'done', title: '✓ Done' }]);
  }
  for (const r of S.reminders) {
    const fk = 'r:' + r.id;
    if (!r.enabled || S.fired[fk] === k || hm < r.time) continue;
    if (r.date ? r.date !== k : !r.days.includes(dow(k))) continue;
    S.fired[fk] = k; changed = true;
    notify('⏰ ' + r.title, 'Reminder from 22', fk);
    if (r.date) r.enabled = false;
  }
  if (changed) { save(); if (view === 'habits') render(); }
}

// ---------- boot ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.done && S) markHabit(e.data.done, true); });
}

const params = new URLSearchParams(location.search);
let pendingDone = params.get('done');
if (params.get('view')) view = params.get('view');
if (location.search) history.replaceState(null, '', location.pathname);

// ---------- auth ----------
function authMessage(code) {
  return ({
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/invalid-login-credentials': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account found with that email.',
    'auth/invalid-email': 'That email address doesn\'t look right.',
    'auth/missing-password': 'Enter your password.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
    'auth/network-request-failed': 'No internet connection. Check it and try again.',
    'auth/operation-not-allowed': 'Email/password sign-in isn\'t enabled in Firebase yet.',
    'auth/configuration-not-found': 'Email/password sign-in isn\'t enabled in Firebase yet.',
    'local/invalid-email': 'That email address doesn\'t look right.',
    'local/missing-password': 'Enter your password.',
    'local/no-reset': 'Password reset works once the database (Firebase) is connected.',
    'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
    'auth/weak-password': 'Use at least 6 characters for your password.'
  })[code] || `Sign-in failed (${code || 'unknown error'}).`;
}

function show(screen) {
  $('#splash').classList.add('hidden');
  $('#landing').classList.toggle('hidden', screen === 'app');
  $('#auth').classList.toggle('hidden', screen !== 'auth');
  $('#app').classList.toggle('hidden', screen !== 'app');
}

function openAuth(mode) {
  setAuthMode(mode);
  show('auth');
  $('#login-email').focus();
}
document.querySelectorAll('[data-auth]').forEach((b) => b.addEventListener('click', () => openAuth(b.dataset.auth)));
$('#auth-close').addEventListener('click', () => show('landing'));
$('#auth').addEventListener('click', (e) => { if (e.target.id === 'auth') show('landing'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#auth').classList.contains('hidden')) show('landing'); });

function loginError(msg) {
  const el = $('#login-error');
  el.textContent = msg || '';
  el.classList.toggle('hidden', !msg);
}

$('#toggle-pw').addEventListener('click', () => {
  const pw = $('#login-password');
  pw.type = pw.type === 'password' ? 'text' : 'password';
  $('#toggle-pw').textContent = pw.type === 'password' ? 'Show' : 'Hide';
});

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;
  if (!email || !password) return loginError('Enter your email and password.');
  if (authMode === 'signup') {
    if (configured && password.length < 6) return loginError('Use at least 6 characters for your password.');
    if (password !== $('#login-confirm').value) return loginError('The two passwords don\'t match.');
  }
  const btn = $('#login-btn');
  btn.disabled = true; btn.textContent = authMode === 'signup' ? 'Creating account…' : 'Signing in…'; loginError('');
  try {
    await (authMode === 'signup' ? backend.signUp(email, password) : backend.signIn(email, password));
    if (authMode === 'signup') toast('Welcome to 22. Let\'s make it the million year. 💚');
  } catch (err) {
    loginError(authMessage(err.code));
  } finally {
    btn.disabled = false; setAuthMode(authMode);
  }
});

let authMode = 'signin';
function setAuthMode(mode) {
  authMode = mode;
  const up = mode === 'signup';
  $('#auth-title').textContent = up ? 'Join' : 'Sign in to';
  $('#login-btn').textContent = up ? 'Create account' : 'Sign in';
  $('#switch-text').textContent = up ? 'Already have an account?' : 'New here?';
  $('#switch-mode').textContent = up ? 'Sign in' : 'Create an account';
  $('#confirm-wrap').classList.toggle('hidden', !up);
  $('#forgot-btn').classList.toggle('hidden', up);
  $('#login-password').autocomplete = up ? 'new-password' : 'current-password';
  loginError('');
}
$('#switch-mode').addEventListener('click', () => setAuthMode(authMode === 'signin' ? 'signup' : 'signin'));

$('#forgot-btn').addEventListener('click', async () => {
  const email = $('#login-email').value.trim();
  if (!email) return loginError('Type your email above first, then tap “Forgot password?”.');
  try { await backend.resetPassword(email); loginError(''); toast(`If that account exists, a reset link is on its way to ${email}.`); }
  catch (err) { loginError(authMessage(err.code)); }
});

$('#setup-note').classList.toggle('hidden', configured);

backend.watch(async (u) => {
  if (!u) {
    user = null; S = null;
    $('#login-password').value = '';
    show('landing');
    return;
  }
  user = u;
  document.querySelectorAll('.user-email').forEach((el) => { el.textContent = u.email; });
  const { data, fresh } = await loadUserData(u);
  S = data;
  show('app');
  render();
  if (fresh) save(); else setSync('✓ Synced');
  if (pendingDone) { markHabit(pendingDone, true); pendingDone = null; }
  checkDue();
});

setInterval(checkDue, 20000);
window.addEventListener('online', () => S && save());
window.addEventListener('offline', () => setSync('Offline · will sync'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) { checkDue(); render(); } });
