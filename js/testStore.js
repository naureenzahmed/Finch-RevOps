import { isShared } from './companyStore.js';

// Where the log of tests is kept. On the published Claude page it is a database the whole team shares, and
// changes by others show up live. Anywhere else, such as the local dev server, it is this browser only.
// Shared data: tests/<id>, one test each. A sample test only gets one once somebody edits or removes it.

const KEY = 'finch-revops-tests';
const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

function openLocal(onChange) {
  onChange({ saved: readAll(), state: 'ready' });
  return {
    save: async (id, test) => {
      const saved = { ...readAll(), [id]: test };
      localStorage.setItem(KEY, JSON.stringify(saved));
      onChange({ saved, state: 'ready' });
    },
  };
}

// state is 'loading', 'ready', 'readonly' (may look but not change) or 'offline'.
function openShared(onChange) {
  const now = { saved: {}, state: 'loading' };
  let db = null;
  let canWrite = true;
  const tell = () => onChange({ ...now });
  const lost = () => { clearTimeout(timer); now.state = 'offline'; tell(); };
  const timer = setTimeout(lost, 10000);
  (async () => {
    const [store, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!store) { lost(); return; }
    db = store;
    if (user) canWrite = (await user.can('data.write')) !== false;
    db.collection('tests').onSnapshot((snap) => {
      if (now.state === 'loading' && snap.metadata.fromCache && !snap.metadata.hasPendingWrites) return;
      clearTimeout(timer);
      now.saved = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
      now.state = canWrite ? 'ready' : 'readonly';
      tell();
    }, lost);
  })().catch(lost);
  tell();
  return {
    save: async (id, test) => {
      if (now.state !== 'ready') throw new Error('not ready');
      await db.doc(`tests/${id}`).set(test);
    },
  };
}

// onChange gets { saved, state } now and after every change, by anyone. saved is each test by its id.
export const openTestStore = (onChange) => (isShared ? openShared : openLocal)(onChange);
