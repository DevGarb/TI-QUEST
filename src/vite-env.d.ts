/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "memory" = roteador em memória (versão hospedada num único HTML). */
  readonly VITE_ROUTER?: string;
  /** "1" = modo de teste: 9.999 moedas e raridade livre no Ferreiro. */
  readonly VITE_MODO_TESTE?: string;
}
