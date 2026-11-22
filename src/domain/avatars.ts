// Avatares originais predefinidos (D19 — valor provisório). Sem upload de foto real.
export type AvatarDef = {
  id: string;
  label: string;
  glyph: 'terminal' | 'wrench' | 'server' | 'bot' | 'network' | 'database' | 'cpu' | 'shield';
  from: string;
  to: string;
};

export const AVATARS: AvatarDef[] = [
  { id: 'av_terminal', label: 'Operador de Terminal', glyph: 'terminal', from: '#22d3ee', to: '#0e7490' },
  { id: 'av_wrench', label: 'Mecânico de Hardware', glyph: 'wrench', from: '#38bdf8', to: '#1e3a8a' },
  { id: 'av_server', label: 'Sentinela do Rack', glyph: 'server', from: '#34d399', to: '#065f46' },
  { id: 'av_bot', label: 'Invocador de Agentes', glyph: 'bot', from: '#c084fc', to: '#6b21a8' },
  { id: 'av_network', label: 'Tecelão de Redes', glyph: 'network', from: '#2dd4bf', to: '#134e4a' },
  { id: 'av_database', label: 'Guardião dos Dados', glyph: 'database', from: '#818cf8', to: '#312e81' },
  { id: 'av_cpu', label: 'Arquiteto de Silício', glyph: 'cpu', from: '#fbbf24', to: '#92400e' },
  { id: 'av_shield', label: 'Escudo de Firewall', glyph: 'shield', from: '#fb7185', to: '#9f1239' },
];

export const AVATAR_BY_ID: Record<string, AvatarDef> = Object.fromEntries(AVATARS.map((a) => [a.id, a]));
