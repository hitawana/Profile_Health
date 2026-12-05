import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CAMPOS_DA_META_DA_PROXIMA_CORRIDA,
  criarMetaDaProximaCorrida,
  validarValorDoCampoDaMetaDaProximaCorrida,
} from "../js/meta-da-proxima-corrida.js";

const camposPorChave = new Map(
  CAMPOS_DA_META_DA_PROXIMA_CORRIDA.map((campo) => [campo.chave, campo]),
);

const raizDoProjeto = new URL("../", import.meta.url);

test("preserva os cinco Campos da Meta na linguagem definida", () => {
  assert.deepEqual(
    CAMPOS_DA_META_DA_PROXIMA_CORRIDA.map(({ nome }) => nome),
    [
      "Nome da Corrida",
      "Local",
      "Data",
      "Horário da Largada",
      "Distância (km)",
    ],
  );
});

test("mantém somente Distância (km) como Campo da Meta obrigatório", () => {
  assert.deepEqual(
    CAMPOS_DA_META_DA_PROXIMA_CORRIDA.filter(
      ({ obrigatorio }) => obrigatorio,
    ).map(({ nome }) => nome),
    ["Distância (km)"],
  );

  for (const campo of CAMPOS_DA_META_DA_PROXIMA_CORRIDA) {
    const mensagem = validarValorDoCampoDaMetaDaProximaCorrida(campo, "");

    if (campo.nome === "Distância (km)") {
      assert.notEqual(mensagem, "");
    } else {
      assert.equal(mensagem, "");
    }
  }
});

test("valida Data, Horário da Largada e Distância da Meta", () => {
  assert.equal(
    validarValorDoCampoDaMetaDaProximaCorrida(
      camposPorChave.get("data"),
      "2026-08-02",
    ),
    "",
  );
  assert.equal(
    validarValorDoCampoDaMetaDaProximaCorrida(
      camposPorChave.get("horarioDaLargada"),
      "05:30",
    ),
    "",
  );
  assert.equal(
    validarValorDoCampoDaMetaDaProximaCorrida(
      camposPorChave.get("distanciaKm"),
      "5",
    ),
    "",
  );
  assert.notEqual(
    validarValorDoCampoDaMetaDaProximaCorrida(
      camposPorChave.get("horarioDaLargada"),
      "25:00",
    ),
    "",
  );
  assert.notEqual(
    validarValorDoCampoDaMetaDaProximaCorrida(
      camposPorChave.get("distanciaKm"),
      "0",
    ),
    "",
  );
});

test("recusa Distância da Meta fora do intervalo plausível", () => {
  const campo = camposPorChave.get("distanciaKm");

  assert.equal(validarValorDoCampoDaMetaDaProximaCorrida(campo, "0.1"), "");
  assert.equal(validarValorDoCampoDaMetaDaProximaCorrida(campo, "1000"), "");
  assert.match(
    validarValorDoCampoDaMetaDaProximaCorrida(campo, "0.0001"),
    /entre 0,1 e 1000/,
  );
  assert.match(
    validarValorDoCampoDaMetaDaProximaCorrida(campo, "99999"),
    /entre 0,1 e 1000/,
  );
});

test("recusa Data da Meta anterior a hoje quando a interface informa o mínimo", () => {
  const campo = camposPorChave.get("data");

  assert.equal(validarValorDoCampoDaMetaDaProximaCorrida(campo, "2020-01-01"), "");
  assert.match(
    validarValorDoCampoDaMetaDaProximaCorrida(campo, "2020-01-01", {
      dataMinima: "2026-12-05",
    }),
    /anterior a hoje/,
  );
  assert.equal(
    validarValorDoCampoDaMetaDaProximaCorrida(campo, "2026-12-05", {
      dataMinima: "2026-12-05",
    }),
    "",
  );
  assert.throws(
    () =>
      criarMetaDaProximaCorrida(
        { data: "2020-01-01", distanciaKm: "5" },
        { dataMinima: "2026-12-05" },
      ),
    /anterior a hoje/,
  );
});

test("cria a Meta da Próxima Corrida com a Distância numérica", () => {
  assert.deepEqual(
    criarMetaDaProximaCorrida({
      data: "2026-08-02",
      distanciaKm: "5",
      horarioDaLargada: "05:30",
      local:
        "Em frente à Igreja Matriz / Praça Padre André, Alto Alegre do Pindaré - MA",
      nomeDaCorrida: "Corrida da Matriz",
    }),
    {
      data: "2026-08-02",
      distanciaKm: 5,
      horarioDaLargada: "05:30",
      local:
        "Em frente à Igreja Matriz / Praça Padre André, Alto Alegre do Pindaré - MA",
      nomeDaCorrida: "Corrida da Matriz",
    },
  );
});

test("cria a Meta apenas com a Distância e preserva os opcionais vazios", () => {
  assert.deepEqual(
    criarMetaDaProximaCorrida({
      data: "",
      distanciaKm: "5",
      horarioDaLargada: "",
      local: "",
      nomeDaCorrida: "",
    }),
    {
      data: "",
      distanciaKm: 5,
      horarioDaLargada: "",
      local: "",
      nomeDaCorrida: "",
    },
  );
});

test("usa o seletor de roda compartilhado com duas colunas no Horário da Largada", async () => {
  const [html, javascript, css] = await Promise.all([
    readFile(new URL("index.html", raizDoProjeto), "utf8"),
    readFile(new URL("js/tk01.js", raizDoProjeto), "utf8"),
    readFile(new URL("styles/tk01.css", raizDoProjeto), "utf8"),
  ]);

  assert.match(
    html,
    /<button\s+id="meta-horario-da-largada"[\s\S]*?data-campo-da-meta="horarioDaLargada"/,
  );
  assert.doesNotMatch(
    html,
    /<input\s+id="meta-horario-da-largada"[\s\S]*?type="time"/,
  );
  assert.match(javascript, /function criarSeletorDeTempo\(/);
  assert.match(javascript, /function configurarSeletorDoHorarioDaLargada\(/);
  assert.match(
    javascript,
    /colunasDoSeletor:\s*\[\s*\{ maximo: 23, nome: "Horas" \},\s*\{ maximo: 59, nome: "Minutos" \},\s*\]/,
  );
  assert.match(css, /\.seletor-de-tempo--duas-colunas\s*\{[\s\S]*?--quantidade-colunas-tempo:\s*2;/);
  assert.match(
    css,
    /\.seletor-de-tempo__gatilho\s*\{[\s\S]*?color:\s*var\(--cor-texto-secundario\);/,
  );
  assert.match(
    css,
    /\.seletor-de-tempo__gatilho\s*\{[\s\S]*?font-size:\s*0\.75rem;[\s\S]*?text-align:\s*center;/,
  );
  assert.match(
    css,
    /\.grupo-de-campo > label,[\s\S]*?color:\s*var\(--cor-texto-secundario\);[\s\S]*?font-size:\s*0\.75rem;[\s\S]*?font-weight:\s*600;/,
  );
  assert.match(
    css,
    /\.corrida-manual input\s*\{[\s\S]*?border-radius:\s*var\(--raio-medio\);/,
  );
  assert.match(
    css,
    /\.seletor-de-tempo__gatilho\s*\{[\s\S]*?border-radius:\s*var\(--raio-medio\);/,
  );
});

test("preserva empilhamento e área de toque no formulário móvel", async () => {
  const [css, tokens] = await Promise.all([
    readFile(new URL("styles/tk01.css", raizDoProjeto), "utf8"),
    readFile(new URL("styles/tokens.css", raizDoProjeto), "utf8"),
  ]);

  assert.match(tokens, /--controle-md:\s*44px;/);
  assert.match(
    css,
    /\.corrida-manual input\s*\{[\s\S]*?min-height:\s*var\(--controle-md\);/,
  );
  assert.match(
    css,
    /\.seletor-de-tempo__gatilho\s*\{[\s\S]*?min-height:\s*var\(--controle-md\);/,
  );
  assert.match(
    css,
    /\.meta-da-proxima-corrida__campos\s*\{\s*display:\s*grid;\s*gap:/,
  );
  assert.match(
    css,
    /@media \(min-width: 480px\)[\s\S]*?\.meta-da-proxima-corrida__campos\s*\{\s*grid-template-columns:\s*repeat\(2,/,
  );
});
