import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { signIn, signOut, signedEmail, accessToken } from '../server/auth';
import VersionTag from './VersionTag';
import { configureUpdate, startVersionWatch, useUpdate } from '../server/update';
import { onSyncError, startServerSync } from '../server/sync';
import { startLive, stopLive, useLive } from '../server/live';
import { flushSave } from '../server/sync';
import { takeInterrupted, type InterruptedSummary } from '../server/interrupted';
import { lootInfo, type ItemId } from '../domain/items';
import { useGame } from '../store/gameStore';

type Phase = 'checking' | 'login' | 'loading' | 'ready' | 'offline';

/**
 * Modo servidor (T91): entrada com a conta do GRTI e carga do estado antes de abrir o jogo.
 * Quem ainda não tem herói vai direto para a criação.
 */
export function ServerGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [error, setError] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const navigate = useNavigate();

  const boot = async () => {
    // Atualização (T108): salvar, sair da conta e desligar a vila quando o servidor for atualizado; conferir a versão.
    configureUpdate({ save: flushSave, signOut, stopLive });
    startVersionWatch();
    setPhase('loading');
    try {
      const me = await startServerSync();
      // Vila ao vivo: liga quando já existe herói (ou para o Mestre); senão, assim que o herói for criado.
      if (me.characterId || me.isMaster) startLive();
      setPhase('ready');
      if (!me.isMaster && !me.characterId) navigate('/criar', { replace: true });
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) { await signOut(); setPhase('login'); return; }
      setError(e instanceof Error ? e.message : 'Servidor indisponível.');
      setPhase('offline');
    }
  };

  useEffect(() => {
    void accessToken().then((t) => (t ? boot() : setPhase('login')));
    const off = onSyncError((m) => { setWarn(m); window.setTimeout(() => setWarn(null), 5000); });
    // Sair (Trocar de perfil / Trocar herói): no servidor é sair da conta do GRTI.
    const unsub = useGame.subscribe((s, prev) => {
      if (s.session.characterId && !prev.session.characterId) startLive();
      if (prev.session.characterId && !s.session.characterId && s.session.role === 'PLAYER' && prev.session.role === 'PLAYER') void signOut().then(() => window.location.assign('/'));
      if (prev.session.role === 'GAME_MASTER' && s.session.role === 'PLAYER' && !s.session.characterId) void signOut().then(() => window.location.assign('/'));
    });
    return () => { off(); unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'ready') {
    return (
      <>
        {children}
        <LiveNotices />
        <InterruptedSummaryModal />
        {warn && (
          <div role="alert" className="fixed inset-x-0 top-2 z-[60] mx-auto w-fit max-w-[92vw] rounded border border-[#ff9f6b]/70 bg-black/85 px-4 py-2 text-sm text-[#ffcfb0]">
            Não deu para salvar no servidor: {warn}. O jogo recarregou a versão do servidor.
          </div>
        )}
      </>
    );
  }
  if (phase === 'login') return <LoginScreen onDone={() => void boot()} />;
  return (
    <Center>
      {phase === 'offline' ? (
        <>
          <p className="font-tome text-xl text-gilt">Servidor indisponível</p>
          <p className="mt-2 text-sm text-parchment/80">{error}</p>
          <button className="px-btn mt-4 px-4 py-1.5" onClick={() => void boot()}>Tentar de novo</button>
        </>
      ) : (
        <p className="font-tome text-xl text-gilt" aria-live="polite">Abrindo os portões da guilda…</p>
      )}
    </Center>
  );
}

function Center({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#120c08] p-4 font-fell text-parchment">
      <div className="hud-frame w-full max-w-sm px-6 py-6 text-center">{children}</div>
    </div>
  );
}

function LoginScreen({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState((signedEmail() ?? '').replace(/@grti\.local$/, ''));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      setPassword('');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Center>
      <h1 className="px-title font-tome text-2xl text-gilt">TI QUEST</h1>
      <p className="mt-2 text-sm text-parchment/80">Entre com o mesmo usuário e senha do GRTI.</p>
      <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-3 text-left">
        <label className="block text-sm">
          Usuário do GRTI
          <input type="text" required autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="ex.: gabriel.porto" value={email} onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-gilt/40 bg-black/40 px-3 py-2 text-parchment outline-none focus:border-gilt" />
        </label>
        <label className="block text-sm">
          Senha
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-gilt/40 bg-black/40 px-3 py-2 text-parchment outline-none focus:border-gilt" />
        </label>
        {error && <p role="alert" className="text-sm text-[#ff9f6b]">{error}</p>}
        <button type="submit" disabled={busy} className="px-btn w-full px-4 py-2 disabled:opacity-60">{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <VersionTag className="mt-3 block text-center" />
      <p className="mt-3 text-xs text-parchment/60">A senha vai direto para o GRTI; o TI QUEST nunca a recebe.</p>
    </Center>
  );
}

/** Avisos da vila ao vivo (T92): atualização chegando, versão nova recarregando, jogo aberto em outra aba. */
function LiveNotices() {
  const at = useLive((s) => s.maintenanceAt);
  const reloading = useLive((s) => s.reloading);
  const elsewhere = useLive((s) => s.elsewhere);
  const updating = useUpdate((s) => s.phase);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!at) return;
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, [at]);
  const now = Date.now();

  let text: string | null = null;
  if (reloading) text = 'Versão nova do TI QUEST no ar! Recarregando…';
  else if (elsewhere) text = 'outro';
  else if (at) {
    const left = Math.max(0, Math.ceil((at - now) / 1000));
    text = left > 0
      ? `Atualização do TI QUEST em ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}. Termine a luta: o jogo salva e volta sozinho.`
      : 'Atualizando o TI QUEST… o jogo volta sozinho em instantes.';
  }
  // Atualização (T108): tela cheia para todo mundo, na vila, na masmorra ou na raid. Progresso salvo; login de novo.
  if (updating !== 'idle') {
    return (
      <div role="alertdialog" aria-modal="true" aria-live="assertive" className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-4">
        <div className="hud-frame max-w-md px-6 py-5 text-center">
          <p className="px-title font-tome text-xl text-gilt">Atualizando o TI QUEST</p>
          <p className="mt-2 text-sm text-parchment/85">
            {updating === 'saving' ? 'Salvando o seu progresso…' : 'Seu progresso está salvo. Assim que a versão nova responder, a tela de entrada abre e você faz login de novo.'}
          </p>
        </div>
      </div>
    );
  }
  if (!text) return null;
  // Mesmo login em outro computador ou aba (T106): este para de jogar e de salvar, para não atropelar o outro.
  if (elsewhere && !reloading) {
    return (
      <div role="alertdialog" aria-modal="true" aria-labelledby="outro-pc" className="fixed inset-0 z-[80] grid place-items-center bg-black/85 p-4">
        <div className="hud-frame max-w-md px-6 py-5 text-center">
          <p id="outro-pc" className="px-title font-tome text-xl text-gilt">Seu herói foi aberto em outro lugar</p>
          <p className="mt-2 text-sm text-parchment/85">O mesmo login entrou em outro computador ou aba. Um herói joga em um lugar só: aqui o jogo parou e não salva mais, para não apagar o que você fez lá.</p>
          <button type="button" autoFocus onClick={() => window.location.reload()} className="px-btn mt-4 px-4 py-1.5 text-sm">Jogar neste computador</button>
          <p className="mt-2 text-xs text-parchment/60">Jogar aqui fecha o jogo no outro lugar.</p>
        </div>
      </div>
    );
  }
  // Contagem no fim (ou versão nova chegando): tela cheia, ninguém começa nada novo; o progresso já está salvo.
  if (reloading || (at && at - now <= 0)) {
    return (
      <div role="status" aria-live="polite" className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-4">
        <div className="hud-frame max-w-md px-6 py-5 text-center">
          <p className="px-title font-tome text-xl text-gilt">{reloading ? 'Versão nova no ar!' : 'Atualizando o TI QUEST'}</p>
          <p className="mt-2 text-sm text-parchment/85">Seu progresso está salvo. O jogo volta sozinho em instantes, na vila.</p>
        </div>
      </div>
    );
  }
  return (
    <div role="status" aria-live="polite" className="hud-frame fixed inset-x-0 top-2 z-[70] mx-auto w-fit max-w-[92vw] px-4 py-2 text-center font-tome text-sm text-gilt">
      {text}
    </div>
  );
}

const WHERE_TEXT: Record<InterruptedSummary['where'], string> = {
  'caça': 'na caça', 'Campo dos Chamados': 'no Campo dos Chamados', raid: 'numa raid', 'Torre do Arauto': 'na Torre do Arauto',
};

/** Voltou depois de uma atualização que interrompeu a luta: mostra o que foi garantido (T96). */
function InterruptedSummaryModal() {
  const [sum, setSum] = useState<InterruptedSummary | null>(null);
  const maintenanceAt = useLive((s) => s.maintenanceAt);
  // Na volta: depois de recarregar (versão nova) ou quando a atualização termina sem precisar recarregar.
  useEffect(() => { if (!maintenanceAt) setSum((cur) => cur ?? takeInterrupted()); }, [maintenanceAt]);
  if (!sum) return null;
  const items = Object.entries(sum.items).filter(([, n]) => n > 0);
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-black/60 p-4" role="dialog" aria-label="Progresso garantido">
      <div className="hud-frame w-full max-w-md px-6 py-5">
        <p className="px-title font-tome text-xl text-gilt">Progresso garantido</p>
        <p className="mt-2 text-sm text-parchment/85">
          O TI QUEST foi atualizado enquanto você estava {WHERE_TEXT[sum.where]}. A luta foi encerrada e tudo o que você conquistou ficou salvo:
        </p>
        <ul className="mt-3 space-y-1 text-sm">
          {sum.xp > 0 && <li className="text-[#8affc1]">+{sum.xp} XP de chamados</li>}
          {sum.skillPoints > 0 && <li className="text-gilt">+{sum.skillPoints} ponto(s) de habilidade</li>}
          {sum.gold > 0 && <li className="text-[#ffd36b]">+{sum.gold} moedas</li>}
          {items.map(([id, n]) => <li key={id}>+{n} {lootInfo(id as ItemId).name}</li>)}
          {sum.kills > 0 && <li className="text-parchment/70">{sum.kills} monstro(s) derrotado(s)</li>}
          {!sum.xp && !sum.skillPoints && !sum.gold && items.length === 0 && <li className="text-parchment/70">Nada de novo nessa luta, mas nada foi perdido.</li>}
        </ul>
        <div className="mt-4 flex justify-end">
          <button onClick={() => setSum(null)} className="px-btn px-4 py-1.5 text-sm">Continuar</button>
        </div>
      </div>
    </div>
  );
}
