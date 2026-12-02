export interface ImageStore {
  put(captureId: string, images: Blob[]): Promise<void>;
  get(captureId: string, n: number): Promise<Blob | undefined>;
  remove(captureId: string, count: number): Promise<void>;
}

const DB_NAME = "sazed-capture-images";
const STORE = "images";

const keyOf = (captureId: string, n: number) => `${captureId}:${n}`;

function done(request: IDBRequest | IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    if (request instanceof IDBTransaction) {
      request.oncomplete = () => resolve();
      request.onerror = () => reject(request.error);
      request.onabort = () => reject(request.error);
    } else {
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    }
  });
}

/** Images wait here rather than in localStorage, which holds about 5 MB in all. */
export function indexedDbStore(): ImageStore {
  let opened: Promise<IDBDatabase> | null = null;
  const db = () =>
    (opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        opened = null;
        reject(request.error);
      };
    }));

  return {
    async put(captureId, images) {
      const tx = (await db()).transaction(STORE, "readwrite");
      images.forEach((blob, i) => tx.objectStore(STORE).put(blob, keyOf(captureId, i + 1)));
      await done(tx);
    },
    async get(captureId, n) {
      const request = (await db()).transaction(STORE).objectStore(STORE).get(keyOf(captureId, n));
      await done(request);
      return request.result as Blob | undefined;
    },
    async remove(captureId, count) {
      const tx = (await db()).transaction(STORE, "readwrite");
      for (let n = 1; n <= count; n++) tx.objectStore(STORE).delete(keyOf(captureId, n));
      await done(tx);
    },
  };
}
