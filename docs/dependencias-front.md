# Dependências do front-end

O front-end (raiz do repositório, publicado no GitHub Pages) usa JavaScript puro, sem npm nem etapa de build. A API de análise fica em `api/` e tem seu próprio `api/requirements.txt`. Este documento é um manifesto informativo do front-end; não há nada a instalar.

## Bibliotecas vendorizadas

As versões abaixo estão armazenadas no projeto. Nenhuma delas faz requisição externa em tempo de execução.

### SheetJS CE (pacote `xlsx`) 0.20.3 — extração de dados

- Uso: ler `planilha_corrida.xlsx` integralmente no navegador.
- Arquivo local: `assets/vendor/sheetjs/xlsx.full.min.js`
- Fonte oficial: https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js

### Chart.js 4.5.1 — histórico de ritmo

- Uso: renderizar o gráfico de evolução do ritmo (pace).
- Arquivo local: `assets/vendor/chartjs/chart.umd.min.js`
- Fonte indicada pela documentação oficial (jsDelivr): https://cdn.jsdelivr.net/npm/chart.js@4.5.1/dist/chart.umd.min.js

### html2canvas 1.4.1 — exportação da Ficha de Análise

- Uso: capturar a Ficha de Análise já renderizada (foto, tipografia, indicadores e o canvas do gráfico) para gerar o JPEG-base.
- Arquivo local: `assets/vendor/html2canvas/html2canvas.min.js`
- Licença: `assets/vendor/html2canvas/LICENSE.txt` (MIT)
- Pacote oficial: https://www.npmjs.com/package/html2canvas
- Tarball oficial: https://registry.npmjs.org/html2canvas/-/html2canvas-1.4.1.tgz
- Integridade do pacote (npm): `sha512-fPU6BHNpsyIhr8yyMpTLLxAbkaK8ArIBcmZIRiBLiDhjeqvXolaEmDGmELFuX9I4xDcaKKcJl+TKZLqruBbmWA==`
- SHA-256 do bundle local: `E87E550794322E574A1FDA0C1549A3C70DAE5A93D9113417A429016838EAB8CB`

### jsPDF 4.2.1 — exportação em PDF

- Uso: criar o PDF A4 no navegador a partir da imagem da Ficha de Análise.
- Arquivo local: `assets/vendor/jspdf/jspdf.umd.min.js`
- Licença: `assets/vendor/jspdf/LICENSE.txt` (MIT)
- Pacote oficial: https://www.npmjs.com/package/jspdf
- Tarball oficial: https://registry.npmjs.org/jspdf/-/jspdf-4.2.1.tgz
- Integridade do pacote (npm): `sha512-YyAXyvnmjTbR4bHQRLzex3CuINCDlQnBqoSYyjJwTP2x9jDLuKDzy7aKUl0hgx3uhcl7xzg32agn5vlie6HIlQ==`
- SHA-256 do bundle local: `E6551FCDC32F09D6853B2C5126D18D01D9447E0DA618A41A11EBEEE0F6C20D54`

O método `html()` do jsPDF não é usado: a Ficha é rasterizada pelo html2canvas e inserida no PDF como imagem, por isso o DOMPurify não é necessário.

## Sem biblioteca externa — estimativa

Distância média histórica, margem de tolerância, gatilhos de constância e de mudança de esforço, WMA, Riegel e ritmo projetado são implementados em módulos ES nativos do projeto (`js/`).

## Script externo — métrica de acessos

- GoatCounter (`//gc.zgo.at/count.js`, carregado com `async` no fim do `index.html`): contagem de visitas anônima, sem cookie e sem eventos com dados pessoais. É a única requisição externa do front em tempo de execução, e a página funciona normalmente se ela for bloqueada.

## Recursos nativos do navegador

- File / ArrayBuffer: entrada da planilha no navegador.
- ES Modules: organização da extração, do histórico e da estimativa.
- Canvas / `Canvas.toBlob` / Blob / URL: geração e download do JPEG e do PDF.
- File / `navigator.share` / `navigator.canShare`: compartilhamento da Ficha pela Web Share API quando o navegador oferece suporte a arquivos.
