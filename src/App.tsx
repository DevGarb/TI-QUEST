import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Characters from './pages/Characters';
import CharacterProfile from './pages/CharacterProfile';
import ComingSoon from './pages/ComingSoon';
import Grimoire from './pages/Grimoire';
import World from './pages/World';
import CharacterCreator from './pages/CharacterCreator';
import { useGame } from './store/gameStore';

function GmOnly({ children }: { children: JSX.Element }) {
  // Guarda apenas de UI. localStorage não é autorização real (seção 14.5).
  const isGM = useGame((s) => s.session.role === 'GAME_MASTER');
  return isGM ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="mundo" element={<World />} />
      <Route path="criar" element={<CharacterCreator />} />
      <Route path="criar/:id" element={<CharacterCreator />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="characters" element={<Characters />} />
        <Route path="character/:id" element={<CharacterProfile />} />
        <Route path="missions" element={<ComingSoon title="Missões" phase="Fase 2" description="Agenda semanal, filtros, registro de evidência e envio para validação do GM." />} />
        <Route path="skills" element={<ComingSoon title="Árvore de Skills" phase="Fase 4" description="Nós interativos com pré-requisitos, custo em pontos e efeitos de combate." />} />
        <Route path="skills/:id" element={<ComingSoon title="Árvore de Skills" phase="Fase 4" description="Nós interativos com pré-requisitos, custo em pontos e efeitos de combate." />} />
        <Route path="grimorio" element={<Grimoire />} />
        <Route path="battle/pve" element={<ComingSoon title="Batalha PvE" phase="Fase 3" description="Combate tático por turnos contra mobs de chamados. A vitória não concede XP operacional — só a validação da missão." />} />
        <Route path="battle/pvp" element={<ComingSoon title="Duelo PvP 1x1" phase="Fase 5" description="Duelo local no mesmo navegador com atributos normalizados. Placar recreativo separado do XP profissional." />} />
        <Route path="rewards" element={<ComingSoon title="Conquistas" phase="P1" description="Títulos, badges e cosméticos. Sem recompensas reais (D06)." />} />
        <Route path="leaderboard" element={<ComingSoon title="Temporada" phase="P1" description="Placar recreativo com configurações de privacidade (D12)." />} />
        <Route path="gm" element={<GmOnly><ComingSoon title="Console do Game Master" phase="Fases 2 e 6" description="CRUD de missões, checklist semanal de 100 pts, validação com justificativa e auditoria do ledger." /></GmOnly>} />
        <Route path="reports" element={<GmOnly><ComingSoon title="Relatórios" phase="Fase 6" description="Tendência, andamento de PDI, qualidade e participação recreativa — separados." /></GmOnly>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
