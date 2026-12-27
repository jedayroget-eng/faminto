// Versão de TESTE: roda o mesmo núcleo do servidor dentro do navegador, com dados de exemplo guardados só neste aparelho.
import { criarApi } from './nucleo/api.js'; import { semear, CONTAS, SENHA } from './nucleo/exemplo.js';
const aleat = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
const mist = s => { let a = 5381, b = 52711; for (const c of String(s)) { a = (a * 33) ^ c.charCodeAt(0); b = (b * 31) ^ c.charCodeAt(0); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); };
const env = { token: aleat, sha: mist, hash: mist, confere: (s, h) => mist(s) === h };
const idb = f => new Promise(ok => { try { const r = indexedDB.open('faminto', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onerror = () => ok(null); r.onsuccess = () => { try { const q = f(r.result.transaction('b', 'readwrite').objectStore('b')); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } }; } catch { ok(null); } });
const SQL = await initSqlJs(), salvo = await idb(s => s.get('db1')); let q = new SQL.Database(salvo || undefined);
const todos = (s, p = []) => { const t = q.prepare(s); try { t.bind(p); const r = []; while (t.step()) r.push(t.getAsObject()); return r; } finally { t.free(); } };
const db = { exec: s => q.exec(s), all: todos, get: (s, p) => todos(s, p)[0], run: (s, p = []) => { q.run(s, p); }, tx: f => { q.run('BEGIN'); try { const r = f(); q.run('COMMIT'); return r; } catch (e) { q.run('ROLLBACK'); throw e; } } };
const api = criarApi(db, env); if (!db.get('SELECT 1 x FROM usuarios')) { try { localStorage.removeItem('fam.token'); localStorage.removeItem('fam.cesta'); } catch {} semear(db, env); }
let t; const salvar = () => { clearTimeout(t); t = setTimeout(() => { const d = q.export(); idb(s => s.put(d, 'db1')); }, 400); }; salvar();
window.FAMINTO_LOCAL = { chamar: async (m, r, b, tk) => { const x = structuredClone(api.chamar(m, r, structuredClone(b || {}), tk)); if (m !== 'GET' && !['/cotar', '/busca'].includes(r)) salvar(); return x; }, foto: id => api.foto(id) || '',
  faixa: S => `<div class="demo"><span>Exemplo. Ver como:</span>${[['cliente', 'Cliente', ''], ['lojista', 'Lojista', 'minhaLoja'], ['dono', 'Dono', 'dono']].map(([k, r, x]) => `<button data-demo="${k}" data-x="${x}" class="${S.eu?.email === CONTAS[k] ? 'on' : ''}">${r}</button>`).join('')}</div>` };
document.addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (b) FAM.entrar(CONTAS[b.dataset.demo], SENHA, b.dataset.x); });
await import('./app.js');
