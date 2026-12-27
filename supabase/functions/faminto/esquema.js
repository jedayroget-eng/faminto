export const CONFIG = {
  // Fidelidade do cliente: pontos por real gasto; quanto vale cada ponto; máximo do pedido pagável com pontos
  venc_dia: 5, venc_aviso: 10, // acerto da comissão: dia do vencimento e com quantos dias avisar
  pontos_por_real: 1, ponto_vale: 2, pontos_max_pct: 50,
  // Nível pelo gasto dos últimos 12 meses
  niveis: [{ nome: 'Bronze', min: 0, mult: 1 }, { nome: 'Prata', min: 50000, mult: 1.25 }, { nome: 'Ouro', min: 150000, mult: 1.5 }, { nome: 'Diamante', min: 400000, mult: 2 }],
  // Desconto na comissão de quem vende mais (vendas dos últimos 30 dias)
  faixas: [{ nome: 'Início', min: 0, pct: 12 }, { nome: 'Cresce', min: 500000, pct: 11 }, { nome: 'Destaque', min: 1500000, pct: 10 }, { nome: 'Elite', min: 4000000, pct: 8 }],
};
