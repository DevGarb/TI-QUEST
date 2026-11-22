import { Construction } from 'lucide-react';
import { Panel } from '../components/ui';

export default function ComingSoon({ title, phase, description }: { title: string; phase: string; description: string }) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold text-white">{title}</h1>
      <Panel>
        <div className="flex items-start gap-4">
          <Construction className="h-8 w-8 shrink-0 text-neon-amber" />
          <div>
            <p className="chip border-neon-amber/50 text-neon-amber">Não implementado · {phase}</p>
            <p className="mt-3 text-sm text-slate-300">{description}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
