import { profileId } from './profiles';
import type { PlaygroundScene } from '@/data/playground';

type ArtworkContent =
  | { kind: 'stickers'; scene: PlaygroundScene }
  | { kind: 'color'; page: string; fills: Record<string, string> }
  | { kind: 'draw' | 'pdf'; image: string };
export type Artwork = { id: string; owner: string; created: string } & ArtworkContent;

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kidsedu-art', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('art', { keyPath: 'id' }).createIndex('owner', 'owner');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('art', mode);
      const request = run(tx.objectStore('art'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function readArt(id: string) {
  const art: Artwork | undefined = await transaction('readonly', (s) => s.get(id));
  return art?.owner === profileId ? art : undefined;
}
export async function listArt(): Promise<Artwork[]> {
  const items: Artwork[] = await transaction('readonly', (s) => s.index('owner').getAll(profileId));
  return items.sort((a, b) => b.created.localeCompare(a.created));
}
export async function saveArt(data: ArtworkContent) {
  const item: Artwork = {
    ...data,
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    owner: profileId,
  };
  await transaction('readwrite', (s) => s.add(item));
}
export async function removeArt(id?: string) {
  await transaction('readwrite', (store) => {
    const request = store.index('owner').openKeyCursor(profileId);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (id === undefined || cursor.primaryKey === id) store.delete(cursor.primaryKey);
      cursor.continue();
    };
    return request;
  });
}
