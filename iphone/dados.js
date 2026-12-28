'use strict';
// Dados, datas e contas. Nada aqui mexe na tela.
const T = window.Tablet || null; // ponte com o Android; fora do tablet, usa o navegador
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const p2 = n => String(n).padStart(2, '0');
const dia = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const deDia = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const somaDias = (s, n) => { const d = deDia(s); d.setDate(d.getDate() + n); return dia(d); };
const somaMes = (ym, n) => { const [a, m] = ym.split('-').map(Number); return dia(new Date(a, m - 1 + n, 1)).slice(0, 7); };
const distancia = (a, b) => Math.round((deDia(b) - deDia(a)) / 864e5);
const segunda = s => somaDias(s, -((deDia(s).getDay() + 6) % 7));
const reais = c => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tempo = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? p2(m % 60) : ''}`;
const soma = (l, f) => l.reduce((a, x) => a + f(x), 0);
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function modelo() {
  return {
    v: 1, rotinas: [], feitos: {}, prioridades: {}, lanc: [], contas: [], metas: [],
    estudos: [], sessoes: [], metaSemana: 300, timer: null, tarefas: [], apagadas: {}, trabalho: { tarefas: [], apagadas: {} }, lembretes: null, metricas: null, ytTotais: {}, ytCanal: '', marcas: {}, marcasEnviadas: '{}', comandos: {}, nomesEnviados: '', projetos: [],
    banco: null, bancoCats: {}, bancoMarcas: {}, cidade: null, agenda: null, meta: null, retomar: [],
  };
}
function valido(d) {
  const m = modelo();
  if (!d || d.v !== 1) return null;
  for (const k in m) {
    if (!(k in d)) d[k] = m[k];
    if (Array.isArray(m[k]) && (!Array.isArray(d[k]) || d[k].some(x => !x || typeof x !== 'object'))) return null;
  }
  for (const k of ['feitos', 'prioridades', 'apagadas', 'marcas', 'comandos', 'bancoCats', 'bancoMarcas']) if (!d[k] || typeof d[k] !== 'object') return null;
  if (!d.trabalho || !Array.isArray(d.trabalho.tarefas) || !d.trabalho.apagadas) return null;
  if (d.banco && !['itens', 'contas', 'fora'].every(k => Array.isArray(d.banco[k]))) d.banco = null;
  if (d.meta && !Array.isArray(d.meta.projetos)) d.meta = null;
  delete d.claudeBase; // era do app 1.6 e 1.7
  delete d.respostas; // respostas prontas, até o app 1.9
  if (d.agenda && !Array.isArray(d.agenda.itens)) d.agenda = null;
  if (d.projetos.some(p => !Array.isArray(p.etapas)) || d.rotinas.some(r => !Array.isArray(r.dias))) return null;
  return d;
}

let E = null;          // estado
let leituraFalhou = false;
function carregar() {
  let s = '';
  try { s = T ? T.ler() : localStorage.getItem('painel') || ''; } catch (e) { s = 'ERRO'; }
  if (!s) { E = modelo(); gravar(); return; }
  try { E = valido(JSON.parse(s)); } catch (e) { E = null; }
  // Arquivo ilegível: mostra um painel vazio, mas não grava por cima do original.
  if (!E) { leituraFalhou = true; E = modelo(); }
  Sinc.foto(E); SincTrab.foto(E.trabalho);
  if (juntarProjetos()) gravar();
}
function gravar() {
  if (leituraFalhou) return false;
  if (Sinc.carimbar(E) && window.painelTarefasMudaram) painelTarefasMudaram();
  if (SincTrab.carimbar(E.trabalho) && window.painelTrabalhoMudou) painelTrabalhoMudou();
  const s = JSON.stringify(E);
  try { if (T) return T.gravar(s); localStorage.setItem('painel', s); return true; } catch (e) { return false; }
}

// rotinas
const rotinasDe = d => E.rotinas.filter(r => r.dias.includes(deDia(d).getDay())).sort((a, b) => a.hora.localeCompare(b.hora));
const fez = (r, d) => (E.feitos[d] || []).includes(r.id);
function sequencia(r) {
  if (!r.dias.length) return 0;
  let d = dia(), n = 0;
  if (!fez(r, d)) d = somaDias(d, -1); // hoje ainda não quebra a sequência
  for (let i = 0; i < 3660; i++, d = somaDias(d, -1)) {
    if (!r.dias.includes(deDia(d).getDay())) continue;
    if (!fez(r, d)) break;
    n++;
  }
  return n;
}

// Lembretes do iPhone: só leitura, menos a marca de feito, que o iPhone aplica quando sincroniza.
const lembretes = () => E.lembretes ? E.lembretes.itens.filter(x => !(E.marcas[x.id] > E.lembretes.visto)).map(x => ({ ...x, lem: true, feito: '' })) : [];
// prioridades vindas do iPhone: 1 é a mais alta; empate vai pelo prazo
const prioridadesLemb = () => lembretes().filter(x => x.prio).sort((x, y) => x.prio - y.prio || (x.prazo || '9').localeCompare(y.prazo || '9') || x.hora.localeCompare(y.hora));
// sinalizados são anotações: os que têm prazo aparecem também em Próximos 7 dias
const anotacoes = () => lembretes().filter(x => x.sinal).sort((x, y) => (x.prazo || '9').localeCompare(y.prazo || '9') || x.texto.localeCompare(y.texto));
const tarefasAbertas = () => [...E.tarefas.filter(t => !t.feito), ...lembretes()];
const ordemPrazo = (x, y) => ((x.prazo || '') + (x.hora || '')).localeCompare((y.prazo || '') + (y.hora || ''));

// trabalho do dia
const porCriado = (x, y) => (+x.criado || 0) - (+y.criado || 0) || (x.id < y.id ? -1 : 1);
const frentes = () => E.trabalho.tarefas.filter(t => t.tipo === 'projeto').sort(porCriado);
const itensDe = p => E.trabalho.tarefas.filter(t => t.tipo !== 'projeto' && t.projeto === p.id).sort(porCriado);
// etapa: tipo "etapa:<id do projeto>". Tarefa com projeto = id de uma etapa espera a vez dela.
// As versões antigas e os comandos do iPhone ignoram as duas coisas, sem apagar.
const etapasDe = p => E.trabalho.tarefas.filter(t => t.tipo === 'etapa:' + p.id).sort(porCriado);
const etapaAtual = p => etapasDe(p).find(e => !e.feito);
const esperamEtapa = e => E.trabalho.tarefas.filter(t => !t.tipo && t.projeto === e.id).sort(porCriado);
// chegou a vez da etapa: as tarefas dela entram no projeto
function puxarEtapas() {
  let mudou = false;
  for (const p of frentes()) {
    const v = etapaAtual(p);
    for (const e of etapasDe(p)) if (e.feito || e === v) for (const t of esperamEtapa(e)) { t.projeto = p.id; mudou = true; }
  }
  return mudou;
}
// até o app 1.10, Projetos era uma lista à parte, só com etapas, e Trabalho era outra tela
function juntarProjetos() {
  let n = Date.now();
  for (const x of E.projetos) {
    let p = frentes().find(f => f.texto.trim().toLowerCase() === x.nome.trim().toLowerCase());
    if (!p) E.trabalho.tarefas.push(p = { id: id(), tipo: 'projeto', projeto: '', texto: x.nome, prazo: '', feito: '', criado: String(n++) });
    for (const e of x.etapas) E.trabalho.tarefas.push({ id: id(), tipo: 'etapa:' + p.id, projeto: '', texto: e.nome, prazo: '', feito: e.feito ? new Date().toISOString() : '', criado: String(n++) });
  }
  const tinha = E.projetos.length > 0; E.projetos = [];
  return puxarEtapas() || tinha;
}
// nenhum projeto fica esquecido: 3 dias sem mudança, ou sem nada marcado para fazer, viram aviso
const abertasDe = p => itensDe(p).filter(t => !t.feito);
const acabou = p => { const l = etapasDe(p); return l.length > 0 && l.every(e => e.feito) && !abertasDe(p).length; };
function diasParado(p) {
  const u = Math.max(0, ...[p, ...itensDe(p), ...etapasDe(p)].map(t => +t.em || 0).filter(m => m > 1e12));
  return u ? Math.max(0, Math.floor((deDia(dia()) - deDia(dia(new Date(u)))) / 864e5 + .5)) : 0;
}
function esquecido(p) {
  const l = abertasDe(p);
  if (acabou(p)) return '';
  if (!l.length) return 'sem próximo passo';
  // tudo com data marcada para a frente não é esquecimento
  return l.some(t => !t.prazo || t.prazo <= dia()) && diasParado(p) >= 3 ? `parado há ${diasParado(p)} dias` : '';
}
// quantidade: sobe em até 10 degraus; sem degrau escolhido, usa um número redondo
function degrau(q, p) {
  if (p > 0 && p <= q && q / p <= 10) return p;
  if (q <= 10) return 1;
  for (let b = 1; ; b *= 10) for (const n of [1, 2, 5]) if (q / (n * b) <= 5) return n * b;
}
const degraus = t => { const q = +t.quant, p = +t.passo, l = []; for (let i = p; i < q; i += p) l.push(i); return [...l, q]; };
// o que não foi feito passa para o dia seguinte; o que foi feito some na virada do dia
// ordem: o que já foi feito, depois por prioridade (1 alta, vazio normal, 3 baixa)
const PRI = [['1', 'Alta'], ['2', 'Normal'], ['3', 'Baixa']];
const porPri = (x, y) => (x.pri || 2) - (y.pri || 2) || porCriado(x, y);
const doDia = p => itensDe(p).filter(t => t.feito ? dia(new Date(t.feito)) === dia() : !t.prazo || t.prazo <= dia())
  .sort((x, y) => !x.feito - !y.feito || (x.feito ? x.feito.localeCompare(y.feito) : porPri(x, y)));

// contas a pagar: "paga" é ter um lançamento ligado à conta naquele mês
const paga = (c, ym) => E.lanc.find(l => l.conta === c.id && l.ref === ym);
function vence(c, ym) {
  const ini = c.data.slice(0, 7);
  if (!c.mensal) return ym === ini ? c.data : null;
  if (ym < ini) return null;
  const [a, m] = ym.split('-').map(Number);
  return `${ym}-${p2(Math.min(+c.data.slice(8), new Date(a, m, 0).getDate()))}`;
}
function contasAbertas(ate) {
  const l = [];
  for (const c of E.contas)
    for (let ym = c.data.slice(0, 7); ym <= ate.slice(0, 7); ym = somaMes(ym, 1)) {
      const d = vence(c, ym);
      if (d && d <= ate && !paga(c, ym)) l.push({ c, ym, d });
      if (!c.mensal) break;
    }
  return l.sort((a, b) => a.d.localeCompare(b.d));
}
const doMes = ym => E.lanc.filter(l => l.data.startsWith(ym));
const sobra = ym => soma(doMes(ym), l => l.tipo === 'entrada' ? l.valor : -l.valor);

function prazo(d) {
  const n = distancia(dia(), d);
  if (n < -1) return `atrasou ${-n} dias`;
  if (n === -1) return 'era ontem';
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n < 7) return deDia(d).toLocaleDateString('pt-BR', { weekday: 'long' });
  return deDia(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}
