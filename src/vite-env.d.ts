/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "memory" = roteador em memória (versão hospedada num único HTML). */
  readonly VITE_ROUTER?: string;
  /** "1" = modo de teste: 9.999 moedas e raridade livre no Ferreiro. */
  readonly VITE_MODO_TESTE?: string;
  /** "1" = jogo ligado ao servidor (build da VPS). */
  readonly VITE_SERVER?: string;
  /** Endereço da API (vazio = mesma origem). */
  readonly VITE_API_BASE?: string;
  /** Versão do jogo (commit), para recarregar sozinho quando sobe versão nova. */
  readonly VITE_BUILD_ID?: string;
}
