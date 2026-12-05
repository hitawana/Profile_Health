import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const raiz = new URL("../", import.meta.url);

test("avisa na tela e bloqueia o envio quando os módulos não carregam", async () => {
  const [html, javascript] = await Promise.all([
    readFile(new URL("index.html", raiz), "utf8"),
    readFile(new URL("js/tk01.js", raiz), "utf8"),
  ]);

  assert.match(html, /id="aviso-de-falha-de-carregamento"/);
  assert.match(html, /window\.__profileAnalyticsPronto/);
  assert.match(html, /formulario\.addEventListener\("submit"/);
  assert.match(javascript, /window\.__profileAnalyticsPronto = true;\s*$/);
});

test("restringe a foto aos formatos aceitos e à Distância plausível da Meta", async () => {
  const html = await readFile(new URL("index.html", raiz), "utf8");

  assert.match(
    html,
    /accept="image\/jpeg,image\/png,image\/webp,image\/gif"/,
  );
  assert.match(html, /id="meta-distancia-km"[\s\S]*?min="0\.1"[\s\S]*?max="1000"/);
  assert.match(html, /<h1 id="titulo-do-painel" tabindex="-1">/);
});

test("fecha o modal antes de mover o foco e zera o seletor de arquivos", async () => {
  const javascript = await readFile(new URL("js/tk01.js", raiz), "utf8");
  const trechoDoErro = javascript.slice(
    javascript.indexOf("} catch (erro) {", javascript.indexOf("abrirModalDeProcessamento();")),
  );

  assert.ok(
    trechoDoErro.indexOf("fecharModalDeProcessamento()") <
      trechoDoErro.indexOf("planilhaDeTempos.focus()"),
  );
  assert.match(javascript, /planilhaDeTempos\.addEventListener\("click"/);
  assert.match(javascript, /planilhaDeTempos\.addEventListener\("cancel"/);
  assert.match(javascript, /espaco4: lerTokenNumerico\("--espaco-4"\)/);
  assert.doesNotMatch(javascript, /console\.log\(/);
});

test("o seletor de tempo ignora o scroll durante a rolagem suave programada", async () => {
  const javascript = await readFile(new URL("js/tk01.js", raiz), "utf8");

  assert.match(javascript, /function iniciarRolagemProgramada\(/);
  assert.match(
    javascript,
    /function atualizarSelecaoPelaRolagem\(\) \{\s*if \(destinoDaRolagemProgramada !== undefined\)/,
  );
  assert.match(javascript, /permitirLimpar: true/);
});

test("versiona todos os módulos ES com o mesmo ?v= do script de entrada", async () => {
  const html = await readFile(new URL("index.html", raiz), "utf8");
  const versaoDaEntrada = /src="js\/tk01\.js\?v=([^"]+)"/.exec(html)?.[1];
  const mapa = JSON.parse(
    /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1],
  ).imports;
  const modulos = (await readdir(new URL("js/", raiz))).filter(
    (arquivo) => arquivo.endsWith(".js") && arquivo !== "tk01.js",
  );

  assert.ok(versaoDaEntrada);
  assert.deepEqual(Object.keys(mapa).sort(), modulos.map((m) => `./js/${m}`).sort());

  for (const [chave, destino] of Object.entries(mapa)) {
    assert.equal(destino, `${chave}?v=${versaoDaEntrada}`);
  }

  assert.ok(
    html.indexOf('type="importmap"') < html.indexOf('type="module"'),
    "o import map precisa vir antes do primeiro módulo",
  );
});
