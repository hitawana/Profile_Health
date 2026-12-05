"""Contratos Pydantic de entrada e saída.

No JSON os campos usam camelCase, igual aos objetos do front (js/), para que a
saída de POST /planilhas/validar sirva direto de entrada para POST /analises.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

from analytics.configuracao import LIMITE_DE_CORRIDAS_POR_ANALISE
from analytics.dominio.estimativa_de_ritmo import (
    FORMULA_DE_EVOLUCAO_RECENTE,
    FORMULA_DE_PROJECAO_COM_FADIGA,
    GATILHO_DE_CONSTANCIA,
    GATILHO_DE_MUDANCA_DE_ESFORCO,
)
from analytics.dominio.extracao_de_corridas import DISTANCIA_MAXIMA_DA_CORRIDA_KM

# Mesmos limites da meta no front (js/meta-da-proxima-corrida.js).
DISTANCIA_MINIMA_DA_META_KM = 0.1
DISTANCIA_MAXIMA_DA_META_KM = 1000


class ModeloCamelCase(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        allow_inf_nan=False,
    )


class Saude(BaseModel):
    status: Literal["ok"] = "ok"


class DetalheDoErro(BaseModel):
    campo: str = Field(description="Caminho do campo no JSON, ex.: corridas[0].tempoMinutos.")
    mensagem: str


class Erro(BaseModel):
    codigo: str = Field(description="Identificador estável do erro, para o front tratar.")
    mensagem: str = Field(description="Mensagem pronta para mostrar ao atleta.")
    linha: int | None = Field(
        default=None, description="Linha da planilha com o problema, quando houver."
    )
    erros: list[DetalheDoErro] = Field(default_factory=list)


class Corrida(ModeloCamelCase):
    data_da_corrida: date = Field(examples=["2026-07-01"])
    nome_da_corrida: str = Field(examples=["Corrida do Parque"])
    distancia_da_corrida_km: float = Field(examples=[5])
    tempo_horas: int = Field(examples=[0])
    tempo_minutos: int = Field(examples=[25])
    tempo_segundos: int = Field(examples=[0])
    tempo_total_em_segundos: int = Field(examples=[1500])
    ritmo_pace_em_segundos_por_km: float = Field(examples=[300])


class PlanilhaValidada(ModeloCamelCase):
    quantidade_de_corridas: int
    corridas: list[Corrida]


class CorridaDeEntrada(ModeloCamelCase):
    """Uma corrida do histórico. Tempo total e ritmo são sempre recalculados."""

    model_config = ConfigDict(extra="ignore")

    data_da_corrida: date = Field(examples=["2026-07-01"])
    nome_da_corrida: str = Field(default="", max_length=200)
    distancia_da_corrida_km: float = Field(gt=0, le=DISTANCIA_MAXIMA_DA_CORRIDA_KM, examples=[5])
    tempo_horas: int = Field(ge=0, examples=[0])
    tempo_minutos: int = Field(ge=0, le=59, examples=[25])
    tempo_segundos: int = Field(ge=0, le=59, examples=[0])

    @model_validator(mode="after")
    def _exigir_tempo_total_positivo(self) -> "CorridaDeEntrada":
        if self.tempo_horas == 0 and self.tempo_minutos == 0 and self.tempo_segundos == 0:
            raise ValueError("O tempo total deve ser maior que zero.")
        return self


class PedidoDeAnalise(ModeloCamelCase):
    corridas: list[CorridaDeEntrada] = Field(
        min_length=1, max_length=LIMITE_DE_CORRIDAS_POR_ANALISE
    )
    distancia_da_meta_km: float = Field(
        ge=DISTANCIA_MINIMA_DA_META_KM, le=DISTANCIA_MAXIMA_DA_META_KM, examples=[10]
    )

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "corridas": [
                        {
                            "dataDaCorrida": "2026-01-10",
                            "distanciaDaCorridaKm": 5,
                            "tempoHoras": 0,
                            "tempoMinutos": 27,
                            "tempoSegundos": 30,
                        },
                        {
                            "dataDaCorrida": "2026-02-14",
                            "distanciaDaCorridaKm": 5,
                            "tempoHoras": 0,
                            "tempoMinutos": 26,
                            "tempoSegundos": 10,
                        },
                    ],
                    "distanciaDaMetaKm": 5,
                }
            ]
        }
    )


class FaixaDeTolerancia(ModeloCamelCase):
    distancia_minima_km: float
    distancia_maxima_km: float


class ResultadoDaAnalise(ModeloCamelCase):
    quantidade_de_corridas: int
    distancia_da_meta_km: float
    distancia_media_historica_km: float
    margem_de_tolerancia: float
    faixa_de_tolerancia: FaixaDeTolerancia
    gatilho_acionado: Literal[GATILHO_DE_CONSTANCIA, GATILHO_DE_MUDANCA_DE_ESFORCO]  # type: ignore[valid-type]
    formula_aplicada: Literal[FORMULA_DE_EVOLUCAO_RECENTE, FORMULA_DE_PROJECAO_COM_FADIGA]  # type: ignore[valid-type]
    ritmo_projetado_em_segundos_por_km: float
    ritmo_projetado_formatado: str = Field(examples=["5:13 min/km"])
    tempo_total_estimado_em_segundos: float
    tempo_medio_historico_em_segundos: float | None = Field(
        default=None, description="Só preenchido quando a Equação de Riegel é aplicada."
    )
