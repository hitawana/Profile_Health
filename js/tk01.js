import {
  CAMPOS_DA_PLANILHA_DE_TEMPOS,
  obterDataAtualIso,
  validarValorDaColuna,
} from "./campos-da-planilha-de-tempos.js";
import {
  CAMPO_TEMPO_DA_CORRIDA,
  HORAS_MAXIMAS_DO_SELETOR,
  OPCOES_VISIVEIS_DO_SELETOR,
  calcularProximoValorPeloTeclado,
  calcularValorSelecionadoPelaRolagem,
  converterTempoDaCorridaParaColunasDaPlanilha,
  criarSequenciaVisualDoSeletorDeTempo,
  validarTempoDaCorrida,
} from "./tempo-da-corrida.js";
import {
  extrairCorridasDaPlanilha,
  extrairCorridasDoPreenchimentoManual,
} from "./extracao-de-corridas.js";
import {
  calcularRitmoProjetado,
} from "./estimativa-de-ritmo.js";
import {
  apresentarBaseDoTempoEstimado,
  apresentarFormulaDaEstimativa,
  apresentarGatilhoDaEstimativa,
} from "./apresentacao-da-estimativa.js";
import {
  adicionarRitmoProjetadoAoHistorico,
  renderizarHistoricoDeRitmo,
} from "./historico-de-ritmo.js";
import {
  CAMPOS_DA_META_DA_PROXIMA_CORRIDA,
  criarMetaDaProximaCorrida,
  validarValorDoCampoDaMetaDaProximaCorrida,
} from "./meta-da-proxima-corrida.js";
import { formatarRitmoPace } from "./ritmo-pace.js";
import {
  validarFotoDePerfil,
  validarFotoDePerfilOpcional,
  validarPlanilhaDeTempos,
} from "./validacao-de-arquivos.js";
import { obterIniciaisDoAtleta } from "./iniciais-do-atleta.js";
import {
  SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
  validarFichaDeAnaliseExportavel,
} from "./ficha-de-analise-exportavel.js";
import {
  exportarFichaComoJpeg,
  exportarFichaComoPdf,
} from "./exportacao-da-ficha-de-analise.js";

const telaDeEntrada = document.querySelector("#tela-de-entrada");
const painelAnalitico = document.querySelector("#painel-analitico");
const fichaDeAnaliseExportavel = document.querySelector(
  SELETOR_DA_FICHA_DE_ANALISE_EXPORTAVEL,
);
const formulario = document.querySelector("#formulario-perfil-de-analise");
const nomeOuApelido = document.querySelector("#nome-ou-apelido");
const fotoDePerfil = document.querySelector("#foto-de-perfil");
const previewFotoImagem = document.querySelector("#preview-foto-imagem");
const previewFotoPlaceholder = document.querySelector(
  "#preview-foto-placeholder",
);
const avatarDoCta = document.querySelector("#avatar-do-cta");
const avatarDoCtaPlaceholder = document.querySelector(
  "#avatar-do-cta-placeholder",
);
const planilhaDeTempos = document.querySelector("#planilha-de-tempos");
const passoDownloadTemplate = document.querySelector(
  "#passo-download-template",
);
const passoEnvioPlanilha = document.querySelector(
  "#passo-envio-planilha",
);
const baixarTemplateDeCorridas = document.querySelector(
  "#baixar-template-de-corridas",
);
const textoDownloadTemplate = document.querySelector(
  "#texto-download-template",
);
const estadoDownloadTemplate = document.querySelector(
  "#estado-download-template",
);
const controleDeEnvioDaPlanilha = document.querySelector(
  "#controle-de-envio-da-planilha",
);
const nomeDaPlanilhaSelecionada = document.querySelector(
  "#nome-da-planilha-selecionada",
);
const enviarPlanilhaPreenchida = document.querySelector(
  "#enviar-planilha-preenchida",
);
const textoEnvioPlanilha = document.querySelector(
  "#texto-envio-planilha",
);
const estadoEnvioPlanilha = document.querySelector(
  "#estado-envio-planilha",
);
const fontesDeDadosDaCorrida = document.querySelectorAll(
  'input[name="fonteDeDadosDaCorrida"]',
);
const entradaPlanilha = document.querySelector(
  "#entrada-planilha-de-tempos",
);
const entradaManual = document.querySelector(
  "#entrada-preenchimento-manual",
);
const camposDaPlanilha = document.querySelector("#campos-da-planilha");
const adicionarCorrida = document.querySelector("#adicionar-corrida");
const formularioMetaDaProximaCorrida = document.querySelector(
  ".meta-da-proxima-corrida",
);
const obterCamposDaMetaDaProximaCorrida = () =>
  formularioMetaDaProximaCorrida.querySelectorAll("[data-campo-da-meta]");
const estadoPreenchimentoManual = document.querySelector(
  "#estado-preenchimento-manual",
);
const erroNome = document.querySelector("#erro-nome-ou-apelido");
const erroFoto = document.querySelector("#erro-foto-de-perfil");
const erroPlanilha = document.querySelector("#erro-planilha-de-tempos");
const erroPreenchimentoManual = document.querySelector(
  "#erro-preenchimento-manual",
);
const toast = document.querySelector("#toast");
const mensagemToast = document.querySelector("#mensagem-toast");
const modalProcessando = document.querySelector("#modal-processando");
const fotoDoPainel = document.querySelector("#foto-do-painel");
const iniciaisDoPainel = document.querySelector("#iniciais-do-painel");
const tituloDoPainel = document.querySelector("#titulo-do-painel");
const resumoDoPainel = document.querySelector("#resumo-do-painel");
const ritmoProjetado = document.querySelector("#ritmo-projetado");
const distanciaMediaHistorica = document.querySelector(
  "#distancia-media-historica",
);
const baseDoTempoEstimado = document.querySelector("#base-do-tempo-estimado");
const rotuloDoTempoEstimado = document.querySelector(
  "#rotulo-do-tempo-estimado",
);
const margemDeTolerancia = document.querySelector(
  "#margem-de-tolerancia",
);
const gatilhoAcionado = document.querySelector("#gatilho-acionado");
const detalheDoGatilhoAcionado = document.querySelector(
  "#detalhe-do-gatilho-acionado",
);
const formulaAplicada = document.querySelector("#formula-aplicada");
const detalheDaFormulaAplicada = document.querySelector(
  "#detalhe-da-formula-aplicada",
);
const tempoTotalEstimado = document.querySelector(
  "#tempo-total-estimado",
);
const graficoDoHistoricoDeRitmo = document.querySelector(
  "#grafico-do-historico-de-ritmo",
);
const iniciarNovaAnalise = document.querySelector("#iniciar-nova-analise");
const fichaMetaNomeDaCorrida = document.querySelector(
  "#ficha-meta-nome-da-corrida",
);
const fichaMetaLocal = document.querySelector("#ficha-meta-local");
const fichaMetaData = document.querySelector("#ficha-meta-data");
const fichaMetaHorario = document.querySelector("#ficha-meta-horario");
const fichaMetaDistancia = document.querySelector("#ficha-meta-distancia");
const baixarFichaComoJpeg = document.querySelector(
  "#baixar-ficha-como-jpeg",
);
const baixarFichaComoPdf = document.querySelector("#baixar-ficha-como-pdf");
const menuDeExportacao = document.querySelector("#menu-de-exportacao");
const alternarMenuDeExportacao = document.querySelector(
  "#alternar-menu-de-exportacao",
);
const opcoesDeExportacao = document.querySelector("#opcoes-de-exportacao");
const estadoDaExportacao = document.querySelector("#estado-da-exportacao");

let temporizadorDoToast;
let enderecoDaPreviewDaFoto;
let numeroDaProximaCorrida = 1;
let instanciaDoGraficoDoHistorico;
let metaDaProximaCorridaAtual;


const formatadorDeDistancia = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const formatadorDePercentual = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
  style: "percent",
});

const formatadorDaDataDaMeta = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

const camposDaPlanilhaPorNome = new Map(
  CAMPOS_DA_PLANILHA_DE_TEMPOS.map((campo) => [campo.nome, campo]),
);

const CAMPOS_DIRETOS_DO_PREENCHIMENTO_MANUAL =
  CAMPOS_DA_PLANILHA_DE_TEMPOS.filter(({ coluna }) =>
    ["A", "B", "C"].includes(coluna),
  );

const ORDEM_DOS_CAMPOS_DO_PREENCHIMENTO_MANUAL = Object.freeze([
  "B",
  "C",
  "A",
]);
const CAMPOS_DO_PREENCHIMENTO_MANUAL_PARA_EXIBICAO =
  ORDEM_DOS_CAMPOS_DO_PREENCHIMENTO_MANUAL.map((coluna) =>
    CAMPOS_DIRETOS_DO_PREENCHIMENTO_MANUAL.find(
      (campo) => campo.coluna === coluna,
    ),
  );

const camposDaMetaPorChave = new Map(
  CAMPOS_DA_META_DA_PROXIMA_CORRIDA.map((campo) => [campo.chave, campo]),
);

function fonteDeDadosSelecionada() {
  return document.querySelector(
    'input[name="fonteDeDadosDaCorrida"]:checked',
  )?.value;
}

function aplicarRestricoesDaColuna(entrada, campo) {
  if (campo.minimo !== undefined) {
    entrada.min = String(campo.minimo);
  }

  if (campo.maximo !== undefined) {
    entrada.max = String(campo.maximo);
  }

  if (campo.passo !== undefined) {
    entrada.step = String(campo.passo);
  }
}

function criarCampoDaCorrida(campo, numeroDaCorrida) {
  const grupo = document.createElement("div");
  const rotulo = document.createElement("label");
  const entrada = document.createElement("input");
  const erro = document.createElement("p");
  const identificador = `${campo.identificador}-corrida-${numeroDaCorrida}`;
  const identificadorDoErro = `erro-${identificador}`;

  grupo.className = `grupo-de-campo grupo-de-campo--${campo.identificador}`;
  rotulo.htmlFor = identificador;
  rotulo.textContent = campo.nome;

  entrada.id = identificador;
  entrada.name = campo.nome;
  entrada.type = campo.tipo;
  entrada.required = campo.obrigatorio;
  entrada.dataset.colunaDaPlanilha = campo.nome;
  entrada.setAttribute("aria-describedby", identificadorDoErro);
  aplicarRestricoesDaColuna(entrada, campo);

  if (campo.nome === "Data da Corrida") {
    entrada.max = obterDataAtualIso();
  }

  if (campo.identificador === "nome-da-corrida-opcional") {
    entrada.placeholder = "Corrida de domingo";
  }

  if (campo.identificador === "distancia-km") {
    entrada.placeholder = "5";
  }

  if (campo.tipo === "number") {
    entrada.inputMode = campo.numeroInteiro ? "numeric" : "decimal";
  }

  erro.className = "erro";
  erro.id = identificadorDoErro;
  erro.setAttribute("aria-atomic", "true");
  erro.setAttribute("aria-live", "polite");

  grupo.append(rotulo, entrada, erro);

  return grupo;
}

function fecharSeletorDeTempo(seletorDeTempo, { devolverFoco = false } = {}) {
  const gatilho = seletorDeTempo.querySelector(".seletor-de-tempo__gatilho");
  const painel = seletorDeTempo.querySelector(".seletor-de-tempo__painel");

  seletorDeTempo.dataset.aberto = "false";
  gatilho.setAttribute("aria-expanded", "false");
  painel.hidden = true;

  if (devolverFoco) {
    gatilho.focus();
  }
}

function fecharOutrosSeletoresDeTempo(seletorMantido) {
  for (const seletorDeTempo of document.querySelectorAll(
    '.seletor-de-tempo[data-aberto="true"]',
  )) {
    if (seletorDeTempo !== seletorMantido) {
      fecharSeletorDeTempo(seletorDeTempo);
    }
  }
}

function criarSeletorDeTempo({
  aoAplicar,
  colunasDoSeletor,
  descricaoDoCampo,
  gatilho = document.createElement("button"),
  identificador,
  identificadorDoErro,
  permitirLimpar = false,
  textoDoGatilho,
  valorInicialInvalido = false,
}) {
  const seletorDeTempo = document.createElement("div");
  const painel = document.createElement("div");
  const cabecalhoDasColunas = document.createElement("div");
  const janelaDoSeletor = document.createElement("div");
  const faixaDeSelecao = document.createElement("div");
  const colunas = document.createElement("div");
  const aplicarTempo = document.createElement("button");
  const limparTempo = document.createElement("button");
  const acoesDoSeletor = document.createElement("div");
  const identificadorDoPainel = `painel-${identificador}`;

  function criarColunaDoTempo(nome, valorMaximo) {
    const coluna = document.createElement("div");
    const titulo = document.createElement("span");
    const lista = document.createElement("div");
    const opcoesPrincipais = [];
    const opcoesVisuais = [];
    let quadroDeAtualizacao;
    let temporizadorDoEncaixe;
    let destinoDaRolagemProgramada;
    let temporizadorDaRolagemProgramada;

    // Enquanto a rolagem suave disparada por clique/teclado anima, os eventos
    // de scroll não podem recalcular a seleção pela geometria: o valor
    // escolhido é o do clique, não o de uma opção por onde a lista passa.
    function encerrarRolagemProgramada() {
      window.clearTimeout(temporizadorDaRolagemProgramada);
      destinoDaRolagemProgramada = undefined;
      delete lista.dataset.rolagemProgramada;
    }

    function iniciarRolagemProgramada(destino) {
      window.clearTimeout(temporizadorDaRolagemProgramada);
      destinoDaRolagemProgramada = destino;
      lista.dataset.rolagemProgramada = "true";
      // Rede de segurança para navegadores sem "scrollend": alinha e libera.
      temporizadorDaRolagemProgramada = window.setTimeout(() => {
        lista.scrollTop = destino;
        encerrarRolagemProgramada();
      }, 1000);
    }

    function obterAlturaDaOpcao() {
      const opcao = lista.querySelector("[role='option']");
      const alturaRenderizada = opcao?.getBoundingClientRect().height;

      if (alturaRenderizada) {
        return alturaRenderizada;
      }

      const alturaDaJanela = lista.getBoundingClientRect().height;

      return alturaDaJanela / OPCOES_VISIVEIS_DO_SELETOR;
    }

    function selecionarValor(
      valorSelecionado,
      { moverFoco = false, rolar = false, comportamento = "auto" } = {},
    ) {
      const opcaoSelecionada = opcoesPrincipais[valorSelecionado];
      const indiceVisualSelecionado = Number(
        opcaoSelecionada.dataset.indiceVisual,
      );

      for (const opcao of lista.querySelectorAll("[role='option']")) {
        const selecionada = opcao === opcaoSelecionada;

        opcao.setAttribute("aria-selected", String(selecionada));
      }

      for (const opcao of opcoesVisuais) {
        const distanciaDaSelecao = Math.abs(
          Number(opcao.dataset.indiceVisual) - indiceVisualSelecionado,
        );

        opcao.classList.toggle(
          "seletor-de-tempo__opcao--adjacente",
          distanciaDaSelecao === 1,
        );
        opcao.classList.toggle(
          "seletor-de-tempo__opcao--distante",
          distanciaDaSelecao >= 2,
        );
      }

      lista.dataset.valorSelecionado = String(valorSelecionado);
      lista.setAttribute("aria-activedescendant", opcaoSelecionada.id);
      aplicarTempo.disabled =
        valorInicialInvalido &&
        colunasDoTempo.every(
          ({ lista: listaDaColuna }) =>
            Number(listaDaColuna.dataset.valorSelecionado) === 0,
        );

      if (rolar) {
        const destinoDaRolagem = valorSelecionado * obterAlturaDaOpcao();

        if (
          comportamento === "smooth" &&
          typeof lista.scrollTo === "function"
        ) {
          iniciarRolagemProgramada(destinoDaRolagem);
          lista.scrollTo({ behavior: comportamento, top: destinoDaRolagem });
        } else {
          encerrarRolagemProgramada();
          lista.scrollTop = destinoDaRolagem;
        }
      }

      if (moverFoco) {
        lista.focus({ preventScroll: true });
      }
    }

    function atualizarSelecaoPelaRolagem() {
      if (destinoDaRolagemProgramada !== undefined) {
        return;
      }

      const limiteDaLista = lista.getBoundingClientRect();
      const centroDaLista = limiteDaLista.top + limiteDaLista.height / 2;
      let opcaoMaisProxima;
      let menorDistanciaDoCentro = Number.POSITIVE_INFINITY;

      for (const opcao of opcoesVisuais) {
        const limiteDaOpcao = opcao.getBoundingClientRect();
        const centroDaOpcao = limiteDaOpcao.top + limiteDaOpcao.height / 2;
        const distanciaDoCentro = Math.abs(centroDaOpcao - centroDaLista);

        if (distanciaDoCentro < menorDistanciaDoCentro) {
          opcaoMaisProxima = opcao;
          menorDistanciaDoCentro = distanciaDoCentro;
        }
      }

      const valorSelecionado = opcaoMaisProxima
        ? Number(opcaoMaisProxima.dataset.valor)
        : calcularValorSelecionadoPelaRolagem(
            lista.scrollTop,
            obterAlturaDaOpcao(),
            valorMaximo,
          );

      selecionarValor(valorSelecionado);
    }

    function concluirRolagemDaRoda() {
      delete lista.dataset.emRolagem;
      atualizarSelecaoPelaRolagem();
      selecionarValor(Number(lista.dataset.valorSelecionado), {
        rolar: true,
        comportamento: "smooth",
      });
    }

    function rolarColunaPelaRoda(evento) {
      if (evento.ctrlKey || Math.abs(evento.deltaY) <= Math.abs(evento.deltaX)) {
        return;
      }

      evento.preventDefault();
      encerrarRolagemProgramada();
      lista.dataset.emRolagem = "true";

      const multiplicadorDoDeslocamento =
        evento.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? obterAlturaDaOpcao()
          : evento.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? lista.clientHeight
            : 1;

      lista.scrollTop += evento.deltaY * multiplicadorDoDeslocamento;
      atualizarSelecaoPelaRolagem();

      window.clearTimeout(temporizadorDoEncaixe);
      temporizadorDoEncaixe = window.setTimeout(concluirRolagemDaRoda, 120);
    }

    coluna.className = "seletor-de-tempo__coluna";
    titulo.className = "seletor-de-tempo__titulo";
    titulo.textContent = nome;
    lista.className = "seletor-de-tempo__lista";
    lista.id = `${identificador}-lista-${nome.toLowerCase()}`;
    lista.dataset.opcoesVisiveis = String(OPCOES_VISIVEIS_DO_SELETOR);
    lista.dataset.valorSelecionado = "0";
    lista.setAttribute("aria-label", nome);
    lista.setAttribute("role", "listbox");
    lista.tabIndex = 0;
    titulo.setAttribute("aria-controls", lista.id);
    titulo.title = `Role para alterar ${nome.toLowerCase()}`;

    const sequenciaVisual = criarSequenciaVisualDoSeletorDeTempo(valorMaximo);
    const indiceCentralInicial = Math.floor(OPCOES_VISIVEIS_DO_SELETOR / 2);

    for (const [
      indiceVisual,
      { principal, valor },
    ] of sequenciaVisual.entries()) {
      const opcao = document.createElement("div");
      const selecionada = principal && valor === 0;
      const distanciaDaSelecaoInicial = Math.abs(
        indiceVisual - indiceCentralInicial,
      );

      opcao.className = "seletor-de-tempo__opcao";
      opcao.dataset.indiceVisual = String(indiceVisual);
      opcao.dataset.valor = String(valor);
      opcao.textContent = String(valor).padStart(2, "0");
      opcao.classList.toggle(
        "seletor-de-tempo__opcao--adjacente",
        distanciaDaSelecaoInicial === 1,
      );
      opcao.classList.toggle(
        "seletor-de-tempo__opcao--distante",
        distanciaDaSelecaoInicial >= 2,
      );
      opcoesVisuais.push(opcao);

      if (principal) {
        opcao.id = `${identificador}-${nome.toLowerCase()}-${valor}`;
        opcao.setAttribute("aria-selected", String(selecionada));
        opcao.setAttribute("role", "option");
        opcoesPrincipais.push(opcao);
      } else {
        opcao.classList.add("seletor-de-tempo__opcao--continuidade");
        opcao.setAttribute("aria-hidden", "true");
      }

      opcao.addEventListener("click", () => {
        selecionarValor(valor, {
          moverFoco: true,
          rolar: true,
          comportamento: "smooth",
        });
      });

      lista.append(opcao);
    }

    lista.setAttribute("aria-activedescendant", opcoesPrincipais[0].id);

    lista.addEventListener("keydown", (evento) => {
      const teclasDeNavegacao = ["ArrowDown", "ArrowUp", "Home", "End"];

      if (!teclasDeNavegacao.includes(evento.key)) {
        return;
      }

      evento.preventDefault();

      const valorSelecionado = Number(lista.dataset.valorSelecionado);
      const proximoValor = calcularProximoValorPeloTeclado(
        valorSelecionado,
        evento.key,
        valorMaximo,
      );

      selecionarValor(proximoValor, {
        moverFoco: true,
        rolar: true,
        comportamento: "smooth",
      });
    });
    lista.addEventListener(
      "scroll",
      () => {
        window.cancelAnimationFrame(quadroDeAtualizacao);
        quadroDeAtualizacao = window.requestAnimationFrame(
          atualizarSelecaoPelaRolagem,
        );
      },
      { passive: true },
    );
    lista.addEventListener("wheel", rolarColunaPelaRoda, { passive: false });
    titulo.addEventListener("wheel", rolarColunaPelaRoda, {
      passive: false,
    });
    lista.addEventListener("scrollend", () => {
      const chegouAoDestino =
        destinoDaRolagemProgramada === undefined ||
        Math.abs(lista.scrollTop - destinoDaRolagemProgramada) <= 2;

      if (chegouAoDestino) {
        encerrarRolagemProgramada();
        atualizarSelecaoPelaRolagem();
      }
    });
    lista.addEventListener("pointerdown", encerrarRolagemProgramada, {
      passive: true,
    });

    coluna.append(lista);

    return {
      alinharSelecao() {
        selecionarValor(Number(lista.dataset.valorSelecionado), {
          rolar: true,
        });
      },
      redefinir() {
        selecionarValor(0, { rolar: true });
      },
      coluna,
      lista,
      titulo,
    };
  }

  function tempoSelecionado() {
    return colunasDoTempo
      .map(({ lista }) =>
        String(lista.dataset.valorSelecionado).padStart(2, "0"),
      )
      .join(":");
  }

  const colunasDoTempo = colunasDoSeletor.map(({ maximo, nome }) =>
    criarColunaDoTempo(nome, maximo),
  );

  seletorDeTempo.className = `seletor-de-tempo${
    colunasDoTempo.length === 2 ? " seletor-de-tempo--duas-colunas" : ""
  }`;
  seletorDeTempo.dataset.aberto = "false";

  gatilho.id = identificador;
  gatilho.className = "seletor-de-tempo__gatilho";
  gatilho.type = "button";
  gatilho.value = "";
  gatilho.setAttribute("aria-controls", identificadorDoPainel);
  gatilho.setAttribute("aria-describedby", identificadorDoErro);
  gatilho.setAttribute("aria-expanded", "false");
  gatilho.setAttribute("aria-haspopup", "dialog");
  gatilho.textContent = textoDoGatilho;

  painel.id = identificadorDoPainel;
  painel.className = "seletor-de-tempo__painel";
  painel.hidden = true;
  painel.setAttribute("aria-label", `Selecionar ${descricaoDoCampo}`);
  painel.setAttribute("role", "dialog");

  cabecalhoDasColunas.className = "seletor-de-tempo__cabecalho";
  cabecalhoDasColunas.append(
    ...colunasDoTempo.map(({ titulo }) => titulo),
  );

  janelaDoSeletor.className = "seletor-de-tempo__janela";
  faixaDeSelecao.className = "seletor-de-tempo__faixa-de-selecao";
  faixaDeSelecao.setAttribute("aria-hidden", "true");

  colunas.className = "seletor-de-tempo__colunas";
  colunas.append(...colunasDoTempo.map(({ coluna }) => coluna));
  janelaDoSeletor.append(faixaDeSelecao, colunas);

  aplicarTempo.className = "seletor-de-tempo__aplicar";
  aplicarTempo.type = "button";
  aplicarTempo.textContent = "Aplicar";
  aplicarTempo.disabled = valorInicialInvalido;

  limparTempo.className = "seletor-de-tempo__limpar";
  limparTempo.type = "button";
  limparTempo.textContent = "Limpar";
  acoesDoSeletor.className = permitirLimpar
    ? "seletor-de-tempo__acoes seletor-de-tempo__acoes--com-limpar"
    : "seletor-de-tempo__acoes";
  acoesDoSeletor.append(aplicarTempo);

  if (permitirLimpar) {
    acoesDoSeletor.append(limparTempo);
  }

  painel.append(cabecalhoDasColunas, janelaDoSeletor, acoesDoSeletor);
  if (gatilho.isConnected) {
    gatilho.replaceWith(seletorDeTempo);
  }

  seletorDeTempo.append(gatilho, painel);

  gatilho.addEventListener("click", () => {
    const deveAbrir = seletorDeTempo.dataset.aberto !== "true";

    if (!deveAbrir) {
      fecharSeletorDeTempo(seletorDeTempo, { devolverFoco: true });
      return;
    }

    fecharOutrosSeletoresDeTempo(seletorDeTempo);
    seletorDeTempo.dataset.aberto = "true";
    gatilho.setAttribute("aria-expanded", "true");
    painel.hidden = false;

    window.requestAnimationFrame(() => {
      for (const colunaDoTempo of colunasDoTempo) {
        colunaDoTempo.alinharSelecao();
      }

      colunasDoTempo[0].lista.focus({ preventScroll: true });
    });
  });

  aplicarTempo.addEventListener("click", () => {
    gatilho.value = tempoSelecionado();
    gatilho.textContent = gatilho.value;
    fecharSeletorDeTempo(seletorDeTempo, { devolverFoco: true });
    aoAplicar(gatilho);
  });

  limparTempo.addEventListener("click", () => {
    for (const colunaDoTempo of colunasDoTempo) {
      colunaDoTempo.redefinir();
    }

    gatilho.value = "";
    gatilho.textContent = textoDoGatilho;
    fecharSeletorDeTempo(seletorDeTempo, { devolverFoco: true });
    aoAplicar(gatilho);
  });

  seletorDeTempo.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") {
      evento.preventDefault();
      fecharSeletorDeTempo(seletorDeTempo, { devolverFoco: true });
    }
  });

  return { gatilho, seletorDeTempo };
}

function criarCampoDoTempoDaCorrida(numeroDaCorrida) {
  const grupo = document.createElement("div");
  const rotulo = document.createElement("label");
  const erro = document.createElement("p");
  const identificador = `${CAMPO_TEMPO_DA_CORRIDA.identificador}-corrida-${numeroDaCorrida}`;
  const identificadorDoErro = `erro-${identificador}`;
  const { gatilho, seletorDeTempo } = criarSeletorDeTempo({
    aoAplicar: (campo) => {
      validarCampoDaCorridaManual(campo);
      definirErro(null, erroPreenchimentoManual, "");
    },
    colunasDoSeletor: [
      { maximo: HORAS_MAXIMAS_DO_SELETOR, nome: "Horas" },
      { maximo: 59, nome: "Minutos" },
      { maximo: 59, nome: "Segundos" },
    ],
    descricaoDoCampo: CAMPO_TEMPO_DA_CORRIDA.nome,
    identificador,
    identificadorDoErro,
    textoDoGatilho: "Selecionar tempo",
    valorInicialInvalido: true,
  });

  grupo.className = "grupo-de-campo grupo-de-campo--tempo-da-corrida";
  rotulo.htmlFor = identificador;
  rotulo.textContent = CAMPO_TEMPO_DA_CORRIDA.nome;
  gatilho.dataset.tempoDaCorrida = "";

  erro.className = "erro";
  erro.id = identificadorDoErro;
  erro.setAttribute("aria-atomic", "true");
  erro.setAttribute("aria-live", "polite");

  grupo.append(rotulo, seletorDeTempo, erro);

  return grupo;
}

function configurarSeletorDoHorarioDaLargada() {
  const gatilho = document.querySelector("#meta-horario-da-largada");
  const identificadorDoErro = gatilho.getAttribute("aria-describedby");

  criarSeletorDeTempo({
    aoAplicar: (campo) => validarCampoDaMetaDaProximaCorrida(campo),
    colunasDoSeletor: [
      { maximo: 23, nome: "Horas" },
      { maximo: 59, nome: "Minutos" },
    ],
    descricaoDoCampo: "Horário da Largada",
    gatilho,
    identificador: gatilho.id,
    identificadorDoErro,
    permitirLimpar: true,
    textoDoGatilho: "Selecionar horário",
  });
}

function criarCorridaManual(numeroDaCorrida) {
  const corrida = document.createElement("fieldset");
  const titulo = document.createElement("legend");
  const campos = document.createElement("div");

  corrida.className = "corrida-manual";
  corrida.dataset.numeroDaCorrida = String(numeroDaCorrida);
  titulo.textContent = `Corrida ${numeroDaCorrida}`;
  campos.className = "corrida-manual__campos";

  for (const campo of CAMPOS_DO_PREENCHIMENTO_MANUAL_PARA_EXIBICAO) {
    campos.append(criarCampoDaCorrida(campo, numeroDaCorrida));
  }

  campos.append(criarCampoDoTempoDaCorrida(numeroDaCorrida));

  corrida.append(titulo, campos);

  return corrida;
}

function adicionarCorridaManual({ moverFoco = false } = {}) {
  const numeroDaCorrida = numeroDaProximaCorrida;
  const corrida = criarCorridaManual(numeroDaCorrida);

  numeroDaProximaCorrida += 1;
  camposDaPlanilha.append(corrida);

  if (moverFoco) {
    estadoPreenchimentoManual.textContent = `Corrida ${numeroDaCorrida} adicionada.`;
    corrida.querySelector("input")?.focus();
  }
}

function preencherCamposManuais() {
  camposDaPlanilha.replaceChildren();
  numeroDaProximaCorrida = 1;
  adicionarCorridaManual();
}

// Data digitada pela metade: o navegador devolve value vazio e marca badInput.
function mensagemDeDataIncompleta(nomeDoCampo) {
  return `Complete a ${nomeDoCampo} com dia, mês e ano.`;
}

function validarCampoDaCorridaManual(entrada) {
  const ehCampoDeTempoUnificado = entrada.matches(
    "[data-tempo-da-corrida]",
  );
  const campo = camposDaPlanilhaPorNome.get(
    entrada.dataset.colunaDaPlanilha,
  );
  const elementoDoErro = document.querySelector(
    `#${entrada.getAttribute("aria-describedby")}`,
  );
  const mensagem = ehCampoDeTempoUnificado
    ? validarTempoDaCorrida(entrada.value)
    : entrada.validity.badInput
      ? mensagemDeDataIncompleta(campo.nome)
      : validarValorDaColuna(campo, entrada.value, {
        dataMaxima:
            campo.nome === "Data da Corrida"
              ? obterDataAtualIso()
              : campo.maximo,
        });

  return definirErro(entrada, elementoDoErro, mensagem);
}

function alternarFonteDeDados() {
  const preenchimentoManualAtivo =
    fonteDeDadosSelecionada() === "preenchimento-manual";

  entradaPlanilha.hidden = preenchimentoManualAtivo;
  planilhaDeTempos.disabled = preenchimentoManualAtivo;
  planilhaDeTempos.required = !preenchimentoManualAtivo;

  entradaManual.hidden = !preenchimentoManualAtivo;
  definirErro(planilhaDeTempos, erroPlanilha, "");
  definirErro(null, erroPreenchimentoManual, "");
}

function ativarPassoDeEnvioDaPlanilha() {
  passoDownloadTemplate.dataset.estado = "concluido";
  passoEnvioPlanilha.dataset.estado = "ativo";
}

function concluirPassoDeEnvioDaPlanilha() {
  passoEnvioPlanilha.dataset.estado = "concluido";
}

function atualizarEstadoVisualDoEnvioDaPlanilha(arquivo, erro = "") {
  passoEnvioPlanilha.dataset.estado = "ativo";

  if (!arquivo) {
    controleDeEnvioDaPlanilha.dataset.estado = "vazio";
    nomeDaPlanilhaSelecionada.textContent = "Nenhum arquivo selecionado";
    textoEnvioPlanilha.textContent = "Selecionar arquivo";
    estadoEnvioPlanilha.textContent = "Selecione um arquivo .xlsx.";
    enviarPlanilhaPreenchida.disabled = false;
    return;
  }

  nomeDaPlanilhaSelecionada.textContent = arquivo.name;

  if (erro) {
    controleDeEnvioDaPlanilha.dataset.estado = "erro";
    textoEnvioPlanilha.textContent = "Selecionar novamente";
    estadoEnvioPlanilha.textContent = "Selecione um arquivo .xlsx válido.";
    enviarPlanilhaPreenchida.disabled = false;
    return;
  }

  // A leitura é feita no navegador: o arquivo válido já está pronto, sem envio.
  controleDeEnvioDaPlanilha.dataset.estado = "anexado";
  textoEnvioPlanilha.textContent = "Trocar arquivo";
  estadoEnvioPlanilha.textContent = "Arquivo pronto para a análise.";
  enviarPlanilhaPreenchida.disabled = false;
  concluirPassoDeEnvioDaPlanilha();
}

function concluirDownloadDoTemplate() {
  textoDownloadTemplate.textContent = "Template baixado";
  estadoDownloadTemplate.textContent = "Download iniciado. Preencha e selecione o arquivo no Passo 2.";
  ativarPassoDeEnvioDaPlanilha();

  const arquivo = planilhaDeTempos.files[0];
  const erro = arquivo ? validarPlanilhaDeTempos(arquivo) : "";
  atualizarEstadoVisualDoEnvioDaPlanilha(arquivo, erro);
}

function mostrarToast(mensagem, tipo = "status") {
  window.clearTimeout(temporizadorDoToast);

  const estadoDeErro = tipo === "alert";

  mensagemToast.textContent = estadoDeErro ? `Erro: ${mensagem}` : mensagem;
  toast.setAttribute("role", tipo);
  toast.dataset.estado = estadoDeErro ? "erro" : "status";
  toast.hidden = false;

  temporizadorDoToast = window.setTimeout(() => {
    toast.hidden = true;
  }, 5000);
}

function definirErro(campo, elementoDoErro, mensagem) {
  const possuiErro = Boolean(mensagem);
  const estadoEmDesenvolvimento = mensagem === "EM DESENVOLVIMENTO";

  elementoDoErro.textContent = possuiErro
    ? estadoEmDesenvolvimento
      ? mensagem
      : `Erro: ${mensagem}`
    : "";

  if (campo) {
    if (possuiErro) {
      campo.setAttribute("aria-invalid", "true");
    } else {
      campo.removeAttribute("aria-invalid");
    }
  }

  return possuiErro;
}

function limparPreviewDaFoto() {
  if (enderecoDaPreviewDaFoto) {
    URL.revokeObjectURL(enderecoDaPreviewDaFoto);
    enderecoDaPreviewDaFoto = undefined;
  }

  previewFotoImagem.removeAttribute("src");
  previewFotoImagem.hidden = true;
  previewFotoPlaceholder.hidden = false;
  avatarDoCta.removeAttribute("src");
  avatarDoCta.hidden = true;
  avatarDoCtaPlaceholder.hidden = false;
}

function atualizarPreviewDaFoto(arquivo) {
  limparPreviewDaFoto();

  if (!arquivo || validarFotoDePerfil(arquivo)) {
    return;
  }

  enderecoDaPreviewDaFoto = URL.createObjectURL(arquivo);
  previewFotoImagem.src = enderecoDaPreviewDaFoto;
  previewFotoImagem.hidden = false;
  previewFotoPlaceholder.hidden = true;
  avatarDoCta.src = enderecoDaPreviewDaFoto;
  avatarDoCta.hidden = false;
  avatarDoCtaPlaceholder.hidden = true;
}

function validarNomeOuApelido() {
  return nomeOuApelido.value.trim()
    ? ""
    : "Informe seu nome ou apelido.";
}

function validarPreenchimentoManual() {
  let primeiroCampoInvalido;

  for (const entrada of camposDaPlanilha.querySelectorAll(
    "input[data-coluna-da-planilha], [data-tempo-da-corrida]",
  )) {
    const campoInvalido = validarCampoDaCorridaManual(entrada);

    if (campoInvalido && !primeiroCampoInvalido) {
      primeiroCampoInvalido = entrada;
    }
  }

  return {
    mensagem: primeiroCampoInvalido
      ? "Revise os dados das corridas indicados."
      : "",
    primeiroCampoInvalido,
  };
}

function validarCampoDaMetaDaProximaCorrida(entrada) {
  const campo = camposDaMetaPorChave.get(entrada.dataset.campoDaMeta);
  const elementoDoErro = document.querySelector(
    `#${entrada.getAttribute("aria-describedby")}`,
  );
  const mensagem = entrada.validity?.badInput
    ? mensagemDeDataIncompleta(campo.nome)
    : validarValorDoCampoDaMetaDaProximaCorrida(campo, entrada.value, {
        dataMinima: obterDataAtualIso(),
      });

  return definirErro(entrada, elementoDoErro, mensagem);
}

function validarFormularioDaMetaDaProximaCorrida() {
  let primeiroCampoInvalido;

  for (const entrada of obterCamposDaMetaDaProximaCorrida()) {
    const campoInvalido = validarCampoDaMetaDaProximaCorrida(entrada);

    if (campoInvalido && !primeiroCampoInvalido) {
      primeiroCampoInvalido = entrada;
    }
  }

  return { primeiroCampoInvalido };
}

function obterMetaDaProximaCorridaInformada() {
  const valoresInformados = Object.fromEntries(
    [...obterCamposDaMetaDaProximaCorrida()].map((entrada) => [
      entrada.dataset.campoDaMeta,
      entrada.value,
    ]),
  );

  return criarMetaDaProximaCorrida(valoresInformados, {
    dataMinima: obterDataAtualIso(),
  });
}

function obterLinhasDoPreenchimentoManual() {
  return [...camposDaPlanilha.querySelectorAll(".corrida-manual")].map(
    (corridaManual) => {
      const valoresInformadosPorColuna = new Map(
        [
          ...corridaManual.querySelectorAll("input[data-coluna-da-planilha]"),
        ].map((entrada) => [
          entrada.dataset.colunaDaPlanilha,
          entrada.value,
        ]),
      );
      const valoresDiretosDaPlanilha =
        CAMPOS_DIRETOS_DO_PREENCHIMENTO_MANUAL.map((campo) =>
          valoresInformadosPorColuna.get(campo.nome),
        );
      const tempoDaCorrida = corridaManual.querySelector(
        "[data-tempo-da-corrida]",
      ).value;

      return [
        ...valoresDiretosDaPlanilha,
        ...converterTempoDaCorridaParaColunasDaPlanilha(tempoDaCorrida),
      ];
    },
  );
}

async function extrairCorridasInformadas() {
  if (fonteDeDadosSelecionada() === "preenchimento-manual") {
    return extrairCorridasDoPreenchimentoManual(
      obterLinhasDoPreenchimentoManual(),
    );
  }

  return extrairCorridasDaPlanilha(planilhaDeTempos.files[0]);
}

function lerTokenNumerico(nomeDoToken) {
  return Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(nomeDoToken),
  );
}

function obterVisualizacaoDoDesignSystem() {
  const tokens = getComputedStyle(document.documentElement);

  return Object.freeze({
    corAccent: tokens.getPropertyValue("--cor-accent").trim(),
    corAccentSoft: tokens.getPropertyValue("--cor-accent-soft").trim(),
    corDivider: tokens.getPropertyValue("--cor-divider").trim(),
    corSupport: tokens.getPropertyValue("--cor-support").trim(),
    corSurface: tokens.getPropertyValue("--cor-surface").trim(),
    corTextoPrimario: tokens
      .getPropertyValue("--cor-texto-primario")
      .trim(),
    corTextoSecundario: tokens
      .getPropertyValue("--cor-texto-secundario")
      .trim(),
    espaco1: lerTokenNumerico("--espaco-1"),
    espaco2: lerTokenNumerico("--espaco-2"),
    espaco3: lerTokenNumerico("--espaco-3"),
    espaco4: lerTokenNumerico("--espaco-4"),
    espaco5: lerTokenNumerico("--espaco-5"),
    fonteCorpo: tokens.getPropertyValue("--fonte-corpo").trim(),
    fonteDados: tokens.getPropertyValue("--fonte-dados").trim(),
  });
}

function formatarDistancia(distanciaEmKm) {
  return `${formatadorDeDistancia.format(distanciaEmKm)} km`;
}

function formatarTempoTotal(tempoTotalEmSegundos) {
  const totalArredondado = Math.round(tempoTotalEmSegundos);
  const horas = Math.floor(totalArredondado / 3600);
  const minutos = Math.floor((totalArredondado % 3600) / 60);
  const segundos = totalArredondado % 60;

  return [horas, minutos, segundos]
    .map((parte) => String(parte).padStart(2, "0"))
    .join(":");
}

function formatarDataDaMeta(data) {
  return data
    ? formatadorDaDataDaMeta.format(new Date(`${data}T00:00:00Z`))
    : "—";
}

function formatarHorarioDaLargada(horarioDaLargada) {
  return horarioDaLargada ? horarioDaLargada.replace(":", "h") : "—";
}

function preencherPainelAnalitico(
  corridasExtraidas,
  estimativa,
  metaDaProximaCorrida,
) {
  const quantidadeDeCorridas = corridasExtraidas.length;
  const apresentacaoDoGatilho = apresentarGatilhoDaEstimativa(
    estimativa.gatilhoAcionado,
    estimativa,
  );
  const apresentacaoDaFormula = apresentarFormulaDaEstimativa(
    estimativa.formulaAplicada,
    estimativa,
  );

  if (enderecoDaPreviewDaFoto) {
    fotoDoPainel.src = enderecoDaPreviewDaFoto;
    fotoDoPainel.alt = `Foto de perfil de ${nomeOuApelido.value.trim()}`;
    fotoDoPainel.hidden = false;
    iniciaisDoPainel.hidden = true;
  } else {
    fotoDoPainel.removeAttribute("src");
    fotoDoPainel.alt = "";
    fotoDoPainel.hidden = true;
    iniciaisDoPainel.textContent = obterIniciaisDoAtleta(nomeOuApelido.value);
    iniciaisDoPainel.hidden = false;
  }
  tituloDoPainel.textContent = nomeOuApelido.value.trim();
  resumoDoPainel.textContent = `${quantidadeDeCorridas} ${
    quantidadeDeCorridas === 1 ? "corrida analisada" : "corridas analisadas"
  }.`;
  ritmoProjetado.textContent = formatarRitmoPace(
    estimativa.ritmoProjetadoEmSegundosPorKm,
  );
  distanciaMediaHistorica.textContent = formatarDistancia(
    estimativa.distanciaMediaHistoricaKm,
  );
  margemDeTolerancia.textContent = `±${formatadorDePercentual.format(
    estimativa.margemDeTolerancia,
  )} da distância média`;
  gatilhoAcionado.textContent = apresentacaoDoGatilho.mensagem;
  detalheDoGatilhoAcionado.textContent =
    apresentacaoDoGatilho.detalheTecnico;
  formulaAplicada.textContent = apresentacaoDaFormula.mensagem;
  detalheDaFormulaAplicada.textContent =
    apresentacaoDaFormula.detalheTecnico;
  tempoTotalEstimado.textContent = formatarTempoTotal(
    estimativa.tempoTotalEstimadoEmSegundos,
  );
  rotuloDoTempoEstimado.textContent = `Tempo estimado para ${formatarDistancia(
    estimativa.distanciaDaMetaKm,
  )}`;
  baseDoTempoEstimado.textContent = apresentarBaseDoTempoEstimado(
    estimativa.formulaAplicada,
  );
  fichaMetaNomeDaCorrida.textContent =
    metaDaProximaCorrida.nomeDaCorrida || "—";
  fichaMetaLocal.textContent = metaDaProximaCorrida.local || "—";
  fichaMetaData.textContent = formatarDataDaMeta(metaDaProximaCorrida.data);
  fichaMetaHorario.textContent = formatarHorarioDaLargada(
    metaDaProximaCorrida.horarioDaLargada,
  );
  // Sem horário, o "—" usa a fonte do corpo como os demais campos vazios;
  // na fonte monoespaçada ele parecia um hífen.
  fichaMetaHorario.classList.toggle(
    "dado-de-corrida",
    Boolean(metaDaProximaCorrida.horarioDaLargada),
  );
  fichaMetaDistancia.textContent = formatarDistancia(
    metaDaProximaCorrida.distanciaKm,
  );
}

function exibirPainelAnalitico(corridasExtraidas, metaDaProximaCorrida) {
  telaDeEntrada.hidden = true;
  painelAnalitico.hidden = false;

  instanciaDoGraficoDoHistorico?.destroy();
  instanciaDoGraficoDoHistorico = renderizarHistoricoDeRitmo({
    bibliotecaChart: window.Chart,
    canvasDoHistorico: graficoDoHistoricoDeRitmo,
    corridasExtraidas,
    visualizacaoDoDesignSystem: obterVisualizacaoDoDesignSystem(),
  });

  // A estimativa só é calculada depois que o histórico extraído foi renderizado.
  const estimativa = calcularRitmoProjetado({
    corridasExtraidas,
    distanciaDaMetaKm: metaDaProximaCorrida.distanciaKm,
  });

  adicionarRitmoProjetadoAoHistorico({
    graficoDoHistorico: instanciaDoGraficoDoHistorico,
    ritmoProjetadoEmSegundosPorKm:
      estimativa.ritmoProjetadoEmSegundosPorKm,
    visualizacaoDoDesignSystem: obterVisualizacaoDoDesignSystem(),
  });

  metaDaProximaCorridaAtual = metaDaProximaCorrida;
  preencherPainelAnalitico(
    corridasExtraidas,
    estimativa,
    metaDaProximaCorridaAtual,
  );
  validarFichaDeAnaliseExportavel(fichaDeAnaliseExportavel);
  definirExportacaoEmAndamento(false);
  document.title = "Painel analítico | Profile Analytics";
  window.scrollTo({ behavior: "smooth", top: 0 });
}

function exibirTelaDeEntrada({ moverFoco = false } = {}) {
  instanciaDoGraficoDoHistorico?.destroy();
  instanciaDoGraficoDoHistorico = undefined;
  painelAnalitico.hidden = true;
  telaDeEntrada.hidden = false;
  document.title = "Boas-vindas | Profile Analytics";
  window.scrollTo({ behavior: "smooth", top: 0 });

  if (moverFoco) {
    nomeOuApelido.focus();
  }
}

function definirExportacaoEmAndamento(emAndamento, mensagem = "") {
  baixarFichaComoJpeg.disabled = emAndamento;
  baixarFichaComoPdf.disabled = emAndamento;
  alternarMenuDeExportacao.disabled = emAndamento;
  baixarFichaComoJpeg.setAttribute("aria-busy", String(emAndamento));
  baixarFichaComoPdf.setAttribute("aria-busy", String(emAndamento));
  alternarMenuDeExportacao.setAttribute("aria-busy", String(emAndamento));
  estadoDaExportacao.textContent = mensagem;
}

function definirMenuDeExportacaoAberto(aberto, { devolverFoco = false } = {}) {
  menuDeExportacao.dataset.aberto = String(aberto);
  alternarMenuDeExportacao.setAttribute("aria-expanded", String(aberto));
  opcoesDeExportacao.setAttribute("aria-hidden", String(!aberto));

  if (aberto) {
    baixarFichaComoPdf.focus();
  } else if (devolverFoco) {
    alternarMenuDeExportacao.focus();
  }
}

async function executarExportacaoDaFicha({ acao, mensagem, sucesso }) {
  definirExportacaoEmAndamento(true, mensagem);

  try {
    const resultado = await acao();
    const confirmacao = `${sucesso} ${resultado.nomeDoArquivo}`;

    estadoDaExportacao.textContent = confirmacao;
    mostrarToast(confirmacao);
  } catch (erro) {
    const mensagemDeErro =
      erro instanceof Error
        ? erro.message
        : "Não foi possível exportar a Ficha de Análise.";

    estadoDaExportacao.textContent = mensagemDeErro;
    mostrarToast(mensagemDeErro, "alert");
  } finally {
    baixarFichaComoJpeg.disabled = false;
    baixarFichaComoPdf.disabled = false;
    alternarMenuDeExportacao.disabled = false;
    baixarFichaComoJpeg.setAttribute("aria-busy", "false");
    baixarFichaComoPdf.setAttribute("aria-busy", "false");
    alternarMenuDeExportacao.setAttribute("aria-busy", "false");
  }
}

function abrirModalDeProcessamento() {
  if (typeof modalProcessando.showModal === "function") {
    modalProcessando.showModal();
  } else {
    modalProcessando.setAttribute("open", "");
  }

}

function fecharModalDeProcessamento() {
  if (typeof modalProcessando.close === "function") {
    modalProcessando.close();
  } else {
    modalProcessando.removeAttribute("open");
  }
}

// Os limites de data são calculados na criação do campo; se a aba ficar
// aberta por dias, "hoje" muda. Recalcula ao focar um campo de data e no envio.
function atualizarLimitesDeDataDoFormulario() {
  const hoje = obterDataAtualIso();
  const dataDaMeta = document.querySelector("#meta-data");

  for (const entrada of camposDaPlanilha.querySelectorAll(
    'input[data-coluna-da-planilha="Data da Corrida"]',
  )) {
    entrada.max = hoje;
  }

  if (dataDaMeta) {
    dataDaMeta.min = hoje;
  }
}

function validarFormulario() {
  atualizarLimitesDeDataDoFormulario();

  const erroDoNome = validarNomeOuApelido();
  const erroDaFoto = validarFotoDePerfilOpcional(fotoDePerfil.files[0]);
  const manualAtivo = fonteDeDadosSelecionada() === "preenchimento-manual";
  const validacaoManual = manualAtivo
    ? validarPreenchimentoManual()
    : { mensagem: "", primeiroCampoInvalido: null };
  const erroDosDados = manualAtivo
    ? validacaoManual.mensagem
    : validarPlanilhaDeTempos(planilhaDeTempos.files[0]);
  const validacaoDaMeta = validarFormularioDaMetaDaProximaCorrida();

  const nomeInvalido = definirErro(nomeOuApelido, erroNome, erroDoNome);
  const fotoInvalida = definirErro(
    fotoDePerfil,
    erroFoto,
    erroDaFoto,
  );
  const dadosInvalidos = manualAtivo
    ? definirErro(null, erroPreenchimentoManual, erroDosDados)
    : definirErro(planilhaDeTempos, erroPlanilha, erroDosDados);
  const metaInvalida = Boolean(validacaoDaMeta.primeiroCampoInvalido);

  if (nomeInvalido) {
    nomeOuApelido.focus();
  } else if (fotoInvalida) {
    fotoDePerfil.focus();
  } else if (dadosInvalidos) {
    if (manualAtivo) {
      validacaoManual.primeiroCampoInvalido?.focus();
    } else {
      planilhaDeTempos.focus();
    }
  } else if (metaInvalida) {
    validacaoDaMeta.primeiroCampoInvalido.focus();
  }

  return !(nomeInvalido || fotoInvalida || dadosInvalidos || metaInvalida);
}

for (const fonteDeDados of fontesDeDadosDaCorrida) {
  fonteDeDados.addEventListener("change", alternarFonteDeDados);
}

adicionarCorrida.addEventListener("click", () => {
  adicionarCorridaManual({ moverFoco: true });
});

camposDaPlanilha.addEventListener("change", (evento) => {
  if (
    evento.target.matches(
      "input[data-coluna-da-planilha], input[data-tempo-da-corrida]",
    )
  ) {
    validarCampoDaCorridaManual(evento.target);
    definirErro(null, erroPreenchimentoManual, "");
  }
});

camposDaPlanilha.addEventListener("input", (evento) => {
  if (
    evento.target.matches(
      'input[data-coluna-da-planilha][aria-invalid="true"], input[data-tempo-da-corrida][aria-invalid="true"]',
    )
  ) {
    validarCampoDaCorridaManual(evento.target);
    definirErro(null, erroPreenchimentoManual, "");
  }
});

formulario.addEventListener("focusin", (evento) => {
  if (evento.target.type === "date") {
    atualizarLimitesDeDataDoFormulario();
  }
});

// Zera a seleção ao abrir o seletor de arquivos: escolher de novo o MESMO
// arquivo (já corrigido) dispara "change" e relê o conteúdo atual, em vez de
// manter um erro antigo ou uma cópia desatualizada.
fotoDePerfil.addEventListener("click", () => {
  fotoDePerfil.value = "";
});

fotoDePerfil.addEventListener("cancel", () => {
  if (!fotoDePerfil.files.length) {
    definirErro(fotoDePerfil, erroFoto, "");
    atualizarPreviewDaFoto(undefined);
  }
});

planilhaDeTempos.addEventListener("click", () => {
  planilhaDeTempos.value = "";
});

planilhaDeTempos.addEventListener("cancel", () => {
  if (!planilhaDeTempos.files.length) {
    definirErro(planilhaDeTempos, erroPlanilha, "");
    atualizarEstadoVisualDoEnvioDaPlanilha(undefined);
  }
});

fotoDePerfil.addEventListener("change", () => {
  const arquivo = fotoDePerfil.files[0];
  const erro = validarFotoDePerfilOpcional(arquivo);

  definirErro(fotoDePerfil, erroFoto, erro);
  atualizarPreviewDaFoto(arquivo);

  if (erro) {
    // A foto é opcional: descarta o arquivo recusado para não travar a análise.
    fotoDePerfil.value = "";
    mostrarToast(erro, "alert");
  }
});

previewFotoImagem.addEventListener("error", () => {
  limparPreviewDaFoto();
  fotoDePerfil.value = "";
  definirErro(
    fotoDePerfil,
    erroFoto,
    "A foto selecionada é inválida ou está corrompida.",
  );
  mostrarToast(
    "A foto selecionada é inválida ou está corrompida.",
    "alert",
  );
});

document.addEventListener("pointerdown", (evento) => {
  for (const seletorDeTempo of document.querySelectorAll(
    '.seletor-de-tempo[data-aberto="true"]',
  )) {
    if (!seletorDeTempo.contains(evento.target)) {
      fecharSeletorDeTempo(seletorDeTempo);
    }
  }
});

baixarTemplateDeCorridas.addEventListener("click", () => {
  concluirDownloadDoTemplate();
});

enviarPlanilhaPreenchida.addEventListener("click", () => {
  planilhaDeTempos.click();
});

planilhaDeTempos.addEventListener("change", () => {
  const arquivo = planilhaDeTempos.files[0];
  const erro = validarPlanilhaDeTempos(arquivo);

  definirErro(
    planilhaDeTempos,
    erroPlanilha,
    erro,
  );
  atualizarEstadoVisualDoEnvioDaPlanilha(arquivo, erro);

  if (erro) {
    mostrarToast(erro, "alert");
  }
});

nomeOuApelido.addEventListener("input", () => {
  if (nomeOuApelido.value.trim()) {
    definirErro(nomeOuApelido, erroNome, "");
  }
});

formularioMetaDaProximaCorrida.addEventListener("change", (evento) => {
  if (evento.target.matches("[data-campo-da-meta]")) {
    validarCampoDaMetaDaProximaCorrida(evento.target);
  }
});

formularioMetaDaProximaCorrida.addEventListener("input", (evento) => {
  if (evento.target.matches('[data-campo-da-meta][aria-invalid="true"]')) {
    validarCampoDaMetaDaProximaCorrida(evento.target);
  }
});

iniciarNovaAnalise.addEventListener("click", () => {
  exibirTelaDeEntrada({ moverFoco: true });
});

baixarFichaComoJpeg.addEventListener("click", () => {
  definirMenuDeExportacaoAberto(false, { devolverFoco: true });
  executarExportacaoDaFicha({
    acao: () =>
      exportarFichaComoJpeg({ nomeDoAtleta: nomeOuApelido.value.trim() }),
    mensagem: "Preparando sua Ficha em JPEG...",
    sucesso: "JPEG baixado:",
  });
});

baixarFichaComoPdf.addEventListener("click", () => {
  definirMenuDeExportacaoAberto(false, { devolverFoco: true });
  executarExportacaoDaFicha({
    acao: () =>
      exportarFichaComoPdf({ nomeDoAtleta: nomeOuApelido.value.trim() }),
    mensagem: "Preparando sua Ficha em PDF...",
    sucesso: "PDF baixado:",
  });
});

alternarMenuDeExportacao.addEventListener("click", () => {
  const menuEstaAberto = menuDeExportacao.dataset.aberto === "true";
  definirMenuDeExportacaoAberto(!menuEstaAberto);
});

document.addEventListener("click", (evento) => {
  if (
    menuDeExportacao.dataset.aberto === "true" &&
    !menuDeExportacao.contains(evento.target)
  ) {
    definirMenuDeExportacaoAberto(false);
  }
});

document.addEventListener("keydown", (evento) => {
  if (
    evento.key === "Escape" &&
    menuDeExportacao.dataset.aberto === "true"
  ) {
    definirMenuDeExportacaoAberto(false, { devolverFoco: true });
  }
});

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  if (!validarFormulario()) {
    mostrarToast(
      "Revise os campos indicados antes de gerar a análise.",
      "alert",
    );
    return;
  }

  const metaDaProximaCorrida = obterMetaDaProximaCorridaInformada();

  abrirModalDeProcessamento();

  try {
    await new Promise((resolver) => window.requestAnimationFrame(resolver));

    const corridasExtraidas = await extrairCorridasInformadas();

    // O próprio painel confirma o sucesso ("N corridas analisadas").
    exibirPainelAnalitico(corridasExtraidas, metaDaProximaCorrida);

    // Com o modal aberto o resto da página é inerte: fechar antes de focar.
    fecharModalDeProcessamento();
    tituloDoPainel.focus({ preventScroll: true });
  } catch (erro) {
    const mensagem =
      erro instanceof Error
        ? erro.message
        : "Não foi possível extrair os dados das corridas.";
    const preenchimentoManualAtivo =
      fonteDeDadosSelecionada() === "preenchimento-manual";

    // O modal torna a página inerte: sem fechá-lo antes, focus() não surte efeito.
    fecharModalDeProcessamento();
    exibirTelaDeEntrada();

    if (preenchimentoManualAtivo) {
      definirErro(null, erroPreenchimentoManual, mensagem);
      entradaManual.focus();
    } else {
      definirErro(planilhaDeTempos, erroPlanilha, mensagem);
      planilhaDeTempos.focus();
    }

    mostrarToast(mensagem, "alert");
  } finally {
    fecharModalDeProcessamento();
  }
});

configurarSeletorDoHorarioDaLargada();
preencherCamposManuais();
alternarFonteDeDados();
atualizarEstadoVisualDoEnvioDaPlanilha();

// Sinaliza ao index.html que todos os módulos carregaram e o formulário está ativo.
window.__profileAnalyticsPronto = true;
