/**
 * Luta interrompida pela atualização do servidor (T96): o que a pessoa ganhou fica guardado aqui até ela voltar,
 * para mostrar o resumo. (O ganho em si já foi para o servidor no fim da contagem regressiva.)
 */
export type InterruptedSummary = {
  where: 'caça' | 'Campo dos Chamados' | 'raid' | 'Torre do Arauto';
  gold: number;
  items: Record<string, number>;
  skillPoints: number;
  xp: number;
  kills: number;
  at: string;
};
const KEY = 'ti-quest:resumo-atualizacao';

export function saveInterrupted(s: Omit<InterruptedSummary, 'at'>) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, at: new Date().toISOString() })); } catch { /* sem armazenamento */ }
}

export function takeInterrupted(): InterruptedSummary | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    return raw ? (JSON.parse(raw) as InterruptedSummary) : null;
  } catch { return null; }
}
