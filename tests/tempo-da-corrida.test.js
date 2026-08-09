import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CAMPO_TEMPO_DA_CORRIDA,
  HORAS_MAXIMAS_DO_SELETOR,
  OPCOES_VISIVEIS_DO_SELETOR,
  calcularProximoValorPeloTeclado,
  calcularValorSelecionadoPelaRolagem,
  converterTempoDaCorridaParaColunasDaPlanilha,
  criarIntervaloDoSeletorDeTempo,
  criarSequenciaVisualDoSeletorDeTempo,
  validarTempoDaCorrida,
} from "../js/tempo-da-corrida.js";
import { extrairCorridasDoPreenchimentoManual } from "../js/extracao-de-corridas.js";

test("aceita o Tempo da Corrida selecionado no picker compacto", () => {
  assert.equal(validarTempoDaCorrida("00:45:05"), "");
  assert.equal(validarTempoDaCorrida("12:59:59"), "");
  assert.equal(validarTempoDaCorrida("23:59:59"), "");
  assert.equal(CAMPO_TEMPO_DA_CORRIDA.nome, "Tempo da Corrida");
});

test("mantém cinco posições visíveis sem reduzir os intervalos", () => {
  const horas = criarIntervaloDoSeletorDeTempo(HORAS_MAXIMAS_DO_SELETOR);
  const minutosOuSegundos = criarIntervaloDoSeletorDeTempo(59);

  assert.equal(OPCOES_VISIVEIS_DO_SELETOR, 5);
  assert.equal(horas.length, 24);
  assert.deepEqual([horas.at(0), horas.at(-1)], [0, 23]);
  assert.equal(minutosOuSegundos.length, 60);
  assert.deepEqual(
    [minutosOuSegundos.at(0), minutosOuSegundos.at(-1)],
    [0, 59],
  );
});

test("calcula um único valor central a partir da rolagem", () => {
  assert.equal(calcularValorSelecionadoPelaRolagem(0, 40, 59), 0);
  assert.equal(calcularValorSelecionadoPelaRolagem(40, 40, 59), 1);
  assert.equal(calcularValorSelecionadoPelaRolagem(79, 40, 59), 2);
  assert.equal(calcularValorSelecionadoPelaRolagem(10_000, 40, 59), 59);
  assert.throws(
    () => calcularValorSelecionadoPelaRolagem(40, 0, 59),
    /inválida/,
  );
});

test("preenche as bordas do seletor com valores reais, sem células vazias", () => {
  const sequencia = criarSequenciaVisualDoSeletorDeTempo(59);

  assert.deepEqual(
    sequencia.slice(0, 5).map(({ principal, valor }) => [principal, valor]),
    [
      [false, 58],
      [false, 59],
      [true, 0],
      [true, 1],
      [true, 2],
    ],
  );
  assert.deepEqual(
    sequencia.slice(-2).map(({ principal, valor }) => [principal, valor]),
    [
      [false, 0],
      [false, 1],
    ],
  );
  assert.throws(
    () => criarSequenciaVisualDoSeletorDeTempo(59, 4),
    /quantidade ímpar/,
  );
});

test("atualiza a seleção pelo teclado a partir do valor central atual", () => {
  assert.equal(calcularProximoValorPeloTeclado(12, "ArrowDown", 59), 13);
  assert.equal(calcularProximoValorPeloTeclado(12, "ArrowUp", 59), 11);
  assert.equal(calcularProximoValorPeloTeclado(12, "Home", 59), 0);
  assert.equal(calcularProximoValorPeloTeclado(12, "End", 59), 59);
  assert.equal(calcularProximoValorPeloTeclado(59, "ArrowDown", 59), 59);
  assert.equal(calcularProximoValorPeloTeclado(0, "ArrowUp", 59), 0);
});

test("rejeita texto, formato incompleto e limites inválidos do tempo", () => {
  assert.match(validarTempoDaCorrida(""), /Preencha/);
  assert.match(validarTempoDaCorrida("tempo"), /válido/);
  assert.match(validarTempoDaCorrida("1:02:03"), /válido/);
  assert.match(validarTempoDaCorrida("01:60:00"), /válido/);
  assert.match(validarTempoDaCorrida("01:00:60"), /válido/);
  assert.match(validarTempoDaCorrida("24:00:00"), /válido/);
  assert.match(validarTempoDaCorrida("100:00:00"), /válido/);
  assert.match(validarTempoDaCorrida("00:00:00"), /maior/);
});

test("converte o picker compacto exatamente para as três colunas do template", () => {
  assert.deepEqual(
    converterTempoDaCorridaParaColunasDaPlanilha("01:45:30"),
    [1, 45, 30],
  );
});

test("mantém a estrutura esperada pela extração e pelo cálculo de Ritmo", () => {
  const linhaDaCorrida = [
    "2026-08-08",
    "Corrida de teste",
    "10",
    ...converterTempoDaCorridaParaColunasDaPlanilha("01:02:03"),
  ];
  const [corrida] = extrairCorridasDoPreenchimentoManual([linhaDaCorrida]);

  assert.equal(corrida.tempoHoras, 1);
  assert.equal(corrida.tempoMinutos, 2);
  assert.equal(corrida.tempoSegundos, 3);
  assert.equal(corrida.tempoTotalEmSegundos, 3_723);
});

test("integra faixa única, snap e fechamento acessível", async () => {
  const [codigoDaTela, estilosDaTela] = await Promise.all([
    readFile(new URL("../js/tk01.js", import.meta.url), "utf8"),
    readFile(new URL("../styles/tk01.css", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(codigoDaTela, /entrada\.type = "time"/);
  assert.match(codigoDaTela, /gatilho\.addEventListener\("click"/);
  assert.match(codigoDaTela, /opcao\.addEventListener\("click"/);
  assert.match(codigoDaTela, /setAttribute\("role", "listbox"\)/);
  assert.match(codigoDaTela, /lista\.addEventListener\("keydown"/);
  assert.match(codigoDaTela, /lista\.addEventListener\([\s\S]*?"scroll"/);
  assert.match(
    codigoDaTela,
    /lista\.addEventListener\("wheel", rolarColunaPelaRoda, \{ passive: false \}\)/,
  );
  assert.match(
    codigoDaTela,
    /titulo\.addEventListener\("wheel", rolarColunaPelaRoda,[\s\S]*?passive: false/,
  );
  assert.match(codigoDaTela, /titulo\.setAttribute\("aria-controls", lista\.id\)/);
  assert.match(codigoDaTela, /lista\.addEventListener\("scrollend"/);
  assert.match(codigoDaTela, /opcao\.getBoundingClientRect\(\)/);
  assert.match(codigoDaTela, /centroDaOpcao - centroDaLista/);
  assert.match(codigoDaTela, /calcularValorSelecionadoPelaRolagem/);
  assert.match(codigoDaTela, /calcularProximoValorPeloTeclado/);
  assert.match(codigoDaTela, /criarSequenciaVisualDoSeletorDeTempo/);
  assert.doesNotMatch(codigoDaTela, /seletor-de-tempo__espacador/);
  assert.match(codigoDaTela, /seletor-de-tempo__faixa-de-selecao/);
  assert.match(codigoDaTela, /aria-activedescendant/);
  assert.match(codigoDaTela, /evento\.key === "Escape"/);
  assert.match(codigoDaTela, /document\.addEventListener\("pointerdown"/);
  assert.match(codigoDaTela, /dataset\.opcoesVisiveis/);
  assert.match(estilosDaTela, /border-radius: var\(--raio-medio\)/);
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__faixa-de-selecao[\s\S]*?border-block: 1px solid var\(--cor-accent\)/,
  );
  assert.match(estilosDaTela, /scroll-snap-type: y mandatory/);
  assert.match(estilosDaTela, /scroll-snap-align: center/);
  assert.match(
    estilosDaTela,
    /lista\[data-em-rolagem="true"\][\s\S]*?scroll-snap-type: none/,
  );
  assert.doesNotMatch(estilosDaTela, /scroll-snap-stop: always/);
  assert.match(estilosDaTela, /overflow-y: scroll/);
  assert.match(estilosDaTela, /touch-action: pan-y/);
  assert.match(estilosDaTela, /-webkit-overflow-scrolling: touch/);
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__titulo[\s\S]*?cursor: ns-resize/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__colunas[\s\S]*?height: var\(--altura-janela-tempo\)[\s\S]*?grid-template-rows: minmax\(0, 1fr\)/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__coluna[\s\S]*?min-height: 0[\s\S]*?overflow: hidden/,
  );
  const regraDaJanela = estilosDaTela.match(
    /\.seletor-de-tempo__janela\s*\{([^}]*)\}/,
  )?.[1];

  assert.ok(regraDaJanela);
  assert.doesNotMatch(regraDaJanela, /height:/);
  assert.match(estilosDaTela, /scrollbar-width: none/);
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__lista::?-webkit-scrollbar[\s\S]*?display: none/,
  );
  assert.doesNotMatch(estilosDaTela, /mask-image/);
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__opcao--adjacente[\s\S]*?opacity: 0\.68/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__opcao--distante[\s\S]*?opacity: 0\.42/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__faixa-de-selecao[\s\S]*?z-index: 2[\s\S]*?pointer-events: none/,
  );
  const regraDaOpcaoSelecionada = estilosDaTela.match(
    /\.seletor-de-tempo__opcao\[aria-selected="true"\]\s*\{([^}]*)\}/,
  )?.[1];

  assert.ok(regraDaOpcaoSelecionada);
  assert.match(
    regraDaOpcaoSelecionada,
    /color: var\(--cor-texto-primario\)/,
  );
  assert.doesNotMatch(regraDaOpcaoSelecionada, /background|border/);
  assert.match(
    estilosDaTela,
    /opcao:focus-visible[\s\S]*?outline: none[\s\S]*?text-decoration: underline/,
  );
  assert.match(estilosDaTela, /top: 100%/);
  assert.match(estilosDaTela, /margin-top: var\(--espaco-1\)/);
  assert.match(
    estilosDaTela,
    /@media \(pointer: coarse\)[\s\S]*?--altura-opcao-tempo: var\(--alvo-preferido\)/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__painel[\s\S]*?padding: var\(--espaco-1\)/,
  );
  assert.match(
    estilosDaTela,
    /--altura-opcao-tempo:\s*calc\([\s\S]*?var\(--controle-sm\)\s*-\s*\(var\(--espaco-1\)\s*\*\s*2\)/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__opcao\s*\{[\s\S]*?font-size:\s*0\.875rem/,
  );
  assert.match(
    estilosDaTela,
    /seletor-de-tempo__aplicar\s*\{[\s\S]*?min-height:\s*var\(--controle-sm\)[\s\S]*?font-size:\s*0\.75rem/,
  );
});

test("distribui os campos manuais conforme o conteúdo esperado", async () => {
  const [codigoDaTela, estilosDaTela] = await Promise.all([
    readFile(new URL("../js/tk01.js", import.meta.url), "utf8"),
    readFile(new URL("../styles/tk01.css", import.meta.url), "utf8"),
  ]);

  assert.match(
    codigoDaTela,
    /grupo-de-campo grupo-de-campo--\$\{campo\.identificador\}/,
  );
  assert.match(
    codigoDaTela,
    /ORDEM_DOS_CAMPOS_DO_PREENCHIMENTO_MANUAL = Object\.freeze\(\[\s*"B",\s*"C",\s*"A"/,
  );
  assert.match(
    codigoDaTela,
    /CAMPOS_DIRETOS_DO_PREENCHIMENTO_MANUAL\.map\(\(campo\) =>\s*valoresInformadosPorColuna\.get\(campo\.nome\)/,
  );
  assert.match(
    estilosDaTela,
    /corrida-manual__campos[\s\S]*?repeat\([\s\S]*?auto-fit,[\s\S]*?minmax\(min\(100%, calc\(var\(--espaco-10\) \* 2\)\), 1fr\)[\s\S]*?grid-auto-flow: row/,
  );
  assert.match(
    estilosDaTela,
    /grupo-de-campo--nome-da-corrida-opcional[\s\S]*?grid-column: 1 \/ -1/,
  );
  assert.doesNotMatch(
    estilosDaTela,
    /grupo-de-campo--(?:distancia-km|data-da-corrida|tempo-da-corrida)\s*\{[^}]*grid-column/,
  );
  const regraDosDadosNumericos = estilosDaTela.match(
    /\.grupo-de-campo--data-da-corrida input,\s*\.grupo-de-campo--distancia-km input\s*\{([^}]*)\}/,
  )?.[1];

  assert.ok(regraDosDadosNumericos);
  assert.match(regraDosDadosNumericos, /font-variant-numeric: tabular-nums/);
  assert.doesNotMatch(regraDosDadosNumericos, /font-family/);
  assert.match(
    estilosDaTela,
    /grupo-de-campo--data-da-corrida input,[\s\S]*?seletor-de-tempo__gatilho[\s\S]*?text-align: center/,
  );
  assert.match(
    estilosDaTela,
    /corrida-manual[\s\S]*?padding: var\(--espaco-5\)[\s\S]*?background: var\(--cor-background\)/,
  );
  assert.match(
    estilosDaTela,
    /corrida-manual__campos[\s\S]*?gap: var\(--espaco-5\)[\s\S]*?margin-block-start: var\(--espaco-3\)/,
  );
  assert.match(codigoDaTela, /rotulo\.textContent = campo\.nome/);
  assert.match(
    codigoDaTela,
    /rotulo\.textContent = CAMPO_TEMPO_DA_CORRIDA\.nome/,
  );
  assert.match(
    codigoDaTela,
    /entrada\.placeholder = "Corrida de domingo"/,
  );
  assert.match(codigoDaTela, /entrada\.placeholder = "5"/);
});
