'use strict';
// Listas guardadas no repositório de dados. O mesmo arquivo roda no tablet e no iPhone.
// Em cada tarefa vale a mudança mais recente (campo "em").
const fazerSinc = (ARQ, CAMPOS) => {
  const limpa = t => ({ id: String(t.id), ...Object.fromEntries(CAMPOS.map(c => [c, String(t[c] || '')])), em: +t.em || 0 });
  const ordem = o => JSON.stringify({ v: 1, tarefas: o.tarefas.map(limpa).sort((a, b) => a.id < b.id ? -1 : 1), apagadas: Object.fromEntries(Object.entries(o.apagadas || {}).sort(([a], [b]) => a < b ? -1 : 1)) });

  function juntar(a, b) {
    const ap = { ...a.apagadas }, m = new Map();
    for (const [i, em] of Object.entries(b.apagadas || {})) ap[i] = Math.max(ap[i] || 0, +em || 0);
    for (const t of [...a.tarefas, ...b.tarefas].map(limpa)) {
      const o = m.get(t.id);
      // Empate no mesmo instante: escolhe sempre a mesma, nos dois aparelhos.
      if (!o || t.em > o.em || (t.em === o.em && JSON.stringify(t) > JSON.stringify(o))) m.set(t.id, t);
    }
    const velho = Date.now() - 180 * 864e5;
    for (const [i, em] of Object.entries(ap)) {
      const t = m.get(i);
      if (t && t.em > em) delete ap[i];
      else { m.delete(i); if (em < velho) delete ap[i]; }
    }
    return { v: 1, tarefas: [...m.values()], apagadas: ap };
  }

  // Descobre sozinho o que mudou desde a última gravação e marca a hora.
  let antes = new Map();
  const foto = E => { antes = new Map(E.tarefas.map(t => [t.id, { ...t }])); };
  function carimbar(E) {
    let mudou = false;
    const agora = Date.now(), vistos = new Set();
    E.apagadas = E.apagadas || {};
    for (const t of E.tarefas) {
      vistos.add(t.id);
      const o = antes.get(t.id);
      if (o && t.em === o.em && CAMPOS.every(c => (t[c] || '') === (o[c] || ''))) continue;
      t.em = Math.max(agora, (o ? o.em || 0 : 0) + 1, (E.apagadas[t.id] || 0) + 1);
      delete E.apagadas[t.id];
      mudou = true;
    }
    for (const [i, o] of antes) if (!vistos.has(i)) { E.apagadas[i] = Math.max(agora, (o.em || 0) + 1); mudou = true; }
    foto(E);
    return mudou;
  }
  // Traz o resultado para o estado sem trocar os objetos (uma janela aberta pode estar usando um deles).
  function aplicar(E, r) {
    const atuais = new Map(E.tarefas.map(t => [t.id, t]));
    E.tarefas = r.tarefas.map(t => atuais.has(t.id) ? Object.assign(atuais.get(t.id), t) : t);
    E.apagadas = r.apagadas;
    foto(E);
  }

  const b64 = s => { let r = ''; for (const b of new TextEncoder().encode(s)) r += String.fromCharCode(b); return btoa(r); };
  const txt = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const falha = st => Object.assign(new Error('nuvem'), { tipo: !st ? 'rede' : st === 401 ? 'chave' : st === 403 || st === 404 ? 'acesso' : 'servidor' });

  // pedir(metodo, arquivo, corpo) -> {status, texto}. "local" devolve o estado do momento.
  async function trocar(pedir, local, forcar) {
    for (let n = 0; n < 5; n++) {
      const r = await pedir('GET', ARQ, '');
      if (r.status !== 200) throw falha(r.status);
      const m = JSON.parse(r.texto), la = JSON.parse(txt(m.content));
      if (la.v !== 1 || !Array.isArray(la.tarefas)) throw falha(500);
      const j = juntar(local(), la);
      if (!forcar && ordem(j) === ordem(la)) return j;
      const g = await pedir('PUT', ARQ, JSON.stringify({ message: 'Tarefas', content: b64(ordem(j)), sha: m.sha }));
      if (g.status === 200 || g.status === 201) return j;
      if (g.status !== 409 && g.status !== 422) throw falha(g.status);
      await new Promise(ok => setTimeout(ok, 400 * (n + 1) + Math.random() * 400)); // o outro aparelho gravou antes
    }
    throw falha(500);
  }

  function criar({ pedir, estado, guardar, mudou, situacao }) {
    let rodando = null, denovo = false, relogio;
    async function agora(forcar) {
      if (rodando && !forcar) { denovo = true; return rodando; }
      while (rodando) await rodando;
      rodando = uma(forcar);
      try { return await rodando; }
      finally { rodando = null; if (denovo) { denovo = false; logo(); } }
    }
    async function uma(forcar) {
      try {
        const r = await trocar(pedir, estado, forcar);
        const E = estado(), j = juntar(E, r), diferente = ordem(E) !== ordem(j);
        if (ordem(j) !== ordem(r)) denovo = true; // mexeram aqui durante a troca
        aplicar(E, j);
        guardar();
        situacao('');
        if (diferente) mudou();
        return true;
      } catch (e) { situacao(e.tipo || 'servidor'); return false; }
    }
    const logo = () => { clearTimeout(relogio); relogio = setTimeout(() => agora(), 1200); };
    return { agora, logo };
  }
  return { juntar, carimbar, foto, criar, ordem, b64, txt };
};
const Sinc = fazerSinc('tarefas.json', ['texto', 'prazo', 'feito']);
// Trabalho: projetos (tipo "projeto") e o que fazer em cada um (projeto = id dele), na mesma lista.
const SincTrab = fazerSinc('trabalho.json', ['tipo', 'projeto', 'texto', 'prazo', 'feito', 'criado', 'quant', 'passo', 'andou', 'pri']);
