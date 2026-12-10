/**
 * Versão do TI QUEST (T109). `APP_VERSION` vem do package.json (sobe a cada PR: correção = patch, novidade = minor;
 * `npm run versao -- patch|minor|major`); `BUILD` é o commit que está no ar (o deploy passa). Aparece discreta no
 * canto da vila e na tela de entrada, para todo mundo saber em qual versão está.
 */
declare const __APP_VERSION__: string;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
export const BUILD: string = import.meta.env.VITE_BUILD_ID ?? 'dev';
export const VERSION_LABEL = `v${APP_VERSION} · ${BUILD}`;
