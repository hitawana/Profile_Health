import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  baixarArquivoGerado,
  converterCanvasEmBlobJpeg,
  criarDocumentoPdfDaFicha,
  criarNomeDoArquivoDaFicha,
  exportarFichaComoJpeg,
  exportarFichaComoPdf,
  obterEstilosDoDesignSystemParaPdf,
} from "../js/exportacao-da-ficha-de-analise.js";

test("cria nomes estáveis e seguros para JPEG e PDF", () => {
  const data = new Date(2026, 7, 8);

  assert.equal(
    criarNomeDoArquivoDaFicha({
      data,
      extensao: "jpeg",
      nomeDoAtleta: "João da Silva",
    }),
    "profile-analytics-joao-da-silva-2026-08-08.jpeg",
  );
  assert.equal(
    criarNomeDoArquivoDaFicha({
      data,
      extensao: "pdf",
      nomeDoAtleta: "",
    }),
    "profile-analytics-atleta-2026-08-08.pdf",
  );
});

test("converte a captura em Blob JPEG com a qualidade definida", async () => {
  const blobEsperado = { size: 123, type: "image/jpeg" };
  const canvas = {
    toBlob(callback, tipo, qualidade) {
      assert.equal(tipo, "image/jpeg");
      assert.equal(qualidade, 0.92);
      callback(blobEsperado);
    },
  };

  assert.equal(await converterCanvasEmBlobJpeg(canvas), blobEsperado);
});

test("inicia o download e revoga o endereço temporário", () => {
  const eventos = [];
  const link = {
    click: () => eventos.push("click"),
    remove: () => eventos.push("remove"),
  };
  const documento = {
    body: { append: (elemento) => assert.equal(elemento, link) },
    createElement: (tag) => {
      assert.equal(tag, "a");
      return link;
    },
  };
  const url = {
    createObjectURL: () => "blob:ficha",
    revokeObjectURL: (endereco) => eventos.push(`revoke:${endereco}`),
  };

  baixarArquivoGerado({
    agendarRevogacao: (callback) => callback(),
    blob: { type: "image/jpeg" },
    documento,
    nomeDoArquivo: "ficha.jpeg",
    url,
  });

  assert.equal(link.download, "ficha.jpeg");
  assert.equal(link.href, "blob:ficha");
  assert.deepEqual(eventos, ["click", "remove", "revoke:blob:ficha"]);
});

test("obtém background e margem diretamente dos tokens do Design System", () => {
  const documento = {
    documentElement: {},
    defaultView: {
      getComputedStyle: () => ({
        getPropertyValue: (token) =>
          ({
            "--cor-background": "#f4efe6",
            "--espaco-5": "24px",
          })[token] ?? "",
      }),
    },
  };

  assert.deepEqual(obterEstilosDoDesignSystemParaPdf(documento), {
    corDeFundoRgb: [244, 239, 230],
    margemDaPaginaMm: 6.35,
  });
});

test("mantém a Ficha em uma única página A4 com fundo e centralização", () => {
  const imagens = [];
  const paginasAdicionadas = [];
  const preenchimentos = [];
  const fundos = [];

  class PdfFake {
    constructor(opcoes) {
      assert.deepEqual(opcoes, {
        compress: true,
        format: "a4",
        orientation: "portrait",
        unit: "mm",
      });
      this.internal = {
        pageSize: {
          getHeight: () => 297,
          getWidth: () => 210,
        },
      };
    }

    addImage(...argumentos) {
      imagens.push(argumentos);
    }

    addPage() {
      paginasAdicionadas.push("pagina");
    }

    rect(...argumentos) {
      fundos.push(argumentos);
    }

    setFillColor(...canais) {
      preenchimentos.push(canais);
    }
  }

  criarDocumentoPdfDaFicha({
    canvasDaFicha: {
      height: 3000,
      toDataURL: (tipo, qualidade) => {
        assert.equal(tipo, "image/jpeg");
        assert.equal(qualidade, 0.92);
        return "data:image/jpeg;base64,ficha";
      },
      width: 1000,
    },
    construtorJsPdf: PdfFake,
    estilosDoDesignSystem: {
      corDeFundoRgb: [244, 239, 230],
      margemDaPaginaMm: 6.35,
    },
  });

  assert.equal(imagens.length, 1);
  assert.equal(paginasAdicionadas.length, 0);
  assert.deepEqual(preenchimentos, [[244, 239, 230]]);
  assert.deepEqual(fundos, [[0, 0, 210, 297, "F"]]);
  assert.ok(imagens[0][2] > 6.35);
  assert.ok(Math.abs(imagens[0][3] - 6.35) < 1e-9);
  assert.ok(imagens[0][4] <= 210 - 12.7);
  assert.ok(imagens[0][5] <= 297 - 12.7);
});

test("orquestra o download JPEG a partir da captura validada", async () => {
  const blob = { type: "image/jpeg" };
  const link = { click() {}, remove() {} };
  const resultado = await exportarFichaComoJpeg({
    capturarFicha: async () => ({ toBlob: (callback) => callback(blob) }),
    data: new Date(2026, 7, 8),
    documento: {
      body: { append() {} },
      createElement: () => link,
    },
    nomeDoAtleta: "Ana",
    url: {
      createObjectURL: () => "blob:ficha",
      revokeObjectURL() {},
    },
  });

  assert.equal(resultado.blob, blob);
  assert.equal(
    resultado.nomeDoArquivo,
    "profile-analytics-ana-2026-08-08.jpeg",
  );
});

test("orquestra a geração e o salvamento do PDF", async () => {
  let nomeSalvo;
  const documento = {
    documentElement: {},
    defaultView: {
      getComputedStyle: () => ({
        getPropertyValue: (token) =>
          token === "--cor-background" ? "#f4efe6" : "24px",
      }),
    },
  };

  class PdfFake {
    constructor() {
      this.internal = {
        pageSize: {
          getHeight: () => 297,
          getWidth: () => 210,
        },
      };
    }

    addImage() {}
    addPage() {}
    rect() {}
    setFillColor() {}
    save(nome) {
      nomeSalvo = nome;
    }
  }

  const resultado = await exportarFichaComoPdf({
    capturarFicha: async () => ({
      height: 1000,
      toDataURL: () => "data:image/jpeg;base64,ficha",
      width: 1000,
    }),
    construtorJsPdf: PdfFake,
    data: new Date(2026, 7, 8),
    documento,
    nomeDoAtleta: "Ana",
  });

  assert.equal(nomeSalvo, "profile-analytics-ana-2026-08-08.pdf");
  assert.equal(resultado.nomeDoArquivo, nomeSalvo);
});

test("integra ações de JPEG/PDF e dependências locais no painel", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

  assert.match(html, /id="baixar-ficha-como-jpeg"/);
  assert.match(html, /id="baixar-ficha-como-pdf"/);
  assert.match(html, /id="alternar-menu-de-exportacao"/);
  assert.match(html, />\s*Exportação\s*</);
  assert.match(
    html,
    /M12 3v12m0 0 5-5m-5 5-5-5M5 20h14/,
  );
  assert.match(
    html,
    /<div(?=[^>]*class="menu-de-exportacao")(?=[^>]*data-excluir-da-ficha-exportada)[^>]*>/s,
  );
  assert.doesNotMatch(html, /class="acoes-da-ficha"/);
  assert.doesNotMatch(html, /Baixe sua Ficha de Análise/);
  assert.match(html, /assets\/vendor\/jspdf\/jspdf\.umd\.min\.js/);
});
