import { useGame, type Progress } from '../store/gameStore';
import { isKicked } from './session';
import { scheduleUpdate } from './update';
import { useLive } from './live';
import { api, ApiError } from './api';
import { accessToken } from './auth';
import { API_BASE } from './config';
import { skillById } from '../domain/skillTree';
import type { Character } from '../domain/types';

/**
 * Sincronização do jogo com o servidor (T91).
 *
 * - Estado: GET /api/state traz tudo o que a pessoa pode ver e substitui o que está no navegador.
 * - Ações: a regra roda no navegador (resposta na hora) e a mesma ação vai ao servidor, que roda a MESMA regra
 *   (src/domain) e grava. Em seguida o estado volta do servidor e corrige qualquer diferença.
 * - Recreativo (bolsa, arsenal, equipamentos, atributos, batalhas): vai inteiro num "save" do herói.
 * - Tempo real: o servidor avisa por SSE quando algo da pessoa muda, e o estado é recarregado.
 */

export type ServerMe = { userId: string; email: string | null; isMaster: boolean; characterId: string | null };
type ServerState = Record<string, unknown> & { me: ServerMe; save: Record<string, unknown> | null; levels: Record<string, number>; exams: unknown[]; attrTotal?: number };

const SAVE_KEYS = ['wallets', 'rewardDays', 'armory', 'gear', 'progress', 'battles'] as const;
type Listener = (msg: string) => void;
const errorListeners = new Set<Listener>();
export const onSyncError = (fn: Listener) => { errorListeners.add(fn); return () => void errorListeners.delete(fn); };
const report = (e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  errorListeners.forEach((fn) => fn(msg));
};

let me: ServerMe | null = null;
let es: EventSource | null = null;
let started = false;
export const serverMe = () => me;
let saveLoaded = false;
let saving = false;

/** Busca o estado no servidor e aplica no jogo. Devolve quem está logado. */
export async function loadState(): Promise<ServerMe> {
  const st = await api<ServerState>('/api/state');
  me = st.me;
  const patch: Record<string, unknown> = {
    session: st.me.isMaster ? { role: 'GAME_MASTER', characterId: null } : { role: 'PLAYER', characterId: st.me.characterId },
    characters: withSkillTree(st.characters as Character[], st.me.characterId, st.save), publicLevels: st.levels, quests: st.quests, ledger: st.ledger, checklists: st.checklists,
    pdiPlans: st.pdiPlans, pdiMilestones: st.pdiMilestones, monthGrants: st.monthGrants, customExams: st.exams,
    examAttempts: st.examAttempts,
    // Tabela do refino do Ferreiro (a do Mestre, ou a inicial do jogo)
    ...(st.refineTable ? { refineTable: st.refineTable, refineMeta: st.refineMeta } : {}),
    // Níveis da Masmorra (os do Mestre, ou os iniciais)
    ...(st.dungeonTable ? { dungeonTable: st.dungeonTable, dungeonMeta: st.dungeonMeta } : {}),
  };
  // O save recreativo só entra na primeira carga: depois, quem manda nele é o navegador (que grava de volta).
  if (!saveLoaded) {
    saving = true;
    for (const k of SAVE_KEYS) patch[k] = (st.save?.[k] as object | undefined) ?? (k === 'battles' ? [] : {});
    saveLoaded = true;
  }
  // Pontos de atributo da caça: vale o que o servidor contou (o save corta o que passar disso).
  const id = st.me.characterId;
  if (id && typeof st.attrTotal === 'number') {
    const all = (patch.progress ?? useGame.getState().progress) as Record<string, Progress>;
    const pr = all[id];
    if (pr && (pr.attrBonus ?? 0) !== st.attrTotal) patch.progress = { ...all, [id]: { ...pr, attrBonus: st.attrTotal } };
  }
  useGame.setState(patch as never);
  saving = false;
  if (started && !es && (st.me.characterId || st.me.isMaster)) void openStream();
  return st.me;
}

/**
 * Árvore de Skills (tecla V) do próprio herói. O servidor manda os heróis sempre com a árvore vazia; os ranks
 * aprendidos moram no save. Na primeira carga eles vêm do save; depois quem manda é o navegador (como no resto
 * do save), senão cada recarga do estado apagava o que acabou de ser aprendido. Nó de outra classe sai fora
 * (o Mestre pode ter trocado a classe).
 */
function withSkillTree(characters: Character[], myId: string | null, save: Record<string, unknown> | null): Character[] {
  if (!myId) return characters;
  const local = useGame.getState().characters.find((c) => c.id === myId)?.unlockedSkills;
  const saved = (save?.skillTree as Record<string, Record<string, number>> | undefined)?.[myId];
  const tree = saveLoaded ? local : saved;
  if (!tree) return characters;
  return characters.map((c) => {
    if (c.id !== myId) return c;
    const kept = Object.entries(tree).filter(([id]) => skillById(id)?.classId === c.classId);
    // Mesmo objeto quando nada mudou: assim recarregar o estado não dispara um save à toa.
    return { ...c, unlockedSkills: kept.length === Object.keys(tree).length ? tree : Object.fromEntries(kept) };
  });
}

const myTree = (s: unknown) => {
  const id = me?.characterId;
  return id ? (s as { characters?: Character[] }).characters?.find((c) => c.id === id)?.unlockedSkills : undefined;
};

let reloadTimer: ReturnType<typeof setTimeout> | null = null;
/** Recarrega o estado daqui a pouco (junta vários avisos seguidos numa carga só). */
export function scheduleReload(ms = 250) {
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => { reloadTimer = null; void loadState().catch(report); }, ms);
}

// ───────────── ações espelhadas no servidor ─────────────

type Mirror = (...args: never[]) => Promise<unknown> | null;
const cmd = (name: string) => (...args: unknown[]) => api(`/api/actions/${name}`, { body: { args } });
const ticketOf = (questId: string) => questId.replace(/^grti:/, '');

/** Ação do jogo → chamada ao servidor. null = não vai ao servidor (só local). */
const MIRRORS: Record<string, Mirror> = {
  startQuest: cmd('startQuest'), submitQuest: cmd('submitQuest'), cancelQuest: cmd('cancelQuest'),
  reviewQuest: cmd('reviewQuest'), createQuest: cmd('createQuest'),
  saveChecklist: cmd('saveChecklist'), validateChecklist: cmd('validateChecklist'), savePdi: cmd('savePdi'),
  updateCharacter: cmd('updateCharacter'), assignClass: cmd('assignClass'), addExam: cmd('addExam'),
  claimTicketXp: ((_c: string, questId: string) => api(`/api/tickets/${encodeURIComponent(ticketOf(questId))}/claim`, { body: {} })) as Mirror,
  claimMonth: ((_c: string, grantId: string) => api(`/api/months/${encodeURIComponent(grantId)}/claim`, { body: {} })) as Mirror,
  closeMonth: ((month: string, entries: unknown[]) => api(`/api/gm/months/${month}/close`, { body: { entries } })) as Mirror,
  addHuntPoints: ((c: string, points: number, progress: number, _d: string, attrPoints = 0, attrProgress = 0) =>
    api<{ awarded: number; attrTotal?: number }>('/api/hunt', { body: { points, progress, attrPoints, attrProgress: Math.min(1, Math.max(0, attrProgress)) } })
      .then((r) => {
        // T148: o servidor é quem conta. Se ele aceitou menos (limite por tempo), o jogo acerta na hora, em vez de
        // mostrar pontos que o save depois corta.
        useGame.setState((s) => {
          const pr = s.progress[c];
          if (!pr) return {};
          const skillPoints = Math.max(0, pr.skillPoints - Math.max(0, points - r.awarded));
          const attrBonus = typeof r.attrTotal === 'number' ? r.attrTotal : pr.attrBonus;
          return { progress: { ...s.progress, [c]: { ...pr, skillPoints, attrBonus } } };
        });
        return r;
      })) as Mirror,
  reviewExam: ((id: string, status: string, note?: string) => api(`/api/gm/attempts/${id}/review`, { body: { status, ...(note ? { note } : {}) } })) as Mirror,
  createCharacter: ((input: { employeeDisplayName: string; jobTitle: string; classId: string; avatarId: string; appearance?: object; weapon?: string; title?: string }) =>
    api<{ id: string }>('/api/characters', { body: { displayName: input.employeeDisplayName, jobTitle: input.jobTitle, classId: input.classId, avatarId: input.avatarId } })
      .then(({ id }) => (input.appearance || input.weapon || input.title
        ? api('/api/actions/updateCharacter', { body: { args: [id, { appearance: input.appearance, weapon: input.weapon, title: input.title }] } })
        : null))) as Mirror,
};

/** A ação deu certo no navegador? Só então vai ao servidor. */
const succeeded = (r: unknown) => r !== false && r !== null && r !== 0 && !(typeof r === 'object' && r !== null && 'ok' in r && (r as { ok: boolean }).ok === false);

function installMirrors() {
  const st = useGame.getState() as unknown as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const [name, send] of Object.entries(MIRRORS)) {
    const orig = st[name] as (...a: unknown[]) => unknown;
    patch[name] = (...args: unknown[]) => {
      const r = orig(...args);
      if (succeeded(r)) {
        const p = (send as (...a: unknown[]) => Promise<unknown> | null)(...args);
        p?.then(() => scheduleReload(), (e) => { report(e); scheduleReload(0); });
      }
      return r;
    };
  }
  // Sessão: no servidor, ninguém joga com o herói de outra pessoa nem vira Mestre sem ser admin no GRTI.
  const login = st.loginAsPlayer as (id: string) => void;
  // Recém-criado (ainda sem resposta do servidor): entra já; a próxima carga confirma o herói do servidor.
  patch.loginAsPlayer = (id: string) => { if (me?.characterId === id || (me && !me.characterId && !me.isMaster)) login(id); };
  const loginGm = st.loginAsGameMaster as () => void;
  patch.loginAsGameMaster = () => { if (me?.isMaster) loginGm(); };
  patch.resetDemo = () => {};
  // Tabela do refino: o Mestre grava no servidor, que avisa todo mundo (a próxima carga traz a tabela nova)
  const setRefine = st.setRefineTable as (t: unknown) => string | null;
  patch.setRefineTable = (t: unknown) => {
    const err = setRefine(t);
    if (err === null) void api('/api/gm/refine', { method: 'PUT', body: { table: t } }).then(() => scheduleReload(), (e) => { report(e); scheduleReload(0); });
    return err;
  };
  const setDungeon = st.setDungeonTable as (t: unknown) => string | null;
  patch.setDungeonTable = (t: unknown) => {
    const err = setDungeon(t);
    if (err === null) void api('/api/gm/dungeon', { method: 'PUT', body: { table: t } }).then(() => scheduleReload(), (e) => { report(e); scheduleReload(0); });
    return err;
  };
  useGame.setState(patch as never);
}

// ───────────── save recreativo ─────────────

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function watchSave() {
  useGame.subscribe((s, prev) => {
    if (saving || !saveLoaded || !me?.characterId) return;
    const sr = s as unknown as Record<string, unknown>;
    const pr = prev as unknown as Record<string, unknown>;
    const treeChanged = sr.characters !== pr.characters && JSON.stringify(myTree(s) ?? {}) !== JSON.stringify(myTree(prev) ?? {});
    if (!treeChanged && !SAVE_KEYS.some((k) => sr[k] !== pr[k])) return;
    // Pontos de atributo gastos (ou devolvidos) salvam na hora: é o que a pessoa mais sente se sumir.
    const attrs = (x: Record<string, unknown>) => JSON.stringify((x.progress as Record<string, Progress> | undefined)?.[me!.characterId!]?.allocated ?? {});
    const urgent = sr.progress !== pr.progress && attrs(sr) !== attrs(pr);
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void pushSave().catch(report), urgent ? 150 : 1500);
  });
  // Fechou, recarregou ou trocou de aba antes do save sair: manda já, num pedido que sobrevive ao fechamento da página.
  const leave = () => { if (saveTimer) { clearTimeout(saveTimer); void pushSave(true).catch(report); } };
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
}

/** Salva já o que estiver pendente (antes de recarregar por versão nova). */
export async function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  await pushSave().catch(report);
}

async function pushSave(keepalive = false) {
  saveTimer = null;
  if (isKicked()) return;                                              // outro computador assumiu o herói: este não salva por cima
  const id = me?.characterId;
  if (!id) return;
  const s = useGame.getState() as unknown as Record<string, unknown>;
  const mine = (m: unknown) => Object.fromEntries(Object.entries((m as Record<string, unknown>) ?? {}).filter(([k]) => k === id || k.startsWith(`${id}:`)));
  await api('/api/save', {
    method: 'PUT',
    keepalive,
    body: {
      wallets: mine(s.wallets), rewardDays: mine(s.rewardDays), armory: mine(s.armory), gear: mine(s.gear), progress: mine(s.progress),
      battles: ((s.battles as { characterId: string }[]) ?? []).filter((b) => b.characterId === id).slice(-200),
      skillTree: { [id]: myTree(s) ?? {} },
    },
  });
}

// ───────────── tempo real ─────────────

async function openStream() {
  if (!me?.characterId && !me?.isMaster) return;                       // sem herói ainda: liga depois de criar
  const token = await accessToken();
  if (!token) return;
  es?.close();
  es = new EventSource(`${API_BASE}/api/stream?token=${encodeURIComponent(token)}`);
  const reload = () => scheduleReload();
  es.addEventListener('changed', reload);
  es.addEventListener('ticket', reload);
  // Aviso de atualização também por aqui (T108): quem estiver sem a vila ao vivo não fica para trás.
  es.addEventListener('maintenance', (ev) => {
    const seconds = Number((JSON.parse((ev as MessageEvent).data || '{}') as { seconds?: number }).seconds ?? 0);
    useLive.setState({ maintenanceAt: Date.now() + seconds * 1000 });
    scheduleUpdate(seconds);
  });
  // Caiu (token venceu, servidor reiniciou): reabre com token novo e recarrega o que perdeu.
  es.onerror = () => {
    es?.close();
    es = null;
    setTimeout(() => { void openStream(); scheduleReload(0); }, 5000);
  };
}

/** Liga tudo depois do login: ações espelhadas, save e tempo real. */
export async function startServerSync(): Promise<ServerMe> {
  const who = await loadState();
  if (!started) {
    started = true;
    installMirrors();
    watchSave();
    void openStream();
  }
  return who;
}

/** Prova no modo servidor: a nota é calculada no servidor (o jogador não tem o gabarito). */
export async function submitExamOnServer(examId: string, answers: (number | string | null)[], telemetry: object) {
  try {
    const r = await api<{ passed: boolean; score: number }>(`/api/exams/${encodeURIComponent(examId)}/attempts`, { body: { answers, telemetry } });
    scheduleReload(0);
    return r;
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { passed: true, score: 1, pending: true };
    throw e;
  }
}
