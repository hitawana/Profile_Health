import assert from "node:assert/strict";
import test from "node:test";

import {
  INICIAIS_PADRAO,
  obterIniciaisDoAtleta,
} from "../js/iniciais-do-atleta.js";

test("usa a primeira letra do primeiro e do último nome", () => {
  assert.equal(obterIniciaisDoAtleta("Ana Corredora"), "AC");
  assert.equal(obterIniciaisDoAtleta("  maria   da   silva "), "MS");
});

test("usa as duas primeiras letras de um apelido único", () => {
  assert.equal(obterIniciaisDoAtleta("lu"), "LU");
  assert.equal(obterIniciaisDoAtleta("Élvis"), "ÉL");
});

test("devolve um marcador quando o nome está vazio", () => {
  assert.equal(obterIniciaisDoAtleta(""), INICIAIS_PADRAO);
  assert.equal(obterIniciaisDoAtleta(undefined), INICIAIS_PADRAO);
});
