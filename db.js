// 기기 안 저장소 (IndexedDB). 서버로 아무것도 보내지 않아요.
const DB = (() => {
  const NAME = 'gwanchal';
  const VERSION = 1;
  const STORES = ['kv', 'plans', 'steps', 'logs', 'memos'];
  let dbp = null;

  // iPhone은 앱이 오래 뒤에 있으면 저장소 연결을 끊기도 해요. 끊기면 새로 연결해요.
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('저장소가 응답하지 않아요')), 6000);
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) {
          if (!db.objectStoreNames.contains(s)) {
            const os = db.createObjectStore(s, { keyPath: s === 'kv' ? 'key' : 'id' });
            if (s === 'logs' || s === 'memos') os.createIndex('date', 'date');
          }
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        db.onclose = () => { dbp = null; };
        db.onversionchange = () => { db.close(); dbp = null; };
        resolve(db);
      };
      req.onerror = () => { clearTimeout(timer); reject(req.error); };
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }

  async function tx(store, mode, fn) {
    try { return await tx1(store, mode, fn); }
    catch (e) { dbp = null; return tx1(store, mode, fn); } // 한 번 다시 연결해서 시도
  }
  async function tx1(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const os = t.objectStore(store);
      let out;
      Promise.resolve(fn(os)).then((v) => { out = v; });
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

  return {
    all: (store) => tx(store, 'readonly', (os) => wrap(os.getAll())),
    get: (store, key) => tx(store, 'readonly', (os) => wrap(os.get(key))),
    put: (store, value) => tx(store, 'readwrite', (os) => { os.put(value); }),
    del: (store, key) => tx(store, 'readwrite', (os) => { os.delete(key); }),
    byDate: (store, date) => tx(store, 'readonly', (os) => wrap(os.index('date').getAll(date))),
    async getKV(key, fallback) { const r = await this.get('kv', key); return r ? r.value : fallback; },
    setKV(key, value) { return this.put('kv', { key, value }); },
    async dump() {
      const data = {};
      for (const s of STORES) data[s] = await this.all(s);
      return data;
    },
    async restore(data) {
      dbp = null;
      const db = await open();
      await new Promise((resolve, reject) => {
        const t = db.transaction(STORES, 'readwrite');
        for (const s of STORES) {
          const os = t.objectStore(s);
          os.clear();
          for (const row of (data[s] || [])) os.put(row);
        }
        t.oncomplete = resolve;
        t.onerror = () => reject(t.error);
      });
    },
    STORES
  };
})();
