// Liga as regras do app ao Postgres. `cli` roda SQL no formato ($1,$2…) e devolve as linhas.
const pg = s => { let n = 0; return s.replace(/\?/g, () => '$' + ++n); };
export function bancoDe(cli, fora) {
  const all = (s, p = []) => cli(pg(s), p);
  return { all, get: async (s, p) => (await all(s, p))[0], run: async (s, p) => { await all(s, p); }, tx: f => f(),
    solto: async (s, p = []) => (await fora(pg(s), p))[0] };
}
