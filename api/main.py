"""API do Profile Analytics: motor de análise stateless, documentado em /docs.

Rodar localmente (na pasta api/):

    uvicorn main:app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from analytics.configuracao import ORIGENS_PERMITIDAS
from analytics.erros import registrar_tratadores_de_erro
from analytics.rotas import analises, infra, planilhas


def criar_app() -> FastAPI:
    app = FastAPI(
        title="Profile Analytics API",
        description=(
            "Motor de análise do histórico de corridas do Profile Analytics. "
            "Stateless: nenhum arquivo ou dado enviado é gravado no servidor. "
            "Os cálculos têm paridade exata com o front (js/)."
        ),
        version="0.2.0",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ORIGENS_PERMITIDAS,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    registrar_tratadores_de_erro(app)
    app.include_router(infra.roteador)
    app.include_router(planilhas.roteador)
    app.include_router(analises.roteador)
    return app


app = criar_app()
