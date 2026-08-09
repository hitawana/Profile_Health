export const SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL =
  "[data-ficha-de-analise-exportavel]";

export const SELETOR_DE_ELEMENTO_EXCLUIDO_DA_FICHA_EXPORTADA =
  "[data-excluir-da-ficha-exportada]";

export const CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE = Object.freeze([
  "perfil-do-atleta",
  "indicadores-da-estimativa",
  "meta-da-proxima-corrida",
  "historico-de-ritmo",
]);

export function identificarConteudosAusentesNaFichaDeAnalise(
  fichaDeAnalise,
) {
  if (!fichaDeAnalise || typeof fichaDeAnalise.querySelector !== "function") {
    return [...CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE];
  }

  return CONTEUDOS_OBRIGATORIOS_DA_FICHA_DE_ANALISE.filter(
    (conteudo) =>
      !fichaDeAnalise.querySelector(
        `[data-conteudo-da-ficha="${conteudo}"]`,
      ),
  );
}

export function validarFichaDeAnaliseExportavel(fichaDeAnalise) {
  const conteudosAusentes =
    identificarConteudosAusentesNaFichaDeAnalise(fichaDeAnalise);

  if (conteudosAusentes.length > 0) {
    throw new Error(
      `A Ficha de Análise está incompleta: ${conteudosAusentes.join(", ")}.`,
    );
  }

  return fichaDeAnalise;
}
