import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import { SERVER_MODE } from './server/config';
import { ServerGate } from './components/ServerGate';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.VITE_ROUTER === 'memory' ? (
      // Build de visualização (página hospedada sem servidor): rotas em memória.
      <MemoryRouter initialEntries={['/characters']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    ) : (
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {SERVER_MODE ? <ServerGate><App /></ServerGate> : <App />}
      </BrowserRouter>
    )}
  </StrictMode>,
);
