"""potencia_js deve reproduzir o ** do V8 bit a bit (base da Equação de Riegel)."""

from __future__ import annotations

import json
import math
import shutil
import struct
import subprocess

import pytest

from analytics.dominio.potencia_js import potencia_js

# Casos em que o ** do Python (pow da biblioteca C) diverge do JS no último
# dígito; os resultados à direita foram obtidos no Node 22.
CASOS_CONHECIDOS = [
    (34.7289582202211, 1.06, 42.966824813366514),
    (3.403723738099361e99, 1.06, 3.1905941289725496e105),
    (1.0851508206092842e-206, 1.06, 4.760137626560088e-219),
]

SCRIPT_DO_NODE = r"""
let s = 777;
const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
const casos = [];
for (let i = 0; i < 30000; i++) {
  const x = r() < 0.5 ? r() * 60 : Math.exp((r() - 0.5) * 1400);
  const y = i % 2 ? 1.06 : (r() - 0.5) * 20;
  casos.push([x, y, x ** y]);
}
for (const x of [-8, -2.5, -1, -0, 0, 0.5, 1, 2, 1e-310, Infinity, -Infinity])
  for (const y of [-3, -1, -0.5, 0, 0.5, 1, 2, 3, 1.06, 1e20, -1e20])
    casos.push([x, y, x ** y]);
console.log(JSON.stringify(casos.map(c => c.map(v => Object.is(v, -0) ? "-0" : Number.isFinite(v) ? v : String(v)))));
"""


def _ler(valor):
    return {"-0": -0.0, "Infinity": math.inf, "-Infinity": -math.inf, "NaN": math.nan}.get(valor, valor)


def _mesmos_bits(a: float, b: float) -> bool:
    if math.isnan(a) or math.isnan(b):
        return math.isnan(a) and math.isnan(b)
    return struct.pack("<d", a) == struct.pack("<d", b)


@pytest.mark.parametrize(("base", "expoente", "esperado"), CASOS_CONHECIDOS)
def test_casos_em_que_o_pow_nativo_diverge(base, expoente, esperado):
    assert potencia_js(base, expoente) == esperado


def test_regras_do_ecmascript():
    assert math.isnan(potencia_js(1, math.nan))
    assert math.isnan(potencia_js(1, math.inf))
    assert math.isnan(potencia_js(-1, -math.inf))
    assert potencia_js(math.nan, 0) == 1


@pytest.mark.skipif(shutil.which("node") is None, reason="Node não está instalado")
def test_bit_a_bit_igual_ao_node_em_30_mil_casos():
    saida = subprocess.run(
        ["node", "-e", SCRIPT_DO_NODE], capture_output=True, text=True, timeout=120, check=True
    ).stdout
    divergencias = [
        (x, y, z)
        for x, y, z in ([_ler(v) for v in caso] for caso in json.loads(saida))
        if not _mesmos_bits(potencia_js(x, y), z)
    ]

    assert divergencias == []
