"""POST /analises: estimativa de ritmo e tempo para a meta (WMA × Riegel)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from fastapi import APIRouter, Depends, status

from analytics.configuracao import obter_data_atual
from analytics.dominio.estimativa_de_ritmo import (
    calcular_margem_de_tolerancia,
    calcular_ritmo_projetado,
)
from analytics.dominio.extracao_de_corridas import DATA_MINIMA_DA_CORRIDA
from analytics.dominio.ritmo_pace import calcular_ritmo_pace, formatar_ritmo_pace
from analytics.erros import ErroDaApi
from analytics.esquemas import (
    CorridaDeEntrada,
    DetalheDoErro,
    Erro,
    FaixaDeTolerancia,
    PedidoDeAnalise,
    ResultadoDaAnalise,
)

roteador = APIRouter(tags=["análises"])

_DATA_MINIMA = date.fromisoformat(DATA_MINIMA_DA_CORRIDA)


@dataclass(frozen=True)
class _CorridaDoHistorico:
    data_da_corrida: str
    distancia_da_corrida_km: float
    tempo_total_em_segundos: float
    ritmo_pace_em_segundos_por_km: float


def _validar_datas(corridas: list[CorridaDeEntrada], data_maxima: date) -> None:
    detalhes = []
    for indice, corrida in enumerate(corridas):
        if corrida.data_da_corrida < _DATA_MINIMA:
            problema = "Data da Corrida deve ser a partir de 01/01/2000."
        elif corrida.data_da_corrida > data_maxima:
            problema = "Data da Corrida não pode ser futura."
        else:
            continue
        detalhes.append(
            DetalheDoErro(
                campo=f"corridas[{indice}].dataDaCorrida",
                mensagem=f"Corrida {indice + 1}: {problema}",
            )
        )

    if detalhes:
        mensagem = (
            detalhes[0].mensagem
            if len(detalhes) == 1
            else f"Há {len(detalhes)} problemas nos dados enviados."
        )
        raise ErroDaApi(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "dados_invalidos", mensagem, erros=detalhes
        )


def _para_historico(corrida: CorridaDeEntrada) -> _CorridaDoHistorico:
    # Recalcula tempo total e ritmo como js/extracao-de-corridas.js, em float e
    # na mesma ordem; nunca confia em valores derivados vindos do cliente.
    tempo_total = (
        float(corrida.tempo_horas) * 3600
        + float(corrida.tempo_minutos) * 60
        + float(corrida.tempo_segundos)
    )
    return _CorridaDoHistorico(
        data_da_corrida=corrida.data_da_corrida.isoformat(),
        distancia_da_corrida_km=corrida.distancia_da_corrida_km,
        tempo_total_em_segundos=tempo_total,
        ritmo_pace_em_segundos_por_km=calcular_ritmo_pace(
            tempo_total, corrida.distancia_da_corrida_km
        ),
    )


def analisar(pedido: PedidoDeAnalise, data_maxima: date) -> ResultadoDaAnalise:
    _validar_datas(pedido.corridas, data_maxima)
    historico = [_para_historico(corrida) for corrida in pedido.corridas]
    projecao = calcular_ritmo_projetado(historico, pedido.distancia_da_meta_km)
    faixa = calcular_margem_de_tolerancia(
        projecao.distancia_media_historica_km, projecao.margem_de_tolerancia
    )

    return ResultadoDaAnalise(
        quantidade_de_corridas=len(historico),
        distancia_da_meta_km=projecao.distancia_da_meta_km,
        distancia_media_historica_km=projecao.distancia_media_historica_km,
        margem_de_tolerancia=projecao.margem_de_tolerancia,
        faixa_de_tolerancia=FaixaDeTolerancia(
            distancia_minima_km=faixa.distancia_minima_km,
            distancia_maxima_km=faixa.distancia_maxima_km,
        ),
        gatilho_acionado=projecao.gatilho_acionado,
        formula_aplicada=projecao.formula_aplicada,
        ritmo_projetado_em_segundos_por_km=projecao.ritmo_projetado_em_segundos_por_km,
        ritmo_projetado_formatado=formatar_ritmo_pace(projecao.ritmo_projetado_em_segundos_por_km),
        tempo_total_estimado_em_segundos=projecao.tempo_total_estimado_em_segundos,
        tempo_medio_historico_em_segundos=projecao.tempo_medio_historico_em_segundos,
    )


@roteador.post(
    "/analises",
    summary="Projeta ritmo e tempo para a distância da meta",
    description=(
        "Se a meta está a até 15% da distância média do histórico, aplica a Média "
        "Móvel Ponderada (WMA) dos ritmos; senão, a Equação de Riegel com expoente "
        "1,06 sobre o tempo médio. Tempo total e ritmo de cada corrida são "
        "recalculados no servidor. Aceita direto a lista `corridas` devolvida por "
        "POST /planilhas/validar."
    ),
    response_model=ResultadoDaAnalise,
    responses={422: {"model": Erro, "description": "Dados inválidos, com mensagem por campo."}},
)
def criar_analise(
    pedido: PedidoDeAnalise,
    data_atual: date = Depends(obter_data_atual),
) -> ResultadoDaAnalise:
    return analisar(pedido, data_atual)
