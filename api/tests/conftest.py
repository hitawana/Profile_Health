from __future__ import annotations

from datetime import date, datetime
from io import BytesIO
from typing import Iterable

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook

from analytics.configuracao import CAMINHO_DO_TEMPLATE, obter_data_atual
from analytics.dominio.extracao_de_corridas import COLUNAS_DA_PLANILHA_DE_CORRIDAS
from main import app

# Data "de hoje" fixa nos testes, igual à dataMaxima dos casos de paridade.
HOJE_NOS_TESTES = date(2026, 6, 30)


@pytest.fixture
def cliente() -> Iterable[TestClient]:
    app.dependency_overrides[obter_data_atual] = lambda: HOJE_NOS_TESTES
    with TestClient(app) as cliente_de_teste:
        yield cliente_de_teste
    app.dependency_overrides.clear()


@pytest.fixture
def cliente_com_data_real() -> Iterable[TestClient]:
    with TestClient(app) as cliente_de_teste:
        yield cliente_de_teste


def criar_xlsx(linhas_a_partir_da_6: list[list[object]], linha_5: list[object] | None = None) -> bytes:
    """Planilha no layout do template: título, instrução, cabeçalho na linha 3."""
    pasta = Workbook()
    aba = pasta.active
    aba.title = "Corridas"
    aba.append(["Registro de Corridas"])
    aba.append(["Instruções"])
    aba.append(list(COLUNAS_DA_PLANILHA_DE_CORRIDAS))
    aba.append([datetime(2026, 3, 15), "Exemplo", 21.1, 1, 45, 30])
    aba.append(linha_5 or [])
    for linha in linhas_a_partir_da_6:
        aba.append(linha)
    return salvar_em_memoria(pasta)


def preencher_template(linhas: dict[int, list[object]]) -> bytes:
    """Abre o template REAL e grava corridas nas linhas indicadas, em memória."""
    pasta = load_workbook(CAMINHO_DO_TEMPLATE)
    aba = pasta.worksheets[0]
    for numero_da_linha, valores in linhas.items():
        for indice, valor in enumerate(valores, start=1):
            aba.cell(row=numero_da_linha, column=indice, value=valor)
    return salvar_em_memoria(pasta)


def salvar_em_memoria(pasta: Workbook) -> bytes:
    buffer = BytesIO()
    pasta.save(buffer)
    return buffer.getvalue()


def enviar_planilha(cliente: TestClient, conteudo: bytes, **opcoes):
    return cliente.post(
        "/planilhas/validar",
        content=conteudo,
        headers={
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        },
        **opcoes,
    )
