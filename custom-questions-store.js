// Approved community questions on this device. They are too large for
// localStorage (which also holds the study progress), so they live in IndexedDB.
(function () {
  "use strict";

  const DB_NAME = "med_exam_cluster2_custom_questions";
  const STORE_NAME = "cache";
  const RECORD_KEY = "public";
  const OPEN_TIMEOUT_MS = 3000;

  const valid = (q) => Boolean(q && typeof q.id === "string" && q.stem);

  function openDatabase(factory) {
    return new Promise((resolve, reject) => {
      if (!factory) return reject(new Error("IndexedDB unavailable"));
      const timer = setTimeout(() => reject(new Error("IndexedDB timeout")), OPEN_TIMEOUT_MS);
      const request = factory.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      request.onsuccess = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = () => {
        clearTimeout(timer);
        reject(request.error);
      };
    });
  }

  function createIndexedDbStore(factory) {
    const run = async (mode, operation) => {
      const db = await openDatabase(factory);
      try {
        return await new Promise((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, mode);
          const request = operation(transaction.objectStore(STORE_NAME));
          transaction.oncomplete = () => resolve(request.result);
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    };
    return {
      read: () => run("readonly", (store) => store.get(RECORD_KEY)),
      write: (record) => run("readwrite", (store) => store.put(record, RECORD_KEY)),
    };
  }

  const defaultStore = () => createIndexedDbStore(typeof indexedDB === "undefined" ? null : indexedDB);

  function readLegacy(storage, key) {
    try {
      const parsed = JSON.parse(storage.getItem(key) || "null");
      return Array.isArray(parsed) ? parsed.filter(valid) : null;
    } catch {
      return null;
    }
  }

  function removeLegacy(storage, key) {
    try {
      storage.removeItem(key);
    } catch {}
  }

  // What the app should start from: { version, items, fetchedAt } or null.
  // The old localStorage copy is removed only once IndexedDB holds the questions.
  async function load({ storage, legacyKey, store = defaultStore() }) {
    let record = null;
    let usable = true;
    try {
      record = await store.read();
    } catch {
      usable = false;
    }
    if (record && Array.isArray(record.items)) {
      removeLegacy(storage, legacyKey);
      return record;
    }
    const legacy = readLegacy(storage, legacyKey);
    if (!legacy) return null;
    const migrated = { version: 0, items: legacy, fetchedAt: 0 };
    if (usable && (await save(migrated, store))) removeLegacy(storage, legacyKey);
    return migrated;
  }

  async function save(record, store = defaultStore()) {
    try {
      await store.write(record);
      return true;
    } catch {
      return false;
    }
  }

  // Applies a partial download, keeping the server's order (oldest first), which
  // decides the question numbers.
  function merge(current, { items = [], removed = [] }) {
    const byId = new Map((current || []).map((q) => [q.id, q]));
    for (const id of removed) byId.delete(id);
    for (const q of items) byId.set(q.id, q);
    return [...byId.values()].sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
  }

  const api = { load, save, merge, createIndexedDbStore };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamCustomQuestionsStore = api;
})();
