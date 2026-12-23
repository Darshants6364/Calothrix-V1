// IndexedDB keeps File objects through email verification without storing credentials.
const storeName = 'pending';
const ttl = 7 * 24 * 60 * 60 * 1000;

async function transact<T>(run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('calothrix-onboarding', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = run(store);
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (typeof row.value?.expiresAt !== 'number' || row.value.expiresAt <= Date.now()) row.delete();
        row.continue();
      };
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error('Could not access saved onboarding.'));
    });
  } finally { db.close(); }
}

export async function rememberOnboarding<T>(userId: string, options: T) {
  await transact((store) => store.put({ options, expiresAt: Date.now() + ttl }, userId));
}
export async function restoreOnboarding<T>(userId: string): Promise<T | undefined> {
  const row = await transact((store) => store.get(userId));
  return row?.expiresAt > Date.now() ? row.options : undefined;
}
export const clearOnboarding = (userId: string) => transact((store) => store.delete(userId));
