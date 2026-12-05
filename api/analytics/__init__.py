"""Motor de análise do Profile Analytics (API stateless).

Camadas:
- dominio/: porta 1:1 das regras do front (js/), sem FastAPI nem openpyxl;
- planilha/: leitura segura do .xlsx em memória;
- esquemas.py: contratos Pydantic de entrada e saída;
- rotas/: endpoints HTTP finos, que só orquestram as camadas acima.
"""
