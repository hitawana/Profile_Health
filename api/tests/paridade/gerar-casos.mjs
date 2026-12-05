// Gera api/tests/paridade/casos.json executando os módulos REAIS do front
// (js/). O pytest compara a API com estas saídas, número a número.
//
//   node api/tests/paridade/gerar-casos.mjs              -> regrava o JSON
//   node api/tests/paridade/gerar-casos.mjs --verificar  -> reexecuta o JS sobre
//     as entradas gravadas e falha se alguma saída mudou (o JS mudou e o
//     Python precisa acompanhar).
//
// Não é backtest: as entradas existem só para exercitar as fórmulas e as
// regras de validação nos dois lados; nenhuma precisão de previsão é medida.

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import {
  COLUNAS_DA_PLANILHA_DE_CORRIDAS,
  extrairCorridasDaPlanilha,
  extrairCorridasDasLinhasDaPlanilha,
} from "../../../js/extracao-de-corridas.js";
import {
  calcularMargemDeTolerancia,
  calcularRitmoProjetado,
} from "../../../js/estimativa-de-ritmo.js";
import { formatarRitmoPace } from "../../../js/ritmo-pace.js";

const XLSX = createRequire(import.meta.url)(
  "../../../assets/vendor/sheetjs/xlsx.full.min.js",
);
const CAMINHO_DOS_CASOS = fileURLToPath(new URL("./casos.json", import.meta.url));
const DATA_MAXIMA = "2026-06-30";

function linhasComCabecalho(...corridas) {
  return [
    ["Registro de Corridas"],
    ["Instruções"],
    [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    ["2020-01-01", "Exemplo ignorado", 1, 0, 1, 0],
    [],
    ...corridas,
  ];
}

function capturar(executar) {
  try {
    return { corridas: executar() };
  } catch (erro) {
    return { erro: erro.message };
  }
}

async function capturarAssincrono(executar) {
  try {
    return { corridas: await executar() };
  } catch (erro) {
    return { erro: erro.message };
  }
}

// ---------------------------------------------------------------- extração
const ENTRADAS_DE_EXTRACAO = [
  ["corridas validas com ritmo exato", linhasComCabecalho(
    ["2026-01-01", "Corrida do Parque", 5, 0, 25, 0],
    ["2026-02-15", "", 10, 0, 52, 30],
    ["2026-03-20", "Meia", 21.0975, 1, 49, 7],
  )],
  ["data brasileira e textos numericos com virgula", linhasComCabecalho(
    ["05/04/2026", "  Treino  ", "7,5", "0", " 41 ", "9"],
    ["5/4/2026", null, " 3.2 ", 0, 17, 59],
  )],
  ["numero de serie do Excel na data", linhasComCabecalho(
    [46000, "Serie", 5, 0, 30, 0],
    [46000.9999999, "Serie com fracao proxima de 1", 5, 0, 30, 0],
  )],
  ["nome numerico vira texto como String do JS", linhasComCabecalho(
    ["2026-01-01", 123, 5, 0, 25, 0],
    ["2026-01-02", 1.5, 5, 0, 25, 0],
    ["2026-01-03", 1e-7, 5, 0, 25, 0],
    ["2026-01-04", 1e21, 5, 0, 25, 0],
    ["2026-01-05", true, 5, 0, 25, 0],
  )],
  ["booleano no tempo vale 1 como Number(true)", linhasComCabecalho(
    ["2026-01-01", "", 5, true, false, 0],
  )],
  ["hexadecimal em texto como Number do JS", linhasComCabecalho(
    ["2026-01-01", "", "0x10", 0, 25, 0],
  )],
  ["linhas vazias no meio sao ignoradas", linhasComCabecalho(
    ["2026-01-01", "", 5, 0, 25, 0],
    [],
    [null, "   ", null, null, null, null],
    ["2026-01-09", "", 5, 0, 24, 0],
  )],
  ["cabecalho errado na coluna C", [
    ["t"], ["i"],
    ["Data da Corrida", "Nome da Corrida (Opcional)", "Distancia", "Tempo (Horas)", "Tempo (Minutos)", "Tempo (Segundos)"],
  ]],
  ["cabecalho ausente", [["t"]]],
  ["dados na linha 5", [
    ["t"], ["i"], [...COLUNAS_DA_PLANILHA_DE_CORRIDAS], [], ["2026-01-01", "", 5, 0, 25, 0],
  ]],
  ["nenhuma corrida", linhasComCabecalho()],
  ["data invalida 31/02", linhasComCabecalho(["31/02/2026", "", 5, 0, 25, 0])],
  ["data em texto livre", linhasComCabecalho(["ontem", "", 5, 0, 25, 0])],
  ["ano de dois digitos rejeitado", linhasComCabecalho(["0099-01-01", "", 5, 0, 25, 0])],
  ["data antes de 2000", linhasComCabecalho(["1999-12-31", "", 5, 0, 25, 0])],
  ["data futura", linhasComCabecalho(["2026-07-01", "", 5, 0, 25, 0])],
  ["data limite de hoje aceita", linhasComCabecalho(["2026-06-30", "", 5, 0, 25, 0])],
  ["distancia vazia", linhasComCabecalho(["2026-01-01", "", null, 0, 25, 0])],
  ["distancia nao numerica", linhasComCabecalho(["2026-01-01", "", "cinco", 0, 25, 0])],
  ["distancia zero", linhasComCabecalho(["2026-01-01", "", 0, 0, 25, 0])],
  ["distancia acima de 1000", linhasComCabecalho(["2026-01-01", "", 1000.5, 0, 25, 0])],
  ["minutos 60", linhasComCabecalho(["2026-01-01", "", 5, 0, 60, 0])],
  ["segundos 60", linhasComCabecalho(["2026-01-01", "", 5, 0, 25, 60])],
  ["segundos fracionados", linhasComCabecalho(["2026-01-01", "", 5, 0, 25, 59.5])],
  ["horas negativas", linhasComCabecalho(["2026-01-01", "", 5, -1, 25, 0])],
  ["minutos em texto fracionado", linhasComCabecalho(["2026-01-01", "", 5, 0, "25,5", 0])],
  ["tempo total zero", linhasComCabecalho(["2026-01-01", "", 5, 0, 0, 0])],
  ["erro aponta a linha 8", linhasComCabecalho(
    ["2026-01-01", "", 5, 0, 25, 0],
    ["2026-01-02", "", 5, 0, 25, 0],
    ["2026-01-03", "", 5, 0, 61, 0],
  )],
  ["infinito em texto", linhasComCabecalho(["2026-01-01", "", "Infinity", 0, 25, 0])],
];

function gerarCasosDeExtracao() {
  return ENTRADAS_DE_EXTRACAO.map(([nome, linhas]) => ({
    nome,
    linhas,
    dataMaxima: DATA_MAXIMA,
    esperado: executarExtracao({ linhas, dataMaxima: DATA_MAXIMA }),
  }));
}

function executarExtracao({ linhas, dataMaxima }) {
  return capturar(() =>
    extrairCorridasDasLinhasDaPlanilha(linhas, XLSX, { dataMaxima }).map((corrida) => ({
      ...corrida,
    })),
  );
}

// ------------------------------------------------------- arquivos .xlsx
const ENTRADAS_DE_ARQUIVO = [
  ["datas como celulas de data do Excel", [
    ["Registro de Corridas"], ["Instruções"], [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    [new Date(2026, 2, 15), "Exemplo", 21.1, 1, 45, 30],
    [],
    [new Date(2025, 10, 2), "Corrida da Ponte", 10, 0, 49, 12],
    [new Date(2026, 0, 18), "", 5, 0, 23, 41],
    [new Date(2026, 4, 3), "Meia de Maio", 21.0975, 1, 52, 3],
  ]],
  ["erro com linha num arquivo real", [
    ["Registro de Corridas"], ["Instruções"], [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    [], [],
    [new Date(2026, 0, 4), "", 5, 0, 24, 0],
    [new Date(2026, 0, 11), "", 5, 0, 23, 75],
  ]],
  ["data anterior a 2000 num arquivo real", [
    ["Registro de Corridas"], ["Instruções"], [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    [], [],
    [new Date(1999, 5, 1), "", 5, 0, 24, 0],
  ]],
];

function criarXlsxEmBase64(linhas) {
  const pasta = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(pasta, XLSX.utils.aoa_to_sheet(linhas), "Corridas");
  return XLSX.write(pasta, { bookType: "xlsx", type: "base64" });
}

function executarArquivo({ base64 }) {
  const bytes = Buffer.from(base64, "base64");
  const arquivo = {
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
  return capturarAssincrono(async () =>
    (await extrairCorridasDaPlanilha(arquivo, XLSX)).map((corrida) => ({ ...corrida })),
  );
}

async function gerarCasosDeArquivo() {
  const casos = [];
  for (const [nome, linhas] of ENTRADAS_DE_ARQUIVO) {
    const base64 = criarXlsxEmBase64(linhas);
    casos.push({ nome, base64, esperado: await executarArquivo({ base64 }) });
  }
  return casos;
}

// --------------------------------------------------------------- estimativa
function criarGeradorDeterministico(semente) {
  let estado = semente >>> 0;
  return () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 2 ** 32;
  };
}

function criarHistorico(sortear, quantidade, distanciaBaseKm) {
  const linhas = [];
  for (let indice = 0; indice < quantidade; indice += 1) {
    const distancia = Math.round(distanciaBaseKm * (0.8 + sortear() * 0.4) * 100) / 100;
    const ritmo = 270 + Math.floor(sortear() * 150);
    const total = Math.max(1, Math.round(distancia * ritmo));
    const mes = 1 + Math.floor(sortear() * 12);
    const dia = 1 + Math.floor(sortear() * 28);
    const ano = mes <= 5 && sortear() < 0.5 ? 2026 : 2025;
    linhas.push([
      `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`,
      "",
      distancia,
      Math.floor(total / 3600),
      Math.floor((total % 3600) / 60),
      total % 60,
    ]);
  }
  return extrairCorridasDasLinhasDaPlanilha(linhasComCabecalho(...linhas), XLSX, {
    dataMaxima: DATA_MAXIMA,
  });
}

function executarEstimativa({ corridas, distanciaDaMetaKm }) {
  const resultado = calcularRitmoProjetado({ corridasExtraidas: corridas, distanciaDaMetaKm });
  return {
    ...resultado,
    faixaDeTolerancia: { ...calcularMargemDeTolerancia(resultado) },
    ritmoProjetadoFormatado: formatarRitmoPace(resultado.ritmoProjetadoEmSegundosPorKm),
  };
}

function gerarEntradasDeEstimativa() {
  const sortear = criarGeradorDeterministico(20261205);
  const entradas = [];
  const bases = [3, 5, 7.5, 10, 15, 21.0975, 42.195];

  for (const [indiceDaBase, base] of bases.entries()) {
    for (let repeticao = 0; repeticao < 4; repeticao += 1) {
      const corridas = criarCorridasDoHistorico(sortear, 1 + ((indiceDaBase + repeticao) % 9), base);
      const media =
        corridas.reduce((total, { distanciaDaCorridaKm }) => total + distanciaDaCorridaKm, 0) /
        corridas.length;
      const metas = [
        Math.round(media * 100) / 100,
        media * 1.15,
        media * 0.85,
        Math.round(media * 1.2 * 10) / 10,
        Math.round(media * 0.5 * 10) / 10,
        42.195,
        0.1,
        1000,
      ];
      for (const meta of metas) {
        entradas.push({
          nome: `base ${base} km, ${corridas.length} corridas, meta ${meta}`,
          corridas,
          distanciaDaMetaKm: meta,
        });
      }
    }
  }
  return entradas;
}

function criarCorridasDoHistorico(sortear, quantidade, base) {
  return criarHistorico(sortear, quantidade, base).map((corrida) => ({ ...corrida }));
}

function gerarCasosDeEstimativa() {
  return gerarEntradasDeEstimativa().map((entrada) => ({
    ...entrada,
    esperado: executarEstimativa(entrada),
  }));
}

// ------------------------------------------------------------ formatação
const RITMOS_PARA_FORMATAR = [
  0, 59.4999, 59.5, 60, 299.5, 300.49999999999994, 359.7764125107822, 3599.5, -1, 1e6,
];

function gerarCasosDeFormatacao() {
  return RITMOS_PARA_FORMATAR.map((ritmo) => ({ ritmo, esperado: formatarRitmoPace(ritmo) }));
}

// ------------------------------------------------------------------ main
async function gerar() {
  const casos = {
    geradoPor: "api/tests/paridade/gerar-casos.mjs (Node, módulos de js/)",
    dataMaxima: DATA_MAXIMA,
    extracao: gerarCasosDeExtracao(),
    arquivos: await gerarCasosDeArquivo(),
    estimativa: gerarCasosDeEstimativa(),
    formatacaoDoRitmo: gerarCasosDeFormatacao(),
  };
  await writeFile(CAMINHO_DOS_CASOS, `${JSON.stringify(casos, null, 1)}\n`);
  const total =
    casos.extracao.length + casos.arquivos.length + casos.estimativa.length +
    casos.formatacaoDoRitmo.length;
  console.log(`casos.json gravado com ${total} casos.`);
}

async function verificar() {
  const casos = JSON.parse(await readFile(CAMINHO_DOS_CASOS, "utf8"));
  for (const caso of casos.extracao) {
    assert.deepEqual(executarExtracao(caso), caso.esperado, caso.nome);
  }
  for (const caso of casos.arquivos) {
    assert.deepEqual(await executarArquivo(caso), caso.esperado, caso.nome);
  }
  for (const caso of casos.estimativa) {
    assert.deepEqual(executarEstimativa(caso), caso.esperado, caso.nome);
  }
  for (const caso of casos.formatacaoDoRitmo) {
    assert.equal(formatarRitmoPace(caso.ritmo), caso.esperado, String(caso.ritmo));
  }
  console.log("casos.json confere com o JS atual.");
}

if (process.argv.includes("--verificar")) {
  await verificar();
} else {
  await gerar();
}
