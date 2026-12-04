import { describe, expect, it } from 'vitest';
import { grtiLoginEmail } from './auth';

describe('login com o usuário do GRTI', () => {
  it('usuário vira o e-mail interno do GRTI (igual ao GRTI)', () => {
    expect(grtiLoginEmail('GABRIEL.PORTO ')).toBe('gabriel.porto@grti.local');
  });
  it('e-mail completo passa como está', () => {
    expect(grtiLoginEmail('Fulano@Ramos.com')).toBe('fulano@ramos.com');
  });
});
