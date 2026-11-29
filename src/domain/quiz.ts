/**
 * Provas de conhecimento (quests de estudo) e insígnias por trilha.
 * A insígnia é simbólica, do jogo: não é certificação oficial nem entra em avaliação sem decisão do RH.
 * O Mestre valida cada prova; o resumo de telemetria (colagens, cópias, saídas da aba) é um indício, não uma prova.
 */
export type TrackId = 'sql' | 'integracoes' | 'redes' | 'seguranca' | 'sistemas' | 'automacao' | 'ia';

export const TRACKS: Record<TrackId, { name: string; color: string; bonus: { kind: 'lootLuck' | 'critBonus' | 'speed' | 'damageReduction'; perTier: number; label: string } }> = {
  sql: { name: 'SQL e Banco de Dados', color: '#3fd0c9', bonus: { kind: 'lootLuck', perTier: 0.02, label: 'saque raro' } },
  integracoes: { name: 'Integrações e APIs', color: '#ff9f43', bonus: { kind: 'critBonus', perTier: 0.01, label: 'crítico' } },
  redes: { name: 'Redes', color: '#56e08a', bonus: { kind: 'speed', perTier: 0.02, label: 'velocidade de movimento' } },
  seguranca: { name: 'Segurança', color: '#4aa8ff', bonus: { kind: 'damageReduction', perTier: 0.01, label: 'redução de dano' } },
  sistemas: { name: 'Sistemas Internos', color: '#ffd36b', bonus: { kind: 'damageReduction', perTier: 0.01, label: 'redução de dano' } },
  automacao: { name: 'Automação e n8n', color: '#b066ff', bonus: { kind: 'speed', perTier: 0.01, label: 'velocidade de movimento' } },
  ia: { name: 'IA e Prompts', color: '#5ee6d8', bonus: { kind: 'critBonus', perTier: 0.01, label: 'crítico' } },
};
export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];

export type Tier = 1 | 2 | 3 | 4 | 5;
export const TIER_LABEL: Record<Tier, string> = { 1: 'Aprendiz', 2: 'Praticante', 3: 'Especialista', 4: 'Mestre', 5: 'Grão-Mestre' };

export type Question =
  | { kind: 'choice'; text: string; options: string[]; answer: number }
  | { kind: 'short'; text: string; accept: string[] }
  /** Resposta livre, corrigida pelo Mestre. */
  | { kind: 'practical'; text: string; hint?: string };

export type Exam = {
  id: string;
  track: TrackId;
  tier: Tier;
  title: string;
  /** Material de estudo resumido (pode citar o Grimório/P.O.P.s). */
  study: string;
  questions: Question[];
  /** Bloqueia o colar nos campos de resposta (o registro continua). */
  blockPaste?: boolean;
  /** Criada pelo Mestre no Console da Guilda. */
  custom?: boolean;
};

export const PASS_SCORE = 0.7;

/** Registro de atenção durante a prova (só dentro da página do jogo e só durante a prova). */
export type Telemetry = {
  pastes: { q: number; chars: number }[];
  pasteBlocked: number;
  copies: number;
  /** Quantas vezes saiu da aba/janela. */
  leaves: number;
  awayMs: number;
  perQuestionMs: number[];
  totalMs: number;
};

export const EMPTY_TELEMETRY: Telemetry = { pastes: [], pasteBlocked: 0, copies: 0, leaves: 0, awayMs: 0, perQuestionMs: [], totalMs: 0 };

export type AttemptStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RETRY';
export type Attempt = {
  id: string;
  characterId: string;
  examId: string;
  answers: (number | string | null)[];
  autoScore: number;
  status: AttemptStatus;
  telemetry: Telemetry;
  at: string;
  reviewedAt?: string;
  note?: string;
};

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[\s;]+/g, ' ').trim();

export function isCorrect(q: Question, a: number | string | null): boolean | null {
  if (q.kind === 'practical') return null;
  if (a === null || a === undefined) return false;
  if (q.kind === 'choice') return a === q.answer;
  return q.accept.some((x) => norm(x) === norm(String(a)));
}

/** Nota automática (só questões objetivas). Sem objetivas, vale 1 e a decisão fica com o Mestre. */
export function autoScore(exam: Exam, answers: (number | string | null)[]): number {
  const auto = exam.questions.map((q, i) => isCorrect(q, answers[i] ?? null)).filter((x) => x !== null);
  return auto.length ? auto.filter(Boolean).length / auto.length : 1;
}

/** Nível da insígnia na trilha = maior nível de prova aprovada. */
export function insigniaTier(attempts: Attempt[], exams: Exam[], characterId: string, track: TrackId): Tier | 0 {
  let best = 0;
  for (const a of attempts) {
    if (a.characterId !== characterId || a.status !== 'APPROVED') continue;
    const e = exams.find((x) => x.id === a.examId);
    if (e && e.track === track && e.tier > best) best = e.tier;
  }
  return best as Tier | 0;
}

/** Próxima prova disponível na trilha: a de nível seguinte ao da insígnia (ou nenhuma). */
export function nextExam(exams: Exam[], tier: number, track: TrackId): Exam | null {
  return exams.filter((e) => e.track === track && e.tier === tier + 1).sort((a, b) => a.id.localeCompare(b.id))[0] ?? null;
}

/** Bônus de combate das insígnias (somados, pequenos). */
export function insigniaBonus(attempts: Attempt[], exams: Exam[], characterId: string) {
  const out = { critBonus: 0, damageReduction: 0, speed: 0, lootLuck: 0 };
  for (const t of TRACK_IDS) {
    const tier = insigniaTier(attempts, exams, characterId, t);
    out[TRACKS[t].bonus.kind] += TRACKS[t].bonus.perTier * tier;
  }
  return out;
}

export type RiskLevel = 'ok' | 'atencao' | 'alto';

/** Resumo legível da telemetria para o Mestre. */
export function telemetrySummary(t: Telemetry): { text: string; risk: RiskLevel } {
  const chars = t.pastes.reduce((n, p) => n + p.chars, 0);
  const qs = [...new Set(t.pastes.map((p) => p.q + 1))].join(', ');
  const parts = [
    t.pastes.length ? `colou ${t.pastes.length}× (questões ${qs}, ${chars} caracteres)` : 'não colou',
    t.pasteBlocked ? `tentou colar ${t.pasteBlocked}× com colar bloqueado` : '',
    t.copies ? `copiou ${t.copies}×` : '',
    t.leaves ? `saiu da aba ${t.leaves}× (${fmtMs(t.awayMs)} fora)` : 'não saiu da aba',
    `prova feita em ${fmtMs(t.totalMs)}`,
  ].filter(Boolean);
  const risk: RiskLevel = t.pastes.length > 0 || t.pasteBlocked > 1 || t.leaves >= 4 || t.awayMs > 120000 ? 'alto' : t.leaves > 0 || t.copies > 0 || t.pasteBlocked > 0 ? 'atencao' : 'ok';
  return { text: parts.join(' · '), risk };
}

export function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}
