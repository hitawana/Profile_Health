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
