"""Erros da API e tradução das validações do Pydantic para português.

Todo erro sai no mesmo formato (esquemas.Erro): codigo, mensagem, linha e a
lista de erros por campo.
"""

from __future__ import annotations

from typing import Any, Iterable

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from analytics.dominio.extracao_de_corridas import ErroDeExtracaoDeCorridas
from analytics.dominio.valores_js import numero_js_para_texto
from analytics.esquemas import DetalheDoErro, Erro

ROTULOS_DOS_CAMPOS = {
    "corridas": "A lista de corridas",
    "dataDaCorrida": "Data da Corrida",
    "nomeDaCorrida": "Nome da Corrida",
    "distanciaDaCorridaKm": "Distância (km)",
    "tempoHoras": "Tempo (Horas)",
    "tempoMinutos": "Tempo (Minutos)",
    "tempoSegundos": "Tempo (Segundos)",
    "distanciaDaMetaKm": "Distância da meta (km)",
}

MENSAGENS_HTTP = {
    status.HTTP_404_NOT_FOUND: "Rota não encontrada.",
    status.HTTP_405_METHOD_NOT_ALLOWED: "Método não permitido nesta rota.",
}


class ErroDaApi(Exception):
    """Erro com status HTTP e código próprios, levantado pelas rotas."""

    def __init__(
        self,
        status_http: int,
        codigo: str,
        mensagem: str,
        linha: int | None = None,
        erros: list[DetalheDoErro] | None = None,
    ) -> None:
        super().__init__(mensagem)
        self.status_http = status_http
        self.erro = Erro(codigo=codigo, mensagem=mensagem, linha=linha, erros=erros or [])


def _formatar_numero(valor: Any) -> str:
    if isinstance(valor, (int, float)) and not isinstance(valor, bool):
        return numero_js_para_texto(float(valor)).replace(".", ",")
    return str(valor)


def _caminho_do_campo(local: Iterable[Any]) -> str:
    caminho = ""
    for parte in local:
        if parte == "body":
            continue
        if isinstance(parte, int):
            caminho += f"[{parte}]"
        else:
            caminho += f".{parte}" if caminho else str(parte)
    return caminho


def _rotulo_do_campo(local: Iterable[Any]) -> str:
    nomes = [parte for parte in local if isinstance(parte, str) and parte != "body"]
    if not nomes:
        return "O corpo da requisição"
    return ROTULOS_DOS_CAMPOS.get(nomes[-1], nomes[-1])


def traduzir_erro_de_validacao(erro: dict[str, Any]) -> DetalheDoErro:
    tipo = erro.get("type", "")
    contexto = erro.get("ctx") or {}
    local = erro.get("loc", ())
    rotulo = _rotulo_do_campo(local)

    if tipo == "missing":
        mensagem = f"{rotulo} é obrigatório."
    elif tipo in {"int_type", "int_parsing"}:
        mensagem = f"{rotulo} deve ser um número inteiro."
    elif tipo == "int_from_float":
        mensagem = f"{rotulo} deve ser um número inteiro, sem casas decimais."
    elif tipo in {"float_type", "float_parsing"}:
        mensagem = f"{rotulo} deve ser um número válido."
    elif tipo == "finite_number":
        mensagem = f"{rotulo} deve ser um número finito."
    elif tipo == "greater_than":
        mensagem = f"{rotulo} deve ser maior que {_formatar_numero(contexto.get('gt'))}."
    elif tipo == "greater_than_equal":
        mensagem = f"{rotulo} deve ser maior ou igual a {_formatar_numero(contexto.get('ge'))}."
    elif tipo == "less_than":
        mensagem = f"{rotulo} deve ser menor que {_formatar_numero(contexto.get('lt'))}."
    elif tipo == "less_than_equal":
        mensagem = f"{rotulo} deve ser no máximo {_formatar_numero(contexto.get('le'))}."
    elif tipo.startswith("date_"):
        mensagem = f"{rotulo} deve ser uma data válida no formato AAAA-MM-DD."
    elif tipo == "string_type":
        mensagem = f"{rotulo} deve ser um texto."
    elif tipo == "string_too_long":
        mensagem = f"{rotulo} deve ter no máximo {contexto.get('max_length')} caracteres."
    elif tipo == "too_short":
        mensagem = f"Envie ao menos {contexto.get('min_length')} corrida(s)."
    elif tipo == "too_long":
        mensagem = f"Envie no máximo {contexto.get('max_length')} corridas por análise."
    elif tipo == "list_type":
        mensagem = f"{rotulo} deve ser uma lista."
    elif tipo in {"model_type", "model_attributes_type", "dict_type"}:
        mensagem = f"{rotulo} deve ser um objeto JSON."
    elif tipo == "json_invalid":
        mensagem = "O corpo da requisição não é um JSON válido."
    elif tipo == "value_error":
        # Nossos validadores já levantam ValueError com a mensagem em português.
        mensagem = str(contexto.get("error"))
    else:
        mensagem = f"{rotulo} tem um valor inválido."

    # Só itens da lista de corridas ganham o prefixo; em json_invalid o número
    # no local é a posição do erro no texto, não um índice.
    partes = list(local)
    for posicao, parte in enumerate(partes[:-1]):
        if parte == "corridas" and isinstance(partes[posicao + 1], int):
            mensagem = f"Corrida {partes[posicao + 1] + 1}: {mensagem}"
            break

    return DetalheDoErro(campo=_caminho_do_campo(local), mensagem=mensagem)


def _resposta(status_http: int, erro: Erro) -> JSONResponse:
    return JSONResponse(status_code=status_http, content=erro.model_dump())


async def _tratar_validacao(_: Request, excecao: RequestValidationError) -> JSONResponse:
    detalhes = [traduzir_erro_de_validacao(erro) for erro in excecao.errors()]
    mensagem = (
        detalhes[0].mensagem
        if len(detalhes) == 1
        else f"Há {len(detalhes)} problemas nos dados enviados."
    )
    return _resposta(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        Erro(codigo="dados_invalidos", mensagem=mensagem, erros=detalhes),
    )


async def _tratar_erro_da_api(_: Request, excecao: ErroDaApi) -> JSONResponse:
    return _resposta(excecao.status_http, excecao.erro)


async def _tratar_erro_de_planilha(_: Request, excecao: ErroDeExtracaoDeCorridas) -> JSONResponse:
    return _resposta(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        Erro(codigo="planilha_invalida", mensagem=excecao.mensagem, linha=excecao.linha),
    )


async def _tratar_http(_: Request, excecao: StarletteHTTPException) -> JSONResponse:
    mensagem = MENSAGENS_HTTP.get(excecao.status_code, str(excecao.detail))
    return _resposta(excecao.status_code, Erro(codigo=f"http_{excecao.status_code}", mensagem=mensagem))


def registrar_tratadores_de_erro(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, _tratar_validacao)
    app.add_exception_handler(ErroDaApi, _tratar_erro_da_api)
    app.add_exception_handler(ErroDeExtracaoDeCorridas, _tratar_erro_de_planilha)
    app.add_exception_handler(StarletteHTTPException, _tratar_http)
