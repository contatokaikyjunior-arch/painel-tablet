'use strict';
// Entende frases em português (ditadas ou digitadas) e muda os dados. Roda no Scriptable, sem nada de navegador.
// Regra: na dúvida, não anota e diz o que faltou. A resposta sempre conta o que foi gravado.
const Comandos = (() => {
  const p2 = n => String(n).padStart(2, '0');
  const dia = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const mais = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const SEM = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  const SEMA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const CAMPOS = ['tipo', 'projeto', 'texto', 'prazo', 'feito', 'criado', 'quant', 'passo', 'andou', 'pri'];
  // sem acento e minúsculo, letra por letra: as posições continuam iguais às do original
  const plano = s => [...s].map(c => c.length === 1 ? (c.normalize('NFD')[0] || c).toLowerCase() : '  ').join('');
  const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* números por extenso */
  const NUM = { dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
  function numeros(s) {
    const t = s.split(/(\s+|[,:;.!?])/), r = [];
    for (let i = 0; i < t.length; i++) {
      let v = NUM[plano(t[i])];
      if (v === undefined) { r.push(t[i]); continue; }
      // "cento e vinte e cinco": soma enquanto a parte seguinte for menor
      let fim = i, ult = v;
      while (/^\s+$/.test(t[fim + 1] || '') && plano(t[fim + 2] || '') === 'e' && /^\s+$/.test(t[fim + 3] || '')) {
        const w = plano(t[fim + 4] || ''), x = w === 'um' || w === 'uma' ? 1 : NUM[w];
        if (!x || !((ult >= 100 && x < 100) || (ult >= 20 && ult < 100 && x < 10))) break;
        v += x; ult = x; fim += 4;
      }
      r.push(String(v)); i = fim;
    }
    return r.join('');
  }

  /* frase em trabalho: tira pedaços do original pelas posições do texto sem acento */
  class Frase {
    constructor(s) { this.o = numeros(s.normalize('NFC')).replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim(); }
    get n() { return plano(this.o); }
    tira(re) {
      const m = this.n.match(re);
      if (!m) return null;
      this.o = (this.o.slice(0, m.index) + ' ' + this.o.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
      return m;
    }
    corta(i, f) { this.o = (this.o.slice(0, i) + ' ' + this.o.slice(f)).replace(/\s+/g, ' ').trim(); }
    limpa() { return this.o.replace(/^[\s,:;.\-]+|[\s,:;.\-]+$/g, '').replace(/\s+([,:;])/g, '$1').trim(); }
  }

  // passado: em gasto e estudo, "na sexta" e "dia 26" são os que já passaram
  function tiraData(f, hoje, passado) {
    if (f.tira(/(?:\b(?:para|pra) )?\bdepois de amanha\b/)) return dia(mais(hoje, 2));
    if (f.tira(/(?:\b(?:para|pra) )?\bamanha\b/)) return dia(mais(hoje, 1));
    if (f.tira(/(?:\b(?:para|pra) )?\bontem\b/)) return dia(mais(hoje, -1));
    if (f.tira(/(?:\b(?:para|pra) )?\bhoje\b/)) return dia(hoje);
    let m = f.tira(/\b(?:(?:para|pra|ate) )?(?:n?[ao] |nest[ae] )?(?:proxim[ao] )?(segunda|terca|quarta|quinta|sexta)[- ]feira\b/)
      || f.tira(/\b(?:na|no|nesta|neste|para|pra|ate|para a|pra a|ate a|para o|ate o) (?:proxim[ao] )?(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b(?! via| vez| parcela| parte)/);
    if (m) { const a = SEM.indexOf(m[1]); return dia(mais(hoje, passado ? -(((hoje.getDay() - a + 7) % 7) || 7) : ((a - hoje.getDay() + 7) % 7) || 7)); }
    m = f.tira(new RegExp(`\\b(?:(?:para|pra|ate) )?(?:o |no )?dia (\\d{1,2})(?: (?:de|do) (${MES.join('|')}|\\d{1,2}))?\\b`));
    if (m && +m[1] >= 1 && +m[1] <= 31) {
      let mes = hoje.getMonth(), a = hoje.getFullYear();
      if (m[2]) { mes = MES.includes(m[2]) ? MES.indexOf(m[2]) : +m[2] - 1; if (passado) { if (new Date(a, mes, +m[1]) > hoje) a--; } else if (new Date(a, mes, +m[1]) < hoje) a++; }
      else if (passado) { if (+m[1] > hoje.getDate()) mes--; }
      else if (+m[1] < hoje.getDate()) mes++;
      const d = new Date(a, mes, +m[1]);
      return d.getDate() === +m[1] ? dia(d) : null;
    }
    return null;
  }
  function falaDia(s, hoje) {
    const [a, m, d] = s.split('-').map(Number), x = new Date(a, m - 1, d), k = Math.round((x - mais(hoje, 0)) / 864e5);
    return k === 0 ? 'hoje' : k === 1 ? 'amanhã' : k === -1 ? 'ontem' : k > 1 && k < 7 ? SEMA[x.getDay()] : `dia ${d} do ${m}`;
  }

  /* nomes parecidos: a Siri pode escrever separado um nome que é junto */
  function dist(a, b) {
    let l = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const k = [i];
      for (let j = 1; j <= b.length; j++) k[j] = Math.min(l[j] + 1, k[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      l = k;
    }
    return l[b.length];
  }
  const singular = s => s.replace(/oes$/, 'ao').replace(/s$/, '');
  function achaNome(f, nomes) {
    const pal = [...f.n.matchAll(/[a-z0-9]+/g)].map(m => [m[0], m.index, m.index + m[0].length]);
    let melhor = null;
    for (const x of nomes) {
      const alvo = singular(plano(x.nome).replace(/[^a-z0-9]/g, ''));
      if (!alvo) continue;
      const max = alvo.length < 5 ? 0 : Math.max(1, Math.floor(alvo.length / 6));
      for (let i = 0; i < pal.length; i++) for (let j = i; j < Math.min(pal.length, i + 6); j++) {
        const junto = singular(pal.slice(i, j + 1).map(p => p[0]).join(''));
        if (Math.abs(junto.length - alvo.length) > max) continue;
        const e = dist(junto, alvo);
        if (e <= max && (!melhor || e < melhor.e || (e === melhor.e && alvo.length > melhor.t))) melhor = { x, e, t: alvo.length, i: pal[i][1], f: pal[j][2] };
      }
    }
    return melhor;
  }
  function tiraNome(f, nomes) {
    const m = achaNome(f, nomes);
    if (!m) return null;
    const antes = f.n.slice(0, m.i).match(/(?:\b(?:no|na|em|para|pra|pro|ao|do|da|de|o|a|projeto|dentro)\s+)*$/);
    f.corta(m.i - antes[0].length, m.f);
    return m.x;
  }

  /* comparar com uma tarefa ou rotina que já existe */
  const VAZIAS = new Set('a o as os e de do da dos das com em no na nos nas para pra por um uma que eu ja minha meu tarefa tarefas rotina feita feito como mais'.split(' '));
  const tokens = s => (plano(s).match(/[a-z0-9]+/g) || []).filter(w => !VAZIAS.has(w) && !/^\d+$/.test(w));
  const parece = (a, b) => {
    if (a === b) return true;
    let k = 0; while (k < a.length && a[k] === b[k]) k++;
    return k >= 4 && k >= Math.min(a.length, b.length) * .6;
  };
  function procurar(texto, lista) {
    const q = tokens(texto);
    if (!q.length) return [];
    const notas = lista.map(x => {
      const t = tokens(x.nome), c = q.filter(w => t.some(y => parece(w, y))).length;
      return { x, nota: c / q.length, cobre: c / Math.max(1, t.length) };
    }).filter(n => n.nota >= .6).sort((a, b) => b.nota - a.nota || b.cobre - a.cobre);
    return notas.filter(n => n.nota === notas[0].nota && n.cobre === notas[0].cobre).map(n => n.x);
  }

  /* trabalho */
  const porCriado = (x, y) => (+x.criado || 0) - (+y.criado || 0) || (x.id < y.id ? -1 : 1);
  const porPri = (x, y) => (x.pri || 2) - (y.pri || 2) || porCriado(x, y);
  function degrau(q, p) {
    if (p > 0 && p <= q && q / p <= 10) return p;
    if (q <= 10) return 1;
    for (let b = 1; ; b *= 10) for (const n of [1, 2, 5]) if (q / (n * b) <= 5) return n * b;
  }
  const UNID = /^(horas?|hs?|minutos?|min|reais|dias?|semanas|meses|anos|quartos|metros|andares|por)$/;
  function tiraPri(f) {
    const m = f.tira(/\b(?:com |em |de |para |e )?(?:a )?prioridade (?:para |pra |e )?(alta|maxima|normal|media|baixa)\b/) || f.tira(/\b(?:com |em |de |para |e )?(alta|baixa) prioridade\b/) || (/\b(?:e )?(?:muito )?urgente\b/.test(f.n) && f.tira(/\b(?:e )?(?:muito )?urgente\b/) && [0, 'alta']) || f.tira(/[,:]\s*(alta|baixa|normal)$/);
    return m ? /alta|maxima/.test(m[1]) ? '1' : m[1] === 'baixa' ? '3' : '' : null;
  }

  /* finanças */
  const CATS = [
    ['Comida fora', /ifood|lanche|restaurante|pizza|almoc|jantar|janta|hamburg|padaria|cafe|acai|sorvete|marmita/],
    ['Mercado', /mercado|feira|acougue|hortifruti|compras do mes/],
    ['Transporte', /uber|gasolina|combustivel|onibus|posto|estacionamento|pedagio|oficina|taxi|metro\b|etanol|carro|moto/],
    ['Contas', /\bluz\b|energia|\bagua\b|internet|celular|telefone|boleto|cartao|assinatura|fatura/],
    ['Casa', /aluguel|condominio|\bcasa\b|movel|moveis|\bgas\b|limpeza/],
    ['Saúde', /farmacia|remedio|medic|dentista|consulta|academia|exame|plano de saude/],
    ['Estudos', /curso|livro|faculdade|escola|\baula/],
    ['Lazer', /cinema|show|jogo|viagem|festa|\bbar\b|netflix|spotify|passeio/],
  ];
  const ENTRA = [['Salário', /salario|pagamento do mes/], ['Vendas', /vend|comissao/], ['Freela', /freela|servico|bico/]];
  function tiraValor(f) {
    let m = f.tira(/(?:\br\$ ?|r\$ ?)?\b(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?: (mil)\b)?(?: (reais|real|contos?|pila|centavos?)\b)?(?: e (\d{1,2})(?: centavos\b| ?(?=$| no | na | em | com | de | do | da )))?/);
    if (!m) return 0;
    if (/^centavo/.test(m[4] || '')) return +m[1];
    let c = +m[1].replace(/\./g, '') * 100 * (m[3] ? 1000 : 1);
    if (m[2]) c += +m[2].padEnd(2, '0'); else if (m[5]) c += +m[5];
    return Math.round(c);
  }
  const reais = c => 'R$ ' + String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.') + (c % 100 ? ',' + p2(c % 100) : '');

  /* só no tablet, onde estão os valores. fin: {hoje, gastou, entrou, cats, saldo, contas: [{nome, valor, quando}]} */
  function financas(n, x) {
    if (/pagar|venc|boleto|quais.*conta|que conta/.test(n)) return x.contas.length ? `Em aberto: ${junta(x.contas.slice(0, 5).map(c => `${c.nome}, ${reais(c.valor)}, ${c.quando}`))}${x.contas.length > 5 ? `, e mais ${x.contas.length - 5}` : ''}.` : 'Nenhuma conta em aberto nos próximos dias.';
    if (/saldo|no banco|nas contas|quanto (eu )?tenho/.test(n) && x.saldo !== null) return `Você tem ${reais(x.saldo)} nas contas.`;
    if (/sobr|saldo/.test(n)) return x.entrou >= x.gastou ? `Sobram ${reais(x.entrou - x.gastou)} neste mês.` : `Neste mês saiu ${reais(x.gastou - x.entrou)} a mais do que entrou.`;
    if (/receb|entrou/.test(n)) return `Entrou ${reais(x.entrou)} neste mês.`;
    if (/\bhoje\b/.test(n)) return x.hoje ? `Hoje você gastou ${reais(x.hoje)}.` : 'Nenhum gasto hoje.';
    const c = CATS.map(k => k[0]).find(k => new RegExp('\\b' + plano(k) + '\\b').test(n)) || (CATS.find(k => k[1].test(n.replace(/\bcontas?\b/g, ''))) || [])[0];
    if (c) return x.cats[c] ? `${reais(x.cats[c])} em ${c} neste mês.` : `Nada em ${c} neste mês.`;
    const m = Object.entries(x.cats).sort((a, b) => b[1] - a[1])[0];
    return x.gastou ? `Neste mês saiu ${reais(x.gastou)} e entrou ${reais(x.entrou)}.${m ? ` O maior gasto é ${m[0]}, com ${reais(m[1])}.` : ''}` : 'Nenhum gasto lançado neste mês.';
  }

  const ajuda = p => 'Você pode dizer: ' + (p ? p.nome : 'nome do projeto') + ', contato com 50 pessoas, prioridade alta. Fiz 20 contatos. Terminei a vistoria. Apagar a vistoria. O que tenho hoje? Gastei 30 no mercado. Recebi 500 de aluguel. Fiz a academia. Estudei 40 minutos. Ou: desfazer.';
  const junta = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];

  /** dados: {trab, nomes, ultimo}. Devolve {fala, trab, op, ultimo}. Não altera o que recebe. */
  function interpretar(frase, dados, agora = new Date()) {
    const hoje = mais(agora, 0), D = dia(hoje), ms = +agora;
    const trab = JSON.parse(JSON.stringify({ v: 1, tarefas: dados.trab.tarefas || [], apagadas: dados.trab.apagadas || {} }));
    const nomes = dados.nomes || {}, desf = [];
    const novoId = ms.toString(36) + 's' + Math.floor(Math.random() * 1e6).toString(36);
    const projetos = trab.tarefas.filter(t => t.tipo === 'projeto').sort(porCriado).map(t => ({ ...t, nome: t.texto }));
    const itens = trab.tarefas.filter(t => t.tipo !== 'projeto' && projetos.some(p => p.id === t.projeto));
    const doProjeto = (l, p) => p ? l.filter(t => t.projeto === p.id) : l;
    const nomeP = t => projetos.find(p => p.id === t.projeto).nome;
    const mudar = (t, novo) => { desf.push({ id: t.id, antes: { ...t } }); Object.assign(t, novo, { em: Math.max(ms, (+t.em || 0) + 1) }); };
    const criar = t => { desf.push({ id: t.id, antes: null }); trab.tarefas.push({ ...t, em: ms }); };
    const tirar = t => { desf.push({ id: t.id, antes: { ...t } }); trab.tarefas = trab.tarefas.filter(x => x.id !== t.id); trab.apagadas[t.id] = Math.max(ms, (+t.em || 0) + 1); };
    const comTrab = fala => ({ fala, trab, ultimo: { trab: desf } });
    const comOp = (op, fala) => ({ fala, op: { id: novoId, em: ms, ...op }, ultimo: { op: novoId } });
    const qual = l => ({ fala: `Achei mais de uma: ${junta(l.slice(0, 4).map(x => x.nome))}. Diga o nome mais completo. Não mudei nada.` });
    const f = new Frase(frase), f0 = String(frase).normalize('NFC').trim();
    f.tira(/^(?:oi|ola|ei|por favor|painel)[, ]+/);
    // "Projeto: fiz 10 contatos" vale o mesmo que "fiz 10 contatos em Projeto"
    const g0 = new Frase(f.o), p0 = achaNome(g0, projetos);
    if (p0 && !f.n.slice(0, p0.i).replace(/\b(no|na|em|projeto)\b/g, '').trim()) {
      const r = f.o.slice(p0.f).replace(/^[\s,:;.\-]+/, '');
      if (/^(?:eu )?(?:ja )?(fiz|terminei|conclui|finalizei|completei|cheguei|avancei|mais \d|apag|exclu|remov|mud\w* a prioridade|o que|falta)/.test(plano(r))) f.o = `${r} em ${p0.x.nome}`;
    }
    const n = f.n;
    if (!f.limpa()) return { fala: 'Não ouvi nada. ' + ajuda(projetos[0]) };
    if (/^(ajuda|me ajuda|socorro|o que (voce|vc) (faz|sabe)|comandos)/.test(n)) return { fala: ajuda(projetos[0]) };

    if (/^(desfaz|desfac|desfaca|volta atras|cancela(r)?( isso| o ultimo| a ultima)?$)/.test(n)) {
      const u = dados.ultimo;
      if (!u) return { fala: 'Não há nada para desfazer.' };
      if (u.op) return { fala: 'Desfeito.', op: { id: novoId, em: ms, op: 'desfazer', alvo: u.op }, ultimo: null };
      for (const { id, antes } of u.trab) {
        const t = trab.tarefas.find(x => x.id === id), em = Math.max(ms, (t ? +t.em || 0 : 0) + 1, (trab.apagadas[id] || 0) + 1);
        trab.tarefas = trab.tarefas.filter(x => x.id !== id);
        if (antes) { delete trab.apagadas[id]; trab.tarefas.push({ ...antes, em }); } else trab.apagadas[id] = em;
      }
      return { fala: 'Desfeito.', trab, ultimo: null };
    }
    // compra vinda da Carteira do iPhone: valor e loja chegam prontos, sem data nem projeto para procurar
    let c0 = f0.match(/^(?:cartao|compra|apple pay)[ :]+(-?)(?:R\$|BRL)?\s*([\d.,]+)\s*(?:R\$|BRL)?\s*(?:em|no|na|\||,|:)\s*(.*)$/i);
    if (c0) {
      const v = c0[2], fim = v.match(/[.,](\d{1,2})$/), valor = +(v.replace(/[.,]\d{1,2}$/, '').replace(/\D/g, '') || 0) * 100 + (fim ? +fim[1].padEnd(2, '0') : 0);
      if (!valor || c0[1]) return { fala: 'A compra veio sem valor. Não anotei.' };
      const desc = maiuscula(c0[3].trim().toLowerCase()).slice(0, 80) || 'Compra no cartão', cat = (CATS.find(c => c[1].test(plano(desc))) || ['Outros'])[0];
      return comOp({ op: 'lanc', tipo: 'gasto', valor, cat, desc, data: D }, `Gasto de ${reais(valor)}, ${desc}, em ${cat}.`);
    }
    /* começo e fim de um estudo, para as automações de abrir e fechar um app */
    if (/^(comec(ei|ar|ando)|inici(ei|ar|ando)|vou) (a |de )?(ler|estudar|estudo|leitura|lendo|estudando)\b/.test(n)) {
      f.tira(/^\w+ (?:a |de )?\w+\b/); f.tira(/\b(?:agora|hoje)$/);
      const es = nomes.estudos || [], l = f.limpa() ? procurar(f.limpa(), es) : es.length === 1 ? es : [];
      if (l.length > 1) return qual(l);
      return comOp({ op: 'inicio', item: l[0] ? l[0].id : '' }, `Cronômetro ligado${l[0] ? ' para ' + l[0].nome : ''}.`);
    }
    if (/^(parei|par(ar|a)|termin(ei|ar)|encerr(ei|ar)) (de |o |a )?(ler|estudar|estudo|leitura)\b/.test(n)) return comOp({ op: 'fim' }, 'Cronômetro parado. O tempo entra nos Estudos.');
    /* conta a pagar pelo nome, sem dizer o valor */
    if (/^(?:eu )?(?:ja )?paguei\b/.test(n) && !/\d/.test(n)) {
      const g = new Frase(f.o); g.tira(/^(?:eu )?(?:ja )?paguei\b/); g.tira(/^ ?(?:a |o )?(?:conta |boleto |fatura )?(?:de |do |da )?/);
      const l = procurar(g.limpa(), nomes.contas || []);
      if (l.length > 1) return qual(l);
      if (l[0]) return comOp({ op: 'pagar', item: l[0].id, data: D }, `${l[0].nome} paga.`);
    }
    if (/^(me )?(lembr[ae]|lembrar)\b/.test(n)) return { fala: 'Lembrete é direto com a Siri, sem o Painel. Diga: E aí Siri, me lembre de. Ele aparece no tablet do mesmo jeito.' };

    /* perguntas, antes de tudo que grava */
    if (/^(o que|oque|qual|quais|quanto|quantos|quantas|como (esta|estao|ta|anda)|falta (algo|alguma|muit)|faltam|tem algo|tem alguma|tenho (algo|alguma|o que)|me (mostra|diz|fala)|(lista|liste|listar|mostra|mostre|mostrar) (o que|as|os|minhas|meu|tudo))\b/.test(n) || /\?\s*$/.test(frase)) {
      if (dados.fin && /gast|dinheiro|saldo|receb|entrou|conta|sobr|\btenho no|banco|fatura|venc/.test(n)) return { fala: financas(n, dados.fin) };
      if (/gast|dinheiro|saldo|receb|conta/.test(n)) return { fala: 'Os valores das finanças ficam só no tablet. Por aqui eu só anoto.' };
      const am = /\bamanha\b/.test(n), alvo = tiraData(f, hoje) || D, p = tiraNome(f, projetos);
      const l = doProjeto(itens, p).filter(t => !t.feito && (alvo > D ? t.prazo === alvo : !t.prazo || t.prazo <= D)).sort(porPri);
      if (!l.length) return { fala: `Nada em aberto ${p ? 'em ' + p.nome + ' ' : 'nos Projetos '}para ${am ? 'amanhã' : falaDia(alvo, hoje)}.` };
      const diz = t => t.texto + (t.quant ? ` (${+t.andou || 0} de ${t.quant})` : '');
      if (/\bagora\b|primeir/.test(n)) return { fala: `Agora: ${diz(l[0])}, em ${nomeP(l[0])}.` };
      return { fala: (p ? [p] : projetos).map(q => [q, l.filter(t => t.projeto === q.id)]).filter(x => x[1].length).map(([q, k]) => `${q.nome}: ${junta(k.slice(0, 6).map(diz))}${k.length > 6 ? `, e mais ${k.length - 6}` : ''}.`).join(' ') };
    }

    /* finanças */
    let m = n.match(/^(?:eu )?(?:hoje |ontem )?(?:eu )?(gastei|paguei|comprei|gasto|recebi|ganhei|vendi|entrou|entrada(?= de (?:r\$ ?)?\d))\b/);
    if (m) {
      const entra = /recebi|ganhei|vendi|entr/.test(m[1]), data = tiraData(f, hoje, true) || D, valor = tiraValor(f);
      if (!valor) return { fala: 'Faltou o valor. Diga, por exemplo: gastei 30 no mercado.' };
      if (data > D) return { fala: 'Só anoto dinheiro de hoje ou de antes. Não anotei.' };
      f.tira(/\b(?:eu )?(gastei|paguei|gasto|recebi|ganhei|entrou|entrada)\b/); f.tira(/^(?:de |do |da |no |na |em |com |o |a |um |uma |por )+/); f.tira(/\bpor$/);
      const desc = maiuscula(f.limpa()).slice(0, 80), cat = ((entra ? ENTRA : CATS).find(c => c[1].test(plano(desc))) || ['Outros'])[0];
      return comOp({ op: 'lanc', tipo: entra ? 'entrada' : 'gasto', valor, cat: m[1] === 'vendi' ? 'Vendas' : cat, desc, data },
        `${entra ? 'Entrada' : 'Gasto'} de ${reais(valor)}${desc ? ', ' + desc : ''}, em ${m[1] === 'vendi' ? 'Vendas' : cat}${data === D ? '' : ', ' + falaDia(data, hoje)}.`);
    }

    /* estudos */
    if (/^(?:eu )?(?:hoje |ontem )?estudei\b/.test(n)) {
      const data = tiraData(f, hoje, true) || D;
      let min = 0, x;
      if ((x = f.tira(/\b(\d{1,2}|uma) ?(?:horas?|h)\b(?: e (meia|\d{1,2})(?: ?min(?:utos)?)?)?/))) min = (x[1] === 'uma' ? 1 : +x[1]) * 60 + (x[2] === 'meia' ? 30 : +x[2] || 0);
      else if (f.tira(/\bmeia hora\b/)) min = 30;
      else if ((x = f.tira(/\b(\d{1,4}) ?min(?:utos?)?\b/))) min = +x[1];
      if (!min || min > 1440) return { fala: 'Faltou o tempo. Diga, por exemplo: estudei 40 minutos.' };
      f.tira(/\bestudei\b/);
      const es = nomes.estudos || [], l = procurar(f.limpa(), es), resto = tokens(f.limpa()).length;
      if (l.length > 1) return qual(l);
      const e = l[0] || (es.length === 1 && !resto ? es[0] : null);
      if (!e) return { fala: es.length ? `Diga também o quê: ${junta(es.slice(0, 5).map(y => y.nome))}. Não anotei.` : 'Cadastre um estudo no tablet primeiro. Não anotei.' };
      return comOp({ op: 'estudo', item: e.id, min, data }, `${min} minutos de ${e.nome}.`);
    }

    /* mexer no que já existe */
    const abertas = l => l.filter(t => !t.feito).map(t => Object.assign(t, { nome: t.texto }));
    const limpaNome = r => { trab.tarefas.forEach(t => delete t.nome); return r; };
    if (/^(apag|exclu|remov|delet)/.test(n)) {
      f.tira(/^\w+\b/); f.tira(/^(?:a |o )?(?:tarefa |rotina )?(?:de |do |da )?/);
      if (/^(?:o )?projeto\b/.test(f.n)) return { fala: 'Projeto inteiro eu só apago no tablet, para não perder nada sem querer.' };
      const g = new Frase(f.o), p = tiraNome(g, projetos), l = procurar(p && g.limpa() ? g.limpa() : f.o, abertas(doProjeto(itens, p)));
      if (!l.length) return limpaNome({ fala: `Não achei essa tarefa em aberto. Não apaguei nada.` });
      if (l.length > 1) return limpaNome(qual(l));
      const { texto } = l[0], onde = nomeP(l[0]); limpaNome(); tirar(l[0]);
      return comTrab(`Apaguei ${texto}, de ${onde}. Se foi engano, diga desfazer.`);
    }
    if (/^(mud|troc|alter|deix|aument|diminu)/.test(n) && /prioridade|urgente/.test(n)) {
      const fim = f.tira(/\b(?:para|pra|como) (?:a )?(alta|maxima|normal|media|baixa)$/);
      const pri = fim ? (/alta|maxima/.test(fim[1]) ? '1' : fim[1] === 'baixa' ? '3' : '') : tiraPri(f) ?? (/^aument/.test(n) ? '1' : /^diminu/.test(n) ? '3' : null);
      if (pri === null) return { fala: 'Diga alta, normal ou baixa. Não mudei nada.' };
      f.tira(/^\w+\b/); f.tira(/\ba? ?prioridade\b/); f.tira(/\b(?:para|pra|como)$/);
      const p = tiraNome(f, projetos), l = procurar(f.o, abertas(doProjeto(itens, p)));
      if (!l.length) return limpaNome({ fala: 'Não achei essa tarefa em aberto. Não mudei nada.' });
      if (l.length > 1) return limpaNome(qual(l));
      limpaNome(); mudar(l[0], { pri });
      return comTrab(`${l[0].texto} agora tem prioridade ${pri === '1' ? 'alta' : pri === '3' ? 'baixa' : 'normal'}.`);
    }
    const soma = /^(mais|avancei|andei|soma|some)\b/.test(n), chegou = /^cheguei\b/.test(n);
    if (soma || chegou || /^(?:eu )?(?:ja )?(fiz|terminei|termina|conclui|concluir|concluido|concluida|finalizei|completei|feito|feita|pronto)\b/.test(n) || /\b(feito|feita|pront[oa]|concluid[oa])$/.test(n)) {
      f.tira(/^(?:eu )?(?:ja )?(?:mais|avancei|andei|soma|some|cheguei|fiz|terminei|termina|conclui|concluir|concluido|concluida|finalizei|completei|feito|feita|pronto|marca|marque|marcar)\b(?: mais\b)?/);
      f.tira(/\b(?:como )?(?:esta )?(?:feito|feita|pront[oa]|concluid[oa])$/); f.tira(/\bhoje$/);
      const num = f.n.match(/\b(\d{1,5})\b/), g = new Frase(f.o), p = tiraNome(g, projetos);
      const rot = p ? [] : (nomes.rotinas || []).map(r => ({ ...r, rotina: 1 }));
      const l = procurar(p ? g.o : f.o, [...abertas(doProjeto(itens, p)), ...rot]);
      if (!l.length) return limpaNome({ fala: `Não achei ${f.limpa() ? '“' + f.limpa() + '”' : 'isso'} em aberto. Não mudei nada.` });
      if (l.length > 1) return limpaNome(qual(l));
      const t = l[0]; limpaNome();
      if (t.rotina) return comOp({ op: 'rotina', item: t.id, data: D }, `${t.nome} feita hoje.`);
      if (!t.quant && (soma || chegou)) return { fala: `${t.texto} não tem quantidade. Diga: terminei ${t.texto}. Não mudei nada.` };
      if (t.quant) {
        const q = +t.quant, a = !num ? q : Math.min(q, chegou ? +num[1] : (+t.andou || 0) + +num[1]);
        mudar(t, { andou: a ? String(a) : '', feito: a >= q ? agora.toISOString() : '' });
        return comTrab(a >= q ? `${t.texto}: ${q} de ${q}. Meta batida!` : `${t.texto}: ${a} de ${q}.`);
      }
      mudar(t, { feito: agora.toISOString() });
      const falta = itens.filter(x => x.projeto === t.projeto && !x.feito && (!x.prazo || x.prazo <= D)).sort(porPri)[0];
      return comTrab(`Feita: ${t.texto}.${falta ? ` Agora: ${falta.texto}.` : ` ${nomeP(t)} está em dia.`}`);
    }

    /* novo projeto */
    if ((m = f.tira(/^(?:cri[ae]r?|adicion[ae]r?|abr[ae]|abrir|novo)(?: um)?(?: novo)? ?projeto(?: novo)?(?: chamado| de nome)?\b/) || f.tira(/^novo projeto\b/))) {
      const nome = maiuscula(f.limpa()).slice(0, 60);
      if (!nome) return { fala: 'Faltou o nome do projeto.' };
      if (projetos.some(p => plano(p.nome) === plano(nome))) return { fala: `${nome} já existe.` };
      criar({ id: novoId, tipo: 'projeto', projeto: '', texto: nome, prazo: '', feito: '', criado: String(ms), quant: '', passo: '', andou: '', pri: '' });
      return comTrab(`Projeto ${nome} criado.`);
    }

    /* tarefa nova */
    const pediu = f.tira(/^(?:adicion(?:ar|a|e)|anot(?:ar|a|e|ai)|coloca|coloque|poe|bota|acrescent(?:ar|a|e)|inclu(?:ir|i|a)|(?:cri(?:ar|a|e) )?(?:uma )?(?:nova )?tarefa)\b[:,]?(?: (?:uma )?(?:nova )?tarefa\b[:,]?)?/);
    const p = tiraNome(f, projetos) || (pediu && projetos.length === 1 ? projetos[0] : null);
    if (!p) return { fala: pediu ? `Faltou o projeto. Diga junto: ${junta(projetos.map(x => x.nome)) || 'crie um projeto antes'}. Não anotei.` : 'Não entendi, então não anotei nada. ' + ajuda(projetos[0]) };
    const pri = tiraPri(f) || '', prazo = tiraData(f, hoje) || D;
    f.tira(/^(?:adicion(?:ar|a|e)|anot(?:ar|a|e)|coloca|coloque|poe|bota)\b/); f.tira(/^[,:; ]*(?:tarefa |(?:que )?(?:eu )?(?:tenho|preciso|tem) (?:que |de )?)/);
    const ps = f.tira(/,? ?\bde (\d{1,5}) em (\d{1,5})\b/);
    let quant = '', passo = '';
    for (const x of f.n.matchAll(/\b(\d{1,5}) ([a-z]+s)\b/g)) if (!UNID.test(x[2]) && +x[1] > 1 && !/(?:apartamento|apto|ap|numero|casa|sala|lote|quadra|rua|as|bloco) $/.test(f.n.slice(0, x.index))) { quant = x[1]; break; }
    if (quant) passo = String(degrau(+quant, ps && ps[1] === ps[2] ? +ps[1] : 0));
    const texto = maiuscula(f.limpa()).slice(0, 200);
    if (!tokens(texto).length) return { fala: `O que precisa ser feito em ${p.nome}? Diga tudo junto, por exemplo: ${p.nome}, ligar para o cliente. Não anotei.` };
    if (itens.some(t => !t.feito && t.projeto === p.id && plano(t.texto) === plano(texto) && (t.prazo || D) === prazo)) return { fala: `${texto} já está em ${p.nome}.` };
    criar({ id: novoId, tipo: '', projeto: p.id, texto, prazo, feito: '', criado: String(ms), quant, passo, andou: '', pri });
    return comTrab(`Em ${p.nome}: ${texto}${pri === '1' ? ', prioridade alta' : pri === '3' ? ', prioridade baixa' : ''}${prazo === D ? '' : ', para ' + falaDia(prazo, hoje)}.${quant ? ` Sobe de ${passo} em ${passo}.` : ''}`);
  }

  /** Eventos do Calendário no formato do tablet. Um evento de vários dias aparece em cada dia. */
  function agenda(evs) {
    const l = [];
    for (const e of evs) {
      if (!e.startDate || !e.endDate) continue;
      const fim = new Date(Math.max(+e.startDate, +e.endDate - 1)), hm = d => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
      for (let d = mais(e.startDate, 0), k = 0; d <= fim && k < 9; d = mais(d, 1), k++) {
        if (d < mais(new Date(), 0) || d >= mais(new Date(), 8)) { k--; if (d >= mais(new Date(), 8)) break; continue; }
        const um = dia(d) === dia(e.startDate), so = um && dia(fim) === dia(d);
        l.push({ dia: dia(d), texto: String(e.title || 'Compromisso').slice(0, 120), ini: e.isAllDay || !um ? '' : hm(e.startDate), fim: e.isAllDay || !so ? '' : hm(e.endDate), local: String(e.location || '').split('\n')[0].slice(0, 80) });
      }
    }
    return l.sort((a, b) => (a.dia + a.ini).localeCompare(b.dia + b.ini)).slice(0, 80);
  }

  async function executar(frase, amb) {
    const ler = async a => {
      const r = await amb.pedir('GET', a);
      if (r.status === 404) return { dados: {} };
      if (r.status !== 200) throw new Error(r.status === 401 ? 'A chave venceu. Copie o script de novo pelo tablet.' : `O GitHub respondeu ${r.status}.`);
      const x = JSON.parse(r.texto);
      return { sha: x.sha, dados: JSON.parse(amb.de64(x.content.replace(/\s/g, ''))) };
    };
    const gravar = async (a, sha, dados) => {
      const r = await amb.pedir('PUT', a, JSON.stringify({ message: 'Pela Siri', content: amb.para64(JSON.stringify(dados)), ...(sha ? { sha } : {}) }));
      if (r.status === 200 || r.status === 201) return true;
      if (r.status === 409 || r.status === 422) return false; // o tablet gravou no mesmo instante
      throw new Error(`O GitHub respondeu ${r.status}.`);
    };
    // Agenda do iPhone: só no Scriptable, que é quem consegue ler o Calendário
    if (typeof CalendarEvent !== 'undefined' && typeof Keychain !== 'undefined') {
      const pediu = /^(sincroniz|atualiz)\w*( a)?( agenda| tudo| painel| calendario)?$|^(ligar|mandar|enviar) (a |minha )?agenda$/.test(plano(String(frase)).replace(/[.!?]+$/, '').trim());
      const K = 'painel-agenda', antes = Keychain.contains(K) ? +Keychain.get(K) : 0;
      if (pediu || (antes && Date.now() - antes > 3 * 36e5)) {
        try {
          const itens = agenda(await CalendarEvent.between(mais(new Date(), 0), mais(new Date(), 8), []));
          for (let k = 0; ; k++) {
            const a = await ler('agenda.json');
            if (await gravar('agenda.json', a.sha, { v: 1, em: Date.now(), itens })) break;
            if (k > 2) throw new Error('O painel estava ocupado. Tente de novo.');
          }
          Keychain.set(K, String(Date.now()));
          if (pediu) return itens.length ? `Agenda no tablet: ${itens.length} ${itens.length === 1 ? 'compromisso' : 'compromissos'} até ${falaDia(dia(mais(new Date(), 7)), mais(new Date(), 0))}.` : 'Agenda no tablet, sem compromissos nos próximos 7 dias.';
        } catch (e) { if (pediu) throw e; }
      }
    }
    const [nomes, ultimo] = [(await ler('nomes.json')).dados, amb.lembrar()];
    for (let k = 0; k < 4; k++) {
      const t = await ler('trabalho.json'), r = interpretar(frase, { trab: t.dados, nomes, ultimo });
      let ok = true;
      if (r.trab) ok = await gravar('trabalho.json', t.sha, { v: 1, tarefas: r.trab.tarefas.map(x => ({ id: x.id, ...Object.fromEntries(CAMPOS.map(c => [c, String(x[c] || '')])), em: x.em })), apagadas: r.trab.apagadas });
      if (r.op) {
        const c = await ler('comandos.json'), itens = (c.dados.itens || []).filter(x => x.em > Date.now() - 60 * 864e5).slice(-499);
        ok = await gravar('comandos.json', c.sha, { v: 1, itens: [...itens, r.op] });
      }
      if (ok) { if ('ultimo' in r) amb.guardar(r.ultimo); return r.fala; }
    }
    throw new Error('O painel estava ocupado. Tente de novo.');
  }
  return { interpretar, executar, agenda, valor: reais };
})();
if (typeof module !== 'undefined') module.exports = Comandos;
