'use strict';
const doEndereco = (location.hash.match(/^#c=([A-Za-z0-9_]{20,255})$/) || [])[1];
if (doEndereco) { localStorage.setItem('chave', doEndereco); history.replaceState(null, '', location.pathname); }
const chave = localStorage.getItem('chave') || '', caixa = document.querySelector('#aviso'), b = document.querySelector('#copiar');
let script = '';
const avisar = t => { caixa.textContent = t; caixa.classList.add('sim'); setTimeout(() => caixa.classList.remove('sim'), 4000); };
// Busca antes do toque: o Safari só deixa copiar logo depois dele.
if (chave) fetch(b.dataset.script || 'lembretes-scriptable.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { script = t.replace('__CHAVE__', chave); });
b.onclick = async () => {
  if (!chave) return avisar('Abra esta página pelo código do tablet, em Ajustes.');
  if (!script) return avisar('Ainda carregando. Toque de novo.');
  try { await navigator.clipboard.writeText(script); avisar('Script copiado'); b.textContent = 'Copiar de novo'; } catch (e) { avisar('Não consegui copiar. Abra no Safari.'); }
};
