// Test-only adapter (open the app with ?mock=name). Simulates the cloud with localStorage
// shared between tabs, so two tabs behave like two synced devices. Not used in production.
export function create(ns) {
  ns = ns || 'default';
  const KEY = 'mockdb:' + ns, UKEY = 'mockuser:' + ns;
  const bc = new BroadcastChannel(KEY);
  let mem = null;   // latest copy of the fake cloud (sent along with every change)
  const read = () => mem || JSON.parse(localStorage.getItem(KEY) || '{"users":{}}');
  const subs = new Set();
  const authCbs = [];
  const fire = () => subs.forEach((s) => s.check());
  bc.onmessage = (ev) => { mem = JSON.parse(ev.data); fire(); };
  const user = () => { const e = localStorage.getItem(UKEY); return e ? { uid: e, email: e } : null; };
  const write = (db) => { mem = db; const j = JSON.stringify(db); localStorage.setItem(KEY, j); bc.postMessage(j); setTimeout(fire, 0); };

  return {
    onAuth(cb) { authCbs.push(cb); setTimeout(() => cb(user()), 0); },
    async signIn(email, pw) {
      if (!email || !pw) throw { code: 'auth/invalid-credential' };
      if (pw.length < 6) throw { code: 'auth/weak-password' };
      localStorage.setItem(UKEY, email); authCbs.forEach((cb) => cb(user()));
    },
    signUp(email, pw) { return this.signIn(email, pw); },
    async resetPassword() {},
    async signOut() { localStorage.removeItem(UKEY); authCbs.forEach((cb) => cb(null)); },
    subscribe(uid, h) {
      let lastMeta, lastItems = {}, lastEvents = {}, first = true;
      const s = {
        check() {
          const u = read().users[uid] || { meta: null, items: {}, events: {} };
          u.events = u.events || {};
          const mj = JSON.stringify(u.meta);
          if (mj !== lastMeta) { lastMeta = mj; h.meta(u.meta); }
          const ch = [];
          Object.keys(u.items).forEach((id) => {
            const j = JSON.stringify(u.items[id]);
            if (lastItems[id] !== j) { ch.push({ type: lastItems[id] ? 'modified' : 'added', id, data: JSON.parse(j) }); lastItems[id] = j; }
          });
          Object.keys(lastItems).forEach((id) => { if (!(id in u.items)) { ch.push({ type: 'removed', id }); delete lastItems[id]; } });
          const ce = [];
          Object.keys(u.events).forEach((id) => {
            const j = JSON.stringify(u.events[id]);
            if (lastEvents[id] !== j) { ce.push({ type: lastEvents[id] ? 'modified' : 'added', id, data: JSON.parse(j) }); lastEvents[id] = j; }
          });
          Object.keys(lastEvents).forEach((id) => { if (!(id in u.events)) { ce.push({ type: 'removed', id }); delete lastEvents[id]; } });
          const wasFirst = first;
          if (ch.length || first) { first = false; h.items(ch); }
          if (ce.length || wasFirst) h.events(ce);
        },
      };
      subs.add(s); setTimeout(() => s.check(), 0);
      const mut = (f) => { const db = read(); db.users[uid] = db.users[uid] || { meta: null, items: {}, events: {} }; db.users[uid].events = db.users[uid].events || {}; f(db.users[uid]); write(db); return Promise.resolve(); };
      return {
        setMeta: (m) => mut((u) => { u.meta = m; }),
        setItem: (id, it) => mut((u) => { u.items[id] = it; }),
        deleteItem: (id) => mut((u) => { delete u.items[id]; }),
        setEvent: (id, ev) => mut((u) => { u.events[id] = ev; }),
        deleteEvent: (id) => mut((u) => { delete u.events[id]; }),
        unsubscribe() { subs.delete(s); },
      };
    },
  };
}
