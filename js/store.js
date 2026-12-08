// Per-browser memory of what was marked done or snoozed in the Queue.
const KEY = 'finch-revops-queue';

export function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { done: {}, snoozed: {} };
  } catch {
    return { done: {}, snoozed: {} };
  }
}

export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: keep in memory only */ }
}
