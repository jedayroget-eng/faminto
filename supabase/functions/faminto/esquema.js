export const CONFIG = {
  // Fidelidade do cliente: pontos por real gasto; quanto vale cada ponto; máximo do pedido pagável com pontos
  venc_dia: 5, venc_aviso: 10, // acerto mensal: dia do vencimento e com quantos dias avisar
  pontos_por_real: 10, ponto_vale: 2, pontos_max_pct: 50,
  // Loja de pontos: o que o cliente troca (uma recompensa por pedido). Com 10 pontos por real, 5.000 = R$ 500 em pedidos
  recompensas: { frete: { pts: 5000 }, desconto: { pts: 10000, pct: 10 } },
  // Nível pelo gasto dos últimos 12 meses
  niveis: [{ nome: 'Bronze', min: 0, mult: 1 }, { nome: 'Prata', min: 50000, mult: 1 }, { nome: 'Ouro', min: 150000, mult: 1 }, { nome: 'Diamante', min: 400000, mult: 1 }],
  // Planos da loja (mensalidade em centavos): o 1º mês é o inicial; depois a loja escolhe mensal ou comissao
  planos: { inicial: { mensal: 4990, pct: 3 }, mensal: { mensal: 9990, pct: 3 }, comissao: { mensal: 0, pct: 6 } },
};
