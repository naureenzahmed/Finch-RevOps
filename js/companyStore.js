// Where the company panel keeps what people type: company details and added activities.
// On the published Claude page it is a database the whole team shares, and changes by others
// show up live. Anywhere else, such as the local dev server, it is this browser only.
//
// Shared data:  companies/<company>                  the details, one field each
//               companies/<company>/activities/<id>  one added activity each

export const isShared = Boolean(window.claude?.use);

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- This browser only ---------- */
const KEY = 'finch-revops-companies';
function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

function openLocal(name, onChange) {
  const read = () => ({ about: {}, added: [], ...readAll()[name] });
  const write = (data) => {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [name]: data }));
    onChange({ ...data, state: 'ready' });
  };
  onChange({ ...read(), state: 'ready' });
  return {
    saveAbout: async (patch) => { const d = read(); write({ ...d, about: { ...d.about, ...patch } }); },
    add: async (a) => { const d = read(); write({ ...d, added: [...d.added, { ...a, id: `m${Date.now()}` }] }); },
    edit: async (id, a) => { const d = read(); write({ ...d, added: d.added.map((x) => (x.id === id ? { ...x, ...a } : x)) }); },
    remove: async (id) => { const d = read(); write({ ...d, added: d.added.filter((x) => x.id !== id) }); },
    close() {},
  };
}

/* ---------- Shared with the team ---------- */
const WAIT = 10000;

// state is 'loading', 'ready', 'readonly' (may look but not change) or 'offline'.
function openShared(name, onChange) {
  const now = { about: {}, added: [], state: 'loading', names: {} };
  const stops = [];
  let closed = false, db = null, user = null, me = null;
  let canWrite = true, exists = false, gotAbout = false, gotList = false;
  let queue = Promise.resolve(); // one write at a time
  const tell = () => { if (!closed) onChange({ ...now }); };
  const settle = () => {
    if (!gotAbout || !gotList) return;
    clearTimeout(timer);
    now.state = canWrite ? 'ready' : 'readonly';
  };
  const lost = () => { clearTimeout(timer); now.state = 'offline'; tell(); };
  const timer = setTimeout(lost, WAIT);

  // Only ids are stored, so each person's name is looked up when it is shown.
  async function findNames() {
    const ids = [...new Set(now.added.flatMap((a) => [a.by, a.editedBy]).filter((x) => typeof x === 'string'))];
    if (!user || !ids.length) return;
    const people = await user.profiles(ids);
    now.names = Object.fromEntries(ids.map((id) => [id, people[id]?.name || '']));
    tell();
  }

  (async () => {
    [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (closed) return;
    if (!db) { lost(); return; }
    if (user) {
      const [can, id] = await Promise.all([user.can('data.write'), user.id()]);
      canWrite = can !== false;
      me = id;
    }
    if (closed) return;
    const doc = db.doc(`companies/${slug(name)}`);
    stops.push(doc.onSnapshot((snap) => {
      if (snap.metadata.fromCache && !snap.metadata.hasPendingWrites && !gotAbout) return;
      gotAbout = true;
      exists = snap.exists;
      now.about = snap.data() || {};
      settle();
      tell();
    }, lost));
    stops.push(doc.collection('activities').onSnapshot((snap) => {
      if (snap.metadata.fromCache && !snap.metadata.hasPendingWrites && !gotList) return;
      gotList = true;
      now.added = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      settle();
      tell();
      findNames();
    }, lost));
  })().catch(lost);

  const write = (fn) => {
    const job = queue.then(() => {
      if (now.state !== 'ready') throw new Error('not ready');
      return fn(db.doc(`companies/${slug(name)}`));
    });
    queue = job.catch(() => {});
    return job;
  };
  return {
    saveAbout: (patch) => write(async (doc) => {
      if (exists) await doc.update(patch);
      else await doc.set({ name, ...patch });
      exists = true;
    }),
    add: (a) => write((doc) => doc.collection('activities').add({ ...a, by: me })),
    edit: (id, a) => write((doc) => doc.collection('activities').doc(id).update({ ...a, editedBy: me })),
    remove: (id) => write((doc) => doc.collection('activities').doc(id).delete()),
    close() {
      closed = true;
      clearTimeout(timer);
      // Let a last edit finish before the listeners go.
      queue.finally(() => stops.forEach((stop) => stop()));
    },
  };
}

// onChange gets { about, added, state, names } now and after every change, by anyone.
export const openStore = (name, onChange) => (isShared ? openShared : openLocal)(name, onChange);
