"""Porta de js/extracao-de-corridas.js (regras das linhas da planilha).

Recebe as linhas já lidas (lista de linhas, índice 0 = linha 1 da planilha)
e devolve as corridas válidas ou levanta ErroDeExtracaoDeCorridas com a mesma
mensagem do front, incluindo o número da linha.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Sequence

from analytics.dominio.ritmo_pace import calcular_ritmo_pace
from analytics.dominio.valores_js import (
    normalizar_valor_da_celula,
    numero_js,
    texto_js,
    trim_js,
)

COLUNAS_DA_PLANILHA_DE_CORRIDAS = (
    "Data da Corrida",
    "Nome da Corrida (Opcional)",
    "Distância (km)",
    "Tempo (Horas)",
    "Tempo (Minutos)",
    "Tempo (Segundos)",
)

LINHA_DO_CABECALHO = 3
PRIMEIRA_LINHA_DE_DADOS = 6
DISTANCIA_MAXIMA_DA_CORRIDA_KM = 1000
DATA_MINIMA_DA_CORRIDA = "2000-01-01"

_DATA_ISO = re.compile(r"(\d{4})-(\d{2})-(\d{2})", re.ASCII)
_DATA_BRASILEIRA = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})", re.ASCII)
# Mesmo teto do SSF.parse_date_code do SheetJS (31/12/9999).
_MAIOR_NUMERO_DE_SERIE_DE_DATA = 2958465

Linha = Sequence[object] | None


class ErroDeExtracaoDeCorridas(Exception):
    def __init__(self, mensagem: str, linha: int | None = None) -> None:
        super().__init__(mensagem)
        self.mensagem = mensagem
        self.linha = linha


@dataclass(frozen=True)
class CorridaExtraida:
    data_da_corrida: str
    nome_da_corrida: str
    distancia_da_corrida_km: float
    tempo_horas: int
    tempo_minutos: int
    tempo_segundos: int
    tempo_total_em_segundos: int
    ritmo_pace_em_segundos_por_km: float


def _celula(linha: Linha, indice: int) -> object:
    if linha is None or indice >= len(linha):
        return None
    return linha[indice]


def valor_esta_vazio(valor: object) -> bool:
    return valor is None or trim_js(texto_js(valor)) == ""


def _criar_data_da_corrida_iso(ano: int, mes: int, dia: int) -> str:
    # Date.UTC trata anos 0–99 como 1900–1999, e o JS então rejeita a data
    # porque o ano lido de volta não bate.
    if 0 <= ano <= 99:
        return ""
    try:
        data = date(ano, mes, dia)
    except ValueError:
        return ""
    return f"{data.year:04d}-{data.month:02d}-{data.day:02d}"


def _converter_numero_de_serie_em_data(valor: float) -> str:
    """Equivale a SSF.parse_date_code (sistema 1900) + criarDataDaCorridaIso."""
    if valor > _MAIOR_NUMERO_DE_SERIE_DE_DATA or valor < 0:
        return ""

    dias = int(valor)
    segundos = math.floor(86400 * (valor - dias))
    resto = 86400 * (valor - dias) - segundos
    if abs(resto) < 1e-6:
        resto = 0
    if resto > 0.9999:
        segundos += 1
        if segundos == 86400:
            dias += 1

    if dias == 60:
        return _criar_data_da_corrida_iso(1900, 2, 29)
    if dias == 0:
        return _criar_data_da_corrida_iso(1900, 1, 0)
    if dias > 60:
        dias -= 1

    data = date(1900, 1, 1) + timedelta(days=dias - 1)
    return _criar_data_da_corrida_iso(data.year, data.month, data.day)


def _normalizar_data_da_corrida(valor: object) -> str:
    valor = normalizar_valor_da_celula(valor)

    if isinstance(valor, (datetime, date)):
        return _criar_data_da_corrida_iso(valor.year, valor.month, valor.day)

    if isinstance(valor, (int, float)) and not isinstance(valor, bool):
        if math.isfinite(valor):
            return _converter_numero_de_serie_em_data(float(valor))
        return ""

    texto = "" if valor is None else trim_js(texto_js(valor))

    if correspondencia := _DATA_ISO.fullmatch(texto):
        ano, mes, dia = correspondencia.groups()
        return _criar_data_da_corrida_iso(int(ano), int(mes), int(dia))

    if correspondencia := _DATA_BRASILEIRA.fullmatch(texto):
        dia, mes, ano = correspondencia.groups()
        return _criar_data_da_corrida_iso(int(ano), int(mes), int(dia))

    return ""


def _normalizar_numero(valor: object, nome_da_coluna: str, linha: int) -> float:
    if valor_esta_vazio(valor):
        raise ErroDeExtracaoDeCorridas(f"Linha {linha}: preencha {nome_da_coluna}.", linha)

    if isinstance(valor, str):
        # String.replace com texto troca só a primeira vírgula, como no JS.
        numero = numero_js(trim_js(valor).replace(",", ".", 1))
    else:
        numero = numero_js(valor)

    if not math.isfinite(numero):
        raise ErroDeExtracaoDeCorridas(
            f"Linha {linha}: {nome_da_coluna} deve ser um número válido.", linha
        )

    return numero


def _validar_tempo_inteiro(
    valor: object, nome_da_coluna: str, linha: int, maximo: int | None = None
) -> float:
    tempo = _normalizar_numero(valor, nome_da_coluna, linha)

    if not tempo.is_integer() or tempo < 0:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {linha}: {nome_da_coluna} deve ser um inteiro maior ou igual a zero.", linha
        )

    if maximo is not None and tempo > maximo:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {linha}: {nome_da_coluna} deve estar entre 0 e {maximo}.", linha
        )

    return tempo


def _linha_da_corrida_esta_vazia(linha: Linha) -> bool:
    return all(
        valor_esta_vazio(_celula(linha, indice))
        for indice in range(len(COLUNAS_DA_PLANILHA_DE_CORRIDAS))
    )


def _validar_cabecalho_da_planilha(linhas: Sequence[Linha]) -> None:
    cabecalho = linhas[LINHA_DO_CABECALHO - 1] if len(linhas) >= LINHA_DO_CABECALHO else None

    for indice, nome_da_coluna in enumerate(COLUNAS_DA_PLANILHA_DE_CORRIDAS):
        valor = _celula(cabecalho, indice)
        texto = "" if valor is None else trim_js(texto_js(valor))

        if texto != nome_da_coluna:
            letra_da_coluna = chr(65 + indice)
            raise ErroDeExtracaoDeCorridas(
                f"A coluna {letra_da_coluna} deve se chamar “{nome_da_coluna}”.",
                LINHA_DO_CABECALHO,
            )


def _validar_linha_reservada_antes_dos_dados(linhas: Sequence[Linha]) -> None:
    # A linha 4 do template é só o exemplo e a leitura começa na linha 6. Dados
    # digitados na linha 5 seriam descartados em silêncio, então avisamos.
    linha_reservada = PRIMEIRA_LINHA_DE_DADOS - 1
    conteudo = linhas[linha_reservada - 1] if len(linhas) >= linha_reservada else None

    if not _linha_da_corrida_esta_vazia(conteudo):
        raise ErroDeExtracaoDeCorridas(
            f"Linha {linha_reservada}: há dados antes da linha {PRIMEIRA_LINHA_DE_DADOS}, "
            f"de onde a leitura começa. Mova a corrida para a linha {PRIMEIRA_LINHA_DE_DADOS} "
            "ou abaixo (a linha 4 é só o exemplo).",
            linha_reservada,
        )


def _extrair_corrida_da_linha(linha: Linha, numero_da_linha: int, data_maxima: str) -> CorridaExtraida:
    data_da_corrida = _normalizar_data_da_corrida(_celula(linha, 0))

    if not data_da_corrida:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: Data da Corrida inválida.", numero_da_linha
        )

    if data_da_corrida < DATA_MINIMA_DA_CORRIDA:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: Data da Corrida deve ser a partir de 01/01/2000.",
            numero_da_linha,
        )

    if data_da_corrida > data_maxima:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: Data da Corrida não pode ser futura.", numero_da_linha
        )

    nome = _celula(linha, 1)
    nome_da_corrida = "" if valor_esta_vazio(nome) else trim_js(texto_js(nome))
    distancia = _normalizar_numero(_celula(linha, 2), "Distância (km)", numero_da_linha)

    if distancia <= 0:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: Distância (km) deve ser maior que zero.", numero_da_linha
        )

    if distancia > DISTANCIA_MAXIMA_DA_CORRIDA_KM:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: Distância (km) deve ser no máximo "
            f"{DISTANCIA_MAXIMA_DA_CORRIDA_KM}.",
            numero_da_linha,
        )

    horas = _validar_tempo_inteiro(_celula(linha, 3), "Tempo (Horas)", numero_da_linha)
    minutos = _validar_tempo_inteiro(_celula(linha, 4), "Tempo (Minutos)", numero_da_linha, 59)
    segundos = _validar_tempo_inteiro(_celula(linha, 5), "Tempo (Segundos)", numero_da_linha, 59)
    # Aritmética em float, na mesma ordem do JS, para a paridade exata.
    tempo_total = horas * 3600 + minutos * 60 + segundos

    if tempo_total <= 0:
        raise ErroDeExtracaoDeCorridas(
            f"Linha {numero_da_linha}: o tempo total deve ser maior que zero.", numero_da_linha
        )

    return CorridaExtraida(
        data_da_corrida=data_da_corrida,
        nome_da_corrida=nome_da_corrida,
        distancia_da_corrida_km=distancia,
        tempo_horas=int(horas),
        tempo_minutos=int(minutos),
        tempo_segundos=int(segundos),
        tempo_total_em_segundos=int(tempo_total),
        ritmo_pace_em_segundos_por_km=calcular_ritmo_pace(tempo_total, distancia),
    )


def extrair_corridas_das_linhas_da_planilha(
    linhas: Sequence[Linha], data_maxima: str
) -> list[CorridaExtraida]:
    """Equivale a extrairCorridasDasLinhasDaPlanilha; data_maxima em AAAA-MM-DD."""
    _validar_cabecalho_da_planilha(linhas)
    _validar_linha_reservada_antes_dos_dados(linhas)

    corridas = []
    for indice, linha in enumerate(linhas[PRIMEIRA_LINHA_DE_DADOS - 1 :]):
        if _linha_da_corrida_esta_vazia(linha):
            continue
        corridas.append(
            _extrair_corrida_da_linha(linha, PRIMEIRA_LINHA_DE_DADOS + indice, data_maxima)
        )

    if not corridas:
        raise ErroDeExtracaoDeCorridas(
            f"Nenhuma corrida foi encontrada a partir da linha {PRIMEIRA_LINHA_DE_DADOS}."
        )

    return corridas
