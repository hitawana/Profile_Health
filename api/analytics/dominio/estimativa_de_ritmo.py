"""Porta de js/estimativa-de-ritmo.js (WMA × Riegel, faixa de 15%).

As somas usam laço explícito na mesma ordem do Array.reduce do JS: desde o
Python 3.12, sum() de floats usa soma compensada e pode divergir no último
dígito, o que quebraria a paridade exata.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Protocol, Sequence

from analytics.dominio.potencia_js import potencia_js

MARGEM_DE_TOLERANCIA_PADRAO = 0.15
CONSTANTE_DE_FADIGA_PARA_ATLETAS_AMADORES = 1.06

GATILHO_DE_CONSTANCIA = "Gatilho de Constância"
GATILHO_DE_MUDANCA_DE_ESFORCO = "Gatilho de Mudança de Esforço"
FORMULA_DE_EVOLUCAO_RECENTE = "Fórmula de Evolução Recente (Média Móvel Ponderada / WMA)"
FORMULA_DE_PROJECAO_COM_FADIGA = "Fórmula de Projeção com Fadiga (Equação de Riegel)"


class CorridaDoHistorico(Protocol):
    data_da_corrida: str
    distancia_da_corrida_km: float
    tempo_total_em_segundos: float
    ritmo_pace_em_segundos_por_km: float


@dataclass(frozen=True)
class FaixaDeTolerancia:
    distancia_minima_km: float
    distancia_maxima_km: float


@dataclass(frozen=True)
class RitmoProjetado:
    distancia_da_meta_km: float
    distancia_media_historica_km: float
    formula_aplicada: str
    gatilho_acionado: str
    margem_de_tolerancia: float
    ritmo_projetado_em_segundos_por_km: float
    tempo_total_estimado_em_segundos: float
    tempo_medio_historico_em_segundos: float | None = None


def _validar_historico_de_corridas(corridas: Sequence[CorridaDoHistorico]) -> None:
    if len(corridas) == 0:
        raise ValueError("O histórico precisa ter ao menos uma corrida para calcular a estimativa.")


def _calcular_media(valores: Sequence[float]) -> float:
    total = 0
    for valor in valores:
        total = total + valor
    return total / len(valores)


def ordenar_corridas_por_data(corridas: Sequence[CorridaDoHistorico]) -> list[CorridaDoHistorico]:
    # Equivale ao sort estável por localeCompare das datas ISO (AAAA-MM-DD).
    return sorted(corridas, key=lambda corrida: corrida.data_da_corrida)


def calcular_distancia_media_historica(corridas: Sequence[CorridaDoHistorico]) -> float:
    _validar_historico_de_corridas(corridas)
    return _calcular_media([corrida.distancia_da_corrida_km for corrida in corridas])


def calcular_tempo_medio_historico(corridas: Sequence[CorridaDoHistorico]) -> float:
    _validar_historico_de_corridas(corridas)
    return _calcular_media([corrida.tempo_total_em_segundos for corrida in corridas])


def calcular_margem_de_tolerancia(
    distancia_media_historica_km: float,
    margem_de_tolerancia: float = MARGEM_DE_TOLERANCIA_PADRAO,
) -> FaixaDeTolerancia:
    if not math.isfinite(margem_de_tolerancia) or margem_de_tolerancia < 0:
        raise ValueError("A Margem de Tolerância deve ser maior ou igual a zero.")

    return FaixaDeTolerancia(
        distancia_minima_km=distancia_media_historica_km * (1 - margem_de_tolerancia),
        distancia_maxima_km=distancia_media_historica_km * (1 + margem_de_tolerancia),
    )


def identificar_gatilho_de_decisao(
    distancia_da_meta_km: float,
    distancia_media_historica_km: float,
    margem_de_tolerancia: float = MARGEM_DE_TOLERANCIA_PADRAO,
) -> str:
    faixa = calcular_margem_de_tolerancia(distancia_media_historica_km, margem_de_tolerancia)

    if faixa.distancia_minima_km <= distancia_da_meta_km <= faixa.distancia_maxima_km:
        return GATILHO_DE_CONSTANCIA
    return GATILHO_DE_MUDANCA_DE_ESFORCO


def calcular_formula_de_evolucao_recente_wma(corridas: Sequence[CorridaDoHistorico]) -> float:
    _validar_historico_de_corridas(corridas)

    soma_dos_ritmos_ponderados = 0
    soma_dos_pesos = 0

    for indice_cronologico, corrida in enumerate(ordenar_corridas_por_data(corridas)):
        # Pesos lineares 1…n: a corrida mais recente sempre recebe o maior peso.
        peso_da_corrida = indice_cronologico + 1
        soma_dos_ritmos_ponderados = (
            soma_dos_ritmos_ponderados + corrida.ritmo_pace_em_segundos_por_km * peso_da_corrida
        )
        soma_dos_pesos = soma_dos_pesos + peso_da_corrida

    return soma_dos_ritmos_ponderados / soma_dos_pesos


def calcular_formula_de_projecao_com_fadiga_riegel(
    distancia_da_meta_km: float,
    distancia_media_historica_km: float,
    tempo_medio_historico_em_segundos: float,
    constante_de_fadiga: float = CONSTANTE_DE_FADIGA_PARA_ATLETAS_AMADORES,
) -> float:
    # potencia_js reproduz o ** do V8 bit a bit; o ** do Python pode
    # divergir no último dígito (ver potencia_js.py).
    return tempo_medio_historico_em_segundos * potencia_js(
        distancia_da_meta_km / distancia_media_historica_km, constante_de_fadiga
    )


def calcular_ritmo_projetado(
    corridas: Sequence[CorridaDoHistorico],
    distancia_da_meta_km: float,
    margem_de_tolerancia: float = MARGEM_DE_TOLERANCIA_PADRAO,
) -> RitmoProjetado:
    _validar_historico_de_corridas(corridas)

    if not math.isfinite(distancia_da_meta_km) or distancia_da_meta_km <= 0:
        raise ValueError("A distância da Meta deve ser maior que zero.")

    distancia_media_historica_km = calcular_distancia_media_historica(corridas)
    gatilho_acionado = identificar_gatilho_de_decisao(
        distancia_da_meta_km, distancia_media_historica_km, margem_de_tolerancia
    )

    if gatilho_acionado == GATILHO_DE_CONSTANCIA:
        ritmo_projetado = calcular_formula_de_evolucao_recente_wma(corridas)
        return RitmoProjetado(
            distancia_da_meta_km=distancia_da_meta_km,
            distancia_media_historica_km=distancia_media_historica_km,
            formula_aplicada=FORMULA_DE_EVOLUCAO_RECENTE,
            gatilho_acionado=gatilho_acionado,
            margem_de_tolerancia=margem_de_tolerancia,
            ritmo_projetado_em_segundos_por_km=ritmo_projetado,
            tempo_total_estimado_em_segundos=ritmo_projetado * distancia_da_meta_km,
        )

    tempo_medio_historico = calcular_tempo_medio_historico(corridas)
    tempo_total_estimado = calcular_formula_de_projecao_com_fadiga_riegel(
        distancia_da_meta_km, distancia_media_historica_km, tempo_medio_historico
    )
    return RitmoProjetado(
        distancia_da_meta_km=distancia_da_meta_km,
        distancia_media_historica_km=distancia_media_historica_km,
        formula_aplicada=FORMULA_DE_PROJECAO_COM_FADIGA,
        gatilho_acionado=gatilho_acionado,
        margem_de_tolerancia=margem_de_tolerancia,
        ritmo_projetado_em_segundos_por_km=tempo_total_estimado / distancia_da_meta_km,
        tempo_medio_historico_em_segundos=tempo_medio_historico,
        tempo_total_estimado_em_segundos=tempo_total_estimado,
    )
