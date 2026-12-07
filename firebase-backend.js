// Firebase adapter: email login + Firestore with offline cache.
// Data layout: users/{uid}/meta/main   (최종 목적, 핵심 영역, 일정 분류)
//              users/{uid}/items/{id}  (목표 하나당 문서 하나)
//              users/{uid}/events/{id} (일정·할 일 하나당 문서 하나)
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function create(config) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  let db;
  try {
    db = F.initializeFirestore(app, {
      localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
    });
  } catch (e) {
    db = F.getFirestore(app);
  }

  return {
    onAuth: (cb) => A.onAuthStateChanged(auth, cb),
    signIn: (email, pw) => A.signInWithEmailAndPassword(auth, email, pw),
    signUp: (email, pw) => A.createUserWithEmailAndPassword(auth, email, pw),
    resetPassword: (email) => A.sendPasswordResetEmail(auth, email),
    signOut: () => A.signOut(auth),

    subscribe(uid, h) {
      const metaRef = F.doc(db, 'users', uid, 'meta', 'main');
      const itemsCol = F.collection(db, 'users', uid, 'items');
      const eventsCol = F.collection(db, 'users', uid, 'events');
      const u1 = F.onSnapshot(metaRef,
        (s) => h.meta(s.exists() ? s.data() : null),
        (e) => h.error && h.error(e));
      const u2 = F.onSnapshot(itemsCol,
        (s) => h.items(s.docChanges().map((c) => ({ type: c.type, id: c.doc.id, data: c.doc.data() }))),
        (e) => h.error && h.error(e));
      const u3 = F.onSnapshot(eventsCol,
        (s) => h.events(s.docChanges().map((c) => ({ type: c.type, id: c.doc.id, data: c.doc.data() }))),
        (e) => h.error && h.error(e));
      return {
        setMeta: (m) => F.setDoc(metaRef, m),
        setItem: (id, it) => F.setDoc(F.doc(itemsCol, id), it),
        deleteItem: (id) => F.deleteDoc(F.doc(itemsCol, id)),
        setEvent: (id, ev) => F.setDoc(F.doc(eventsCol, id), ev),
        deleteEvent: (id) => F.deleteDoc(F.doc(eventsCol, id)),
        unsubscribe() { u1(); u2(); u3(); },
      };
    },
  };
}
