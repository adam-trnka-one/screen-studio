// Tiny IndexedDB layer for persisting recorded sessions across reloads.
// Metadata (small, including a JPEG thumbnail data URL) lives in one store so
// the dashboard can list quickly; the video blobs live in a separate store and
// are only read when a session is played, downloaded, or converted.

export interface SessionMeta {
  id: string;
  name: string;
  createdAt: number;
  durationMs: number;
  size: number;
  mimeType: string;
  /** Small JPEG data URL used as the card thumbnail. */
  thumbnail: string | null;
}

const DB_NAME = "screen-studio";
const DB_VERSION = 1;
const META_STORE = "sessions";
const BLOB_STORE = "blobs";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = run(t.objectStore(store));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export interface NewSession {
  name: string;
  durationMs: number;
  blob: Blob;
  thumbnail: string | null;
}

export async function saveSession(input: NewSession): Promise<SessionMeta> {
  const meta: SessionMeta = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    name: input.name,
    createdAt: Date.now(),
    durationMs: input.durationMs,
    size: input.blob.size,
    mimeType: input.blob.type || "video/webm",
    thumbnail: input.thumbnail,
  };
  await tx(BLOB_STORE, "readwrite", (s) => s.put(input.blob, meta.id));
  await tx(META_STORE, "readwrite", (s) => s.put(meta));
  return meta;
}

export async function listSessions(): Promise<SessionMeta[]> {
  const all = await tx<SessionMeta[]>(META_STORE, "readonly", (s) => s.getAll());
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getSessionBlob(id: string): Promise<Blob | undefined> {
  return tx<Blob | undefined>(BLOB_STORE, "readonly", (s) => s.get(id));
}

export async function renameSession(id: string, name: string): Promise<void> {
  const meta = await tx<SessionMeta | undefined>(META_STORE, "readonly", (s) =>
    s.get(id),
  );
  if (!meta) return;
  await tx(META_STORE, "readwrite", (s) => s.put({ ...meta, name }));
}

export async function deleteSession(id: string): Promise<void> {
  await tx(META_STORE, "readwrite", (s) => s.delete(id));
  await tx(BLOB_STORE, "readwrite", (s) => s.delete(id));
}
