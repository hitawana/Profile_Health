export const CAMPO_TEMPO_DA_CORRIDA = Object.freeze({
  identificador: "tempo-da-corrida",
  nome: "Tempo da Corrida",
  obrigatorio: true,
});

export const HORAS_MAXIMAS_DO_SELETOR = 23;
export const OPCOES_VISIVEIS_DO_SELETOR = 5;

const FORMATO_DO_TEMPO_DA_CORRIDA = /^(\d{2}):([0-5]\d):([0-5]\d)$/;

export function criarIntervaloDoSeletorDeTempo(valorMaximo) {
  return Object.freeze(
    Array.from({ length: valorMaximo + 1 }, (_, valor) => valor),
  );
}

/**
 * Preenche as posições que ficam acima e abaixo da faixa central com valores
 * reais do próprio intervalo. Assim, o primeiro valor pode permanecer
 * centralizado sem depender de células vazias.
 */
export function criarSequenciaVisualDoSeletorDeTempo(
  valorMaximo,
  opcoesVisiveis = OPCOES_VISIVEIS_DO_SELETOR,
) {
  const intervalo = criarIntervaloDoSeletorDeTempo(valorMaximo);
  const quantidadeDeContinuidade = Math.floor(opcoesVisiveis / 2);

  if (opcoesVisiveis < 3 || opcoesVisiveis % 2 === 0) {
    throw new RangeError("O seletor exige uma quantidade ímpar de opções.");
  }

  return Object.freeze([
    ...intervalo.slice(-quantidadeDeContinuidade).map((valor) =>
      Object.freeze({ principal: false, valor }),
    ),
    ...intervalo.map((valor) => Object.freeze({ principal: true, valor })),
    ...intervalo.slice(0, quantidadeDeContinuidade).map((valor) =>
      Object.freeze({ principal: false, valor }),
    ),
  ]);
}

export function calcularValorSelecionadoPelaRolagem(
  deslocamentoDaRolagem,
  alturaDaOpcao,
  valorMaximo,
) {
  const deslocamento = Number(deslocamentoDaRolagem);
  const altura = Number(alturaDaOpcao);
  const maximo = Number(valorMaximo);

  if (
    !Number.isFinite(deslocamento) ||
    !Number.isFinite(altura) ||
    !Number.isFinite(maximo) ||
    altura <= 0 ||
    maximo < 0
  ) {
    throw new TypeError("Posição do seletor de tempo inválida.");
  }

  return Math.min(maximo, Math.max(0, Math.round(deslocamento / altura)));
}

export function calcularProximoValorPeloTeclado(
  valorAtual,
  tecla,
  valorMaximo,
) {
  const atual = Number(valorAtual);
  const maximo = Number(valorMaximo);

  if (!Number.isInteger(atual) || !Number.isInteger(maximo) || maximo < 0) {
    throw new TypeError("Valor do seletor de tempo inválido.");
  }

  if (tecla === "Home") return 0;
  if (tecla === "End") return maximo;
  if (tecla === "ArrowDown") return Math.min(atual + 1, maximo);
  if (tecla === "ArrowUp") return Math.max(atual - 1, 0);

  return Math.min(maximo, Math.max(0, atual));
}

export function validarTempoDaCorrida(valor) {
  const tempoInformado = String(valor ?? "").trim();

  if (!tempoInformado) {
    return `Preencha o campo ${CAMPO_TEMPO_DA_CORRIDA.nome}.`;
  }

  const partesDoTempo = FORMATO_DO_TEMPO_DA_CORRIDA.exec(tempoInformado);

  if (!partesDoTempo) {
    return "Selecione um Tempo da Corrida válido.";
  }

  const [, horas, minutos, segundos] = partesDoTempo.map(Number);

  if (horas > HORAS_MAXIMAS_DO_SELETOR) {
    return "Selecione um Tempo da Corrida válido.";
  }

  if (horas === 0 && minutos === 0 && segundos === 0) {
    return "Tempo da Corrida deve ser maior que 00:00:00.";
  }

  return "";
}

/**
 * Converte a entrada única da interface para as colunas D, E e F do
 * template, sem arredondamento e sem alterar o contrato da planilha.
 */
export function converterTempoDaCorridaParaColunasDaPlanilha(valor) {
  const mensagemDeErro = validarTempoDaCorrida(valor);

  if (mensagemDeErro) {
    throw new RangeError(mensagemDeErro);
  }

  const [, horas, minutos, segundos] = FORMATO_DO_TEMPO_DA_CORRIDA.exec(
    String(valor).trim(),
  );

  return Object.freeze([
    Number(horas),
    Number(minutos),
    Number(segundos),
  ]);
}
