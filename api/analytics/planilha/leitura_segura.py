"""Leitura do .xlsx inteiramente em memória, com defesas contra arquivo hostil.

Ordem das defesas:
1. assinatura ZIP e presença de xl/workbook.xml (é mesmo um .xlsx?);
2. tamanho descompactado declarado e quantidade de arquivos no pacote (zip
   bomb). O zipfile nunca entrega mais bytes que o tamanho declarado, então
   somar os tamanhos declarados é um teto confiável;
3. openpyxl em read_only (streaming), só as 6 colunas usadas e no máximo
   LIMITE_DE_LINHAS_DA_PLANILHA linhas.

Nada é gravado em disco: os bytes ficam num BytesIO durante a requisição.
"""

from __future__ import annotations

import logging
import zipfile
import zlib
from io import BytesIO
from xml.etree.ElementTree import ParseError

from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException

from analytics.configuracao import (
    LIMITE_DE_ARQUIVOS_NO_PACOTE,
    LIMITE_DE_LINHAS_DA_PLANILHA,
    LIMITE_DESCOMPACTADO_EM_BYTES,
)
from analytics.dominio.extracao_de_corridas import (
    COLUNAS_DA_PLANILHA_DE_CORRIDAS,
    ErroDeExtracaoDeCorridas,
    valor_esta_vazio,
)

logger = logging.getLogger("profile_analytics.planilha")

MENSAGEM_DE_ARQUIVO_NAO_XLSX = (
    "O arquivo enviado não é uma planilha .xlsx. Baixe o template em /template e preencha-o."
)
MENSAGEM_DE_ARQUIVO_CORROMPIDO = (
    "Não foi possível extrair os dados da planilha. Verifique se o arquivo está íntegro."
)

_ASSINATURA_ZIP = b"PK\x03\x04"

# Falhas que o zipfile/openpyxl levantam diante de um pacote malformado.
_ERROS_DE_ARQUIVO_MALFORMADO = (
    zipfile.BadZipFile,
    zlib.error,
    InvalidFileException,
    ParseError,
    KeyError,
    ValueError,
    TypeError,
    AttributeError,
    IndexError,
    EOFError,
    OSError,
)


def _validar_pacote_zip(conteudo: bytes) -> None:
    if not conteudo.startswith(_ASSINATURA_ZIP):
        raise ErroDeExtracaoDeCorridas(MENSAGEM_DE_ARQUIVO_NAO_XLSX)

    try:
        with zipfile.ZipFile(BytesIO(conteudo)) as pacote:
            arquivos = pacote.infolist()
    except (zipfile.BadZipFile, OSError) as erro:
        logger.info("Pacote ZIP inválido: %s", erro)
        raise ErroDeExtracaoDeCorridas(MENSAGEM_DE_ARQUIVO_CORROMPIDO) from erro

    if len(arquivos) > LIMITE_DE_ARQUIVOS_NO_PACOTE:
        raise ErroDeExtracaoDeCorridas(
            f"A planilha tem arquivos internos demais (mais de {LIMITE_DE_ARQUIVOS_NO_PACOTE}). "
            "Envie uma cópia do template preenchida."
        )

    tamanho_descompactado = sum(arquivo.file_size for arquivo in arquivos)
    if tamanho_descompactado > LIMITE_DESCOMPACTADO_EM_BYTES:
        limite_em_mb = LIMITE_DESCOMPACTADO_EM_BYTES // (1024 * 1024)
        raise ErroDeExtracaoDeCorridas(
            f"A planilha descompactada passa de {limite_em_mb} MB e foi recusada por segurança."
        )

    if "xl/workbook.xml" not in {arquivo.filename for arquivo in arquivos}:
        raise ErroDeExtracaoDeCorridas(MENSAGEM_DE_ARQUIVO_NAO_XLSX)


def ler_linhas_da_planilha(conteudo: bytes) -> list[tuple[object, ...]]:
    """Devolve as linhas da 1ª aba (índice 0 = linha 1), só colunas A–F."""
    _validar_pacote_zip(conteudo)
    quantidade_de_colunas = len(COLUNAS_DA_PLANILHA_DE_CORRIDAS)
    linhas: list[tuple[object, ...]] = []

    try:
        # data_only: lê o valor calculado das fórmulas, como o SheetJS.
        pasta = load_workbook(BytesIO(conteudo), read_only=True, data_only=True, keep_links=False)
    except _ERROS_DE_ARQUIVO_MALFORMADO as erro:
        logger.info("openpyxl não abriu a planilha: %r", erro)
        raise ErroDeExtracaoDeCorridas(MENSAGEM_DE_ARQUIVO_CORROMPIDO) from erro

    try:
        if not pasta.worksheets:
            raise ErroDeExtracaoDeCorridas(
                "A planilha não possui uma aba com os registros de corrida."
            )

        aba = pasta.worksheets[0]
        # A dimensão gravada no arquivo pode estar errada; sem ela o openpyxl
        # lê a aba até o fim em vez de cortar linhas em silêncio.
        aba.reset_dimensions()

        for numero_da_linha, linha in enumerate(
            aba.iter_rows(min_row=1, max_col=quantidade_de_colunas, values_only=True), start=1
        ):
            if numero_da_linha <= LIMITE_DE_LINHAS_DA_PLANILHA:
                linhas.append(tuple(linha))
            elif not all(valor_esta_vazio(valor) for valor in linha):
                raise ErroDeExtracaoDeCorridas(
                    f"Linha {numero_da_linha}: a planilha passa do limite de "
                    f"{LIMITE_DE_LINHAS_DA_PLANILHA:,} linhas.".replace(",", "."),
                    numero_da_linha,
                )
    except _ERROS_DE_ARQUIVO_MALFORMADO as erro:
        logger.info("openpyxl falhou ao ler as linhas: %r", erro)
        raise ErroDeExtracaoDeCorridas(MENSAGEM_DE_ARQUIVO_CORROMPIDO) from erro
    finally:
        pasta.close()

    return linhas
