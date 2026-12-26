// 作ったキャラは、このスマホの中（IndexedDB）にだけ置く
const db = new Promise((done, fail) => { const r = indexedDB.open('photo-fighter', 1); r.onupgradeneeded = () => r.result.createObjectStore('chars', { keyPath: 'id' }); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error) })
const run = async (mode, f) => { const d = await db; return new Promise((done, fail) => { const t = d.transaction('chars', mode), q = f(t.objectStore('chars')); t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => fail(t.error) }) }
export const allChars = async () => (await run('readonly', (s) => s.getAll())).sort((a, b) => a.made - b.made)
export const saveChar = (c) => run('readwrite', (s) => s.put(c))
export const removeChar = (id) => run('readwrite', (s) => s.delete(id))
