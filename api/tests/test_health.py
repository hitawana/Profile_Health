def test_health_responde_200_com_status_ok(cliente):
    resposta = cliente.get("/health")

    assert resposta.status_code == 200
    assert resposta.json() == {"status": "ok"}


def test_documentacao_publica_os_4_endpoints(cliente):
    assert cliente.get("/docs").status_code == 200
    caminhos = cliente.get("/openapi.json").json()["paths"]

    assert "get" in caminhos["/health"]
    assert "get" in caminhos["/template"]
    assert "post" in caminhos["/planilhas/validar"]
    assert "post" in caminhos["/analises"]


def test_documentacao_descreve_o_upload_binario_do_xlsx(cliente):
    corpo = cliente.get("/openapi.json").json()["paths"]["/planilhas/validar"]["post"]["requestBody"]
    tipos = corpo["content"]

    assert corpo["required"] is True
    assert tipos["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]["schema"][
        "format"
    ] == "binary"
    assert "application/octet-stream" in tipos


def test_raiz_redireciona_para_a_documentacao(cliente):
    resposta = cliente.get("/", follow_redirects=False)

    assert resposta.status_code == 307
    assert resposta.headers["location"] == "/docs"
    assert cliente.get("/").status_code == 200
    assert "/" not in cliente.get("/openapi.json").json()["paths"]


def test_data_atual_segue_o_fuso_de_sao_paulo():
    from datetime import date, datetime, timezone

    from analytics.configuracao import FUSO_HORARIO, data_no_fuso, obter_data_atual

    assert str(FUSO_HORARIO) == "America/Sao_Paulo"
    # 22h30 em Brasília (01h30 UTC do dia seguinte) ainda é o mesmo dia.
    assert data_no_fuso(datetime(2026, 12, 6, 1, 30, tzinfo=timezone.utc)) == date(2026, 12, 5)
    # A partir da meia-noite em Brasília (03h00 UTC), já é o dia seguinte.
    assert data_no_fuso(datetime(2026, 12, 6, 3, 0, tzinfo=timezone.utc)) == date(2026, 12, 6)
    assert obter_data_atual() == datetime.now(FUSO_HORARIO).date()


def test_rota_inexistente_responde_em_portugues(cliente):
    resposta = cliente.get("/nao-existe")

    assert resposta.status_code == 404
    assert resposta.json()["mensagem"] == "Rota não encontrada."


def test_cors_libera_o_front_local(cliente):
    resposta = cliente.options(
        "/analises",
        headers={
            "Origin": "http://localhost:8765",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert resposta.status_code == 200
    assert resposta.headers["access-control-allow-origin"] == "http://localhost:8765"
