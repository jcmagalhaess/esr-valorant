/**
 * Lê de volta um número que a tela **já formatou** no idioma ativo.
 *
 * `Number('1,25')` é `NaN`, e `NaN` não reprova um teste de ordenação: ele
 * envenena a comparação sem ninguém notar. `expect(NaN).toBeLessThanOrEqual(NaN)`
 * falha, mas `a > b` com os dois `NaN` devolve `false` — e o spec de compare
 * passava a afirmar que o lado perdedor era o melhor. Os dois casos apareceram
 * juntos no dia em que o idioma padrão virou `pt-BR`.
 *
 * O separador de milhar sai antes do decimal, nesta ordem: em `pt-BR`,
 * `1.250,5` tem ponto de milhar e vírgula decimal, e trocar a vírgula primeiro
 * deixaria dois pontos na string.
 *
 * Só para teste. A tela nunca faz este caminho de volta — ela tem o número
 * bruto e formata na saída, que é o único sentido que preserva precisão.
 */
export function parseLocalizedNumber(text: string): number {
  const cleaned = text
    .replace('%', '')
    .replace(/ | /g, '')
    .trim();

  // Vírgula presente = vírgula é o decimal, e o ponto (se houver) é milhar.
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;

  return Number(normalized);
}
