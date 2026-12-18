const DATABASE_NAME = 'sheeva-fitness-workout-drafts';
const DATABASE_VERSION = 1;
const STORE_NAME = 'sessions';

let databasePromise;

const openDatabase = () => {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error('Offline workout storage is not available in this browser.'));
  }
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(
      request.error || new Error('Could not open offline workout storage.')
    );
    request.onblocked = () => reject(new Error('Offline workout storage is blocked by another tab.'));
  }).catch((error) => {
    databasePromise = undefined;
    throw error;
  });

  return databasePromise;
};

const runTransaction = async (mode, createRequest) => {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = createRequest(transaction.objectStore(STORE_NAME));
    let result;

    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () => reject(
      request.error || new Error('Could not update offline workout storage.')
    );
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(
      transaction.error || new Error('Could not update offline workout storage.')
    );
    transaction.onabort = () => reject(
      transaction.error || new Error('Offline workout storage was interrupted.')
    );
  });
};

export const saveWorkoutSessionDraft = (ownerId, draft) => {
  if (!ownerId || !draft?.sessionId) {
    return Promise.reject(new Error('A signed-in user and workout session are required.'));
  }
  return runTransaction('readwrite', (store) => store.put({
    ...draft,
    ownerId: String(ownerId),
    key: `${ownerId}:${draft.sessionId}`,
    updatedAt: new Date().toISOString(),
  }));
};

export const getWorkoutSessionDrafts = async (ownerId) => {
  if (!ownerId) return [];
  const records = await runTransaction('readonly', (store) => store.getAll());
  return records.filter((record) => record.ownerId === String(ownerId));
};

export const deleteWorkoutSessionDraft = (ownerId, sessionId) => {
  if (!ownerId || !sessionId) return Promise.resolve();
  return runTransaction(
    'readwrite',
    (store) => store.delete(`${ownerId}:${sessionId}`)
  );
};

export const clearWorkoutSessionDrafts = async (ownerId) => {
  if (!ownerId) return;
  const drafts = await getWorkoutSessionDrafts(ownerId);
  for (const draft of drafts) {
    await deleteWorkoutSessionDraft(ownerId, draft.sessionId);
  }
};
