// 端末内データベース(IndexedDB)。写真はここにだけ保存する。
const DB = (() => {
  let dbp;
  function open() {
    if (!dbp) dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open('shorei-photos', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('cases', { keyPath: 'id' });
        db.createObjectStore('photos', { keyPath: 'id' }).createIndex('caseId', 'caseId');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }
  // 書き込みが確定(oncomplete)してから結果を返す
  async function run(stores, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      const req = fn(tx);
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('保存に失敗しました'));
    });
  }
  return {
    cases: () => run('cases', 'readonly', t => t.objectStore('cases').getAll()),
    getCase: id => run('cases', 'readonly', t => t.objectStore('cases').get(id)),
    putCase: c => run('cases', 'readwrite', t => t.objectStore('cases').put(c)),
    photos: caseId => run('photos', 'readonly', t => t.objectStore('photos').index('caseId').getAll(caseId)),
    allPhotos: () => run('photos', 'readonly', t => t.objectStore('photos').getAll()),
    getPhoto: id => run('photos', 'readonly', t => t.objectStore('photos').get(id)),
    putPhoto: p => run('photos', 'readwrite', t => t.objectStore('photos').put(p)),
    // 他の変更を上書きしないよう、読み込みと書き込みを1回の処理で行う。削除済みなら何もしない
    patchPhoto: (id, patch) => run('photos', 'readwrite', t => {
      const store = t.objectStore('photos');
      const req = store.get(id);
      req.onsuccess = () => { if (req.result) store.put({ ...req.result, ...patch }); };
    }),
    deletePhoto: id => run('photos', 'readwrite', t => t.objectStore('photos').delete(id)),
    async deleteCase(id) {
      const list = await this.photos(id);
      await run(['cases', 'photos'], 'readwrite', t => {
        list.forEach(p => t.objectStore('photos').delete(p.id));
        t.objectStore('cases').delete(id);
      });
    },
    // 復元はまとめて1回で書き込み、途中失敗なら何も変えない
    importAll: (cases, photos) => run(['cases', 'photos'], 'readwrite', t => {
      cases.forEach(c => t.objectStore('cases').put(c));
      photos.forEach(p => t.objectStore('photos').put(p));
    })
  };
})();
