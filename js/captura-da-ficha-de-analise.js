import {
  SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
  SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA,
  validarFichaDeAnaliseExportavel,
} from "./ficha-de-analise-exportavel.js";

export const ATRIBUTO_DE_FICHA_PREPARADA_PARA_CAPTURA =
  "data-ficha-preparada-para-captura";

function aguardarProximoQuadroDoNavegador(agendarQuadro) {
  if (typeof agendarQuadro !== "function") {
    return Promise.resolve();
  }

  return new Promise((resolver) => agendarQuadro(() => resolver()));
}

// Sem foto enviada, #foto-do-painel fica oculta e sem src; decode() dessa
// imagem vazia rejeita e derrubava a exportação. Só esperamos o que aparece.
export function imagemDaFichaSeraCapturada(imagem) {
  if (imagem.hidden) {
    return false;
  }

  return typeof imagem.getAttribute === "function"
    ? Boolean(imagem.getAttribute("src"))
    : true;
}

async function aguardarImagemDaFicha(imagem) {
  if (imagem.complete && imagem.naturalWidth > 0) {
    return;
  }

  if (typeof imagem.decode === "function") {
    await imagem.decode();
    return;
  }

  await new Promise((resolver, rejeitar) => {
    imagem.addEventListener("load", resolver, { once: true });
    imagem.addEventListener(
      "error",
      () => rejeitar(new Error("Não foi possível preparar uma imagem da Ficha.")),
      { once: true },
    );
  });
}

export async function aguardarRecursosVisuaisDaFichaDeAnalise(
  fichaDeAnalise,
  {
    documento = fichaDeAnalise?.ownerDocument,
    agendarQuadro = globalThis.requestAnimationFrame,
  } = {},
) {
  validarFichaDeAnaliseExportavel(fichaDeAnalise);

  if (documento?.fonts?.ready) {
    await documento.fonts.ready;
  }

  const imagens = Array.from(fichaDeAnalise.querySelectorAll("img")).filter(
    imagemDaFichaSeraCapturada,
  );
  await Promise.all(imagens.map(aguardarImagemDaFicha));
  await aguardarProximoQuadroDoNavegador(agendarQuadro);
}

export function estabilizarGraficoDaFichaDeAnalise(
  fichaDeAnalise,
  bibliotecaChart = globalThis.Chart,
) {
  if (typeof bibliotecaChart?.getChart !== "function") {
    return;
  }

  for (const canvas of fichaDeAnalise.querySelectorAll("canvas")) {
    const grafico = bibliotecaChart.getChart(canvas);

    grafico?.stop?.();
    grafico?.update?.("none");
  }
}

export function prepararCopiaDaFichaDeAnalise(documentoClonado) {
  const fichaClonada = documentoClonado.querySelector(
    SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
  );

  validarFichaDeAnaliseExportavel(fichaClonada);

  for (const elemento of fichaClonada.querySelectorAll(
    SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA,
  )) {
    elemento.remove();
  }

  fichaClonada.setAttribute(ATRIBUTO_DE_FICHA_PREPARADA_PARA_CAPTURA, "");
  return fichaClonada;
}

export async function capturarFichaDeAnaliseComoCanvas({
  bibliotecaChart = globalThis.Chart,
  bibliotecaHtml2Canvas = globalThis.html2canvas,
  documento = globalThis.document,
  escala = globalThis.devicePixelRatio || 1,
  agendarQuadro = globalThis.requestAnimationFrame,
} = {}) {
  if (typeof bibliotecaHtml2Canvas !== "function") {
    throw new Error("html2canvas não está disponível para capturar a Ficha.");
  }

  const fichaDeAnalise = documento?.querySelector(
    SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
  );

  validarFichaDeAnaliseExportavel(fichaDeAnalise);
  estabilizarGraficoDaFichaDeAnalise(fichaDeAnalise, bibliotecaChart);
  await aguardarRecursosVisuaisDaFichaDeAnalise(fichaDeAnalise, {
    agendarQuadro,
    documento,
  });

  return bibliotecaHtml2Canvas(fichaDeAnalise, {
    backgroundColor: null,
    logging: false,
    onclone: prepararCopiaDaFichaDeAnalise,
    scale: Math.max(1, Number(escala) || 1),
    useCORS: true,
  });
}
