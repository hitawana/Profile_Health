"""POST /planilhas/validar: valida o .xlsx enviado no corpo, em memória.

O arquivo vai como corpo binário (não multipart): o upload multipart do
Starlette despeja arquivos acima de 1 MB num arquivo temporário em disco, e a
API precisa ser stateless. Lendo o corpo em blocos, recusamos com 413 assim
que passa de 2 MB, sem nunca guardar mais que isso na memória.

No front: fetch(url, { method: "POST", body: arquivo }).
"""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Request, status
from fastapi.concurrency import run_in_threadpool

from analytics import configuracao
from analytics.dominio.extracao_de_corridas import (
    CorridaExtraida,
    extrair_corridas_das_linhas_da_planilha,
)
from analytics.erros import ErroDaApi
from analytics.esquemas import Corrida, Erro, PlanilhaValidada
from analytics.planilha.leitura_segura import ler_linhas_da_planilha

roteador = APIRouter(tags=["planilhas"])

_MENSAGEM_DE_ARQUIVO_GRANDE = "O arquivo da planilha deve ter no máximo 2 MB."
_TIPO_BINARIO = {"schema": {"type": "string", "format": "binary"}}


async def ler_corpo_com_limite(requisicao: Request, limite_em_bytes: int) -> bytes:
    tipo = requisicao.headers.get("content-type", "")
    if tipo.lower().startswith("multipart/"):
        raise ErroDaApi(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "formato_de_envio_nao_suportado",
            "Envie o arquivo .xlsx direto no corpo da requisição, sem multipart/form-data.",
        )

    tamanho_declarado = requisicao.headers.get("content-length")
    if tamanho_declarado and tamanho_declarado.isdigit() and int(tamanho_declarado) > limite_em_bytes:
        raise ErroDaApi(
            status.HTTP_413_CONTENT_TOO_LARGE, "arquivo_grande_demais", _MENSAGEM_DE_ARQUIVO_GRANDE
        )

    conteudo = bytearray()
    async for bloco in requisicao.stream():
        conteudo.extend(bloco)
        if len(conteudo) > limite_em_bytes:
            raise ErroDaApi(
                status.HTTP_413_CONTENT_TOO_LARGE, "arquivo_grande_demais", _MENSAGEM_DE_ARQUIVO_GRANDE
            )

    if not conteudo:
        raise ErroDaApi(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "arquivo_ausente",
            "Envie o arquivo .xlsx no corpo da requisição.",
        )

    return bytes(conteudo)


def _para_esquema(corrida: CorridaExtraida) -> Corrida:
    return Corrida(
        data_da_corrida=date.fromisoformat(corrida.data_da_corrida),
        nome_da_corrida=corrida.nome_da_corrida,
        distancia_da_corrida_km=corrida.distancia_da_corrida_km,
        tempo_horas=corrida.tempo_horas,
        tempo_minutos=corrida.tempo_minutos,
        tempo_segundos=corrida.tempo_segundos,
        tempo_total_em_segundos=corrida.tempo_total_em_segundos,
        ritmo_pace_em_segundos_por_km=corrida.ritmo_pace_em_segundos_por_km,
    )


def validar_conteudo_da_planilha(conteudo: bytes, data_maxima: date) -> PlanilhaValidada:
    linhas = ler_linhas_da_planilha(conteudo)
    corridas = extrair_corridas_das_linhas_da_planilha(linhas, data_maxima.isoformat())
    return PlanilhaValidada(
        quantidade_de_corridas=len(corridas),
        corridas=[_para_esquema(corrida) for corrida in corridas],
    )


@roteador.post(
    "/planilhas/validar",
    summary="Valida a planilha de corridas (.xlsx) e devolve as corridas",
    description=(
        "Envie o .xlsx como corpo binário (Content-Type do .xlsx ou "
        "application/octet-stream), até 2 MB. Regras iguais às do front: cabeçalho "
        "na linha 3, dados a partir da linha 6, data entre 01/01/2000 e hoje, horas, "
        "minutos e segundos inteiros, minutos e segundos até 59. Em caso de erro, "
        "`linha` indica a linha da planilha. Nada é gravado no servidor."
    ),
    response_model=PlanilhaValidada,
    responses={
        413: {"model": Erro, "description": "Arquivo acima de 2 MB."},
        415: {"model": Erro, "description": "Envio em multipart/form-data."},
        422: {"model": Erro, "description": "Planilha inválida (com a linha) ou arquivo corrompido."},
    },
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                configuracao.TIPO_DO_XLSX: _TIPO_BINARIO,
                "application/octet-stream": _TIPO_BINARIO,
            },
        }
    },
)
async def validar_planilha(
    requisicao: Request,
    data_atual: date = Depends(configuracao.obter_data_atual),
) -> PlanilhaValidada:
    conteudo = await ler_corpo_com_limite(requisicao, configuracao.LIMITE_DO_ARQUIVO_EM_BYTES)
    # A leitura do .xlsx é CPU-bound: roda fora do event loop.
    return await run_in_threadpool(validar_conteudo_da_planilha, conteudo, data_atual)
