"""Conversões que reproduzem a semântica de JavaScript usada pelo front.

O SheetJS entrega células como null, string, number, boolean ou Date; o
openpyxl entrega None, str, int, float, bool, datetime, date, time ou
timedelta. Estas funções fazem os valores do openpyxl se comportarem como
String(valor), Number(valor), valor.trim() e Math.round(valor) no JS.
"""

from __future__ import annotations

import math
import re
from datetime import date, datetime, time, timedelta
from decimal import Decimal

# Data-base das células só de hora no Excel: o SheetJS as entrega como Date
# nesse dia, então convertemos para datetime para seguir o mesmo caminho.
_DATA_BASE_DO_EXCEL = datetime(1899, 12, 30)
_EPOCA_UNIX = datetime(1970, 1, 1)

# String.prototype.trim remove espaços Unicode e o BOM (U+FEFF); str.strip
# não remove o BOM.
_ESPACOS_EXTRA_DO_JS = "﻿"

_NUMERO_DECIMAL = re.compile(
    r"[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?", re.ASCII
)
_NUMERO_INFINITO = re.compile(r"[+-]?Infinity")
_PREFIXOS_DE_BASE = {"0x": 16, "0o": 8, "0b": 2}


def normalizar_valor_da_celula(valor: object) -> object:
    """Converte hora/duração em datetime, como o SheetJS faz com cellDates."""
    if isinstance(valor, time):
        return datetime.combine(_DATA_BASE_DO_EXCEL.date(), valor)
    if isinstance(valor, timedelta):
        return _DATA_BASE_DO_EXCEL + valor
    return valor


def trim_js(texto: str) -> str:
    return texto.strip().strip(_ESPACOS_EXTRA_DO_JS).strip()


def numero_js_para_texto(numero: float) -> str:
    """Equivale a String(numero) (Number::toString do ECMAScript)."""
    if math.isnan(numero):
        return "NaN"
    if math.isinf(numero):
        return "Infinity" if numero > 0 else "-Infinity"
    if numero == 0:
        return "0"

    sinal = "-" if numero < 0 else ""
    # repr devolve os mesmos dígitos mínimos de ida e volta que o JS usa.
    _, digitos_da_tupla, expoente = Decimal(repr(abs(float(numero)))).as_tuple()
    digitos = "".join(map(str, digitos_da_tupla))
    n = expoente + len(digitos)
    digitos = digitos.rstrip("0") or "0"
    k = len(digitos)

    if k <= n <= 21:
        texto = digitos + "0" * (n - k)
    elif 0 < n <= 21:
        texto = f"{digitos[:n]}.{digitos[n:]}"
    elif -6 < n <= 0:
        texto = "0." + "0" * (-n) + digitos
    else:
        expoente_js = n - 1
        sinal_do_expoente = "+" if expoente_js >= 0 else "-"
        mantissa = digitos if k == 1 else f"{digitos[0]}.{digitos[1:]}"
        texto = f"{mantissa}e{sinal_do_expoente}{abs(expoente_js)}"

    return sinal + texto


def texto_js(valor: object) -> str:
    """Equivale a String(valor) para os tipos que uma célula pode ter."""
    valor = normalizar_valor_da_celula(valor)
    if valor is None:
        return "null"
    if isinstance(valor, bool):
        return "true" if valor else "false"
    if isinstance(valor, (int, float)):
        return numero_js_para_texto(float(valor))
    return str(valor)


def _texto_para_numero_js(texto: str) -> float:
    """Equivale a Number(texto) para um texto já sem espaços nas pontas."""
    if texto == "":
        return 0.0
    if _NUMERO_DECIMAL.fullmatch(texto):
        return float(texto)
    if _NUMERO_INFINITO.fullmatch(texto):
        return -math.inf if texto.startswith("-") else math.inf

    base = _PREFIXOS_DE_BASE.get(texto[:2].lower())
    if base is not None and len(texto) > 2:
        try:
            return float(int(texto[2:], base))
        except ValueError:
            return math.nan

    return math.nan


def numero_js(valor: object) -> float:
    """Equivale a Number(valor); textos devem chegar já tratados pelo chamador."""
    valor = normalizar_valor_da_celula(valor)
    if valor is None:
        return 0.0
    if isinstance(valor, bool):
        return 1.0 if valor else 0.0
    if isinstance(valor, (int, float)):
        return float(valor)
    if isinstance(valor, datetime):
        # Number(Date) devolve milissegundos desde a época Unix. A data vem sem
        # fuso, então a tratamos como UTC: o valor só serve para as regras de
        # limite (sempre fora delas), nunca para cálculo.
        return (valor - _EPOCA_UNIX).total_seconds() * 1000
    if isinstance(valor, date):
        return (datetime.combine(valor, time()) - _EPOCA_UNIX).total_seconds() * 1000
    if isinstance(valor, str):
        return _texto_para_numero_js(trim_js(valor))
    return math.nan


def arredondar_como_js(numero: float) -> int:
    """Equivale a Math.round: metade sempre para cima (Python usa banker's)."""
    inteiro = math.floor(numero)
    return inteiro + 1 if numero - inteiro >= 0.5 else inteiro
