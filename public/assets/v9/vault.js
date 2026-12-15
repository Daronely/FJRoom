// Ephemeral per-membership state. No attachments, mic samples or credentials.
const retention = 86400000;
let conn;
function open() {
  if (!conn)
    conn = new Promise((resolve, reject) => {
      const request = indexedDB.open('fj-work', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('sessions');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(Error('storage'));
    });
  return conn;
}
export async function prune() {
  try {
    const db = await open();
    const it = db.transaction('sessions', 'readwrite').objectStore('sessions').openCursor();
    it.onsuccess = () => {
      const c = it.result;
      if (c) {
        if (c.value.until <= Date.now()) c.delete();
        c.continue();
      }
    };
  } catch {}
}
export class Vault {
  constructor(id) {
    this.id = id;
  }
  async get(type) {
    try {
      const db = await open();
      return await new Promise((resolve) => {
        const r = db
          .transaction('sessions')
          .objectStore('sessions')
          .get(this.id + type);
        r.onsuccess = () => resolve(r.result?.until > Date.now() ? r.result.data : null);
        r.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }
  async put(type, data) {
    try {
      const db = await open();
      if (this.closed) return;
      db.transaction('sessions', 'readwrite')
        .objectStore('sessions')
        .put({ until: Date.now() + retention, data }, this.id + type);
    } catch {}
  }
  async forget() {
    this.closed = true;
    try {
      const db = await open();
      const store = db.transaction('sessions', 'readwrite').objectStore('sessions');
      for (const type of ['doc', 'chat', 'blocks', 'polls', 'revisions']) store.delete(this.id + type);
    } catch {}
  }
}
prune();
