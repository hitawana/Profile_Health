import { capturarFichaDeAnaliseComoCanvas } from "./captura-da-ficha-de-analise.js";

export const QUALIDADE_JPEG_DA_FICHA = 0.92;

function formatarDataParaNomeDoArquivo(data) {
  return [data.getFullYear(), data.getMonth() + 1, data.getDate()]
    .map((parte) => String(parte).padStart(2, "0"))
    .join("-");
}

function normalizarNomeDoAtleta(nomeDoAtleta) {
  const nomeNormalizado = String(nomeDoAtleta ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return nomeNormalizado || "atleta";
}

export function criarNomeDoArquivoDaFicha({
  data = new Date(),
  extensao,
  nomeDoAtleta,
}) {
  if (!new Set(["jpeg", "pdf"]).has(extensao)) {
    throw new Error("Formato de exportação da Ficha inválido.");
  }

  return [
    "profile-analytics",
    normalizarNomeDoAtleta(nomeDoAtleta),
    formatarDataParaNomeDoArquivo(data),
  ].join("-") + `.${extensao}`;
}

export function converterCanvasEmBlobJpeg(
  canvas,
  qualidade = QUALIDADE_JPEG_DA_FICHA,
) {
  if (typeof canvas?.toBlob !== "function") {
    return Promise.reject(
      new Error("O navegador não consegue preparar a Ficha em JPEG."),
    );
  }

  return new Promise((resolver, rejeitar) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          rejeitar(new Error("Não foi possível gerar o arquivo JPEG."));
          return;
        }

        resolver(blob);
      },
      "image/jpeg",
      qualidade,
    );
  });
}

export function baixarArquivoGerado({
  agendarRevogacao = globalThis.setTimeout,
  blob,
  documento = globalThis.document,
  nomeDoArquivo,
  url = globalThis.URL,
}) {
  if (!documento?.body || typeof url?.createObjectURL !== "function") {
    throw new Error("O navegador não permite baixar a Ficha gerada.");
  }

  const enderecoDoArquivo = url.createObjectURL(blob);
  const linkDeDownload = documento.createElement("a");

  linkDeDownload.download = nomeDoArquivo;
  linkDeDownload.href = enderecoDoArquivo;
  linkDeDownload.hidden = true;
  documento.body.append(linkDeDownload);

  try {
    linkDeDownload.click();
  } finally {
    linkDeDownload.remove();

    if (typeof agendarRevogacao === "function") {
      agendarRevogacao(() => url.revokeObjectURL(enderecoDoArquivo), 0);
    } else {
      url.revokeObjectURL(enderecoDoArquivo);
    }
  }
}

export async function exportarFichaComoJpeg({
  capturarFicha = capturarFichaDeAnaliseComoCanvas,
  data,
  documento = globalThis.document,
  nomeDoAtleta,
  url = globalThis.URL,
} = {}) {
  const canvasDaFicha = await capturarFicha();
  const blobDaFicha = await converterCanvasEmBlobJpeg(canvasDaFicha);
  const nomeDoArquivo = criarNomeDoArquivoDaFicha({
    data,
    extensao: "jpeg",
    nomeDoAtleta,
  });

  baixarArquivoGerado({
    blob: blobDaFicha,
    documento,
    nomeDoArquivo,
    url,
  });

  return Object.freeze({ blob: blobDaFicha, nomeDoArquivo });
}

function converterCorCssParaRgb(corCss) {
  const corHexadecimal = /^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(
    corCss,
  );

  if (corHexadecimal) {
    return corHexadecimal.slice(1).map((canal) => Number.parseInt(canal, 16));
  }

  const corRgb = /^rgb\(\s*(\d+)\s*,?\s*(\d+)\s*,?\s*(\d+)\s*\)$/i.exec(
    corCss,
  );

  if (corRgb) {
    return corRgb.slice(1).map(Number);
  }

  throw new Error("A cor de background do Design System é inválida.");
}

export function obterEstilosDoDesignSystemParaPdf(documento) {
  const obterEstilo = documento?.defaultView?.getComputedStyle;

  if (typeof obterEstilo !== "function" || !documento.documentElement) {
    throw new Error("Não foi possível consultar o Design System para o PDF.");
  }

  const estilos = obterEstilo(documento.documentElement);
  const corDeFundo = estilos.getPropertyValue("--cor-background").trim();
  const espacoDaMargem = estilos.getPropertyValue("--espaco-5").trim();
  const margemEmPixels = Number.parseFloat(espacoDaMargem);

  if (!corDeFundo || !espacoDaMargem.endsWith("px") || !margemEmPixels) {
    throw new Error("Os tokens visuais necessários ao PDF não estão definidos.");
  }

  return Object.freeze({
    corDeFundoRgb: converterCorCssParaRgb(corDeFundo),
    margemDaPaginaMm: margemEmPixels * (25.4 / 96),
  });
}

export function criarDocumentoPdfDaFicha({
  canvasDaFicha,
  construtorJsPdf,
  documento = globalThis.document,
  estilosDoDesignSystem,
  qualidadeJpeg = QUALIDADE_JPEG_DA_FICHA,
}) {
  if (typeof construtorJsPdf !== "function") {
    throw new Error("jsPDF não está disponível para gerar a Ficha em PDF.");
  }

  if (!canvasDaFicha?.width || !canvasDaFicha?.height) {
    throw new Error("A captura da Ficha está vazia e não pode virar PDF.");
  }

  const estilosDaPagina =
    estilosDoDesignSystem ?? obterEstilosDoDesignSystemParaPdf(documento);

  const pdf = new construtorJsPdf({
    compress: true,
    format: "a4",
    orientation: "portrait",
    unit: "mm",
  });
  const larguraDaPaginaMm = pdf.internal.pageSize.getWidth();
  const alturaDaPaginaMm = pdf.internal.pageSize.getHeight();
  const larguraDisponivelMm =
    larguraDaPaginaMm - estilosDaPagina.margemDaPaginaMm * 2;
  const alturaDisponivelMm =
    alturaDaPaginaMm - estilosDaPagina.margemDaPaginaMm * 2;
  const escalaDaFicha = Math.min(
    larguraDisponivelMm / canvasDaFicha.width,
    alturaDisponivelMm / canvasDaFicha.height,
  );
  const larguraDaFichaMm = canvasDaFicha.width * escalaDaFicha;
  const alturaDaFichaMm = canvasDaFicha.height * escalaDaFicha;
  const posicaoHorizontalMm = (larguraDaPaginaMm - larguraDaFichaMm) / 2;
  const posicaoVerticalMm = (alturaDaPaginaMm - alturaDaFichaMm) / 2;

  pdf.setFillColor(...estilosDaPagina.corDeFundoRgb);
  pdf.rect(0, 0, larguraDaPaginaMm, alturaDaPaginaMm, "F");
  pdf.addImage(
    canvasDaFicha.toDataURL("image/jpeg", qualidadeJpeg),
    "JPEG",
    posicaoHorizontalMm,
    posicaoVerticalMm,
    larguraDaFichaMm,
    alturaDaFichaMm,
    undefined,
    "FAST",
  );

  return pdf;
}

export async function exportarFichaComoPdf({
  capturarFicha = capturarFichaDeAnaliseComoCanvas,
  construtorJsPdf = globalThis.jspdf?.jsPDF,
  data,
  documento = globalThis.document,
  nomeDoAtleta,
} = {}) {
  const canvasDaFicha = await capturarFicha();
  const documentoPdf = criarDocumentoPdfDaFicha({
    canvasDaFicha,
    construtorJsPdf,
    documento,
  });
  const nomeDoArquivo = criarNomeDoArquivoDaFicha({
    data,
    extensao: "pdf",
    nomeDoAtleta,
  });

  documentoPdf.save(nomeDoArquivo);
  return Object.freeze({ documentoPdf, nomeDoArquivo });
}
