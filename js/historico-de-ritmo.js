import { formatarRitmoPace } from "./ritmo-pace.js";

const formatadorDaDataDaCorrida = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
  year: "numeric",
});

export const ROTULO_SEU_RITMO = "Seu ritmo";
export const ROTULO_SUA_META = "Ritmo da meta";
export const TEXTO_DO_CROSSOVER = "1ª vez no ritmo da meta";
const LARGURA_MAXIMA_DO_CELULAR = 480;
const MAXIMO_DE_MARCAS_NO_CELULAR = 5;

export function ordenarCorridasPorData(corridasExtraidas) {
  return [...corridasExtraidas].sort((corridaA, corridaB) =>
    corridaA.dataDaCorrida.localeCompare(corridaB.dataDaCorrida),
  );
}

export function obterRotuloDoHistorico(corrida) {
  return formatadorDaDataDaCorrida.format(
    new Date(`${corrida.dataDaCorrida}T00:00:00Z`),
  );
}

export function obterTituloDoTooltipDoHistorico(corrida) {
  const dataFormatada = obterRotuloDoHistorico(corrida);

  return corrida.nomeDaCorrida
    ? `${corrida.nomeDaCorrida} · ${dataFormatada}`
    : dataFormatada;
}

export function obterIndiceDoPrimeiroCrossover(ritmos, metas) {
  // Cruzamento real: um registro mais lento que a meta seguido de um que a
  // alcança. Um histórico que já começa no ritmo da meta não tem cruzamento.
  return ritmos.findIndex((ritmo, indice) => {
    if (indice === 0) {
      return false;
    }

    const meta = metas[indice];
    const ritmoAnterior = ritmos[indice - 1];
    const metaAnterior = metas[indice - 1];

    return (
      Number.isFinite(ritmo) &&
      Number.isFinite(meta) &&
      Number.isFinite(ritmoAnterior) &&
      Number.isFinite(metaAnterior) &&
      ritmoAnterior > metaAnterior &&
      ritmo <= meta
    );
  });
}

function interpolarCoordenada(inicial, final, proporcao) {
  return inicial + (final - inicial) * proporcao;
}

function pontoDoGraficoEhValido(ponto) {
  return Boolean(ponto) && Number.isFinite(ponto.x) && Number.isFinite(ponto.y);
}

/**
 * Localiza a PRIMEIRA vez em que o ritmo cruzou a meta, interpolando entre o
 * registro anterior (mais lento que a meta) e o primeiro que a alcançou. Sem
 * cruzamento real (histórico que já começa no ritmo da meta), não marca nada.
 */
export function calcularPontoInterpoladoDoCrossover({
  metas,
  pontosDasMetas,
  pontosDosRitmos,
  ritmos,
}) {
  const indiceAtual = obterIndiceDoPrimeiroCrossover(ritmos, metas);

  if (indiceAtual < 0) {
    return null;
  }

  const indiceAnterior = indiceAtual - 1;
  const pontoDoRitmoAtual = pontosDosRitmos[indiceAtual];
  const pontoDaMetaAtual = pontosDasMetas[indiceAtual];

  if (!pontoDoGraficoEhValido(pontoDoRitmoAtual)) {
    return null;
  }

  const pontoDoRitmoAnterior = pontosDosRitmos[indiceAnterior];
  const pontoDaMetaAnterior = pontosDasMetas[indiceAnterior];
  const diferencaAnterior = ritmos[indiceAnterior] - metas[indiceAnterior];
  const haRegistroAnteriorComparavel =
    indiceAtual > 0 &&
    Number.isFinite(diferencaAnterior) &&
    diferencaAnterior >= 0 &&
    pontoDoGraficoEhValido(pontoDoRitmoAnterior) &&
    pontoDoGraficoEhValido(pontoDaMetaAnterior) &&
    pontoDoGraficoEhValido(pontoDaMetaAtual);

  if (!haRegistroAnteriorComparavel) {
    return null;
  }

  const diferencaAtual = ritmos[indiceAtual] - metas[indiceAtual];
  const variacaoDaDiferenca = diferencaAnterior - diferencaAtual;
  const proporcao =
    variacaoDaDiferenca === 0 ? 0 : diferencaAnterior / variacaoDaDiferenca;
  const xDoRitmo = interpolarCoordenada(
    pontoDoRitmoAnterior.x,
    pontoDoRitmoAtual.x,
    proporcao,
  );
  const yDoRitmo = interpolarCoordenada(
    pontoDoRitmoAnterior.y,
    pontoDoRitmoAtual.y,
    proporcao,
  );
  const xDaMeta = interpolarCoordenada(
    pontoDaMetaAnterior.x,
    pontoDaMetaAtual.x,
    proporcao,
  );
  const yDaMeta = interpolarCoordenada(
    pontoDaMetaAnterior.y,
    pontoDaMetaAtual.y,
    proporcao,
  );

  return Object.freeze({
    indiceAtual,
    indiceAnterior,
    proporcao,
    x: (xDoRitmo + xDaMeta) / 2,
    y: (yDoRitmo + yDaMeta) / 2,
  });
}

export const FOLGA_MINIMA_DO_EIXO_EM_SEGUNDOS = 10;
export const PROPORCAO_DE_FOLGA_DO_EIXO = 0.15;

/**
 * Limites do eixo Y (s/km) que comportam ritmo e meta com folga, para que
 * nenhuma das linhas encoste na borda do gráfico. Arredonda a 5 s.
 */
export function calcularLimitesDoEixoDoRitmo(...series) {
  const valores = series.flat().filter(Number.isFinite);

  if (valores.length === 0) {
    return null;
  }

  const menor = Math.min(...valores);
  const maior = Math.max(...valores);
  const folga = Math.max(
    (maior - menor) * PROPORCAO_DE_FOLGA_DO_EIXO,
    FOLGA_MINIMA_DO_EIXO_EM_SEGUNDOS,
  );

  return Object.freeze({
    max: Math.ceil((maior + folga) / 5) * 5,
    min: Math.max(0, Math.floor((menor - folga) / 5) * 5),
  });
}

function pontoTemControle(ponto, chaveX, chaveY) {
  return Number.isFinite(ponto?.[chaveX]) && Number.isFinite(ponto?.[chaveY]);
}

// Mesmo traçado que o Chart.js usa na linha: curva de Bézier pelos pontos de
// controle de cada ponto; sem controle (tension 0), segmento reto.
function tracarSegmento(ctx, anterior, alvo, invertido) {
  const [x1, y1, x2, y2] = invertido
    ? ["cp1x", "cp1y", "cp2x", "cp2y"]
    : ["cp2x", "cp2y", "cp1x", "cp1y"];

  if (pontoTemControle(anterior, x1, y1) && pontoTemControle(alvo, x2, y2)) {
    ctx.bezierCurveTo(
      anterior[x1],
      anterior[y1],
      alvo[x2],
      alvo[y2],
      alvo.x,
      alvo.y,
    );
    return;
  }

  ctx.lineTo(alvo.x, alvo.y);
}

function atualizarControlesDaLinha(grafico, metadados) {
  metadados.dataset?.updateControlPoints?.(
    grafico.chartArea,
    metadados.iScale?.axis ?? "x",
  );
}

export const areaEntreRitmoEMetaPlugin = Object.freeze({
  id: "areaEntreRitmoEMetaPlugin",
  beforeDatasetsDraw(grafico, _argumentos, opcoes) {
    const indiceDoSeuRitmo = grafico.data.datasets.findIndex(
      ({ label }) => label === ROTULO_SEU_RITMO,
    );
    const indiceDaSuaMeta = grafico.data.datasets.findIndex(
      ({ label }) => label === ROTULO_SUA_META,
    );

    if (indiceDoSeuRitmo < 0 || indiceDaSuaMeta < 0) {
      return;
    }

    const metadadosDoSeuRitmo = grafico.getDatasetMeta(indiceDoSeuRitmo);
    const metadadosDaSuaMeta = grafico.getDatasetMeta(indiceDaSuaMeta);

    atualizarControlesDaLinha(grafico, metadadosDoSeuRitmo);
    atualizarControlesDaLinha(grafico, metadadosDaSuaMeta);

    const pontosDoSeuRitmo = metadadosDoSeuRitmo.data;
    const pontosDaSuaMeta = metadadosDaSuaMeta.data;
    const quantidade = Math.min(pontosDoSeuRitmo.length, pontosDaSuaMeta.length);

    if (
      quantidade < 2 ||
      [...pontosDoSeuRitmo, ...pontosDaSuaMeta]
        .slice(0, quantidade * 2)
        .some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))
    ) {
      return;
    }

    const { ctx } = grafico;

    // Um único contorno: ida pela curva do ritmo, volta pela linha da meta.
    // Quando as linhas se cruzam, o contorno forma dois lóbulos e ambos são
    // preenchidos, sem polígonos retos que se descolam da curva.
    ctx.save();
    ctx.fillStyle = opcoes.corDaArea;
    ctx.beginPath();
    ctx.moveTo(pontosDoSeuRitmo[0].x, pontosDoSeuRitmo[0].y);

    for (let indice = 1; indice < quantidade; indice += 1) {
      tracarSegmento(
        ctx,
        pontosDoSeuRitmo[indice - 1],
        pontosDoSeuRitmo[indice],
        false,
      );
    }

    ctx.lineTo(pontosDaSuaMeta[quantidade - 1].x, pontosDaSuaMeta[quantidade - 1].y);

    for (let indice = quantidade - 2; indice >= 0; indice -= 1) {
      tracarSegmento(
        ctx,
        pontosDaSuaMeta[indice + 1],
        pontosDaSuaMeta[indice],
        true,
      );
    }

    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },
});

export const crossoverPlugin = Object.freeze({
  id: "crossoverPlugin",
  afterDatasetsDraw(grafico, _argumentos, opcoes) {
    const indiceDoSeuRitmo = grafico.data.datasets.findIndex(
      ({ label }) => label === ROTULO_SEU_RITMO,
    );
    const indiceDaSuaMeta = grafico.data.datasets.findIndex(
      ({ label }) => label === ROTULO_SUA_META,
    );

    if (indiceDoSeuRitmo < 0 || indiceDaSuaMeta < 0) {
      return;
    }

    const metadadosDoSeuRitmo = grafico.getDatasetMeta(indiceDoSeuRitmo);
    const metadadosDaSuaMeta = grafico.getDatasetMeta(indiceDaSuaMeta);
    const pontoDoCrossover = calcularPontoInterpoladoDoCrossover({
      metas: grafico.data.datasets[indiceDaSuaMeta].data,
      pontosDasMetas: metadadosDaSuaMeta.data,
      pontosDosRitmos: metadadosDoSeuRitmo.data,
      ritmos: grafico.data.datasets[indiceDoSeuRitmo].data,
    });

    if (!pontoDoCrossover || !grafico.chartArea) {
      return;
    }

    const { chartArea, ctx } = grafico;
    const pontoFicaNaMetadeDireita =
      pontoDoCrossover.x > (chartArea.left + chartArea.right) / 2;
    const textoCabeAcima =
      pontoDoCrossover.y - opcoes.espacamentoDoTexto >=
      chartArea.top + opcoes.tamanhoDaFonte;
    let textoX =
      pontoDoCrossover.x +
      (pontoFicaNaMetadeDireita
        ? -opcoes.espacamentoDoTexto
        : opcoes.espacamentoDoTexto);
    const textoY =
      pontoDoCrossover.y +
      (textoCabeAcima
        ? -opcoes.espacamentoDoTexto
        : opcoes.espacamentoDoTexto);

    ctx.save();
    ctx.beginPath();
    ctx.arc(
      pontoDoCrossover.x,
      pontoDoCrossover.y,
      opcoes.raioDoDestaque,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = opcoes.corDeFundo;
    ctx.fill();
    ctx.lineWidth = opcoes.espessuraDoDestaque;
    ctx.strokeStyle = opcoes.corDeDestaque;
    ctx.stroke();
    ctx.font = `700 ${opcoes.tamanhoDaFonte}px ${opcoes.fonteDoTexto}`;
    ctx.textAlign = pontoFicaNaMetadeDireita ? "right" : "left";
    ctx.textBaseline = textoCabeAcima ? "bottom" : "top";

    // Fundo atrás do texto para que a anotação não se misture às linhas.
    const larguraDoTexto = ctx.measureText?.(opcoes.texto)?.width;

    if (Number.isFinite(larguraDoTexto) && ctx.fillRect) {
      const folga = opcoes.raioDoDestaque / 2;

      // Mantém a anotação dentro da área do gráfico, sem cobrir os eixos.
      if (pontoFicaNaMetadeDireita) {
        textoX = Math.max(textoX, chartArea.left + larguraDoTexto + folga);
      } else {
        textoX = Math.min(textoX, chartArea.right - larguraDoTexto - folga);
      }

      const inicioX = pontoFicaNaMetadeDireita
        ? textoX - larguraDoTexto
        : textoX;
      const inicioY = textoCabeAcima
        ? textoY - opcoes.tamanhoDaFonte
        : textoY;

      ctx.fillStyle = opcoes.corDeFundo;
      ctx.fillRect(
        inicioX - folga,
        inicioY - folga,
        larguraDoTexto + folga * 2,
        opcoes.tamanhoDaFonte + folga * 2,
      );
    }

    ctx.fillStyle = opcoes.corDoTexto;
    ctx.fillText(opcoes.texto, textoX, textoY);
    ctx.restore();
  },
});

function criarEstiloDaSerie({
  corDaArea,
  corDaLinha,
  visualizacaoDoDesignSystem,
}) {
  return {
    backgroundColor: corDaArea,
    borderColor: corDaLinha,
    borderWidth: visualizacaoDoDesignSystem.espaco1,
    cubicInterpolationMode: "monotone",
    fill: false,
    pointBackgroundColor: visualizacaoDoDesignSystem.corSurface,
    pointBorderColor: corDaLinha,
    pointBorderWidth: visualizacaoDoDesignSystem.espaco1,
    pointHoverRadius: visualizacaoDoDesignSystem.espaco1,
    pointRadius: 0,
    tension: 0.4,
  };
}

export function criarSerieDoRitmoProjetado({
  quantidadeDeRotulos,
  ritmoProjetadoEmSegundosPorKm,
  visualizacaoDoDesignSystem,
}) {
  return {
    ...criarEstiloDaSerie({
      corDaArea: visualizacaoDoDesignSystem.corSupport,
      corDaLinha: visualizacaoDoDesignSystem.corDivider,
      visualizacaoDoDesignSystem,
    }),
    borderDash: [
      visualizacaoDoDesignSystem.espaco2,
      visualizacaoDoDesignSystem.espaco2,
    ],
    data: Array.from(
      { length: quantidadeDeRotulos },
      () => ritmoProjetadoEmSegundosPorKm,
    ),
    label: ROTULO_SUA_META,
  };
}

export function criarConfiguracaoDoHistoricoDeRitmo(
  corridasExtraidas,
  visualizacaoDoDesignSystem,
) {
  const corridasOrdenadas = ordenarCorridasPorData(corridasExtraidas);

  return {
    plugins: [areaEntreRitmoEMetaPlugin, crossoverPlugin],
    type: "line",
    data: {
      labels: corridasOrdenadas.map(obterRotuloDoHistorico),
      datasets: [
        {
          ...criarEstiloDaSerie({
            corDaArea: visualizacaoDoDesignSystem.corAccentSoft,
            corDaLinha: visualizacaoDoDesignSystem.corAccent,
            visualizacaoDoDesignSystem,
          }),
          data: corridasOrdenadas.map(
            ({ ritmoPaceEmSegundosPorKm }) => ritmoPaceEmSegundosPorKm,
          ),
          label: ROTULO_SEU_RITMO,
          pointBackgroundColor: visualizacaoDoDesignSystem.corAccent,
          pointBorderColor: visualizacaoDoDesignSystem.corSurface,
          pointHoverRadius: visualizacaoDoDesignSystem.espaco2,
          pointRadius(contexto) {
            return contexto.dataIndex === contexto.dataset.data.length - 1
              ? visualizacaoDoDesignSystem.espaco2
              : 0;
          },
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      responsive: true,
      interaction: {
        intersect: false,
        mode: "index",
      },
      layout: {
        padding: visualizacaoDoDesignSystem.espaco2,
      },
      plugins: {
        areaEntreRitmoEMetaPlugin: {
          corDaArea: visualizacaoDoDesignSystem.corAccentSoft,
        },
        crossoverPlugin: {
          corDeDestaque: visualizacaoDoDesignSystem.corAccent,
          corDeFundo: visualizacaoDoDesignSystem.corSurface,
          corDoTexto: visualizacaoDoDesignSystem.corTextoPrimario,
          espacamentoDoTexto: visualizacaoDoDesignSystem.espaco5,
          espessuraDoDestaque: visualizacaoDoDesignSystem.espaco1,
          fonteDoTexto: visualizacaoDoDesignSystem.fonteCorpo,
          raioDoDestaque: visualizacaoDoDesignSystem.espaco2,
          tamanhoDaFonte: visualizacaoDoDesignSystem.espaco3,
          texto: TEXTO_DO_CROSSOVER,
        },
        legend: {
          align: "end",
          display: true,
          labels: {
            boxHeight: visualizacaoDoDesignSystem.espaco1,
            boxWidth: visualizacaoDoDesignSystem.espaco3,
            color: visualizacaoDoDesignSystem.corTextoSecundario,
            font: {
              family: visualizacaoDoDesignSystem.fonteCorpo,
            },
          },
          position: "top",
        },
        tooltip: {
          backgroundColor: visualizacaoDoDesignSystem.corTextoPrimario,
          bodyColor: visualizacaoDoDesignSystem.corSurface,
          borderColor: visualizacaoDoDesignSystem.corDivider,
          callbacks: {
            title(contextos) {
              const indiceDaCorrida = contextos[0]?.dataIndex;
              const corrida = corridasOrdenadas[indiceDaCorrida];

              return corrida
                ? obterTituloDoTooltipDoHistorico(corrida)
                : "";
            },
            label(contexto) {
              return `${contexto.dataset.label}: ${formatarRitmoPace(
                contexto.parsed.y,
              )}`;
            },
          },
          titleColor: visualizacaoDoDesignSystem.corSurface,
        },
      },
      scales: {
        x: {
          border: {
            display: false,
          },
          grid: {
            display: false,
          },
          ticks: {
            color: visualizacaoDoDesignSystem.corTextoSecundario,
            autoSkipPadding: visualizacaoDoDesignSystem.espaco4,
            font: {
              family: visualizacaoDoDesignSystem.fonteDados,
            },
            maxRotation: 0,
            padding: visualizacaoDoDesignSystem.espaco2,
          },
        },
        y: {
          ...calcularLimitesDoEixoDoRitmo(
            corridasOrdenadas.map(
              ({ ritmoPaceEmSegundosPorKm }) => ritmoPaceEmSegundosPorKm,
            ),
          ),
          border: {
            display: false,
          },
          grid: {
            display: false,
          },
          ticks: {
            color: visualizacaoDoDesignSystem.corTextoSecundario,
            callback(valor) {
              return formatarRitmoPace(Number(valor)).replace(" min/km", "");
            },
            font: {
              family: visualizacaoDoDesignSystem.fonteDados,
            },
            padding: visualizacaoDoDesignSystem.espaco2,
          },
          afterBuildTicks(eixo) {
            // No celular, no máximo 5 marcas no eixo Y.
            if (eixo.chart.width < LARGURA_MAXIMA_DO_CELULAR &&
              eixo.ticks.length > MAXIMO_DE_MARCAS_NO_CELULAR) {
              const passo = Math.ceil(
                (eixo.ticks.length - 1) / (MAXIMO_DE_MARCAS_NO_CELULAR - 1),
              );
              eixo.ticks = eixo.ticks.filter(
                (_marca, indice) => indice % passo === 0,
              );
            }
          },
          title: {
            color: visualizacaoDoDesignSystem.corTextoSecundario,
            display: true,
            font: {
              family: visualizacaoDoDesignSystem.fonteCorpo,
            },
            text: ["Ritmo (min/km)", "menor = mais rápido"],
          },
        },
      },
    },
  };
}

export function renderizarHistoricoDeRitmo({
  bibliotecaChart,
  canvasDoHistorico,
  corridasExtraidas,
  visualizacaoDoDesignSystem,
}) {
  if (typeof bibliotecaChart !== "function") {
    throw new Error("Chart.js não está disponível para renderizar o histórico.");
  }

  return new bibliotecaChart(
    canvasDoHistorico,
    criarConfiguracaoDoHistoricoDeRitmo(
      corridasExtraidas,
      visualizacaoDoDesignSystem,
    ),
  );
}

export function adicionarRitmoProjetadoAoHistorico({
  graficoDoHistorico,
  ritmoProjetadoEmSegundosPorKm,
  visualizacaoDoDesignSystem,
}) {
  const serieDoRitmoProjetado = criarSerieDoRitmoProjetado({
    quantidadeDeRotulos: graficoDoHistorico.data.labels.length,
    ritmoProjetadoEmSegundosPorKm,
    visualizacaoDoDesignSystem,
  });
  const indiceDaSerieExistente = graficoDoHistorico.data.datasets.findIndex(
    ({ label }) => label === serieDoRitmoProjetado.label,
  );

  if (indiceDaSerieExistente >= 0) {
    graficoDoHistorico.data.datasets[indiceDaSerieExistente] =
      serieDoRitmoProjetado;
  } else {
    graficoDoHistorico.data.datasets.push(serieDoRitmoProjetado);
  }

  const indiceDoSeuRitmo = graficoDoHistorico.data.datasets.findIndex(
    ({ label }) => label === ROTULO_SEU_RITMO,
  );
  const indiceDaSuaMeta = graficoDoHistorico.data.datasets.findIndex(
    ({ label }) => label === ROTULO_SUA_META,
  );

  if (indiceDoSeuRitmo >= 0 && indiceDaSuaMeta >= 0) {
    const serieDoSeuRitmo =
      graficoDoHistorico.data.datasets[indiceDoSeuRitmo];

    serieDoSeuRitmo.backgroundColor =
      visualizacaoDoDesignSystem.corAccentSoft;
    serieDoSeuRitmo.fill = false;
  }

  const limitesDoEixo = calcularLimitesDoEixoDoRitmo(
    ...graficoDoHistorico.data.datasets.map(({ data }) => data),
  );

  if (limitesDoEixo && graficoDoHistorico.options?.scales?.y) {
    Object.assign(graficoDoHistorico.options.scales.y, limitesDoEixo);
  }

  graficoDoHistorico.update();

  return graficoDoHistorico;
}
