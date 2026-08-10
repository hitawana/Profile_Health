# Profile Analytics ° Health

## Intenção do produto

O site transforma o histórico de corridas de atletas amadores em uma ficha de análise de leitura direta. O atleta informa seus dados, adiciona uma foto, importa o template `.xlsx` ou registra corridas manualmente e define a meta da próxima corrida. A aplicação calcula o ritmo (Pace), apresenta a evolução cronológica, projeta o ritmo da meta e permite baixar a ficha em PDF ou JPEG.

## Fundamentação teórica

A arquitetura de interação do Profile Analysts Health foi planejada, cpm a intenção de estudar e praticar à luz da ISO 9241‑11, que define usabilidade como eficácia, eficiência e satisfação em um contexto específico de uso. A jornada em duas telas, com upload guiado por modal e painel de leitura direta, segue princípios da Cognitive Load Theory (Sweller), reduzindo carga extrínseca ao minimizar passos e elementos irrelevantes. Além disso, o fluxo adota as 'Eight Golden Rules of Interface Design' de Shneiderman, ao buscar consistência visual, oferecer feedback informativo durante o processamento e estruturar o diálogo de uso com início (upload), meio (análise) e fechamento (exportação). Por fim, o desenho dos gráficos e KPIs se inspira na abordagem de user‑centered design de Donald Norman, privilegiando visibilidade das informações críticas e um modelo conceitual alinhado à prática cotidiana de corredores amadores.

## Funcionalidades e status real

### TK-01 — Entrada de dados e processamento: implementado

- Jornada de entrada com Nome ou Apelido, foto de perfil e escolha entre planilha de tempos ou Preenchimento manual.
- Preview circular da foto e validação de tipo, conteúdo e limite de 2 MB para foto e `.xlsx`.
- Download do template oficial e upload guiado da planilha preenchida.
- Leitura da primeira aba do `.xlsx`, com validação dos cabeçalhos esperados e dos registros a partir da linha 6.
- Formulário manual com múltiplas corridas e a mesma estrutura de dados do template: Data da Corrida, Nome da Corrida opcional, Distância (km) e Tempo da Corrida.
- Validação de datas futuras, valores numéricos, distância e duração; os erros reutilizam borda, mensagem, `aria-invalid` e toast.
- Seletores customizados para duração da corrida e Horário da Largada, com suporte a clique, rolagem e teclado.
- Modal de processamento e bloqueio do avanço quando a extração ou a validação falha.

Lógica central: tanto a planilha quanto o Preenchimento manual são normalizados para registros de corrida equivalentes. Cada registro válido recebe tempo total em segundos e Ritmo (Pace) em segundos por quilômetro antes de seguir para a análise.

### TK-02 — Dashboard e visualização do histórico: parcial

- Ficha de Análise com foto, identificação do atleta, Meta da Próxima Corrida e indicadores calculados.
- Gráfico cronológico de Ritmo (Pace), com a Data da Corrida no eixo X e o Nome da Corrida opcional no tooltip.
- Linhas “Seu ritmo” e “Sua meta”, preenchimento entre as séries e indicação interpolada do primeiro ponto em que a meta é atingida.
- Eixo Y formatado em `min/km`, orientação “menor = mais rápido” e layout responsivo.
- Apresentação humanizada da comparação com o histórico e do método usado na estimativa.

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

## KPIs

### 1. Fricção de entrada zero

Permitir o uso de todas as funcionalidades sem criação de conta ou login, garantindo jornada 100% anônima e sem barreiras de acesso.

### 2. Performance de processamento local

Garantir que a leitura do arquivo .xlsx e a renderização dos gráficos ocorram integralmente no client (navegador), com tempo de resposta adequado e sem travamentos perceptíveis para o usuário.

### 3. Interface convidativa para corredores amadores

Criar uma interface percebida como leve, acolhedora e não ameaçadora por corredores amadores, reduzindo elementos de 'cockpit de alta performance' e a carga cognitiva visual, em linha com princípios de usabilidade e design emocional.

Esses KPIs expressam objetivos do produto. O repositório ainda não possui benchmark automatizado de tempo de processamento nem pesquisa de percepção com usuários; portanto, não são apresentados números de performance ou satisfação não medidos, implementação futura.