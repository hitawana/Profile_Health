"""Porta de js/ritmo-pace.js."""

from __future__ import annotations

import math

from analytics.dominio.valores_js import arredondar_como_js


def calcular_ritmo_pace(tempo_total_em_segundos: float, distancia_da_corrida_km: float) -> float:
    if not math.isfinite(tempo_total_em_segundos) or tempo_total_em_segundos <= 0:
        raise ValueError("O tempo total da corrida deve ser maior que zero.")

    if not math.isfinite(distancia_da_corrida_km) or distancia_da_corrida_km <= 0:
        raise ValueError("A distância da corrida deve ser maior que zero.")

    return tempo_total_em_segundos / distancia_da_corrida_km


def formatar_ritmo_pace(ritmo_pace_em_segundos_por_km: float) -> str:
    if not math.isfinite(ritmo_pace_em_segundos_por_km) or ritmo_pace_em_segundos_por_km < 0:
        return "—"

    ritmo_arredondado = arredondar_como_js(ritmo_pace_em_segundos_por_km)
    minutos, segundos = divmod(ritmo_arredondado, 60)

    return f"{minutos}:{segundos:02d} min/km"
