import zipfile
from datetime import datetime
from io import BytesIO

import pytest
from openpyxl import Workbook

from analytics.configuracao import (
    CAMINHO_DO_TEMPLATE,
    LIMITE_DE_LINHAS_DA_PLANILHA,
    LIMITE_DO_ARQUIVO_EM_BYTES,
)
from analytics.planilha.leitura_segura import (
    MENSAGEM_DE_ARQUIVO_CORROMPIDO,
    MENSAGEM_DE_ARQUIVO_NAO_XLSX,
)
from conftest import criar_xlsx, enviar_planilha, preencher_template, salvar_em_memoria


def erro_da_planilha(resposta):
    assert resposta.status_code == 422, resposta.text
    corpo = resposta.json()
    assert corpo["codigo"] == "planilha_invalida"
    return corpo


# ------------------------------------------------------------- sucesso
def test_template_real_preenchido_devolve_as_corridas(cliente):
    conteudo = preencher_template(
        {
            6: [datetime(2026, 1, 4), "Corrida do Parque", 5, 0, 25, 0],
            7: [datetime(2026, 2, 8), None, 10, 0, 52, 30],
            9: ["15/03/2026", "Meia", 21.0975, 1, 49, 7],
        }
    )

    resposta = enviar_planilha(cliente, conteudo)

    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    assert corpo["quantidadeDeCorridas"] == 3
    assert corpo["corridas"][0] == {
        "dataDaCorrida": "2026-01-04",
        "nomeDaCorrida": "Corrida do Parque",
        "distanciaDaCorridaKm": 5,
        "tempoHoras": 0,
        "tempoMinutos": 25,
        "tempoSegundos": 0,
        "tempoTotalEmSegundos": 1500,
        "ritmoPaceEmSegundosPorKm": 300,
    }
    assert corpo["corridas"][1]["nomeDaCorrida"] == ""
    assert corpo["corridas"][1]["ritmoPaceEmSegundosPorKm"] == 315
    assert corpo["corridas"][2]["dataDaCorrida"] == "2026-03-15"
    assert corpo["corridas"][2]["ritmoPaceEmSegundosPorKm"] == 6547 / 21.0975


def test_template_real_vazio_avisa_que_nao_ha_corridas(cliente):
    # A linha 4 do template é só o exemplo: não pode virar corrida.
    corpo = erro_da_planilha(enviar_planilha(cliente, CAMINHO_DO_TEMPLATE.read_bytes()))

    assert corpo["mensagem"] == "Nenhuma corrida foi encontrada a partir da linha 6."
    assert corpo["linha"] is None


def test_aceita_application_octet_stream(cliente):
    conteudo = criar_xlsx([[datetime(2026, 1, 4), "", 5, 0, 25, 0]])

    resposta = cliente.post(
        "/planilhas/validar", content=conteudo, headers={"Content-Type": "application/octet-stream"}
    )

    assert resposta.status_code == 200


def test_aceita_data_de_hoje_e_valores_inteiros_gravados_como_float(cliente):
    conteudo = criar_xlsx([[datetime(2026, 6, 30), "", 5.0, 1.0, 0.0, 0.0]])

    corrida = enviar_planilha(cliente, conteudo).json()["corridas"][0]

    assert corrida["tempoHoras"] == 1
    assert corrida["tempoTotalEmSegundos"] == 3600


def test_le_o_valor_calculado_de_formulas(cliente):
    pasta = Workbook()
    aba = pasta.active
    aba.append(["t"])
    aba.append(["i"])
    aba.append(["Data da Corrida", "Nome da Corrida (Opcional)", "Distância (km)",
                "Tempo (Horas)", "Tempo (Minutos)", "Tempo (Segundos)"])
    aba.append([])
    aba.append([])
    aba.append([datetime(2026, 1, 4), "", "=2+3", 0, 25, 0])
    # Sem valor calculado em cache (arquivo nunca aberto no Excel), a fórmula
    # chega vazia, como no SheetJS, e a linha cai na regra de campo vazio.
    corpo = erro_da_planilha(enviar_planilha(cliente, salvar_em_memoria(pasta)))

    assert corpo["mensagem"] == "Linha 6: preencha Distância (km)."


# ------------------------------------------------- erros com a linha exata
@pytest.mark.parametrize(
    ("linha_7", "mensagem"),
    [
        ([datetime(1999, 12, 31), "", 5, 0, 25, 0], "Linha 7: Data da Corrida deve ser a partir de 01/01/2000."),
        ([datetime(2026, 7, 1), "", 5, 0, 25, 0], "Linha 7: Data da Corrida não pode ser futura."),
        (["31/02/2026", "", 5, 0, 25, 0], "Linha 7: Data da Corrida inválida."),
        (["amanhã", "", 5, 0, 25, 0], "Linha 7: Data da Corrida inválida."),
        ([datetime(2026, 1, 5), "", 5, 0, 60, 0], "Linha 7: Tempo (Minutos) deve estar entre 0 e 59."),
        ([datetime(2026, 1, 5), "", 5, 0, 25, 60], "Linha 7: Tempo (Segundos) deve estar entre 0 e 59."),
        ([datetime(2026, 1, 5), "", 5, 0, 25.5, 0], "Linha 7: Tempo (Minutos) deve ser um inteiro maior ou igual a zero."),
        ([datetime(2026, 1, 5), "", 5, 0, 25, 1.5], "Linha 7: Tempo (Segundos) deve ser um inteiro maior ou igual a zero."),
        ([datetime(2026, 1, 5), "", 5, 1.25, 0, 0], "Linha 7: Tempo (Horas) deve ser um inteiro maior ou igual a zero."),
        ([datetime(2026, 1, 5), "", 5, -1, 0, 0], "Linha 7: Tempo (Horas) deve ser um inteiro maior ou igual a zero."),
        ([datetime(2026, 1, 5), "", 5, "uma", 0, 0], "Linha 7: Tempo (Horas) deve ser um número válido."),
        ([datetime(2026, 1, 5), "", 5, 0, None, 0], "Linha 7: preencha Tempo (Minutos)."),
        ([datetime(2026, 1, 5), "", 0, 0, 25, 0], "Linha 7: Distância (km) deve ser maior que zero."),
        ([datetime(2026, 1, 5), "", 1001, 0, 25, 0], "Linha 7: Distância (km) deve ser no máximo 1000."),
        ([datetime(2026, 1, 5), "", 5, 0, 0, 0], "Linha 7: o tempo total deve ser maior que zero."),
    ],
)
def test_erro_indica_a_linha_exata(cliente, linha_7, mensagem):
    conteudo = criar_xlsx([[datetime(2026, 1, 4), "", 5, 0, 25, 0], linha_7])

    corpo = erro_da_planilha(enviar_planilha(cliente, conteudo))

    assert corpo["mensagem"] == mensagem
    assert corpo["linha"] == 7


def test_cabecalho_incorreto_aponta_a_coluna(cliente):
    pasta = Workbook()
    aba = pasta.active
    aba.append(["t"])
    aba.append(["i"])
    aba.append(["Data", "Nome da Corrida (Opcional)", "Distância (km)",
                "Tempo (Horas)", "Tempo (Minutos)", "Tempo (Segundos)"])

    corpo = erro_da_planilha(enviar_planilha(cliente, salvar_em_memoria(pasta)))

    assert corpo["mensagem"] == "A coluna A deve se chamar “Data da Corrida”."
    assert corpo["linha"] == 3


def test_dados_na_linha_5_sao_recusados_no_template_real(cliente):
    conteudo = preencher_template({5: [datetime(2026, 1, 4), "", 5, 0, 25, 0]})

    corpo = erro_da_planilha(enviar_planilha(cliente, conteudo))

    assert corpo["linha"] == 5
    assert corpo["mensagem"].startswith("Linha 5: há dados antes da linha 6")


# ------------------------------------------------------- tamanho e formato
def test_arquivo_acima_de_2_mb_responde_413(cliente):
    resposta = enviar_planilha(cliente, b"0" * (LIMITE_DO_ARQUIVO_EM_BYTES + 1))

    assert resposta.status_code == 413
    assert resposta.json() == {
        "codigo": "arquivo_grande_demais",
        "mensagem": "O arquivo da planilha deve ter no máximo 2 MB.",
        "linha": None,
        "erros": [],
    }


def test_arquivo_acima_de_2_mb_sem_content_length_tambem_responde_413(cliente):
    # Envio em blocos (chunked): o limite vale durante a leitura do corpo.
    def blocos():
        for _ in range(3):
            yield b"0" * (1024 * 1024)

    resposta = cliente.post("/planilhas/validar", content=blocos())

    assert resposta.status_code == 413


def test_arquivo_com_exatamente_2_mb_passa_do_limite_de_tamanho(cliente):
    resposta = enviar_planilha(cliente, b"0" * LIMITE_DO_ARQUIVO_EM_BYTES)

    assert resposta.status_code == 422
    assert resposta.json()["mensagem"] == MENSAGEM_DE_ARQUIVO_NAO_XLSX


def test_corpo_vazio_pede_o_arquivo(cliente):
    resposta = enviar_planilha(cliente, b"")

    assert resposta.status_code == 422
    assert resposta.json()["codigo"] == "arquivo_ausente"


def test_multipart_responde_415_explicando_o_formato(cliente):
    resposta = cliente.post("/planilhas/validar", files={"arquivo": ("p.xlsx", b"PK", "x")})

    assert resposta.status_code == 415
    assert "sem multipart/form-data" in resposta.json()["mensagem"]


def test_arquivo_que_nao_e_xlsx(cliente):
    corpo = erro_da_planilha(enviar_planilha(cliente, b"Data da Corrida;Distancia\n2026-01-01;5"))

    assert corpo["mensagem"] == MENSAGEM_DE_ARQUIVO_NAO_XLSX


def test_zip_que_nao_e_planilha(cliente):
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as pacote:
        pacote.writestr("leia-me.txt", "não sou uma planilha")

    corpo = erro_da_planilha(enviar_planilha(cliente, buffer.getvalue()))

    assert corpo["mensagem"] == MENSAGEM_DE_ARQUIVO_NAO_XLSX


def test_xlsx_truncado_e_tratado_como_corrompido(cliente):
    conteudo = criar_xlsx([[datetime(2026, 1, 4), "", 5, 0, 25, 0]])

    corpo = erro_da_planilha(enviar_planilha(cliente, conteudo[: len(conteudo) // 2]))

    assert corpo["mensagem"] == MENSAGEM_DE_ARQUIVO_CORROMPIDO


def test_xml_interno_quebrado_e_tratado_como_corrompido(cliente):
    original = zipfile.ZipFile(BytesIO(criar_xlsx([[datetime(2026, 1, 4), "", 5, 0, 25, 0]])))
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as pacote:
        for arquivo in original.infolist():
            dados = original.read(arquivo)
            if arquivo.filename == "xl/worksheets/sheet1.xml":
                dados = dados[: len(dados) // 2]
            pacote.writestr(arquivo, dados)

    corpo = erro_da_planilha(enviar_planilha(cliente, buffer.getvalue()))

    assert corpo["mensagem"] == MENSAGEM_DE_ARQUIVO_CORROMPIDO


# ------------------------------------------------------------- segurança
def test_zip_bomb_e_recusado_antes_de_descompactar(cliente):
    original = zipfile.ZipFile(BytesIO(criar_xlsx([[datetime(2026, 1, 4), "", 5, 0, 25, 0]])))
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as pacote:
        for arquivo in original.infolist():
            pacote.writestr(arquivo, original.read(arquivo))
        pacote.writestr("xl/media/bomba.bin", b"\0" * (40 * 1024 * 1024))
    bomba = buffer.getvalue()
    assert len(bomba) < LIMITE_DO_ARQUIVO_EM_BYTES

    corpo = erro_da_planilha(enviar_planilha(cliente, bomba))

    assert "foi recusada por segurança" in corpo["mensagem"]


def test_pacote_com_arquivos_demais_e_recusado(cliente):
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as pacote:
        pacote.writestr("xl/workbook.xml", "<workbook/>")
        for indice in range(501):
            pacote.writestr(f"xl/lixo/{indice}.xml", "")

    corpo = erro_da_planilha(enviar_planilha(cliente, buffer.getvalue()))

    assert "arquivos internos demais" in corpo["mensagem"]


def test_limite_de_linhas_aponta_a_linha(cliente):
    pasta = Workbook()
    aba = pasta.active
    aba.append(["t"])
    aba.append(["i"])
    aba.append(["Data da Corrida", "Nome da Corrida (Opcional)", "Distância (km)",
                "Tempo (Horas)", "Tempo (Minutos)", "Tempo (Segundos)"])
    linha_alem_do_limite = LIMITE_DE_LINHAS_DA_PLANILHA + 1
    for indice, valor in enumerate([datetime(2026, 1, 4), "", 5, 0, 25, 0], start=1):
        aba.cell(row=linha_alem_do_limite, column=indice, value=valor)

    corpo = erro_da_planilha(enviar_planilha(cliente, salvar_em_memoria(pasta)))

    assert corpo["linha"] == linha_alem_do_limite
    assert "passa do limite de 10.000 linhas" in corpo["mensagem"]
