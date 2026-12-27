// Gera o "copia e cola" do Pix (padrão BR Code) com valor e identificação do pedido.
const limpa = (s, n) => String(s || '').normalize('NFD').replace(/[^\x20-\x7e]/g, '').trim().slice(0, n);
const c = (id, v) => id + String(v.length).padStart(2, '0') + v;
export function crc16(s) {
  let r = 0xffff;
  for (const ch of s) { r ^= ch.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) r = r & 0x8000 ? ((r << 1) ^ 0x1021) & 0xffff : (r << 1) & 0xffff; }
  return r.toString(16).toUpperCase().padStart(4, '0');
}
export function pixCopiaCola({ chave, nome, cidade, centavos, txid }) {
  const s = c('00', '01') + c('26', c('00', 'br.gov.bcb.pix') + c('01', limpa(chave, 77))) + c('52', '0000') + c('53', '986') + c('54', (centavos / 100).toFixed(2)) +
    c('58', 'BR') + c('59', limpa(nome, 25) || 'LOJA') + c('60', limpa(cidade, 15) || 'BRASIL') + c('62', c('05', limpa(txid, 25).replace(/[^A-Za-z0-9]/g, '') || '***')) + '6304';
  return s + crc16(s);
}
