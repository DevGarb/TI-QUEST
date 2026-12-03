import { useEffect, useState } from 'react';
import { SERVER_MODE } from '../server/config';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, BookOpen, CalendarCheck, Crown, Gamepad2, Gift, GraduationCap, Home, ListChecks, LogOut, Network, RotateCcw, Swords, Trophy, Users } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { useActiveCharacter, useCharacterProgress } from '../store/selectors';
import { Avatar, LevelBadge, classColor } from './ui';
import { CLASSES } from '../domain/classes';

type NavItem = { to: string; label: string; icon: typeof Home; end?: boolean; playerOnly?: boolean };

const NAV: NavItem[] = [
  { to: '/', label: 'Central GR', icon: Home, end: true },
  { to: '/characters', label: 'Personagens', icon: Users },
  { to: '/missions', label: 'Missões', icon: ListChecks },
  { to: '/pdi', label: 'Meu PDI', icon: GraduationCap, playerOnly: true },
  { to: '/skills', label: 'Árvore de Skills', icon: Network },
  { to: '/grimorio', label: 'Grimório', icon: BookOpen },
  { to: '/battle/pve', label: 'Batalha PvE', icon: Gamepad2 },
  { to: '/battle/pvp', label: 'Duelo PvP', icon: Swords },
  { to: '/rewards', label: 'Conquistas', icon: Gift },
  { to: '/leaderboard', label: 'Temporada', icon: Trophy },
];
const GM_NAV: NavItem[] = [
  { to: '/gm', label: 'Console GM', icon: Crown },
  { to: '/guilda', label: 'Console da Guilda', icon: CalendarCheck },
  { to: '/reports', label: 'Relatórios', icon: BarChart3 },
];

export default function Layout() {
  const session = useGame((s) => s.session);
  const logout = useGame((s) => s.logout);
  const resetDemo = useGame((s) => s.resetDemo);
  const navigate = useNavigate();
  const active = useActiveCharacter();
  const progress = useCharacterProgress(active?.id);
  const isGM = session.role === 'GAME_MASTER';
  const [resetArmed, setResetArmed] = useState(false);
  useEffect(() => {
    if (!resetArmed) return;
    const t = setTimeout(() => setResetArmed(false), 4000);
    return () => clearTimeout(t);
  }, [resetArmed]);

  // O GM cuida do PDI de todos pela aba PDI do Console.
  const items = isGM ? [...NAV.filter((i) => !i.playerOnly), ...GM_NAV] : NAV;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-panel/80 backdrop-blur md:flex">
        <div className="px-5 py-6">
          <p className="font-display text-xl font-extrabold tracking-wider text-white">
            TI <span className="text-neon-cyan">QUEST</span>
          </p>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Grupo Ramos · T&amp;I</p>
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Navegação principal">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  isActive ? 'bg-neon-cyan/10 text-neon-cyan shadow-glow-cyan' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line p-3">
          {!SERVER_MODE && <button
            className={`w-full text-xs ${resetArmed ? 'btn-amber' : 'btn-ghost'}`}
            onClick={() => {
              // Confirmação em dois cliques (confirm() nativo não funciona em todos os ambientes).
              if (!resetArmed) return setResetArmed(true);
              setResetArmed(false);
              resetDemo();
              navigate('/characters');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> {resetArmed ? 'Clique de novo para apagar' : 'Resetar demo'}
          </button>}
          <p className="px-1 text-center text-xs text-slate-600">{SERVER_MODE ? 'Conectado ao servidor da guilda' : 'MVP local · dados fictícios'}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-void/80 px-4 py-3 backdrop-blur md:px-8">
          <nav className="flex gap-1 overflow-x-auto md:hidden" aria-label="Navegação compacta">
            {items.slice(0, 5).map(({ to, icon: Icon, label, end }) => (
              <NavLink key={to} to={to} end={end} aria-label={label} className={({ isActive }) => `rounded p-2 ${isActive ? 'text-neon-cyan' : 'text-slate-400'}`}>
                <Icon className="h-5 w-5" />
              </NavLink>
            ))}
          </nav>
          <div className="hidden text-xs text-slate-500 md:block">GR Tech Universe · Temporada piloto</div>
          <div className="flex items-center gap-3">
            {isGM ? (
              <div className="flex items-center gap-2 rounded-lg border border-neon-amber/40 bg-neon-amber/10 px-3 py-1.5 text-sm text-neon-amber">
                <Crown className="h-4 w-4" /> Game Master
              </div>
            ) : active ? (
              <div className="flex items-center gap-3">
                <Avatar avatarId={active.avatarId} size={36} ring={CLASSES[active.classId].color} />
                <div className="hidden sm:block">
                  <p className={`text-sm font-semibold ${classColor.text[CLASSES[active.classId].color]}`}>{active.employeeDisplayName}</p>
                  <div className="w-36"><div className="h-1 rounded bg-black/40"><div className="h-full rounded bg-neon-cyan" style={{ width: `${progress.ratio * 100}%` }} /></div></div>
                </div>
                <LevelBadge level={progress.level} />
              </div>
            ) : (
              <span className="text-sm text-slate-500">Nenhum jogador selecionado</span>
            )}
            {(isGM || active) && (
              <button
                className="btn-ghost px-2 py-1.5"
                aria-label="Trocar de perfil"
                title="Trocar de perfil"
                onClick={() => {
                  // Navega antes de sair: numa página só do Mestre, sair primeiro faria a guarda mandar para o início.
                  navigate('/characters', { replace: true });
                  logout();
                }}
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
