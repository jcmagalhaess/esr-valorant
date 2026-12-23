export interface IMenu {
  /**
   * Chave do dicionário, e não o texto.
   *
   * Guardar o rótulo pronto numa constante de módulo o congelaria no idioma do
   * primeiro carregamento: constante é avaliada uma vez, e trocar de idioma
   * depois não a reescreve. Com a chave, quem renderiza chama `t()` e a troca
   * acontece por signal.
   */
  labelKey: string;
  route: string;
}
