'use strict';
// Página do iPhone: a mesma lista de tarefas do tablet.
const API = 'https://api.github.com/repos/contatokaikyjunior-arch/painel-dados/contents/';
const $ = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tela = $('#tela'), janela = $('#janela'), caixa = $('#aviso');
const instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let sit = '', prazoNovo = '', todas = false;

// A chave vem depois do #, parte do endereço que o navegador não envia a nenhum site.
const doEndereco = (location.hash.match(/^#c=([A-Za-z0-9_]{20,255})$/) || [])[1];
if (doEndereco) localStorage.setItem('chave', doEndereco);
const chave = () => localStorage.getItem('chave') || '';
// No Safari o endereço precisa manter a chave: o ícone da Tela de Início nasce dele.
if (instalado && doEndereco) history.replaceState(null, '', location.pathname);
if (!instalado && chave() && !doEndereco) history.replaceState(null, '', '#c=' + chave());

const nuvem = Sinc.criar({
  pedir: async (m, arq, corpo) => {
    try {
      const r = await fetch(API + arq + (m === 'GET' ? '?t=' + Date.now() : ''), { method: m, cache: 'no-store', body: m === 'PUT' ? corpo : undefined, headers: { Authorization: 'Bearer ' + chave(), Accept: 'application/vnd.github+json' } });
      return { status: r.status, texto: await r.text() };
    } catch (e) { return { status: 0, texto: '' }; }
  },
  estado: () => E, guardar: () => gravar(),
  mudou: () => desenhar(),
  situacao: s => { if (sit !== s) { sit = s; desenhar(); } },
});
window.painelTarefasMudaram = () => { if (chave()) nuvem.logo(); };

const ASTRO = '<svg class="astro" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="#FF8B66"/><circle cx="37" cy="38" r="10" fill="#D9623F"/><circle cx="64" cy="58" r="13" fill="#D9623F"/><circle cx="38" cy="68" r="6" fill="#D9623F"/></svg>';
const SIT = { rede: 'Sem conexão. Envio quando a internet voltar.', servidor: 'O GitHub não respondeu. Tento de novo sozinho.' };

function desenhar() {
  if (!chave() || sit === 'chave' || sit === 'acesso') return telaLigar();
  const d = dia(), fim = somaDias(segunda(d), 6), a = E.tarefas.filter(t => !t.feito);
  const feitas = E.tarefas.filter(t => t.feito).sort((x, y) => y.feito.localeCompare(x.feito));
  const g = [['Atrasadas', t => t.prazo && t.prazo < d], ['Hoje', t => t.prazo === d], ['Esta semana', t => t.prazo > d && t.prazo <= fim], ['Depois', t => t.prazo > fim], ['Sem prazo', t => !t.prazo]]
    .map(([n, f]) => [n, a.filter(f).sort((x, y) => (x.prazo || '').localeCompare(y.prazo || ''))]).filter(x => x[1].length);
  const linha = t => `<li class="item ${t.feito ? 'feita' : ''}"><button class="ok" role="checkbox" aria-checked="${!!t.feito}" aria-label="${h(t.texto)}" data-a="feita" data-id="${h(t.id)}"></button><button class="texto" data-a="editar" data-id="${h(t.id)}">${h(t.texto)}${t.prazo && !t.feito ? `<small class="${t.prazo < d ? 'tarde' : ''}">${prazo(t.prazo)}</small>` : ''}</button></li>`;
  // O campo de digitar fica fora do que é redesenhado, para não perder o texto nem o teclado.
  if (!$('#lista')) {
    tela.innerHTML = `${ASTRO}<h1>Tarefas</h1><p class="sub" id="sub"></p><div id="lista"></div>
      <div class="nova"><div class="chips" id="chips"></div><form id="nova"><input id="texto" placeholder="Nova tarefa" maxlength="160" autocomplete="off" enterkeyhint="done" aria-label="Nova tarefa"><button class="bt forte">Adicionar</button></form></div>`;
    $('#nova').onsubmit = e => {
      e.preventDefault();
      const v = $('#texto').value.trim(); if (!v) return $('#texto').focus();
      E.tarefas.push({ id: id(), feito: '', texto: v, prazo: prazoNovo });
      $('#texto').value = ''; prazoNovo = ''; salvar(); chips();
    };
    chips();
  }
  $('#sub').textContent = SIT[sit] || (a.length ? `${a.length === 1 ? '1 aberta' : a.length + ' abertas'}, também no tablet` : 'A mesma lista do tablet');
  $('#lista').innerHTML = (g.length ? g.map(([n, l]) => `<section><h2>${n}</h2><ul>${l.map(linha).join('')}</ul></section>`).join('') : `<section><p class="vazio">${feitas.length ? 'Tudo entregue.' : 'Escreva a primeira tarefa aqui embaixo. Ela aparece no tablet em cerca de um minuto.'}</p></section>`)
    + (feitas.length ? `<section><h2>Concluídas</h2><ul>${feitas.slice(0, todas ? 200 : 5).map(linha).join('')}</ul>${feitas.length > 5 && !todas ? '<button class="bt" data-a="todas">Ver mais</button>' : ''}</section>` : '');
}
function chips() {
  const d = dia(), am = somaDias(d, 1), outro = prazoNovo && prazoNovo !== d && prazoNovo !== am;
  $('#chips').innerHTML = [['', 'Sem prazo'], [d, 'Hoje'], [am, 'Amanhã']].map(([v, n]) => `<button type="button" data-a="prazo" data-v="${v}" aria-pressed="${prazoNovo === v}">${n}</button>`).join('')
    + `<label aria-pressed="${!!outro}">${outro ? prazo(prazoNovo) : 'Outro dia'}<input type="date" value="${h(outro ? prazoNovo : '')}" aria-label="Escolher o prazo"></label>`;
  $('#chips input').onchange = e => { prazoNovo = e.target.value; chips(); };
}
function telaLigar() {
  tela.innerHTML = `${ASTRO}<div class="ligar"><h1>Ligar ao tablet</h1><p>${sit === 'chave' || sit === 'acesso' ? 'A ligação deixou de valer. ' : ''}No tablet, abra o Painel em Ajustes, toque em Mostrar código e aponte a câmera do iPhone para ele.</p>
    <p>Já ligou pelo Safari? Abra lá, toque em Copiar ligação e cole aqui.</p><form id="colar" class="ligar" style="padding:0"><input id="cod" placeholder="Cole a ligação" autocomplete="off" autocapitalize="off" aria-label="Ligação"><button class="bt forte">Ligar</button></form></div>`;
  $('#colar').onsubmit = async e => {
    e.preventDefault();
    const m = $('#cod').value.trim().match(/([A-Za-z0-9_]{20,255})$/);
    if (!m) return avisar('Essa ligação não está completa.');
    localStorage.setItem('chave', m[1]); sit = ''; desenhar(); nuvem.agora();
  };
}

let relogio;
function avisar(t, desfazer) {
  caixa.innerHTML = `<span>${h(t)}</span>`;
  if (desfazer) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { caixa.classList.remove('sim'); desfazer(); }; caixa.append(b); }
  caixa.classList.add('sim'); clearTimeout(relogio);
  relogio = setTimeout(() => caixa.classList.remove('sim'), desfazer ? 6000 : 3500);
}
function salvar() { const deu = gravar(); desenhar(); if (!deu) avisar('Não consegui salvar neste iPhone.'); }
const achar = i => E.tarefas.find(t => t.id === i);

const ACOES = {
  prazo: d => { prazoNovo = d.v; chips(); },
  todas: () => { todas = true; desenhar(); },
  feita: d => { const t = achar(d.id); if (!t) return; t.feito = t.feito ? '' : new Date().toISOString(); salvar(); if (t.feito) avisar('Tarefa concluída', () => { const x = achar(d.id); if (x) { x.feito = ''; salvar(); } }); },
  editar: d => {
    const t = achar(d.id); if (!t) return;
    janela.innerHTML = `<form><h2>Editar tarefa</h2><label>O que precisa ser feito?<input id="et" value="${h(t.texto)}" maxlength="160"></label><label>Prazo (opcional)<input id="ep" type="date" value="${h(t.prazo)}"></label><div class="acoes"><button type="button" class="bt apagar">Apagar</button><button type="button" class="bt" id="sair">Cancelar</button><button class="bt forte">Salvar</button></div></form>`;
    $('#sair').onclick = () => janela.close();
    $('.apagar').onclick = () => { janela.close(); const c = { ...t }; E.tarefas = E.tarefas.filter(x => x.id !== t.id); salvar(); avisar('Tarefa apagada', () => { E.tarefas.push(c); salvar(); }); };
    janela.firstChild.onsubmit = e => {
      e.preventDefault(); const v = $('#et').value.trim(); if (!v) return $('#et').focus();
      const x = achar(d.id); if (x) { x.texto = v; x.prazo = $('#ep').value; }
      janela.close(); salvar();
    };
    janela.showModal(); document.activeElement.blur();
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACOES[b.dataset.a](b.dataset); });

carregar(); desenhar();
if (!instalado && chave()) {
  // Plano B caso o ícone abra sem a chave: copiar e colar.
  const b = document.createElement('button'); b.className = 'bt'; b.textContent = 'Copiar ligação'; b.style.marginBottom = '28px';
  b.onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname + '#c=' + chave()); avisar('Ligação copiada'); } catch (e) { avisar('Não consegui copiar'); } };
  const p = document.createElement('p'); p.className = 'vazio'; p.style.marginBottom = '12px'; p.textContent = 'Para virar ícone: toque em Compartilhar e em Adicionar à Tela de Início.';
  $('#sub')?.after(p, b);
}
if (chave()) nuvem.agora();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && chave()) { desenhar(); nuvem.agora(); } });
addEventListener('online', () => { if (chave()) nuvem.agora(); });
setInterval(() => { if (document.visibilityState === 'visible' && chave()) nuvem.agora(); }, 45000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
