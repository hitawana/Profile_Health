"""Paridade exata JS × Python a partir de tests/paridade/casos.json.

O JSON é gerado pelo Node com os módulos reais de js/ (gerar-casos.mjs).
Os números são comparados com ==, sem tolerância.
"""

from __future__ import annotations

import base64
import json
import shutil
import subprocess
from dataclasses import asdict
from pathlib import Path
from types import SimpleNamespace

import pytest
from pydantic.alias_generators import to_camel

from analytics.configuracao import RAIZ_DO_REPOSITORIO
from analytics.dominio.estimativa_de_ritmo import (
    calcular_margem_de_tolerancia,
    calcular_ritmo_projetado,
)
from analytics.dominio.extracao_de_corridas import (
    ErroDeExtracaoDeCorridas,
    extrair_corridas_das_linhas_da_planilha,
)
from analytics.dominio.ritmo_pace import formatar_ritmo_pace
from conftest import enviar_planilha

PASTA_DA_PARIDADE = Path(__file__).parent / "paridade"
CASOS = json.loads((PASTA_DA_PARIDADE / "casos.json").read_text(encoding="utf-8"))


def em_camel_case(objeto) -> dict:
    return {to_camel(chave): valor for chave, valor in asdict(objeto).items()}


def ids(casos, chave="nome"):
    return [str(caso[chave]) for caso in casos]


@pytest.mark.parametrize("caso", CASOS["extracao"], ids=ids(CASOS["extracao"]))
def test_extracao_das_linhas_igual_ao_js(caso):
    try:
        obtido = {
            "corridas": [
                em_camel_case(corrida)
                for corrida in extrair_corridas_das_linhas_da_planilha(caso["linhas"], caso["dataMaxima"])
            ]
        }
    except ErroDeExtracaoDeCorridas as erro:
        obtido = {"erro": erro.mensagem}

    assert obtido == caso["esperado"]


@pytest.mark.parametrize("caso", CASOS["arquivos"], ids=ids(CASOS["arquivos"]))
def test_arquivo_xlsx_gerado_pelo_sheetjs_igual_ao_js(cliente_com_data_real, caso):
    resposta = enviar_planilha(cliente_com_data_real, base64.b64decode(caso["base64"]))
    corpo = resposta.json()

    if "erro" in caso["esperado"]:
        assert resposta.status_code == 422
        assert corpo["mensagem"] == caso["esperado"]["erro"]
    else:
        assert resposta.status_code == 200, resposta.text
        assert corpo["corridas"] == caso["esperado"]["corridas"]


def _resultado_do_dominio(caso) -> dict:
    historico = [
        SimpleNamespace(
            data_da_corrida=corrida["dataDaCorrida"],
            distancia_da_corrida_km=corrida["distanciaDaCorridaKm"],
            tempo_total_em_segundos=corrida["tempoTotalEmSegundos"],
            ritmo_pace_em_segundos_por_km=corrida["ritmoPaceEmSegundosPorKm"],
        )
        for corrida in caso["corridas"]
    ]
    projecao = calcular_ritmo_projetado(historico, caso["distanciaDaMetaKm"])
    resultado = {chave: valor for chave, valor in em_camel_case(projecao).items() if valor is not None}
    faixa = calcular_margem_de_tolerancia(projecao.distancia_media_historica_km)
    resultado["faixaDeTolerancia"] = em_camel_case(faixa)
    resultado["ritmoProjetadoFormatado"] = formatar_ritmo_pace(projecao.ritmo_projetado_em_segundos_por_km)
    return resultado


@pytest.mark.parametrize("caso", CASOS["estimativa"], ids=ids(CASOS["estimativa"]))
def test_estimativa_do_dominio_igual_ao_js(caso):
    assert _resultado_do_dominio(caso) == caso["esperado"]


@pytest.mark.parametrize("caso", CASOS["estimativa"], ids=ids(CASOS["estimativa"]))
def test_estimativa_pelo_endpoint_igual_ao_js(cliente, caso):
    resposta = cliente.post(
        "/analises",
        json={"corridas": caso["corridas"], "distanciaDaMetaKm": caso["distanciaDaMetaKm"]},
    )

    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    esperado = caso["esperado"]
    assert {chave: corpo[chave] for chave in esperado} == esperado
    if "tempoMedioHistoricoEmSegundos" not in esperado:
        assert corpo["tempoMedioHistoricoEmSegundos"] is None


@pytest.mark.parametrize(
    "caso", CASOS["formatacaoDoRitmo"], ids=ids(CASOS["formatacaoDoRitmo"], "ritmo")
)
def test_formatacao_do_ritmo_igual_ao_js(caso):
    assert formatar_ritmo_pace(caso["ritmo"]) == caso["esperado"]


def test_casos_cobrem_wma_riegel_e_erros():
    gatilhos = {caso["esperado"]["gatilhoAcionado"] for caso in CASOS["estimativa"]}
    erros = [caso for caso in CASOS["extracao"] if "erro" in caso["esperado"]]

    assert gatilhos == {"Gatilho de Constância", "Gatilho de Mudança de Esforço"}
    assert len(erros) >= 15


@pytest.mark.skipif(shutil.which("node") is None, reason="Node não está instalado")
def test_casos_json_continua_igual_ao_js_atual():
    """Se js/ mudar e o JSON não for regerado, este teste aponta a divergência."""
    resultado = subprocess.run(
        ["node", str(PASTA_DA_PARIDADE / "gerar-casos.mjs"), "--verificar"],
        cwd=RAIZ_DO_REPOSITORIO,
        capture_output=True,
        text=True,
        timeout=120,
    )

    assert resultado.returncode == 0, resultado.stderr or resultado.stdout
