from io import BytesIO

from openpyxl import load_workbook

from analytics import configuracao
from analytics.dominio.extracao_de_corridas import COLUNAS_DA_PLANILHA_DE_CORRIDAS


def test_template_devolve_o_xlsx_oficial_byte_a_byte(cliente):
    resposta = cliente.get("/template")

    assert resposta.status_code == 200
    assert resposta.headers["content-type"] == configuracao.TIPO_DO_XLSX
    assert 'filename="planilha_corrida.xlsx"' in resposta.headers["content-disposition"]
    assert resposta.content == configuracao.CAMINHO_DO_TEMPLATE.read_bytes()


def test_template_baixado_tem_o_cabecalho_na_linha_3(cliente):
    pasta = load_workbook(BytesIO(cliente.get("/template").content), read_only=True)
    linha_3 = next(pasta.worksheets[0].iter_rows(min_row=3, max_row=3, max_col=6, values_only=True))
    pasta.close()

    assert linha_3 == COLUNAS_DA_PLANILHA_DE_CORRIDAS


def test_template_ausente_responde_503_em_portugues(cliente, monkeypatch, tmp_path):
    monkeypatch.setattr(configuracao, "CAMINHO_DO_TEMPLATE", tmp_path / "nao-existe.xlsx")

    resposta = cliente.get("/template")

    assert resposta.status_code == 503
    assert resposta.json()["codigo"] == "template_indisponivel"
