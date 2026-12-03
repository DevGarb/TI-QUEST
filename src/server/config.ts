/**
 * Modo servidor (T82): ligado no build da VPS (VITE_SERVER=1). Sem ele, o jogo roda como hoje, no navegador
 * (modo demonstração, usado na prévia e nos testes).
 */
export const SERVER_MODE = import.meta.env.VITE_SERVER === '1';
/** Endereço da API. Vazio = mesma origem (o jogo é servido pela própria API na VPS). */
export const API_BASE = String(import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
