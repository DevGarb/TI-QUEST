/**
 * Modo servidor (T91): ligado no build da VPS (VITE_SERVER=1). Sem ele, o jogo roda como hoje, no navegador
 * (modo demonstração, usado na prévia e nos testes).
 *
 * T148: versão de teste NUNCA conversa com o servidor (moedas de teste não podem virar dado real). O vite.config já
 * recusa montar as duas coisas juntas; esta linha é a segunda trava.
 */
const TEST_BUILD = import.meta.env.VITE_MODO_TESTE === '1';
export const SERVER_MODE = import.meta.env.VITE_SERVER === '1' && !TEST_BUILD;
/** Endereço da API. Vazio = mesma origem (o jogo é servido pela própria API na VPS). */
export const API_BASE = String(import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
/**
 * Que tipo de jogo está falando com a API (T148): `prod` só no build da VPS (com o commit); `dev` em qualquer outro
 * (npm run dev, prévia). O servidor de produção recusa gravar o que não for `prod`.
 */
export const CLIENT_KIND: 'prod' | 'dev' = import.meta.env.PROD && !!import.meta.env.VITE_BUILD_ID && !TEST_BUILD ? 'prod' : 'dev';
