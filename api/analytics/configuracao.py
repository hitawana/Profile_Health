"""Limites e caminhos da API, ajustáveis por variáveis de ambiente."""

from __future__ import annotations

import os
from datetime import date, datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ_DO_REPOSITORIO = Path(__file__).resolve().parents[2]

# Mesmo limite do front (js/validacao-de-arquivos.js): 2 MB = 2 × 1024 × 1024.
LIMITE_DO_ARQUIVO_EM_BYTES = 2 * 1024 * 1024

# Proteção contra zip bomb: um .xlsx de 2 MB pode descompactar para muito mais.
LIMITE_DESCOMPACTADO_EM_BYTES = 30 * 1024 * 1024
LIMITE_DE_ARQUIVOS_NO_PACOTE = 500
LIMITE_DE_LINHAS_DA_PLANILHA = 10_000
LIMITE_DE_CORRIDAS_POR_ANALISE = 5_000

CAMINHO_DO_TEMPLATE = Path(
    os.environ.get(
        "PROFILE_CAMINHO_DO_TEMPLATE",
        RAIZ_DO_REPOSITORIO / "assets" / "templates" / "planilha_corrida.xlsx",
    )
)

# Origens do front autorizadas a chamar a API pelo navegador (CORS),
# separadas por vírgula. Em produção, inclua a URL do GitHub Pages.
ORIGENS_PERMITIDAS = [
    origem.strip()
    for origem in os.environ.get(
        "PROFILE_ORIGENS_PERMITIDAS",
        "http://localhost:8765,http://127.0.0.1:8765",
    ).split(",")
    if origem.strip()
]

TIPO_DO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


# "Hoje" segue o calendário do atleta, não o relógio do servidor (UTC no
# Render): das 21h à meia-noite em Brasília, o UTC já está no dia seguinte e
# aceitaria corridas com data de amanhã. tzdata garante a base de fusos
# também onde o sistema não tem uma (Windows, imagens mínimas).
FUSO_HORARIO = ZoneInfo(os.environ.get("PROFILE_FUSO_HORARIO", "America/Sao_Paulo"))


def data_no_fuso(instante: datetime) -> date:
    """Data civil de um instante (com fuso) no FUSO_HORARIO da API."""
    return instante.astimezone(FUSO_HORARIO).date()


def obter_data_atual() -> date:
    """Data de hoje em America/Sao_Paulo; injetada nas rotas para os testes a fixarem."""
    return data_no_fuso(datetime.now(timezone.utc))
