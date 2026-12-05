"""Potência com o mesmo resultado bit a bit do ** / Math.pow do JavaScript.

O V8 calcula potências com uma variante do fdlibm (e_pow.c) em
src/base/ieee754.cc, igual em todas as plataformas; o
Python usa o pow da biblioteca C da plataforma (MSVC, glibc...), que às vezes
difere no último bit. A Equação de Riegel eleva a 1,06, então, para a paridade
exata com o front, portamos o fdlibm aqui. Só usa operações IEEE 754 básicas
e manipulação de bits, que dão o mesmo resultado em qualquer máquina.

A paridade é conferida contra o Node em tests/test_potencia_js.py.
"""

from __future__ import annotations

import math
import struct

_MASCARA_32 = 0xFFFFFFFF


def _palavras(numero: float) -> tuple[int, int]:
    """(palavra alta com sinal, palavra baixa sem sinal), como EXTRACT_WORDS."""
    (bits,) = struct.unpack("<Q", struct.pack("<d", numero))
    alta = bits >> 32
    if alta >= 0x80000000:
        alta -= 1 << 32
    return alta, bits & _MASCARA_32


def _de_palavras(alta: int, baixa: int) -> float:
    (numero,) = struct.unpack("<d", struct.pack("<Q", ((alta & _MASCARA_32) << 32) | (baixa & _MASCARA_32)))
    return numero


def _com_baixa_zerada(numero: float) -> float:
    alta, _ = _palavras(numero)
    return _de_palavras(alta, 0)


def _com_alta(numero: float, alta: int) -> float:
    _, baixa = _palavras(numero)
    return _de_palavras(alta, baixa)


_BP = (1.0, 1.5)
_DP_H = (0.0, _de_palavras(0x3FE2B803, 0x40000000))
_DP_L = (0.0, _de_palavras(0x3E4CFDEB, 0x43CFD006))
_DOIS_53 = _de_palavras(0x43400000, 0x00000000)
_ENORME = 1.0e300
_MINUSCULO = 1.0e-300
_L1 = _de_palavras(0x3FE33333, 0x33333303)
_L2 = _de_palavras(0x3FDB6DB6, 0xDB6FABFF)
_L3 = _de_palavras(0x3FD55555, 0x518F264D)
_L4 = _de_palavras(0x3FD17460, 0xA91D4101)
_L5 = _de_palavras(0x3FCD864A, 0x93C9DB65)
_L6 = _de_palavras(0x3FCA7E28, 0x4A454EEF)
_P1 = _de_palavras(0x3FC55555, 0x5555553E)
_P2 = _de_palavras(0xBF66C16C, 0x16BEBD93)
_P3 = _de_palavras(0x3F11566A, 0xAF25DE2C)
_P4 = _de_palavras(0xBEBBBD41, 0xC5D26BF1)
_P5 = _de_palavras(0x3E663769, 0x72BEA4D0)
_LG2 = _de_palavras(0x3FE62E42, 0xFEFA39EF)
_LG2_H = _de_palavras(0x3FE62E43, 0x00000000)
_LG2_L = _de_palavras(0xBE205C61, 0x0CA86C39)
_OVT = 8.0085662595372944372e-17
_CP = _de_palavras(0x3FEEC709, 0xDC3A03FD)
_CP_H = _de_palavras(0x3FEEC709, 0xE0000000)
_CP_L = _de_palavras(0xBE3E2FE0, 0x145B01F5)
_IVLN2 = _de_palavras(0x3FF71547, 0x652B82FE)
_IVLN2_H = _de_palavras(0x3FF71547, 0x60000000)
_IVLN2_L = _de_palavras(0x3E54AE0B, 0xF85DDF44)


def potencia_js(x: float, y: float) -> float:  # noqa: C901 - porta fiel do fdlibm
    x = float(x)
    y = float(y)

    # Regras do ECMAScript que diferem do C antes de delegar ao fdlibm.
    if math.isnan(y):
        return math.nan
    if abs(x) == 1 and math.isinf(y):
        return math.nan

    hx, lx = _palavras(x)
    hy, ly = _palavras(y)
    ix = hx & 0x7FFFFFFF
    iy = hy & 0x7FFFFFFF

    if (iy | ly) == 0:
        return 1.0
    if hx == 0x3FF00000 and lx == 0:
        return 1.0
    if ix > 0x7FF00000 or (ix == 0x7FF00000 and lx != 0) or iy > 0x7FF00000 or (
        iy == 0x7FF00000 and ly != 0
    ):
        return (x + 0.0) + (y + 0.0)

    # yisint: 0 = y não inteiro, 1 = ímpar, 2 = par (só importa se x < 0).
    yisint = 0
    if hx < 0:
        if iy >= 0x43400000:
            yisint = 2
        elif iy >= 0x3FF00000:
            k = (iy >> 20) - 0x3FF
            if k > 20:
                j = ly >> (52 - k)
                if ((j << (52 - k)) & _MASCARA_32) == ly:
                    yisint = 2 - (j & 1)
            elif ly == 0:
                j = iy >> (20 - k)
                if (j << (20 - k)) == iy:
                    yisint = 2 - (j & 1)

    if ly == 0:
        if iy == 0x7FF00000:
            if ((ix - 0x3FF00000) | lx) == 0:
                return 1.0
            if ix >= 0x3FF00000:
                return y if hy >= 0 else 0.0
            return -y if hy < 0 else 0.0
        if iy == 0x3FF00000:
            if hy >= 0:
                return x
            return 1.0 / x if x != 0 else math.copysign(math.inf, x)
        if hy == 0x40000000:
            return x * x
        if hy == 0x3FE00000 and hx >= 0:
            return math.sqrt(x)

    ax = abs(x)
    if lx == 0 and (ix == 0x7FF00000 or ix == 0 or ix == 0x3FF00000):
        z = ax
        if hy < 0:
            z = 1.0 / z if z != 0 else math.inf
        if hx < 0:
            if ((ix - 0x3FF00000) | yisint) == 0:
                z = math.nan
            elif yisint == 1:
                z = -z
        return z

    n = ((hx & _MASCARA_32) >> 31) - 1

    if (n | yisint) == 0:
        return math.nan

    s = 1.0
    if (n | (yisint - 1)) == 0:
        s = -1.0

    if iy > 0x41E00000:
        if iy > 0x43F00000:
            if ix <= 0x3FEFFFFF:
                return _ENORME * _ENORME if hy < 0 else _MINUSCULO * _MINUSCULO
            if ix >= 0x3FF00000:
                return _ENORME * _ENORME if hy > 0 else _MINUSCULO * _MINUSCULO
        if ix < 0x3FEFFFFF:
            return s * _ENORME * _ENORME if hy < 0 else s * _MINUSCULO * _MINUSCULO
        if ix > 0x3FF00000:
            return s * _ENORME * _ENORME if hy > 0 else s * _MINUSCULO * _MINUSCULO
        t = ax - 1.0
        w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25))
        u = _IVLN2_H * t
        v = t * _IVLN2_L - w * _IVLN2
        t1 = _com_baixa_zerada(u + v)
        t2 = v - (t1 - u)
    else:
        n = 0
        if ix < 0x00100000:
            ax *= _DOIS_53
            n -= 53
            ix, _ = _palavras(ax)
        n += (ix >> 20) - 0x3FF
        j = ix & 0x000FFFFF
        ix = j | 0x3FF00000
        if j <= 0x3988E:
            k = 0
        elif j < 0xBB67A:
            k = 1
        else:
            k = 0
            n += 1
            ix -= 0x00100000
        ax = _com_alta(ax, ix)

        u = ax - _BP[k]
        v = 1.0 / (ax + _BP[k])
        ss = u * v
        s_h = _com_baixa_zerada(ss)
        t_h = _de_palavras(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0)
        t_l = ax - (t_h - _BP[k])
        s_l = v * ((u - s_h * t_h) - s_h * t_l)
        s2 = ss * ss
        r = s2 * s2 * (_L1 + s2 * (_L2 + s2 * (_L3 + s2 * (_L4 + s2 * (_L5 + s2 * _L6)))))
        r += s_l * (s_h + ss)
        s2 = s_h * s_h
        t_h = _com_baixa_zerada(3.0 + s2 + r)
        t_l = r - ((t_h - 3.0) - s2)
        u = s_h * t_h
        v = s_l * t_h + t_l * ss
        p_h = _com_baixa_zerada(u + v)
        p_l = v - (p_h - u)
        z_h = _CP_H * p_h
        z_l = _CP_L * p_h + p_l * _CP + _DP_L[k]
        t = float(n)
        t1 = _com_baixa_zerada(((z_h + z_l) + _DP_H[k]) + t)
        t2 = z_l - (((t1 - t) - _DP_H[k]) - z_h)

    y1 = _com_baixa_zerada(y)
    p_l = (y - y1) * t1 + y * t2
    p_h = y1 * t1
    z = p_l + p_h
    j, i = _palavras(z)
    if j >= 0x40900000:
        if ((j - 0x40900000) | i) != 0:
            return s * _ENORME * _ENORME
        if p_l + _OVT > z - p_h:
            return s * _ENORME * _ENORME
    elif (j & 0x7FFFFFFF) >= 0x4090CC00:
        if ((((j & _MASCARA_32) - 0xC090CC00) & _MASCARA_32) | i) != 0:
            return s * _MINUSCULO * _MINUSCULO
        if p_l <= z - p_h:
            return s * _MINUSCULO * _MINUSCULO

    i = j & 0x7FFFFFFF
    k = (i >> 20) - 0x3FF
    n = 0
    if i > 0x3FE00000:
        n = j + (0x00100000 >> (k + 1))
        k = ((n & 0x7FFFFFFF) >> 20) - 0x3FF
        t = _de_palavras(n & ~(0x000FFFFF >> k), 0)
        n = ((n & 0x000FFFFF) | 0x00100000) >> (20 - k)
        if j < 0:
            n = -n
        p_h -= t
    t = _com_baixa_zerada(p_l + p_h)
    u = t * _LG2_H
    v = (p_l - (t - p_h)) * _LG2 + t * _LG2_L
    z = u + v
    w = v - (z - u)
    t = z * z
    t1 = z - t * (_P1 + t * (_P2 + t * (_P3 + t * (_P4 + t * _P5))))
    # Linha como está no V8 (src/base/ieee754.cc), que difere do fdlibm
    # original: lá é (z*t1)/(t1-2) - (w+z*w). Copiada à risca pela paridade.
    r = (z * t1) / ((t1 - 2.0) - (w + z * w))
    z = 1.0 - (r - z)
    j, _ = _palavras(z)
    j += n << 20
    if (j >> 20) <= 0:
        z = math.ldexp(z, n)
    else:
        z = _com_alta(z, j)
    return s * z
