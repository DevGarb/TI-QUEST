import { Link, Navigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Circle, GraduationCap, LoaderCircle, ScrollText } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { useActiveCharacter } from '../store/selectors';
import type { Quest } from '../domain/types';
import { Panel, QuestStatusChip } from '../components/ui';
import { PickHero } from '../components/PickHero';
import { PDI_STATUS_LABEL, milestonesOf, pdiPlanOf, pdiProgress, questsOfStep, stepWhen, type PdiStatus } from '../domain/pdi';

/** Missões ligadas ao passo: o clique abre a missão na tela de Missões. */
function StepMissions({ quests }: { quests: Quest[] }) {
  if (quests.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1" aria-label="Missões deste passo">
      {quests.map((q) => (
        <li key={q.id}>
          <Link
            to={`/missions?missao=${q.id}`}
            className="group flex items-center gap-2 rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-neon-cyan/50 hover:text-white"
          >
            <ScrollText aria-hidden className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-neon-cyan" />
            <span className="min-w-0 flex-1 truncate">{q.title}</span>
            <span className="shrink-0 whitespace-nowrap"><QuestStatusChip status={q.status} /></span>
            <ChevronRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-slate-600 group-hover:text-neon-cyan" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const ICON: Record<PdiStatus, { icon: typeof Circle; cls: string }> = {
  CONCLUIDO: { icon: CheckCircle2, cls: 'text-neon-green' },
  EM_ANDAMENTO: { icon: LoaderCircle, cls: 'text-neon-amber' },
  PENDENTE: { icon: Circle, cls: 'text-slate-600' },
};

/** Aba do jogador: a meta e os passos do PDI, só para acompanhar. Quem edita é o Game Master. */
export default function PdiPage() {
  const session = useGame((s) => s.session);
  const character = useActiveCharacter();
  const allSteps = useGame((s) => s.pdiMilestones);
  const plans = useGame((s) => s.pdiPlans);
  const quests = useGame((s) => s.quests);

  if (session.role === 'GAME_MASTER') return <Navigate to="/gm?aba=pdi" replace />;
  if (!character) return <PickHero what="o seu PDI" />;

  const plan = pdiPlanOf(plans, character.id);
  const steps = milestonesOf(allSteps, character.id);
  const { done, total } = pdiProgress(steps);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <GraduationCap className="h-7 w-7 text-neon-cyan" />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Meu PDI</h1>
          <p className="text-sm text-slate-400">Definido com o Game Master. Visível só para você e o GM.</p>
        </div>
      </div>

      {!plan && total === 0 ? (
        <Panel>
          <p className="text-sm text-slate-400">Seu PDI ainda não foi cadastrado. Ele aparece aqui depois da conversa com o Game Master.</p>
        </Panel>
      ) : (
        <Panel>
          <p className="text-xs uppercase tracking-wide text-slate-500">Minha meta</p>
          <p className="mt-1 text-xl font-semibold leading-snug text-white">{plan?.goal || 'O Game Master ainda não escreveu sua meta.'}</p>

          {total > 0 && (
            <>
              <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
                <span>Progresso</span>
                <span><span className="font-semibold text-white">{done}</span> de {total} passos feitos</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-black/40" role="progressbar" aria-label="Progresso do PDI" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
                <div className="h-full rounded-full bg-neon-green transition-all" style={{ width: `${(done / total) * 100}%` }} />
              </div>

              <ol className="mt-5 divide-y divide-line" aria-label="Passos do PDI">
                {steps.map((m) => {
                  const { icon: Icon, cls } = ICON[m.status];
                  return (
                    <li key={m.id} className="flex items-start gap-3 py-3" aria-label={`${stepWhen(m)}: ${PDI_STATUS_LABEL[m.status]}`}>
                      <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${cls}`} />
                      <span className="w-20 shrink-0 text-sm text-slate-500">{stepWhen(m)}</span>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm ${m.status === 'PENDENTE' ? 'text-slate-400' : 'text-slate-100'} ${m.status === 'EM_ANDAMENTO' ? 'font-semibold' : ''}`}>{m.goal}</p>
                        <StepMissions quests={questsOfStep(quests, m.id, character.id)} />
                      </div>
                      <span className={`shrink-0 text-xs ${cls}`}>{PDI_STATUS_LABEL[m.status]}</span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
