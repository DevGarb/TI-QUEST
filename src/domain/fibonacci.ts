/**
 * Custo crescente em Fibonacci (T98): 1, 2, 3, 5, 8, 13, 21, 34, 55, 89… Cada passo custa a soma dos dois anteriores.
 * Vale para subir habilidade (do nível 1 ao 2 custa 1, do 2 ao 3 custa 2…) e para pôr ponto num atributo
 * (o 1º ponto de um atributo custa 1, o 2º custa 2, o 3º custa 3, o 4º custa 5…).
 */
export function fibCost(step: number): number {
  if (step < 1) return 0;
  let a = 1, b = 2;
  for (let i = 1; i < step; i++) [a, b] = [b, a + b];
  return a;
}

/** Custo total dos passos `from+1..to`. */
export function fibTotal(from: number, to: number): number {
  let n = 0;
  for (let s = from + 1; s <= to; s++) n += fibCost(s);
  return n;
}
