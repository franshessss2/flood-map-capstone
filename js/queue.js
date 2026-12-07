const scope = () => new URL("./", location.href).pathname;
let databasePromise;

function database() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const opening = indexedDB.open("ppfm-report-queue:" + scope(), 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore("reports", { keyPath: "id" });
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    }).catch(() => {
      databasePromise = null;
      throw new Error("Offline storage is unavailable in this browser.");
    });
  }
  return databasePromise;
}

async function run(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("reports", mode);
    const request = operation(transaction.objectStore("reports"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(new Error("Could not update the local report queue."));
  });
}

export const queue = {
  async list(target) {
    return (await run("readonly", store => store.getAll()))
      .filter(entry => entry.target === target)
      .sort((first, second) => first.enqueued - second.enqueued);
  },
  async save(entry) {
    await run("readwrite", store => store.put(entry));
  },
  async remove(id) {
    await run("readwrite", store => store.delete(id));
  }
};
