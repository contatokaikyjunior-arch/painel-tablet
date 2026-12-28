// Painel: envia os Lembretes abertos ao tablet e conclui aqui o que foi marcado lá.
// Não compartilhe este script: a chave abaixo abre a sua lista.
const CHAVE = "__CHAVE__";
const API = "https://api.github.com/repos/contatokaikyjunior-arch/painel-dados/contents/";

async function pedir(metodo, arquivo, corpo) {
  const r = new Request(API + arquivo + (metodo === "GET" ? "?t=" + Date.now() : ""));
  r.method = metodo;
  r.timeoutInterval = 12;
  r.headers = { Authorization: "Bearer " + CHAVE, Accept: "application/vnd.github+json", "Content-Type": "application/json", "Cache-Control": "no-cache" };
  if (corpo) r.body = JSON.stringify(corpo);
  const texto = await r.loadString();
  return { status: r.response.statusCode, texto };
}
async function ler(arquivo) {
  const r = await pedir("GET", arquivo);
  if (r.status === 404) return { sha: undefined, dados: {} };
  if (r.status !== 200) throw new Error(r.status === 401 ? "A chave venceu. Copie o script de novo." : "GitHub respondeu " + r.status);
  const m = JSON.parse(r.texto);
  let dados = {};
  try { dados = JSON.parse(Data.fromBase64String(m.content.replace(/\s/g, "")).toRawString()); } catch (e) { /* ainda sem dados */ }
  return { sha: m.sha, dados };
}
const p2 = n => String(n).padStart(2, "0");
// A Apple não mostra a bandeirinha ao Scriptable. O Atalhos manda os títulos sinalizados, e o widget usa os últimos recebidos.
function sinalizados() {
  if (!config.runsInWidget && !config.runsInApp) {
    const p = args.shortcutParameter;
    const nomes = [...(args.plainTexts || []), ...(Array.isArray(p) ? p : [p])].filter(x => typeof x === "string").flatMap(x => x.split("\n")).map(x => x.trim()).filter(Boolean);
    Keychain.set("painel-sinal", JSON.stringify(nomes));
  }
  return new Set(Keychain.contains("painel-sinal") ? JSON.parse(Keychain.get("painel-sinal")) : []);
}
function item(r, sinal) {
  const d = r.dueDate, sinalizado = sinal.has((r.title || "").trim());
  return {
    id: r.identifier, texto: r.title || "", lista: r.calendar ? r.calendar.title : "",
    prio: r.priority || 0, sinal: sinalizado, notas: sinalizado ? r.notes || "" : "",
    prazo: d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : "",
    hora: d && r.dueDateIncludesTime ? `${p2(d.getHours())}:${p2(d.getMinutes())}` : "",
  };
}

async function sincronizar() {
  const [marcados, enviado] = await Promise.all([ler("marcados.json"), ler("lembretes.json")]);
  let abertos = await Reminder.allIncomplete();
  // "visto" evita concluir duas vezes um lembrete que se repete.
  let visto = Math.max(enviado.dados.visto || 0, Keychain.contains("painel-visto") ? Number(Keychain.get("painel-visto")) : 0);
  let mudou = false;
  for (const [id, quando] of Object.entries(marcados.dados.feitos || {}).sort((a, b) => a[1] - b[1])) {
    if (!(quando > visto)) continue;
    const r = abertos.find(x => x.identifier === id);
    if (r) { r.isCompleted = true; r.save(); mudou = true; }
    visto = quando;
    Keychain.set("painel-visto", String(visto));
  }
  if (mudou) abertos = await Reminder.allIncomplete();
  const sinal = sinalizados();
  const itens = abertos.map(r => item(r, sinal)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const igual = JSON.stringify(enviado.dados.itens) === JSON.stringify(itens) && enviado.dados.visto === visto && enviado.dados.pri === 1;
  // Sem mudança, só confirma de meia em meia hora que o iPhone continua enviando.
  if (igual && Date.now() - enviado.dados.em < 30 * 60000) return itens.length;
  const corpo = { message: "Lembretes", content: Data.fromString(JSON.stringify({ v: 1, pri: 1, em: Date.now(), visto, itens })).toBase64String() };
  if (enviado.sha) corpo.sha = enviado.sha;
  const g = await pedir("PUT", "lembretes.json", corpo);
  // 409: o widget e a automação enviaram juntos. O outro envio já resolveu.
  if (g.status !== 200 && g.status !== 201 && g.status !== 409) throw new Error("Não consegui enviar (" + g.status + ")");
  return itens.length;
}

let titulo, detalhe, falhou = false;
try {
  const n = await sincronizar(), a = new Date();
  titulo = n === 1 ? "1 lembrete" : n + " lembretes";
  detalhe = `No tablet às ${p2(a.getHours())}:${p2(a.getMinutes())}`;
} catch (e) {
  falhou = true;
  titulo = "Não enviou";
  detalhe = String(e.message || e);
}
if (config.runsInWidget) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#14163A");
  const t = w.addText(titulo); t.font = Font.boldSystemFont(20); t.textColor = new Color(falhou ? "#FFB199" : "#F4F2FF");
  w.addSpacer(6);
  const d = w.addText(detalhe); d.font = Font.systemFont(13); d.textColor = new Color("#B3B6E0");
  w.refreshAfterDate = new Date(Date.now() + 10 * 60000);
  Script.setWidget(w);
} else if (config.runsInApp) {
  const al = new Alert(); al.title = titulo; al.message = detalhe; al.addAction("OK"); await al.present();
}
Script.complete();
