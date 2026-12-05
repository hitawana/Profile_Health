from datetime import datetime

import pytest

from analytics.dominio.estimativa_de_ritmo import (
    FORMULA_DE_EVOLUCAO_RECENTE,
    FORMULA_DE_PROJECAO_COM_FADIGA,
    GATILHO_DE_CONSTANCIA,
    GATILHO_DE_MUDANCA_DE_ESFORCO,
)
from analytics.dominio.potencia_js import potencia_js
from conftest import criar_xlsx, enviar_planilha

# Duas corridas de 5 km: 25:00 (300 s/km) e 23:20 (280 s/km).
CORRIDAS = [
    {"dataDaCorrida": "2026-01-01", "distanciaDaCorridaKm": 5, "tempoHoras": 0, "tempoMinutos": 25, "tempoSegundos": 0},
    {"dataDaCorrida": "2026-02-01", "distanciaDaCorridaKm": 5, "tempoHoras": 0, "tempoMinutos": 23, "tempoSegundos": 20},
]
WMA = (300 * 1 + 280 * 2) / 3
TEMPO_MEDIO = (1500 + 1400) / 2
PALAVRAS_EM_INGLES = ("Input should", "Field required", "Value error", "valid number", "greater than", "less than")


def analisar(cliente, corridas=CORRIDAS, meta=5):
    return cliente.post("/analises", json={"corridas": corridas, "distanciaDaMetaKm": meta})


# ---------------------------------------------------------- WMA × Riegel
def test_meta_dentro_da_faixa_aplica_wma(cliente):
    resposta = analisar(cliente, meta=5)

    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    assert corpo["gatilhoAcionado"] == GATILHO_DE_CONSTANCIA
    assert corpo["formulaAplicada"] == FORMULA_DE_EVOLUCAO_RECENTE
    assert corpo["ritmoProjetadoEmSegundosPorKm"] == WMA
    assert corpo["tempoTotalEstimadoEmSegundos"] == WMA * 5
    assert corpo["ritmoProjetadoFormatado"] == "4:47 min/km"
    assert corpo["tempoMedioHistoricoEmSegundos"] is None
    assert corpo["quantidadeDeCorridas"] == 2


def test_wma_da_mais_peso_a_corrida_mais_recente_mesmo_fora_de_ordem(cliente):
    em_ordem = analisar(cliente, CORRIDAS).json()
    fora_de_ordem = analisar(cliente, list(reversed(CORRIDAS))).json()

    assert fora_de_ordem["ritmoProjetadoEmSegundosPorKm"] == em_ordem["ritmoProjetadoEmSegundosPorKm"]
    assert em_ordem["ritmoProjetadoEmSegundosPorKm"] < (300 + 280) / 2


def test_meta_acima_da_faixa_aplica_riegel_com_1_06(cliente):
    corpo = analisar(cliente, meta=10).json()

    assert corpo["gatilhoAcionado"] == GATILHO_DE_MUDANCA_DE_ESFORCO
    assert corpo["formulaAplicada"] == FORMULA_DE_PROJECAO_COM_FADIGA
    assert corpo["tempoMedioHistoricoEmSegundos"] == TEMPO_MEDIO
    assert corpo["tempoTotalEstimadoEmSegundos"] == TEMPO_MEDIO * potencia_js(10 / 5, 1.06)
    assert corpo["ritmoProjetadoEmSegundosPorKm"] == corpo["tempoTotalEstimadoEmSegundos"] / 10


def test_meta_abaixo_da_faixa_tambem_aplica_riegel(cliente):
    corpo = analisar(cliente, meta=3).json()

    assert corpo["gatilhoAcionado"] == GATILHO_DE_MUDANCA_DE_ESFORCO
    assert corpo["tempoTotalEstimadoEmSegundos"] == TEMPO_MEDIO * potencia_js(3 / 5, 1.06)


def test_faixa_de_15_por_cento_e_inclusiva_nas_bordas(cliente):
    limite_superior = 5 * (1 + 0.15)
    limite_inferior = 5 * (1 - 0.15)

    corpo = analisar(cliente, meta=limite_superior).json()
    assert corpo["faixaDeTolerancia"] == {"distanciaMinimaKm": limite_inferior, "distanciaMaximaKm": limite_superior}
    assert corpo["margemDeTolerancia"] == 0.15
    assert corpo["gatilhoAcionado"] == GATILHO_DE_CONSTANCIA
    assert analisar(cliente, meta=limite_inferior).json()["gatilhoAcionado"] == GATILHO_DE_CONSTANCIA

    assert analisar(cliente, meta=5.76).json()["gatilhoAcionado"] == GATILHO_DE_MUDANCA_DE_ESFORCO
    assert analisar(cliente, meta=4.24).json()["gatilhoAcionado"] == GATILHO_DE_MUDANCA_DE_ESFORCO


def test_recalcula_tempo_e_ritmo_ignorando_valores_derivados_do_cliente(cliente):
    adulteradas = [{**corrida, "tempoTotalEmSegundos": 1, "ritmoPaceEmSegundosPorKm": 1} for corrida in CORRIDAS]

    assert analisar(cliente, adulteradas).json()["ritmoProjetadoEmSegundosPorKm"] == WMA


def test_aceita_direto_a_saida_de_planilhas_validar(cliente):
    planilha = criar_xlsx(
        [
            [datetime(2026, 1, 1), "A", 5, 0, 25, 0],
            [datetime(2026, 2, 1), "B", 5, 0, 23, 20],
        ]
    )
    corridas = enviar_planilha(cliente, planilha).json()["corridas"]

    corpo = analisar(cliente, corridas, meta=5).json()

    assert corpo["ritmoProjetadoEmSegundosPorKm"] == WMA


# --------------------------------------------------------- 422 em português
@pytest.mark.parametrize(
    ("pedido", "campo", "mensagem"),
    [
        ({"corridas": [], "distanciaDaMetaKm": 5}, "corridas", "Envie ao menos 1 corrida(s)."),
        ({"corridas": CORRIDAS}, "distanciaDaMetaKm", "Distância da meta (km) é obrigatório."),
        ({"corridas": CORRIDAS, "distanciaDaMetaKm": 0.05}, "distanciaDaMetaKm", "Distância da meta (km) deve ser maior ou igual a 0,1."),
        ({"corridas": CORRIDAS, "distanciaDaMetaKm": 1001}, "distanciaDaMetaKm", "Distância da meta (km) deve ser no máximo 1000."),
        ({"corridas": CORRIDAS, "distanciaDaMetaKm": "dez"}, "distanciaDaMetaKm", "Distância da meta (km) deve ser um número válido."),
        ({"corridas": "nenhuma", "distanciaDaMetaKm": 5}, "corridas", "A lista de corridas deve ser uma lista."),
        ({"corridas": [{**CORRIDAS[0], "tempoMinutos": 60}], "distanciaDaMetaKm": 5}, "corridas[0].tempoMinutos", "Corrida 1: Tempo (Minutos) deve ser no máximo 59."),
        ({"corridas": [{**CORRIDAS[0], "tempoSegundos": -1}], "distanciaDaMetaKm": 5}, "corridas[0].tempoSegundos", "Corrida 1: Tempo (Segundos) deve ser maior ou igual a 0."),
        ({"corridas": [{**CORRIDAS[0], "tempoHoras": 1.5}], "distanciaDaMetaKm": 5}, "corridas[0].tempoHoras", "Corrida 1: Tempo (Horas) deve ser um número inteiro, sem casas decimais."),
        ({"corridas": [{**CORRIDAS[0], "distanciaDaCorridaKm": 0}], "distanciaDaMetaKm": 5}, "corridas[0].distanciaDaCorridaKm", "Corrida 1: Distância (km) deve ser maior que 0."),
        ({"corridas": [{**CORRIDAS[0], "dataDaCorrida": "2026-02-30"}], "distanciaDaMetaKm": 5}, "corridas[0].dataDaCorrida", "Corrida 1: Data da Corrida deve ser uma data válida no formato AAAA-MM-DD."),
        ({"corridas": [{**CORRIDAS[0], "tempoMinutos": 0}], "distanciaDaMetaKm": 5}, "corridas[0]", None),
        ({"corridas": [CORRIDAS[0], {"dataDaCorrida": "2026-01-01"}], "distanciaDaMetaKm": 5}, "corridas[1].distanciaDaCorridaKm", "Corrida 2: Distância (km) é obrigatório."),
    ],
)
def test_payload_invalido_responde_422_em_portugues(cliente, pedido, campo, mensagem):
    if campo == "corridas[0]":
        pedido["corridas"][0]["tempoMinutos"] = 0
        pedido["corridas"][0]["tempoSegundos"] = 0
        mensagem = "Corrida 1: O tempo total deve ser maior que zero."

    resposta = cliente.post("/analises", json=pedido)

    assert resposta.status_code == 422
    corpo = resposta.json()
    assert corpo["codigo"] == "dados_invalidos"
    detalhes = {erro["campo"]: erro["mensagem"] for erro in corpo["erros"]}
    assert detalhes[campo] == mensagem
    assert not any(palavra in resposta.text for palavra in PALAVRAS_EM_INGLES)


@pytest.mark.parametrize(
    ("data", "mensagem"),
    [
        ("1999-12-31", "Corrida 2: Data da Corrida deve ser a partir de 01/01/2000."),
        ("2026-07-01", "Corrida 2: Data da Corrida não pode ser futura."),
    ],
)
def test_datas_fora_do_intervalo_respondem_422(cliente, data, mensagem):
    corridas = [CORRIDAS[0], {**CORRIDAS[1], "dataDaCorrida": data}]

    resposta = analisar(cliente, corridas)

    assert resposta.status_code == 422
    assert resposta.json()["mensagem"] == mensagem
    assert resposta.json()["erros"][0]["campo"] == "corridas[1].dataDaCorrida"


def test_varios_problemas_sao_listados_juntos(cliente):
    resposta = cliente.post(
        "/analises",
        json={"corridas": [{**CORRIDAS[0], "tempoMinutos": 99, "tempoSegundos": 99}], "distanciaDaMetaKm": 0},
    )

    corpo = resposta.json()
    assert corpo["mensagem"] == "Há 3 problemas nos dados enviados."
    assert len(corpo["erros"]) == 3


def test_json_malformado_responde_422_em_portugues(cliente):
    resposta = cliente.post("/analises", content=b"{corridas:", headers={"Content-Type": "application/json"})

    assert resposta.status_code == 422
    assert resposta.json()["mensagem"] == "O corpo da requisição não é um JSON válido."


def test_numero_nao_finito_e_recusado(cliente):
    resposta = cliente.post(
        "/analises",
        content=b'{"corridas": [], "distanciaDaMetaKm": NaN}',
        headers={"Content-Type": "application/json"},
    )

    assert resposta.status_code == 422
