# Profile Analytics ° Health

## Intenção do produto

O site transforma o histórico de corridas de atletas amadores em uma ficha de análise de leitura direta. O atleta informa seu nome, pode adicionar uma foto (opcional), importa o template `.xlsx` ou registra corridas manualmente e define a meta da próxima corrida. A aplicação calcula o ritmo (Pace), apresenta a evolução cronológica, projeta o ritmo da meta e permite baixar a ficha em PDF ou JPEG.

## Fundamentação teórica

A arquitetura de interação do Profile Analysts Health foi planejada com a intenção de estudar e praticar à luz da ISO 9241‑11, que define usabilidade como eficácia, eficiência e satisfação em um contexto específico de uso. A jornada em duas telas, com upload guiado por modal e painel de leitura direta, segue princípios da Cognitive Load Theory (Sweller), reduzindo carga extrínseca ao minimizar passos e elementos irrelevantes. Além disso, o fluxo adota as 'Eight Golden Rules of Interface Design' de Shneiderman, ao buscar consistência visual, oferecer feedback informativo durante o processamento e estruturar o diálogo de uso com início (upload), meio (análise) e fechamento (exportação). Por fim, o desenho dos gráficos e KPIs se inspira na abordagem de user‑centered design de Donald Norman, privilegiando visibilidade das informações críticas e um modelo conceitual alinhado à prática cotidiana de corredores amadores.

## Funcionalidades e status real

### TK-01 — Entrada de dados e processamento: implementado

- Jornada de entrada com Nome ou Apelido, foto de perfil opcional e escolha entre planilha de tempos ou Preenchimento manual.
- Preview circular da foto e validação de tipo (foto: JPEG, PNG, WebP ou GIF), conteúdo e limite de 2 MB para foto e `.xlsx`. Sem foto, a Ficha mostra as iniciais do nome.
- Download do template oficial como sugestão: quem já tem a planilha preenchida pode selecioná-la direto. O arquivo é validado no momento da seleção, sem etapa de envio, porque a leitura acontece no navegador.
- O template indica que a linha 4 é só um exemplo e não é lida; os dados começam na linha 6.
- Na Meta da Próxima Corrida, a Distância (km) é o primeiro campo e vem marcada como obrigatória.
- Leitura da primeira aba do `.xlsx`, com validação dos cabeçalhos esperados e dos registros a partir da linha 6.
- Formulário manual com múltiplas corridas e a mesma estrutura de dados do template: Data da Corrida, Nome da Corrida opcional, Distância (km) e Tempo da Corrida.
- Validação de datas futuras, valores numéricos, distância (0,1 a 1000 km na Meta; até 1000 km por corrida) e duração; os erros reutilizam borda, mensagem, `aria-invalid` e toast.
- A Data da Meta não pode ser anterior a hoje; o Horário da Largada pode ser limpo depois de aplicado.
- Dados na linha 5 da planilha geram um aviso explícito (a leitura começa na linha 6), em vez de serem descartados em silêncio.
- Ao reabrir o seletor de arquivos a seleção é zerada: escolher de novo o mesmo arquivo, já corrigido, relê o conteúdo atual.
- Seletores customizados para duração da corrida e Horário da Largada, com suporte a clique, rolagem e teclado.
- Modal de processamento e bloqueio do avanço quando a extração ou a validação falha.

Lógica central: tanto a planilha quanto o Preenchimento manual são normalizados para registros de corrida equivalentes. Cada registro válido recebe tempo total em segundos e Ritmo (Pace) em segundos por quilômetro antes de seguir para a análise.

### TK-02 — Dashboard e visualização do histórico: parcial

- Ficha de Análise com foto ou iniciais, identificação do atleta, Meta da Próxima Corrida e indicadores calculados.
- Tempo Estimado para a distância da Meta em destaque no topo da Ficha, incluído também na exportação.
- Gráfico cronológico de Ritmo (Pace), com a Data da Corrida no eixo X e o Nome da Corrida opcional no tooltip.
- Linhas “Seu ritmo” e “Ritmo da meta”, preenchimento entre as séries e marcação interpolada da primeira vez em que o histórico alcançou o ritmo da meta (“1ª vez no ritmo da meta”).
- Datas do eixo X na horizontal e gráfico mais alto no celular.
- Eixo Y formatado em `min/km`, orientação “menor = mais rápido” e layout responsivo.
- Apresentação humanizada da comparação com o histórico e do método usado na estimativa, incluindo a base do tempo estimado conforme a fórmula aplicada (WMA ou Riegel).

### TK-03 — Roteamento e estimativa de ritmo: implementado

- Cálculo da Distância Média Histórica e do tempo médio do histórico.
- Margem de Tolerância configurada em 15% ao redor da distância média.
- Gatilho de Constância quando a Meta está dentro da margem, usando Média Móvel Ponderada (WMA), com pesos maiores para corridas recentes.
- Gatilho de Mudança de Esforço quando a Meta está fora da margem, usando a Equação de Riegel com constante de fadiga `1.06`.
- Cálculo do Ritmo Projetado e do tempo total estimado para a Meta.
- Formatação do ritmo em linguagem de corrida, no padrão `M:SS min/km`.

Lógica central: a diferença entre a Distância Média Histórica e a distância da Meta decide a fórmula. A WMA representa evolução recente em distâncias semelhantes; Riegel projeta o efeito da mudança de distância sobre o esforço.

### TK-04 — Exportação e compartilhamento: parcial

- Captura da Ficha de Análise já renderizada, incluindo foto, indicadores, Meta e gráfico.
- Download em JPEG.
- Download em PDF A4 centralizado, em uma única página e com o fundo do Design System.
- Menu de exportação no cabeçalho do painel e nomes de arquivo derivados da análise.

## Acessibilidade e movimento

- Contorno dos campos com contraste de pelo menos 3:1 sobre a superfície (WCAG 1.4.11) e links do rodapé com 24 px de altura (WCAG 2.5.8).
- As folhas decorativas animam uma única vez ao carregar, sem loop contínuo (WCAG 2.2.2); com “reduzir movimento” ativo, não animam.
- Mensagens de erro ligadas aos campos por `aria-describedby`, com `aria-invalid` e foco no primeiro campo inválido.

## Como rodar e testar

O projeto não tem etapa de build. Como os scripts são módulos ES, a página precisa ser servida por HTTP (abrir o `index.html` direto pelo arquivo não funciona):

```bash
python servidor-local.py 8765
# abra http://localhost:8765/index.html
```

`servidor-local.py` serve os arquivos sem cache e com o MIME correto de `.js`/`.css`. O `python -m http.server 8765` também funciona, mas pode entregar módulos ES antigos do cache do navegador; se o formulário não responder, a página exibe um aviso de carregamento — recarregue com Ctrl+Shift+R.

Testes unitários do front-end com o executor nativo do Node.js:

```bash
node --test tests/*.test.js
```

Para rodar e testar a API (`api/`) localmente:

```bash
cd api
pip install -r requirements.txt
uvicorn main:app --reload
# documentação interativa em http://127.0.0.1:8000/docs

pytest
```

## Limitações conhecidas

- A Equação de Riegel é aplicada sobre o tempo médio e a distância média do histórico, que não correspondem a uma prova real de referência.
- A WMA pondera as corridas pela posição na ordem cronológica, não pela distância entre as datas.
- A precisão das estimativas ainda não foi medida com dados reais. Backtest com dados sintéticos ficou fora do sprint: não mediria acurácia real.
- A API em produção roda no plano grátis do Render: a primeira chamada após ~15 min parada sofre *cold start* (de ~20 s a ~1 min).

## API (FastAPI)

- Em produção: https://profile-health-api.onrender.com (documentação interativa em https://profile-health-api.onrender.com/docs; a raiz redireciona para lá).
- Front-end permanece na raiz (GitHub Pages); a API vive em `api/` de forma independente.
- Motor de análise *stateless* documentado em `/docs`, com os endpoints `GET /health`, `GET /template`, `POST /planilhas/validar` e `POST /analises` — nenhum dado ou arquivo enviado é gravado em disco.
- Paridade exata JS × Python verificada por casos compartilhados em `api/tests/paridade/casos.json`, executados no CI junto aos testes do front-end.
- Leitura de `.xlsx` em Python com `openpyxl` em `read_only=True`, limite de 2 MB e proteções contra *zip bomb*, testada com o template real.

## Decisões técnicas

- Métrica de uso real com GoatCounter: contagem de visitas anônima, sem cookie e sem eventos com dados pessoais (nada do formulário, da planilha ou da foto é enviado). O script fica no fim do `index.html` e é carregado com `async`, sem atrasar a página.
- Dependências do front-end (versões, fontes e integridade das bibliotecas vendorizadas) estão documentadas em [`docs/dependencias-front.md`](docs/dependencias-front.md).

## Versão dos módulos

`index.html` carrega os módulos de `js/` com `?v=` (import map + script de entrada) para que nenhum cache entregue um arquivo antigo junto de outro novo. Ao alterar qualquer arquivo em `js/`, troque o valor de `?v=` em todo o `index.html`; `node --test` falha se houver divergência.

## KPIs

### 1. Fricção de entrada zero

Permitir o uso de todas as funcionalidades sem criação de conta ou login, garantindo jornada 100% anônima e sem barreiras de acesso.

### 2. Performance de processamento local

Garantir que a leitura do arquivo .xlsx e a renderização dos gráficos ocorram integralmente no client (navegador), com tempo de resposta adequado e sem travamentos perceptíveis para o usuário.

### 3. Interface convidativa para corredores amadores

Criar uma interface percebida como leve, acolhedora e não ameaçadora por corredores amadores, reduzindo elementos de 'cockpit de alta performance' e a carga cognitiva visual, em linha com princípios de usabilidade e design emocional.

Esses KPIs expressam objetivos do produto. O repositório ainda não possui benchmark automatizado de tempo de processamento nem pesquisa de percepção com usuários; portanto, não são apresentados números de performance ou satisfação não medidos, implementação futura.