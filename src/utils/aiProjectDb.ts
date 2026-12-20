import type {
  AiExportHistoryItem,
  AiIntroProject,
  SavedPromptEntry,
} from '../types/aiIntro';

const DB_NAME = 'streamora_ai_intro_studio_v1';
const DB_VERSION = 1;
const STORES = {
  PROJECTS: 'ai_projects',
  PROMPTS: 'saved_prompts',
  EXPORTS: 'ai_exports',
  META: 'ai_meta',
} as const;

function openAiDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.PROJECTS)) {
        db.createObjectStore(STORES.PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PROMPTS)) {
        db.createObjectStore(STORES.PROMPTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.EXPORTS)) {
        db.createObjectStore(STORES.EXPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open AI DB'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const db = await openAiDb();
    return await new Promise<T[]>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T[]) || []);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openAiDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openAiDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export async function listSavedAiProjects(): Promise<AiIntroProject[]> {
  const rows = await getAllFromStore<AiIntroProject>(STORES.PROJECTS);
  return rows.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function saveAiProjectToDb(project: AiIntroProject): Promise<void> {
  await putInStore(STORES.PROJECTS, project);
}

export async function deleteAiProjectFromDb(id: string): Promise<void> {
  await deleteFromStore(STORES.PROJECTS, id);
}

export async function listPromptEntries(): Promise<SavedPromptEntry[]> {
  const rows = await getAllFromStore<SavedPromptEntry>(STORES.PROMPTS);
  return rows.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function savePromptEntryToDb(
  entry: SavedPromptEntry
): Promise<void> {
  await putInStore(STORES.PROMPTS, entry);
}

export async function deletePromptEntryFromDb(id: string): Promise<void> {
  await deleteFromStore(STORES.PROMPTS, id);
}

export async function listAiExportHistory(): Promise<AiExportHistoryItem[]> {
  const rows = await getAllFromStore<AiExportHistoryItem>(STORES.EXPORTS);
  return rows.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function saveAiExportToDb(
  item: AiExportHistoryItem
): Promise<void> {
  await putInStore(STORES.EXPORTS, item);
}
