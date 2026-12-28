// Painel Siri: recebe o que você falou ou escreveu, anota no painel e responde.
// Não compartilhe este script: a chave abaixo abre os seus dados.
const CHAVE = "__CHAVE__";
const API = "https://api.github.com/repos/contatokaikyjunior-arch/painel-dados/contents/";
// O entendimento das frases vem daqui, para melhorar sem você copiar o script de novo.
const FRASES = "https://raw.githubusercontent.com/contatokaikyjunior-arch/painel-tablet/main/iphone/comandos.js";

async function buscar(url, metodo, corpo, chave) {
  const r = new Request(url);
  r.method = metodo;
  r.timeoutInterval = 12;
  r.headers = chave ? { Authorization: "Bearer " + chave, Accept: "application/vnd.github+json", "Content-Type": "application/json", "Cache-Control": "no-cache" } : {};
  if (corpo) r.body = corpo;
  const texto = await r.loadString();
  return { status: r.response.statusCode, texto };
}

let resposta;
try {
  let frase = (args.plainTexts || [])[0] || (typeof args.shortcutParameter === "string" ? args.shortcutParameter : "");
  if (!frase && config.runsInApp) {
    const a = new Alert(); a.title = "Painel"; a.message = "O que você quer anotar?"; a.addTextField("Ex.: gastei 30 no mercado"); a.addAction("Enviar"); a.addCancelAction("Cancelar");
    if (await a.presentAlert() === 0) frase = a.textFieldValue(0);
  }
  const f = await buscar(FRASES + "?t=" + Date.now(), "GET");
  if (f.status !== 200) throw new Error("Não consegui abrir os comandos (" + f.status + ").");
  const comandos = new Function(f.texto + "\nreturn Comandos;")();
  resposta = await comandos.executar(String(frase || ""), {
    pedir: (metodo, arquivo, corpo) => buscar(API + arquivo + (metodo === "GET" ? "?t=" + Date.now() : ""), metodo, corpo, CHAVE),
    para64: s => Data.fromString(s).toBase64String(),
    de64: s => Data.fromBase64String(s).toRawString(),
    lembrar: () => Keychain.contains("painel-ultimo") ? JSON.parse(Keychain.get("painel-ultimo")) : null,
    guardar: o => Keychain.set("painel-ultimo", JSON.stringify(o)),
  });
} catch (e) {
  resposta = /offline|internet|connection|conex|network|timed out/i.test(String(e.message || e)) ? "Sem internet. Nada foi anotado." : "Não anotei. " + String(e.message || e);
}
if (config.runsInApp) { const a = new Alert(); a.title = "Painel"; a.message = resposta; a.addAction("OK"); await a.present(); }
Script.setShortcutOutput(resposta);
Script.complete();
