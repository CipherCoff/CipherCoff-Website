// Cipher Coff — Data Store
const Store = (() => {
    // -1- Constants and State

    const SDK = "https://www.gstatic.com/firebasejs/12.0.0/";
    const KEYS = { news: "notes", notifications: "cipher-notifications", projects: "cipher-projects", experience: "cipher-experience" };
    const SEED = [
        "Notification Center added to the top bar.",
        "Right-clicking a link now opens the site menu.",
        "The terminal minimizes after opening an app."
    ].map((title, index) => ({ id: `seed-${index}`, title, date: "2026-12-29" }));
    const cloud = Boolean(FIREBASE_CONFIG.apiKey);
    const lists = { news: [], notifications: [], projects: [], experience: [] };
    const watchers = { news: [], notifications: [], projects: [], experience: [] };

    // -2- Shared

    // 2.1 - Emit
    // Keeps the newest entries first and tells every watcher.

    function emit(name, list) {
        lists[name] = [...list].sort((a, b) => String(b.date).localeCompare(String(a.date)));
        watchers[name].forEach((run) => run(lists[name]));
    }

    // -3- Local Mode

    // 3.1 - Write Local
    // Saves a list in this browser.

    function writeLocal(name, list) {
        try { localStorage.setItem(KEYS[name], JSON.stringify(list)); } catch {}
        emit(name, list);
    }

    if (!cloud) {
        Object.entries(KEYS).forEach(([name, key]) => {
            let saved = null;
            try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
            if (!Array.isArray(saved)) saved = name === "notifications" ? SEED : [];
            emit(name, saved.map((item) => ({ ...item, id: item.id || crypto.randomUUID() })));
        });
    }

    // -4- Cloud Mode

    // Last synced lists, shown until Firestore answers (or when it cannot)
    if (cloud) {
        Object.keys(KEYS).forEach((name) => {
            try {
                const saved = JSON.parse(localStorage.getItem(`cipher-cache-${name}`));
                if (Array.isArray(saved)) emit(name, saved);
            } catch {}
        });
    }

    // 4.1 - Connect
    // Loads Firebase and keeps both lists in step with Firestore.

    async function connect() {
        const [App, Db, Auth] = await Promise.all(["app", "firestore", "auth"].map((part) => import(`${SDK}firebase-${part}.js`)));
        const app = App.initializeApp(FIREBASE_CONFIG);
        const db = Db.getFirestore(app);
        Object.keys(KEYS).forEach((name) => {
            Db.onSnapshot(
                Db.collection(db, name),
                (snapshot) => {
                    // An empty offline answer must not erase the saved copy
                    if (snapshot.empty && snapshot.metadata.fromCache) return;
                    const list = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
                    try { localStorage.setItem(`cipher-cache-${name}`, JSON.stringify(list)); } catch {}
                    emit(name, list);
                },
                (error) => console.error(`Firestore ${name}:`, error)
            );
        });
        return { Db, db, Auth, auth: Auth.getAuth(app) };
    }

    const ready = cloud ? connect() : null;
    ready?.catch((error) => console.error("Firebase:", error));

    // -5- Public Interface

    // 5.1 - Add Entry
    // Stores one new entry.

    async function add(name, item) {
        if (!cloud) return writeLocal(name, [...lists[name], { ...item, id: crypto.randomUUID() }]);
        const { Db, db } = await ready;
        await Db.addDoc(Db.collection(db, name), item);
    }

    // Update Entry
    // Overwrites one entry, keeping its id.

    async function update(name, id, item) {
        if (!cloud) return writeLocal(name, lists[name].map((old) => (old.id === id ? { ...item, id } : old)));
        const { Db, db } = await ready;
        await Db.setDoc(Db.doc(db, name, id), item);
    }

    // 5.2 - Remove Entry
    // Deletes one entry by its id.

    async function remove(name, id) {
        if (!cloud) return writeLocal(name, lists[name].filter((item) => item.id !== id));
        const { Db, db } = await ready;
        await Db.deleteDoc(Db.doc(db, name, id));
    }

    return {
        cloud,
        add,
        update,
        remove,
        watch(name, run) {
            watchers[name].push(run);
            run(lists[name]);
        },
        // Applies an edited list: missing ids are deleted, entries without an id are added
        async replace(name, next) {
            const kept = new Set(next.map((item) => item.id));
            const gone = lists[name].filter((item) => !kept.has(item.id));
            const fresh = next.filter((item) => !item.id);
            for (const item of gone) await remove(name, item.id);
            for (const item of fresh) await add(name, item);
        },
        async signIn(email, password) {
            const { Auth, auth } = await ready;
            await Auth.signInWithEmailAndPassword(auth, email, password);
        },
        async signInGoogle() {
            const { Auth, auth } = await ready;
            const provider = new Auth.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });
            await Auth.signInWithPopup(auth, provider);
        },
        async signInGitHub() {
            const { Auth, auth } = await ready;
            const provider = new Auth.GithubAuthProvider();
            provider.addScope("user:email");
            await Auth.signInWithPopup(auth, provider);
        },
        // Adds GitHub as a second way into the signed-in account
        async linkGitHub() {
            const { Auth, auth } = await ready;
            await Auth.linkWithPopup(auth.currentUser, new Auth.GithubAuthProvider());
        },
        async verifyEmail(user) {
            const { Auth } = await ready;
            await Auth.sendEmailVerification(user);
        },
        async signOut() {
            const { Auth, auth } = await ready;
            await Auth.signOut(auth);
        },
        async watchUser(run) {
            const { Auth, auth } = await ready;
            Auth.onAuthStateChanged(auth, run);
        }
    };
})();
