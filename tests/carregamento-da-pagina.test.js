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

test("declara o favicon da marca em 32, 16 e 180 px, com os arquivos no projeto", async () => {
  const html = await readFile(new URL("index.html", raiz), "utf8");
  const icones = [
    ['rel="icon" type="image/png" sizes="32x32"', "assets/brand/favicon-32.png", 32],
    ['rel="icon" type="image/png" sizes="16x16"', "assets/brand/favicon-16.png", 16],
    ['rel="apple-touch-icon" sizes="180x180"', "assets/brand/apple-touch-icon-180.png", 180],
  ];

  assert.doesNotMatch(html, /href="data:,"/);
  for (const [atributos, caminho, tamanho] of icones) {
    assert.ok(html.includes(`<link ${atributos} href="${caminho}">`), caminho);
    const png = await readFile(new URL(caminho, raiz));
    assert.equal(png.subarray(1, 4).toString("latin1"), "PNG");
    assert.equal(png.readUInt32BE(16), tamanho);
    assert.equal(png.readUInt32BE(20), tamanho);
  }
});

test("rodapé lista Portfólio, LinkedIn e GitHub em nova aba, com aviso para leitor de tela", async () => {
  const html = await readFile(new URL("index.html", raiz), "utf8");
  const rodape = html.slice(html.indexOf('<footer class="rodape">'), html.indexOf("</footer>"));
  const links = [...rodape.matchAll(/<a\s([^>]*)>\s*([^<]+)<span class="visualmente-oculto"> \(abre em nova aba\)<\/span>/g)];

  assert.deepEqual(
    links.map(([, atributos, texto]) => [texto.trim(), /href="([^"]+)"/.exec(atributos)[1]]),
    [
      ["Portfólio", "https://hitawana.com"],
      ["LinkedIn", "https://www.linkedin.com/in/hitawana/"],
      ["GitHub", "https://github.com/hitawana"],
    ],
  );
  for (const [, atributos] of links) {
    assert.match(atributos, /target="_blank"/);
    assert.match(atributos, /rel="noopener noreferrer"/);
  }
  assert.ok(html.indexOf('<footer class="rodape">') > html.lastIndexOf("</main>"), "rodapé fora do conteúdo exportado");
});
