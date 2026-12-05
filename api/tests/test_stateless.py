"""A API não pode gravar nada em disco: nem o upload, nem arquivos temporários."""

from __future__ import annotations

import builtins
import os
import tempfile
from datetime import datetime

import pytest

from analytics.configuracao import RAIZ_DO_REPOSITORIO
from conftest import criar_xlsx, enviar_planilha

_MODOS_DE_ESCRITA = set("wax+")


def _e_bytecode_do_python(arquivo) -> bool:
    """Cache de bytecode que o próprio Python/pytest grava ao importar um
    módulo pela primeira vez (ex.: __pycache__/x.cpython-313-pytest-9.2.0.pyc.1234,
    arquivo temporário do rewrite de asserts do pytest). Não é dado da API."""
    caminho = os.fspath(arquivo) if isinstance(arquivo, (str, bytes, os.PathLike)) else ""
    if isinstance(caminho, bytes):
        caminho = os.fsdecode(caminho)
    partes = os.path.normpath(caminho).split(os.sep)
    return "__pycache__" in partes and ".pyc" in os.path.basename(caminho)


@pytest.fixture
def proibir_disco(monkeypatch):
    """Ativado só depois que o teste monta a planilha (o openpyxl usa
    arquivos temporários para GRAVAR .xlsx; a API só lê)."""
    abrir_original = builtins.open

    def abrir_so_para_leitura(arquivo, modo="r", *args, **kwargs):
        if _MODOS_DE_ESCRITA & set(modo) and not _e_bytecode_do_python(arquivo):
            raise AssertionError(f"A API tentou gravar em disco: {arquivo!r} ({modo})")
        return abrir_original(arquivo, modo, *args, **kwargs)

    def proibido(*_args, **_kwargs):
        raise AssertionError("A API tentou criar um arquivo temporário.")

    def ativar():
        monkeypatch.setattr(builtins, "open", abrir_so_para_leitura)
        for nome in ("TemporaryFile", "NamedTemporaryFile", "SpooledTemporaryFile", "mkstemp", "mkdtemp"):
            monkeypatch.setattr(tempfile, nome, proibido)

    return ativar


def _arquivos_do_repositorio() -> set[str]:
    arquivos = set()
    for raiz, pastas, nomes in os.walk(RAIZ_DO_REPOSITORIO):
        pastas[:] = [p for p in pastas if p not in {".git", ".venv", "__pycache__", ".pytest_cache", "node_modules"}]
        arquivos.update(os.path.join(raiz, nome) for nome in nomes)
    return arquivos


def test_fluxo_completo_sem_gravar_nada_em_disco(cliente, proibir_disco):
    planilha = criar_xlsx([[datetime(2026, 1, 1), "A", 5, 0, 25, 0], [datetime(2026, 2, 1), "B", 5, 0, 23, 20]])
    antes = _arquivos_do_repositorio()
    proibir_disco()

    validacao = enviar_planilha(cliente, planilha)
    analise = cliente.post("/analises", json={"corridas": validacao.json()["corridas"], "distanciaDaMetaKm": 10})
    template = cliente.get("/template")

    assert (validacao.status_code, analise.status_code, template.status_code) == (200, 200, 200)
    assert _arquivos_do_repositorio() == antes


def test_upload_proximo_de_2_mb_nao_vai_para_disco(cliente, proibir_disco):
    proibir_disco()
    # O multipart do Starlette despejaria em disco acima de 1 MB; o corpo binário não.
    resposta = enviar_planilha(cliente, b"PK\x03\x04" + b"\0" * (1024 * 1024 + 512 * 1024))

    assert resposta.status_code == 422


def test_excecao_de_bytecode_nao_libera_gravacao_da_api():
    assert _e_bytecode_do_python(os.path.join("lib", "__pycache__", "m.cpython-313-pytest-9.2.0.pyc.6212"))
    assert _e_bytecode_do_python(os.path.join("lib", "__pycache__", "m.cpython-313.pyc"))
    assert not _e_bytecode_do_python(os.path.join("lib", "__pycache__", "upload.xlsx"))
    assert not _e_bytecode_do_python(os.path.join("dados", "planilha.pyc"))
    assert not _e_bytecode_do_python("planilha.xlsx")
    assert not _e_bytecode_do_python(3)
