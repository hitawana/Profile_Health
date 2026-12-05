import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

import {
  COLUNAS_DA_PLANILHA_DE_CORRIDAS,
  ErroDeExtracaoDeCorridas,
  extrairCorridasDaPlanilha,
  extrairCorridasDasLinhasDaPlanilha,
  extrairCorridasDoPreenchimentoManual,
  obterOpcaoDeIntervaloDesdeA1,
} from "../js/extracao-de-corridas.js";

function criarLinhasDaPlanilha(...corridas) {
  return [
    ["Registro de Corridas"],
    ["Instruções"],
    COLUNAS_DA_PLANILHA_DE_CORRIDAS,
    ["2020-01-01", "Exemplo ignorado", 1, 0, 1, 0],
    [],
    ...corridas,
  ];
}

test("extrai dados a partir da linha 6 e calcula o Ritmo exato", () => {
  const corridasExtraidas = extrairCorridasDasLinhasDaPlanilha(
    criarLinhasDaPlanilha(
      ["2026-07-01", "Corrida do Parque", 5, 0, 25, 0],
      ["2026-07-15", "", 10, 0, 52, 30],
    ),
  );

  assert.equal(corridasExtraidas.length, 2);
  assert.deepEqual(corridasExtraidas[0], {
    dataDaCorrida: "2026-07-01",
    nomeDaCorrida: "Corrida do Parque",
    distanciaDaCorridaKm: 5,
    tempoHoras: 0,
    tempoMinutos: 25,
    tempoSegundos: 0,
    tempoTotalEmSegundos: 1500,
    ritmoPaceEmSegundosPorKm: 300,
  });
  assert.equal(corridasExtraidas[1].nomeDaCorrida, "");
  assert.equal(corridasExtraidas[1].ritmoPaceEmSegundosPorKm, 315);
});

test("ignora a linha 4 reservada ao exemplo", () => {
  const corridasExtraidas = extrairCorridasDasLinhasDaPlanilha(
    criarLinhasDaPlanilha(["2026-08-01", "Corrida válida", 5, 0, 24, 0]),
  );

  assert.equal(corridasExtraidas.length, 1);
  assert.equal(corridasExtraidas[0].nomeDaCorrida, "Corrida válida");
});

test("avisa quando há dados na linha 5, em vez de descartá-los em silêncio", () => {
  const linhas = criarLinhasDaPlanilha(["2026-08-01", "Corrida válida", 5, 0, 24, 0]);
  linhas[4] = ["2026-07-01", "Digitada na linha 5", 5, 0, 25, 0];

  assert.throws(
    () => extrairCorridasDasLinhasDaPlanilha(linhas),
    (erro) =>
      erro instanceof ErroDeExtracaoDeCorridas &&
      /Linha 5/.test(erro.message) &&
      /linha 6/.test(erro.message),
  );
});

test("recusa distância acima do máximo plausível", () => {
  assert.throws(
    () =>
      extrairCorridasDasLinhasDaPlanilha(
        criarLinhasDaPlanilha(["2026-08-01", "Absurda", 1001, 5, 0, 0]),
      ),
    /Linha 6: Distância \(km\) deve ser no máximo 1000\./,
  );
});

test("explica quando o arquivo não pode mais ser lido", async () => {
  const { extrairCorridasDaPlanilha } = await import(
    "../js/extracao-de-corridas.js"
  );
  const arquivoAlterado = {
    arrayBuffer() {
      return Promise.reject(
        Object.assign(new Error("changed"), { name: "NotReadableError" }),
      );
    },
  };

  await assert.rejects(
    extrairCorridasDaPlanilha(arquivoAlterado, {
      read() {},
      utils: { sheet_to_json() {} },
    }),
    /selecione-o novamente/,
  );
});

function criarAbaComIntervalo(referencia, linhasPorNumero) {
  const XLSX = createRequire(import.meta.url)(
    "../assets/vendor/sheetjs/xlsx.full.min.js",
  );
  const aba = { "!ref": referencia };

  for (const [numeroDaLinha, valores] of Object.entries(linhasPorNumero)) {
    valores.forEach((valor, coluna) => {
      if (valor === null) return;
      aba[XLSX.utils.encode_cell({ c: coluna, r: Number(numeroDaLinha) - 1 })] =
        typeof valor === "number" ? { t: "n", v: valor } : { t: "s", v: valor };
    });
  }

  // read() devolve a aba montada; sheet_to_json é o real do SheetJS.
  return { ...XLSX, read: () => ({ SheetNames: ["Corridas"], Sheets: { Corridas: aba } }) };
}

const arquivoQualquer = { arrayBuffer: async () => new ArrayBuffer(0) };

test("lê o cabeçalho na linha 3 mesmo se a dimensão do arquivo começa depois de A1", async () => {
  // Linha 1 (título) apagada: o Excel grava a dimensão como A2:F6.
  const bibliotecaSheetJS = criarAbaComIntervalo("A2:F6", {
    2: ["Instruções"],
    3: [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    6: ["2026-07-01", "Corrida do Parque", 5, 0, 25, 0],
  });

  const corridas = await extrairCorridasDaPlanilha(arquivoQualquer, bibliotecaSheetJS);

  assert.equal(corridas.length, 1);
  assert.equal(corridas[0].dataDaCorrida, "2026-07-01");
  assert.equal(corridas[0].ritmoPaceEmSegundosPorKm, 300);
});

test("mantém o número da linha nos erros quando a dimensão começa depois de A1", async () => {
  const bibliotecaSheetJS = criarAbaComIntervalo("B3:F7", {
    3: [...COLUNAS_DA_PLANILHA_DE_CORRIDAS],
    7: ["2026-07-01", null, 5, 0, 61, 0],
  });

  await assert.rejects(
    extrairCorridasDaPlanilha(arquivoQualquer, bibliotecaSheetJS),
    /Linha 7: Tempo \(Minutos\) deve estar entre 0 e 59\./,
  );
});

test("intervalo desde A1 preserva o fim da aba e tolera aba sem dimensão", () => {
  const XLSX = createRequire(import.meta.url)(
    "../assets/vendor/sheetjs/xlsx.full.min.js",
  );

  assert.deepEqual(obterOpcaoDeIntervaloDesdeA1({ "!ref": "C4:H20" }, XLSX.utils), {
    range: "A1:H20",
  });
  assert.deepEqual(obterOpcaoDeIntervaloDesdeA1({}, XLSX.utils), {});
  assert.deepEqual(obterOpcaoDeIntervaloDesdeA1({ "!ref": "A1:F9" }, {}), {});
});

test("interrompe a extração quando uma coluna obrigatória falha", () => {
  assert.throws(
    () =>
      extrairCorridasDasLinhasDaPlanilha(
        criarLinhasDaPlanilha(["2026-08-01", "Sem distância", "", 0, 24, 0]),
      ),
    (erro) =>
      erro instanceof ErroDeExtracaoDeCorridas &&
      /Linha 6/.test(erro.message) &&
      /Distância/.test(erro.message),
  );

  assert.throws(
    () =>
      extrairCorridasDasLinhasDaPlanilha(
        criarLinhasDaPlanilha(["2026-08-01", "Tempo inválido", 5, 0, 60, 0]),
      ),
    /Tempo \(Minutos\).*0 e 59/,
  );
});

test("interrompe a extração quando o cabeçalho diverge do template", () => {
  const linhas = criarLinhasDaPlanilha([
    "2026-08-01",
    "Corrida válida",
    5,
    0,
    24,
    0,
  ]);
  linhas[2] = [...COLUNAS_DA_PLANILHA_DE_CORRIDAS];
  linhas[2][2] = "Distância";

  assert.throws(
    () => extrairCorridasDasLinhasDaPlanilha(linhas),
    /coluna C.*Distância \(km\)/,
  );
});

test("converte o preenchimento manual para a mesma estrutura", () => {
  const corridasExtraidas = extrairCorridasDoPreenchimentoManual([
    ["2026-08-01", "Manual", "7.5", "0", "40", "30"],
  ]);

  assert.equal(corridasExtraidas.length, 1);
  assert.equal(corridasExtraidas[0].distanciaDaCorridaKm, 7.5);
  assert.equal(corridasExtraidas[0].tempoTotalEmSegundos, 2430);
  assert.equal(corridasExtraidas[0].ritmoPaceEmSegundosPorKm, 324);
});

test("recusa Data da Corrida futura ou anterior a 2000 na planilha", () => {
  const linhasFutura = [
    [],
    [],
    COLUNAS_DA_PLANILHA_DE_CORRIDAS,
    [],
    [],
    ["2026-12-06", "Amanhã", 5, 0, 25, 0],
  ];
  const linhasAntiga = [...linhasFutura.slice(0, 5), ["1999-12-31", "", 5, 0, 25, 0]];

  assert.throws(
    () =>
      extrairCorridasDasLinhasDaPlanilha(linhasFutura, undefined, {
        dataMaxima: "2026-12-05",
      }),
    /Linha 6: Data da Corrida não pode ser futura\./,
  );
  assert.throws(
    () =>
      extrairCorridasDasLinhasDaPlanilha(linhasAntiga, undefined, {
        dataMaxima: "2026-12-05",
      }),
    /Linha 6: Data da Corrida deve ser a partir de 01\/01\/2000\./,
  );
});

test("lê datas do SheetJS pelo dia local, sem atrasar um dia", () => {
  const linhas = [
    [],
    [],
    COLUNAS_DA_PLANILHA_DE_CORRIDAS,
    [],
    [],
    [new Date(2026, 9, 5), "", 5, 0, 25, 0],
  ];

  const [corrida] = extrairCorridasDasLinhasDaPlanilha(linhas, undefined, {
    dataMaxima: "2026-12-05",
  });

  assert.equal(corrida.dataDaCorrida, "2026-10-05");
});
