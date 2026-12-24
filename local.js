/* Runs only outside Claude. Gives the journal the same storage calls it uses there, kept on this device in IndexedDB. */
if (!window.claude?.use) {
  window.LOCAL = true;
  const open = new Promise((ok, no) => {
    const q = indexedDB.open('paperback-journal', 1);
    q.onupgradeneeded = () => {
      q.result.createObjectStore('docs', { keyPath: ['c', 'id'] }).createIndex('c', 'c');
      q.result.createObjectStore('blobs', { keyPath: 'id' });
    };
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
  /* resolves only when the write has really landed */
  const run = async (store, mode, fn) => {
    const db = await open;
    return new Promise((ok, no) => {
      const t = db.transaction(store, mode), r = fn(t.objectStore(store));
      t.oncomplete = () => ok(r?.result);
      t.onerror = t.onabort = () => no({ code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable' });
    });
  };
  const watch = new Map;
  const tell = async c => {
    const rows = await run('docs', 'readonly', s => s.index('c').getAll(c));
    const snap = { docs: rows.map(r => ({ id: r.id, exists: true, data: () => r.d })), metadata: { fromCache: false, hasPendingWrites: false } };
    (watch.get(c) || []).forEach(f => f(snap));
  };
  const db = {
    collection: c => ({
      doc: id => ({
        set: async d => { await run('docs', 'readwrite', s => s.put({ c, id, d: JSON.parse(JSON.stringify(d)) })); tell(c); },
        delete: async () => { await run('docs', 'readwrite', s => s.delete([c, id])); tell(c); }
      }),
      onSnapshot: (next, fail) => { watch.set(c, [...(watch.get(c) || []), next]); tell(c).catch(e => fail?.(e)); }
    })
  };
  const assets = {
    upload: async (blob, o = {}) => {
      const id = o.id || [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      const type = o.type || blob.type, full = e => ({ code: e.code === 'quota_exceeded' ? 'quota_or_state' : 'store_unavailable' });
      /* videos are kept in 1 MB parts, so playing one never loads the whole file; the last write makes it count */
      if (/^video\//.test(type)) {
        const step = 1048576;
        try {
          for (let i = 0; i * step < blob.size; i++) { const buf = await blob.slice(i * step, (i + 1) * step).arrayBuffer(); await run('blobs', 'readwrite', s => s.put({ id: `${id}.${i}`, buf })); }
          await run('blobs', 'readwrite', s => s.put({ id, type, size: blob.size, step }));
        } catch (e) { await assets.delete(id).catch(() => {}); throw full(e); }
        return { id };
      }
      const buf = await blob.arrayBuffer();
      try { await run('blobs', 'readwrite', s => s.put({ id, type, buf })); }
      catch (e) { throw full(e); }
      return { id };
    },
    delete: async id => { await run('blobs', 'readwrite', s => { s.delete(IDBKeyRange.bound(id + '.', id + '.~')); return s.delete(id); }); return { deleted: true }; }
  };
  const downloads = {
    save: async ({ filename, data }) => {
      const type = filename.endsWith('.json') ? 'application/json' : 'text/plain', file = new File([data], filename, { type });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return { status: 'saved' }; }
        catch (e) { throw { code: e.name === 'AbortError' ? 'declined' : 'needs_tap' }; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return { status: 'saved' };
    }
  };
  /* photos come from the service worker; without one, hand them over as object URLs */
  window.BLOB = './_blob/';
  window.LOCAL_READY = (async () => {
    navigator.storage?.persist?.().catch(() => {});
    const sw = navigator.serviceWorker;
    if (sw) try {
      await sw.register('./sw.js');
      if (!sw.controller) await Promise.race([new Promise(r => sw.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 2500))]);
      if (sw.controller) return [];
    } catch {}
    const rows = await run('blobs', 'readonly', s => s.getAll()).catch(() => []);
    const part = new Map(rows.map(r => [r.id, r.buf]));
    return rows.filter(r => !r.id.includes('.')).map(r => [r.id, URL.createObjectURL(new Blob(r.size ? Array.from({ length: Math.ceil(r.size / r.step) }, (_, i) => part.get(`${r.id}.${i}`)) : [r.buf], { type: r.type }))]);
  })();
  window.claude = { use: async n => ({ db, assets, downloads, user: { id: async () => 'me' } })[n] || null };
}
