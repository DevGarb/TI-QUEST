const PIXEL = ['"Jersey 15"', 'system-ui', 'sans-serif'];

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#060912',
        panel: '#0c1322',
        'panel-2': '#111a2e',
        line: '#1e2a44',
        ink: '#3a2716',
        parchment: '#efe1bf',
        leather: '#4a1d10',
        gilt: '#c9a24a',
        neon: { cyan: '#22d3ee', purple: '#a855f7', amber: '#f59e0b', green: '#34d399', red: '#f43f5e' },
      },
      // Padrão único de fonte (T71): Jersey 15 (src/index.css), pixel art com números e acentos bem legíveis.
      // Os nomes antigos continuam valendo e apontam todos para ela.
      fontFamily: {
        sans: PIXEL,
        display: PIXEL,
        tome: PIXEL,
        gothic: PIXEL,
        fell: PIXEL,
        signature: PIXEL,
        mono: PIXEL,
      },
      boxShadow: {
        'glow-cyan': '0 0 0 1px rgba(34,211,238,.35), 0 0 18px rgba(34,211,238,.18)',
        'glow-purple': '0 0 0 1px rgba(168,85,247,.4), 0 0 18px rgba(168,85,247,.2)',
        'glow-amber': '0 0 0 1px rgba(245,158,11,.45), 0 0 18px rgba(245,158,11,.2)',
      },
    },
  },
  plugins: [],
};
