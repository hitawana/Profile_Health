"""Servidor estático de desenvolvimento do Profile Analytics.

Uso (na pasta do projeto):

    python servidor-local.py [porta]      # porta padrão: 8765

Diferenças em relação a `python -m http.server`:

* Cache-Control: no-store — o navegador nunca reaproveita um módulo ES antigo.
  Com o servidor padrão, módulos editados podiam ser servidos do cache em
  versões diferentes entre si; um import quebrado derruba o app inteiro e o
  formulário deixa de responder.
* MIME de .js/.mjs/.css fixados — no Windows o tipo vem do registro e, se
  estiver errado (text/plain), o navegador recusa carregar módulos ES.
"""

import http.server
import sys


class ManipuladorSemCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".xlsx": (
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        ),
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8765

    with http.server.ThreadingHTTPServer(
        ("", porta), ManipuladorSemCache
    ) as servidor:
        print(f"Profile Analytics em http://localhost:{porta}/index.html")
        servidor.serve_forever()
