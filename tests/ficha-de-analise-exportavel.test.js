import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE,
  SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA,
  identificarConteudosAusentesNaFichaDeAnalise,
  validarFichaDeAnaliseExportavel,
} from "../js/ficha-de-analise-exportavel.js";

function criarFichaDeAnaliseCom(conteudosPresentes) {
  return {
    querySelector(seletor) {
      return conteudosPresentes.some((conteudo) =>
        seletor.includes(`"${conteudo}"`),
      )
        ? { conteudo: true }
        : null;
    },
  };
}

test("mantém todos os grupos atuais na Ficha de Análise exportável", () => {
  const fichaDeAnalise = criarFichaDeAnaliseCom(
    CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE,
  );

  assert.deepEqual(
    identificarConteudosAusentesNaFichaDeAnalise(fichaDeAnalise),
    [],
  );
  assert.equal(validarFichaDeAnaliseExportavel(fichaDeAnalise), fichaDeAnalise);
});

test("impede a exportação quando uma informação importante está ausente", () => {
  const fichaSemHistorico = criarFichaDeAnaliseCom(
    CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE.filter(
      (conteudo) => conteudo !== "historico-de-ritmo",
    ),
  );

  assert.throws(
    () => validarFichaDeAnaliseExportavel(fichaSemHistorico),
    /historico-de-ritmo/,
  );
});

test("define um seletor específico para controles fora do artefato", () => {
  assert.equal(
    SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA,
    "[data-excluir-da-ficha-exportada]",
  );
});

test("o markup delimita a Ficha e exclui controles e Método da estimativa", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

  assert.match(
    html,
    /<section(?=[^>]*id="ficha-de-analise-exportavel")(?=[^>]*data-ficha-de-analise-exportavel)[^>]*>/s,
  );

  for (const conteudo of CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE) {
    assert.match(html, new RegExp(`data-conteudo-da-ficha="${conteudo}"`));
  }

  assert.match(
    html,
    /<button(?=[^>]*id="iniciar-nova-analise")(?=[^>]*data-excluir-da-ficha-exportada)[^>]*>/s,
  );
  assert.match(
    html,
    /<div(?=[^>]*id="menu-de-exportacao")(?=[^>]*data-excluir-da-ficha-exportada)[^>]*>/s,
  );
  assert.match(
    html,
    /<article(?=[^>]*class="[^"]*decisao-da-estimativa[^"]*")(?=[^>]*data-excluir-da-ficha-exportada)[^>]*>/s,
  );
  assert.doesNotMatch(
    html,
    /data-conteudo-da-ficha="metodo-da-estimativa"/,
  );
});
