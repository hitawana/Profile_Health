"""GET /health e GET /template."""

from __future__ import annotations

from fastapi import APIRouter, status
from fastapi.responses import FileResponse, RedirectResponse

from analytics import configuracao
from analytics.erros import ErroDaApi
from analytics.esquemas import Erro, Saude

roteador = APIRouter()


@roteador.get("/", include_in_schema=False)
def ir_para_a_documentacao() -> RedirectResponse:
    # A raiz não tem conteúdo próprio: quem abre a URL da API cai em /docs.
    return RedirectResponse("/docs", status_code=status.HTTP_307_TEMPORARY_REDIRECT)


@roteador.get(
    "/health",
    tags=["infra"],
    summary="Verifica se a API está no ar",
    description="Usado pelo Render como health check e para acordar o serviço após o cold start.",
    response_model=Saude,
)
def verificar_saude() -> Saude:
    return Saude()


@roteador.get(
    "/template",
    tags=["planilhas"],
    summary="Baixa o template oficial da planilha de corridas",
    response_class=FileResponse,
    responses={
        200: {"content": {configuracao.TIPO_DO_XLSX: {}}, "description": "O arquivo .xlsx."},
        503: {"model": Erro, "description": "Template ausente no servidor."},
    },
)
def baixar_template() -> FileResponse:
    caminho = configuracao.CAMINHO_DO_TEMPLATE
    if not caminho.is_file():
        raise ErroDaApi(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "template_indisponivel",
            "O template da planilha não está disponível no servidor.",
        )
    return FileResponse(
        caminho,
        media_type=configuracao.TIPO_DO_XLSX,
        filename="planilha_corrida.xlsx",
    )
