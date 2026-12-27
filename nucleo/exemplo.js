// Dados de EXEMPLO (lojas, pedidos e avaliações inventados) para testar as telas. Nunca usados na instalação real.
export const CONTAS = { cliente: 'cliente@exemplo.com', lojista: 'lojista@exemplo.com', dono: 'dono@exemplo.com' }, SENHA = 'faminto123';
export function semear(db, env, agora = Date.now()) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, h = env.hash(SENHA), D = 864e5;
  const usu = (nome, email, admin = 0) => db.get('INSERT INTO usuarios(nome,email,tel,senha,admin,criado) VALUES(?,?,?,?,?,?) RETURNING id', [nome, email, '(85) 90000-0000', h, admin, agora - 400 * D]).id;
  db.tx(() => {
    const cli = usu('Cliente Exemplo', CONTAS.cliente), loj = usu('Lojista Exemplo', CONTAS.lojista); usu('Dono do Faminto', CONTAS.dono, 1); const outros = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Felipe'].map((n, i) => usu(n + ' Exemplo', `c${i}@exemplo.com`));
    db.run("INSERT INTO enderecos(usuario,apelido,rua,numero,bairro,cidade,compl,ref) VALUES(?,'Casa','Rua das Flores','100','Centro','Cidade Exemplo','Apto 12','Perto da praça')", [cli]);
    const hor = JSON.stringify(Array(7).fill({ a: '00:00', f: '00:00' }));
    const g = (nome, min, max, ...ops) => ({ nome, min, max, ops: ops.map(([n, p, c]) => ({ nome: n, preco: p, custo: c ?? 0 })) });
    const ponto = g('Ponto da carne', 1, 1, ['Mal passada', 0], ['Ao ponto', 0], ['Bem passada', 0]), extra = g('Turbine seu burger', 0, 3, ['Bacon crocante', 600, 250], ['Queijo extra', 400, 160], ['Ovo', 300, 90]);
    const borda = g('Borda', 1, 1, ['Tradicional', 0], ['Recheada com catupiry', 900, 350]), acomp = g('Complementos', 0, 4, ['Granola', 0, 60], ['Banana', 0, 50], ['Leite em pó', 200, 90], ['Morango', 400, 180]);
    const lojas = [
      ['Brasa Burger', 'Burgers na brasa, pão macio e molho da casa.', 'Lanches', 'burger', 500, 8000, 2000, 30, 45, [['Burgers', 'Burger da casa', 'Pão brioche, 160 g de carne na brasa, queijo prato, alface, tomate e molho da casa.', 2490, null, 980, 'burger', [ponto, extra]], ['Burgers', 'Duplo com bacon', 'Dois discos de 120 g, cheddar cremoso, bacon crocante e cebola caramelizada.', 3290, 3690, 1420, 'burger', [ponto, extra]], ['Acompanhamentos', 'Batata rústica', 'Porção de 300 g com páprica e alecrim. Acompanha maionese verde.', 1790, null, 520, 'batata', []], ['Bebidas', 'Refrigerante lata', '350 ml, bem gelado.', 690, null, 310, 'refri', []]]],
      ['Forno da Praça', 'Pizza de massa fina, assada em forno a lenha.', 'Pizza', 'pizza', 700, null, 3000, 40, 55, [['Pizzas', 'Calabresa', 'Molho de tomate, muçarela, calabresa fatiada e cebola roxa. 8 fatias.', 4990, null, 1750, 'pizza', [borda]], ['Pizzas', 'Marguerita', 'Muçarela, tomate, manjericão fresco e azeite. 8 fatias.', 5290, null, 1690, 'pizza', [borda]], ['Bebidas', 'Refrigerante 2 litros', 'Para a mesa toda.', 1400, null, 820, 'refri', []]]],
      ['Açaí do Porto', 'Açaí batido na hora, do jeito que você montar.', 'Açaí', 'acai', 400, 5000, 1200, 20, 30, [['Copos', 'Açaí 300 ml', 'Açaí puro batido na hora. Escolha até 4 complementos.', 1490, null, 480, 'acai', [acomp]], ['Copos', 'Açaí 500 ml', 'O tamanho mais pedido. Escolha até 4 complementos.', 1990, 2290, 690, 'acai', [acomp]]]],
      ['Sabor de Casa', 'Comida caseira todos os dias.', 'Marmitas', 'marmita', 300, null, 1500, 30, 45, [['Marmitas', 'Frango grelhado', 'Arroz, feijão, frango grelhado, farofa e salada. 500 g.', 1990, null, 890, 'marmita', []], ['Marmitas', 'Carne de panela', 'Arroz, feijão, carne de panela com batata e salada. 500 g.', 2390, null, 1180, 'marmita', []], ['Doces', 'Bolo de cenoura', 'Fatia com cobertura de chocolate.', 990, null, 320, 'bolo', []]]],
      ['Koto Sushi', 'Sushi fresco, montado na hora.', 'Japonesa', 'sushi', 800, 12000, 3000, 40, 60, [['Combinados', 'Combinado 20 peças', '8 uramakis, 6 hossomakis, 4 niguiris e 2 sashimis.', 6490, null, 2790, 'sushi', []], ['Combinados', 'Uramaki salmão', '10 peças com salmão, cream cheese e gergelim.', 3490, null, 1490, 'sushi', []]]],
      ['Doce Encanto', 'Bolos e sobremesas.', 'Doces', 'bolo', 500, null, 1500, 30, 45, [['Bolos', 'Bolo de chocolate', 'Fatia generosa com calda quente.', 1490, null, 480, 'bolo', []]]]];
    lojas.forEach(([nome, descr, cat, arte, taxa, gr, min, a, b, itens], li) => {
      const id = db.get("INSERT INTO lojas(dono,nome,descr,cat,logo,capa,tel,endereco,taxa,gratis_acima,minimo,tmin,tmax,horarios,pix_chave,pix_nome,pix_cidade,status,criado) VALUES(?,?,?,?,?,?,'(85) 90000-0000','Rua Exemplo, 10 - Centro',?,?,?,?,?,?,'chave@exemplo.invalid',?,'CIDADE',?,?) RETURNING id",
        [loj, nome, descr, cat, 'arte:' + arte, 'arte:' + arte, taxa, gr, min, a, b, hor, nome, li === 5 ? 'pendente' : 'ativa', agora - 380 * D]).id;
      const its = itens.map(([sec, n, d, p, de, c, ft, gs]) => ({ n, p, c, gs, id: db.get('INSERT INTO itens(loja,secao,nome,descr,serve,preco,preco_de,custo,foto,grupos) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id', [id, sec, n, d, sec === 'Pizzas' ? 3 : 1, p, de, c, 'arte:' + ft, JSON.stringify(gs)]).id }));
      if (li === 5) return;
      const qtdPed = [230, 90, 70, 60, 40][li];
      for (let k = 0; k < qtdPed; k++) {
        const t = Math.min(agora - 3 * 36e5 - k * 6e4, Math.floor(agora - Math.pow(rnd(), 1.7) * 360 * D)), u = rnd() < .05 ? cli : outros[Math.floor(rnd() * 6)], ls = its.filter(() => rnd() < .45); if (!ls.length) ls.push(its[0]);
        let sub = 0, cu = 0; const it = ls.map(i => { const q = rnd() < .25 ? 2 : 1; sub += i.p * q; cu += i.c * q; return [i, q]; }), pct = 12, st = rnd() < .04 ? 'cancelado' : 'entregue', pts = Math.floor(sub / 100);
        const pid = db.get("INSERT INTO pedidos(usuario,loja,status,tipo,nome,tel,endereco,sub,taxa,total,pts_ganhos,com_pct,comissao,custo,pag,pago,historico,criado) VALUES(?,?,?,'entrega','Cliente de exemplo','(85) 90000-0000',?,?,?,?,?,?,?,?,?,1,?,?) RETURNING id",
          [u, id, st, JSON.stringify({ apelido: 'Casa', rua: 'Rua das Flores', numero: '100', bairro: 'Centro', cidade: 'Cidade Exemplo' }), sub, taxa, sub + taxa, pts, pct, Math.round(sub * pct / 100), cu, ['pix', 'pix', 'cartao', 'dinheiro'][Math.floor(rnd() * 4)], JSON.stringify([['novo', t], [st, t + 24e5]]), t]).id;
        for (const [i, q] of it) db.run('INSERT INTO pedido_itens(pedido,item,nome,qtd,unit,custo,ops,sel,obs) VALUES(?,?,?,?,?,?,?,?,?)', [pid, i.id, i.n, q, i.p, i.c, JSON.stringify(i.gs.filter(x => x.min).map(x => x.ops[0].nome)), JSON.stringify(i.gs.map(x => x.min ? [0] : [])), '']);
        if (st === 'entregue' && u === cli) { db.run('UPDATE usuarios SET pontos=pontos+? WHERE id=?', [pts, cli]); db.run('INSERT INTO pontos_mov(usuario,pedido,pts,motivo,criado) VALUES(?,?,?,?,?)', [cli, pid, pts, 'Ganhos no pedido', t]); }
        else if (st === 'entregue' && rnd() < .12) db.run('INSERT INTO avaliacoes(pedido,usuario,loja,nota,texto,resposta,criado) VALUES(?,?,?,?,?,?,?)', [pid, u, id, rnd() < .75 ? 5 : 4, ['Avaliação de exemplo: chegou quentinho.', 'Avaliação de exemplo: muito bom!', ''][Math.floor(rnd() * 3)], null, t + 36e5]);
      }
    });
    const cup = (loja, cod, d, tipo, v, teto, min, por, prim) => db.run('INSERT INTO cupons(loja,codigo,descr,tipo,valor,teto,minimo,por_usuario,primeiro) VALUES(?,?,?,?,?,?,?,?,?)', [loja, cod, d, tipo, v, teto, min, por, prim]);
    cup(null, 'FAMINTO10', '10% de desconto', 'pct', 10, 1500, 3000, 3, 0); cup(null, 'CHEGUEI', 'R$ 15,00 de desconto', 'valor', 1500, null, 4000, 1, 1); cup(1, 'BRASA', 'Entrega grátis', 'frete', 0, null, 2500, 5, 0);
  });
}
