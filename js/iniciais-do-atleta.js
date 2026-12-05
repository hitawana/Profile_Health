export const INICIAIS_PADRAO = "?";

/**
 * Gera até duas iniciais a partir do Nome ou Apelido para substituir a foto
 * de perfil quando ela não for enviada.
 */
export function obterIniciaisDoAtleta(nomeOuApelido) {
  const partes = String(nomeOuApelido ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (partes.length === 0) {
    return INICIAIS_PADRAO;
  }

  const primeira = partes[0];
  const ultima = partes.length > 1 ? partes[partes.length - 1] : "";
  const iniciais = ultima
    ? `${Array.from(primeira)[0]}${Array.from(ultima)[0]}`
    : Array.from(primeira).slice(0, 2).join("");

  return iniciais.toLocaleUpperCase("pt-BR");
}
