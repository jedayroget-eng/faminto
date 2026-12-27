import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';
import { env } from './env.js';
import { atender } from './servidor.js';
import { bancoDe } from './banco.js';

// int8 e numeric chegam como número, não como texto
const numero = { to: 20, from: [20, 1700], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) };
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3, idle_timeout: 20, types: { numero } });
// conexão separada para o controle de tentativas, que não pode esperar a fila de gravação
const solta = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1, idle_timeout: 20, types: { numero } });
const roda = (c: any) => (s: string, p: unknown[]) => c.unsafe(s, p);

const rodar = (escreve: boolean, fn: (db: unknown) => unknown) => escreve
  // uma gravação por vez: evita cupom usado em dobro e pontos gastos duas vezes
  ? sql.begin(async (t: any) => { await t`select pg_advisory_xact_lock(727001)`; return await fn(bancoDe(roda(t), roda(solta))); })
  : fn(bancoDe(roda(sql), roda(solta)));

env.push.lib = webpush;
Deno.serve((req: Request) => atender(req, rodar));
