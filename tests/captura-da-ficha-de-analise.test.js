import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  ATRIBUTO_DE_FICHA_PREPARADA_PARA_CAPTURA,
  capturarFichaDeAnaliseComoCanvas,
  estabilizarGraficoDaFichaDeAnalise,
  imagemDaFichaSeraCapturada,
  prepararCopiaDaFichaDeAnalise,
} from "../js/captura-da-ficha-de-analise.js";
import {
  CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE,
  SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
  SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA,
} from "../js/ficha-de-analise-exportavel.js";

function criarFichaDeAnaliseFake({ elementosExcluidos = [], imagens = [] } = {}) {
  const atributos = new Map();
  const canvas = { tipo: "grafico" };

  return {
    atributos,
    canvas,
    ownerDocument: { fonts: { ready: Promise.resolve() } },
    querySelector(seletor) {
      return CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE.some((conteudo) =>
        seletor.includes(`"${conteudo}"`),
      )
        ? { conteudo: true }
        : null;
    },
    querySelectorAll(seletor) {
      if (seletor === SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA) {
        return elementosExcluidos;
      }

      if (seletor === "canvas") {
        return [canvas];
      }

      if (seletor === "img") {
        return imagens;
      }

      return [];
    },
    setAttribute(nome, valor) {
      atributos.set(nome, valor);
    },
  };
}

test("remove da cópia os elementos que não pertencem à Ficha exportada", () => {
  const removidos = [];
  const fichaClonada = criarFichaDeAnaliseFake({
    elementosExcluidos: [
      { remove: () => removidos.push("nova-analise") },
      { remove: () => removidos.push("metodo-da-estimativa") },
    ],
  });
  const documentoClonado = {
    querySelector: (seletor) =>
      seletor === SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL
        ? fichaClonada
        : null,
  };

  assert.equal(prepararCopiaDaFichaDeAnalise(documentoClonado), fichaClonada);
  assert.deepEqual(removidos, ["nova-analise", "metodo-da-estimativa"]);
  assert.equal(
    fichaClonada.atributos.get(ATRIBUTO_DE_FICHA_PREPARADA_PARA_CAPTURA),
    "",
  );
});

test("estabiliza o gráfico antes da captura", () => {
  const ficha = criarFichaDeAnaliseFake();
  const chamadas = [];
  const bibliotecaChart = {
    getChart(canvas) {
      assert.equal(canvas, ficha.canvas);
      return {
        stop: () => chamadas.push("stop"),
        update: (modo) => chamadas.push(`update:${modo}`),
      };
    },
  };

  estabilizarGraficoDaFichaDeAnalise(ficha, bibliotecaChart);
  assert.deepEqual(chamadas, ["stop", "update:none"]);
});

test("prepara recursos e entrega a Ficha ao html2canvas sem alterar a original", async () => {
  const ficha = criarFichaDeAnaliseFake({
    imagens: [{ complete: true, naturalWidth: 120 }],
  });
  const documento = {
    fonts: { ready: Promise.resolve() },
    querySelector: (seletor) =>
      seletor === SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL ? ficha : null,
  };
  const canvasCapturado = { tipo: "canvas-capturado" };
  let opcoesRecebidas;

  const resultado = await capturarFichaDeAnaliseComoCanvas({
    agendarQuadro: (callback) => callback(),
    bibliotecaChart: { getChart: () => null },
    bibliotecaHtml2Canvas(elemento, opcoes) {
      assert.equal(elemento, ficha);
      opcoesRecebidas = opcoes;
      return Promise.resolve(canvasCapturado);
    },
    documento,
    escala: 2,
  });

  assert.equal(resultado, canvasCapturado);
  assert.equal(opcoesRecebidas.scale, 2);
  assert.equal(opcoesRecebidas.onclone, prepararCopiaDaFichaDeAnalise);
});

test("exporta sem foto: ignora a imagem oculta e sem src em vez de decodificá-la", async () => {
  const fotoAusente = {
    complete: true,
    naturalWidth: 0,
    hidden: true,
    getAttribute: () => null,
    decode: () => Promise.reject(new Error("The source image cannot be decoded.")),
  };
  const ficha = criarFichaDeAnaliseFake({ imagens: [fotoAusente] });
  const documento = {
    fonts: { ready: Promise.resolve() },
    querySelector: (seletor) =>
      seletor === SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL ? ficha : null,
  };
  const canvasCapturado = { tipo: "canvas-sem-foto" };

  const resultado = await capturarFichaDeAnaliseComoCanvas({
    agendarQuadro: (callback) => callback(),
    bibliotecaChart: { getChart: () => null },
    bibliotecaHtml2Canvas: () => Promise.resolve(canvasCapturado),
    documento,
  });

  assert.equal(resultado, canvasCapturado);
});

test("só espera imagens visíveis e com src", () => {
  assert.equal(imagemDaFichaSeraCapturada({ hidden: true, getAttribute: () => "blob:x" }), false);
  assert.equal(imagemDaFichaSeraCapturada({ hidden: false, getAttribute: () => null }), false);
  assert.equal(imagemDaFichaSeraCapturada({ hidden: false, getAttribute: () => "" }), false);
  assert.equal(imagemDaFichaSeraCapturada({ hidden: false, getAttribute: () => "blob:x" }), true);
});

test("carrega html2canvas localmente antes do módulo principal", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const indiceHtml2Canvas = html.indexOf(
    "assets/vendor/html2canvas/html2canvas.min.js",
  );
  const indiceTk01 = html.indexOf('type="module" src="js/tk01.js');

  assert.ok(indiceHtml2Canvas >= 0);
  assert.ok(indiceHtml2Canvas < indiceTk01);
});
