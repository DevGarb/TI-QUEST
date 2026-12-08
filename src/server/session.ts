/**
 * Esta aba/computador (T106). O servidor só aceita o save da última sessão que entrou com o mesmo herói; as outras
 * param de salvar e mostram o aviso "aberto em outro computador" (sem isso, os dois saves se atropelavam).
 */
const rnd = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
export const SESSION_ID: string = (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : rnd()).slice(0, 64);

let kicked = false;
const listeners = new Set<() => void>();
export const isKicked = () => kicked;
/** Outra sessão assumiu o herói: esta para de salvar e avisa a tela. */
export function markKicked() {
  if (kicked) return;
  kicked = true;
  listeners.forEach((fn) => fn());
}
export const onKicked = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
