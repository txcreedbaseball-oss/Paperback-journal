/* Keeps the whole app on the device. Raise VERSION with every release, or phones keep the old one. */
const VERSION = 4;
const CACHE = 'journal-' + VERSION;
const FILES = [
  "./",
  "index.html",
  "local.js",
  "video.js",
  "lib/mediabunny.js",
  "manifest.webmanifest",
  "icons/180.png",
  "icons/192.png",
  "icons/512.png",
  "map/base.json",
  "map/towns.json",
  "bible/1chronicles.json",
  "bible/1corinthians.json",
  "bible/1john.json",
  "bible/1kings.json",
  "bible/1peter.json",
  "bible/1samuel.json",
  "bible/1thessalonians.json",
  "bible/1timothy.json",
  "bible/2chronicles.json",
  "bible/2corinthians.json",
  "bible/2john.json",
  "bible/2kings.json",
  "bible/2peter.json",
  "bible/2samuel.json",
  "bible/2thessalonians.json",
  "bible/2timothy.json",
  "bible/3john.json",
  "bible/acts.json",
  "bible/amos.json",
  "bible/colossians.json",
  "bible/daniel.json",
  "bible/deuteronomy.json",
  "bible/ecclesiastes.json",
  "bible/ephesians.json",
  "bible/esther.json",
  "bible/exodus.json",
  "bible/ezekiel.json",
  "bible/ezra.json",
  "bible/galatians.json",
  "bible/genesis.json",
  "bible/habakkuk.json",
  "bible/haggai.json",
  "bible/hebrews.json",
  "bible/hosea.json",
  "bible/isaiah.json",
  "bible/james.json",
  "bible/jeremiah.json",
  "bible/job.json",
  "bible/joel.json",
  "bible/john.json",
  "bible/jonah.json",
  "bible/joshua.json",
  "bible/jude.json",
  "bible/judges.json",
  "bible/lamentations.json",
  "bible/leviticus.json",
  "bible/luke.json",
  "bible/malachi.json",
  "bible/mark.json",
  "bible/matthew.json",
  "bible/micah.json",
  "bible/nahum.json",
  "bible/nehemiah.json",
  "bible/numbers.json",
  "bible/obadiah.json",
  "bible/philemon.json",
  "bible/philippians.json",
  "bible/proverbs.json",
  "bible/psalms.json",
  "bible/revelation.json",
  "bible/romans.json",
  "bible/ruth.json",
  "bible/songofsolomon.json",
  "bible/titus.json",
  "bible/zechariah.json",
  "bible/zephaniah.json"
];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('journal-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())
));

const photo = (id, range) => new Promise(ok => {
  const none = () => ok(new Response('', { status: 404 })), q = indexedDB.open('paperback-journal', 1);
  q.onerror = none;
  /* the page makes the database; never leave an empty one behind */
  q.onupgradeneeded = () => q.transaction.abort();
  q.onsuccess = () => {
    const g = q.result.transaction('blobs').objectStore('blobs').get(id);
    g.onerror = none;
    g.onsuccess = () => { if (g.result?.size) return ok(clip(q.result, g.result, range)); q.result.close(); g.result ? ok(new Response(g.result.buf, { headers: { 'Content-Type': g.result.type } })) : none(); };
  };
});

/* a video, part by part; iPhones ask for it a range at a time and refuse to play without one */
const clip = (db, { id, type, size, step }, range) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  let a = 0, b = size - 1;
  if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, size - m[2]); }
  if (a > b) { db.close(); return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } }); }
  let at = a;
  const body = new ReadableStream({
    pull: c => new Promise((ok, no) => {
      const i = Math.floor(at / step), g = db.transaction('blobs').objectStore('blobs').get(`${id}.${i}`);
      g.onerror = () => { db.close(); no(g.error); };
      g.onsuccess = () => {
        if (!g.result) { db.close(); return no(new Error('missing part')); }
        const bit = new Uint8Array(g.result.buf).slice(at - i * step, b + 1 - i * step);
        c.enqueue(bit); at += bit.length;
        if (at > b) { db.close(); c.close(); }
        ok();
      };
    }),
    cancel: () => db.close()
  });
  const headers = { 'Content-Type': type, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' };
  if (m) headers['Content-Range'] = `bytes ${a}-${b}/${size}`;
  return new Response(body, { status: m ? 206 : 200, headers });
};

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const m = u.pathname.match(/\/_blob\/([\w-]+)$/);
  if (m) return e.respondWith(photo(m[1], e.request.headers.get('range')));
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
