/** Saves everything in this browser. IndexedDB, because slide pictures are too big for localStorage. */
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("deal-desk", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("kept");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function use<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = act(db.transaction("kept", mode).objectStore("kept"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
export const load = <T,>(key: string) => use<T | undefined>("readonly", (s) => s.get(key));
export const save = (key: string, value: unknown) => use("readwrite", (s) => s.put(value, key));
export const forget = (key: string) => use("readwrite", (s) => s.delete(key));
export const forgetAll = () => use("readwrite", (s) => s.clear());
