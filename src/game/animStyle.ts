/**
 * Identidade de movimento: o que faz cada ARMA e cada CLASSE se mexerem de um jeito só seu.
 *
 * O LPC só nos dá os quadros. A identidade vem daqui, e de três coisas que não mexem no pixel:
 *  1. o RITMO (quanto tempo o golpe leva no preparo e quanto leva no acompanhamento);
 *  2. o PESO (quanto o corpo recua, ergue, avança e desliza para o lado durante o golpe);
 *  3. o FÔLEGO (o ritmo e a profundidade da respiração de quem está parado).
 *
 * Nada aqui gira o corpo: rodar um sprite de pixel art borra o pixel. Só deslocamento, sempre em
 * fração do tamanho do herói, para valer em qualquer zoom.
 *
 * O instante do CONTATO não muda: `easePhase` deforma o tempo dentro do preparo e dentro do
 * acompanhamento separadamente, então o quadro de contato continua caindo exatamente em `wf` — o
 * mesmo instante em que domain/arena.ts aplica o dano ou solta o projétil.
 */
import type { ClassId, WeaponId } from '../domain/types';
import type { MonsterArchetypeId } from '../domain/monsters';
import type { AttackMotion } from './weaponMotion';

export type WeaponStyle = {
  /** Curva do preparo. >1 começa devagar e acelera no golpe; <1 já sai rápido. */
  windup: number;
  /** Curva do acompanhamento. <1 volta num estalo; >1 segura a pose e recolhe devagar. */
  follow: number;
  /** Avanço do corpo depois do contato, em fração do tamanho. Negativo = coice (besta, arco). */
  lunge: number;
  /** Recuo do corpo durante o preparo (armar o golpe). */
  coil: number;
  /** Quanto o corpo sobe no preparo (erguer o martelo, levitar o cajado). */
  rise: number;
  /** Deslize lateral no preparo: o corpo abre para o lado antes do golpe largo. */
  side: number;
  /** Casas andadas por quadro do ciclo de caminhada: arma pesada arrasta o passo. */
  stride: number;
};

/**
 * Cada arma ganha um ritmo e um peso próprios. Os números são frações do tamanho do herói
 * (128 px na escala padrão), então 0.09 é cerca de 11 px de avanço.
 */
export const WEAPON_STYLE: Record<WeaponId, WeaponStyle> = {
  // Espada: corte curto e seco. Sai rápido, encosta e volta à guarda segurando um instante.
  espada_escudo: { windup: 0.8, follow: 1.25, lunge: 0.07, coil: 0.02, rise: 0, side: 0.015, stride: 0.3 },
  // Maça: ergue por cima, abre o corpo para o lado e deixa o peso cair.
  maca_escudo: { windup: 1.5, follow: 0.8, lunge: 0.055, coil: 0.035, rise: 0.05, side: 0.03, stride: 0.32 },
  // Martelo: a arma mais pesada do jogo. Levanta devagar, desaba de uma vez e o corpo vai junto.
  martelo: { windup: 2.1, follow: 0.6, lunge: 0.09, coil: 0.05, rise: 0.1, side: 0.035, stride: 0.38 },
  // Lança: recolhe o braço, dispara a estocada para longe e puxa de volta devagar (a guarda demora).
  lanca: { windup: 1.35, follow: 1.45, lunge: 0.14, coil: 0.055, rise: 0, side: 0, stride: 0.3 },
  // Besta: já vem armada. Não tem preparo, tem coice: o corpo é empurrado para trás no disparo.
  besta: { windup: 0.5, follow: 1, lunge: -0.05, coil: 0, rise: 0.01, side: 0, stride: 0.28 },
  // Arco: puxa a corda num ritmo constante, solta num estalo e o ombro recua.
  arco_longo: { windup: 1.75, follow: 0.5, lunge: -0.035, coil: 0.02, rise: 0, side: 0.01, stride: 0.26 },
  // Cajado: aponta, a magia sai da gema e ele volta. O cajado flutua um pouco enquanto conjura.
  cajado: { windup: 1.2, follow: 1.2, lunge: 0.04, coil: 0.015, rise: 0.035, side: 0, stride: 0.3 },
  // Cajado nodoso: nada de estalo. A madeira viva balança para o lado e a pose dura até as folhas caírem.
  cajado_nodoso: { windup: 0.95, follow: 1.7, lunge: 0.03, coil: 0.01, rise: 0.02, side: 0.035, stride: 0.31 },
  // Frascos: giro curto de ombro, o frasco voa e quem jogou fica olhando o arremesso.
  frascos: { windup: 0.7, follow: 1.55, lunge: 0.05, coil: 0.03, rise: 0.045, side: 0.025, stride: 0.27 },
  // Livro: o corpo quase não se mexe; quem trabalha é a mão que dispara. Passo leve de quem carrega papel.
  livro: { windup: 1.1, follow: 1.3, lunge: 0.02, coil: 0.008, rise: 0.015, side: 0, stride: 0.29 },
};

export type ClassStyle = {
  /** Gesto de conjurar poder (quadros de `spellcast`). */
  cast: AttackMotion;
  /** Curva do gesto de conjurar. */
  castWindup: number;
  castFollow: number;
  /** Quanto o corpo sobe no auge do gesto, em fração do tamanho. */
  castRise: number;
  /** Ritmo da respiração parado: >1 ofega, <1 respira fundo e devagar. */
  breathRate: number;
  /** Profundidade da respiração, em pixels do quadro LPC (1 ou 2). */
  breathDepth: number;
  /** Deslocamento de fase: dois heróis lado a lado nunca respiram no mesmo compasso. */
  breathPhase: number;
};

const cast = (seq: number[], contact: number): AttackMotion => ({ anim: 'spellcast', seq, contact });

/**
 * Cada classe conjura, respira e espera de um jeito só seu. O gesto sai dos 7 quadros de `spellcast`
 * do LPC: o que muda é quais quadros entram, onde cai o contato e com que ritmo.
 */
export const CLASS_STYLE: Record<ClassId, ClassStyle> = {
  // Arquimago: o gesto completo, do começo ao fim. É o traçado padrão de quem estuda o feitiço inteiro.
  arquimago: { cast: cast([0, 1, 2, 3, 4, 5, 6], 4), castWindup: 1.15, castFollow: 1.2, castRise: 0.035, breathRate: 1, breathDepth: 1, breathPhase: 0 },
  // Guardião: nada de floreio. Firma os pés, ergue a barreira e trava na pose.
  guardiao_firewall: { cast: cast([0, 2, 4, 5, 6, 6], 3), castWindup: 0.7, castFollow: 1.8, castRise: 0.015, breathRate: 0.8, breathDepth: 2, breathPhase: 1.1 },
  // Caçador: rápido e nervoso, como quem já viu o defeito e vai em cima.
  cacador_bugs: { cast: cast([0, 1, 3, 5, 6], 3), castWindup: 0.55, castFollow: 0.85, castRise: 0.04, breathRate: 1.45, breathDepth: 1, breathPhase: 2.3 },
  // Ferreiro: gesto curto e pesado, de braço acostumado a bigorna.
  ferreiro_codigo: { cast: cast([0, 1, 2, 4, 6, 6], 3), castWindup: 1.6, castFollow: 0.7, castRise: 0.02, breathRate: 0.75, breathDepth: 2, breathPhase: 0.6 },
  // Druida: balanço contínuo, sem começo nem fim marcados. A mão sobe como galho no vento.
  druida_redes: { cast: cast([0, 1, 2, 3, 4, 5, 6, 6], 5), castWindup: 1, castFollow: 1.9, castRise: 0.05, breathRate: 0.65, breathDepth: 1, breathPhase: 3.4 },
  // Paladino: segura a bênção no auge antes de soltar, para todo mundo ver.
  paladino_suporte: { cast: cast([0, 1, 2, 3, 4, 4, 5, 6], 4), castWindup: 1.3, castFollow: 1.5, castRise: 0.045, breathRate: 0.85, breathDepth: 2, breathPhase: 4.2 },
  // Alquimista: mistura e solta. Pulo de quadro no meio, como quem já sabe a receita de cor.
  alquimista_dados: { cast: cast([0, 2, 3, 4, 5, 6], 3), castWindup: 0.8, castFollow: 1.1, castRise: 0.03, breathRate: 1.15, breathDepth: 1, breathPhase: 1.7 },
  // Arqueiro: gesto leve e alto, de quem mira longe.
  arqueiro_nuvem: { cast: cast([0, 1, 2, 4, 5, 6], 3), castWindup: 1.4, castFollow: 0.75, castRise: 0.055, breathRate: 1.05, breathDepth: 1, breathPhase: 5.1 },
  // Oráculo: para no meio do gesto, como se escutasse a resposta antes de terminar a pergunta.
  oraculo_ia: { cast: cast([0, 1, 2, 3, 3, 4, 5, 6], 4), castWindup: 1.05, castFollow: 1.35, castRise: 0.04, breathRate: 0.9, breathDepth: 1, breathPhase: 2.8 },
  // Cavaleiro: armadura pesada. Sobe com esforço e desce de uma vez.
  cavaleiro_hardware: { cast: cast([0, 1, 2, 3, 5, 6, 6], 4), castWindup: 1.75, castFollow: 0.65, castRise: 0.015, breathRate: 0.7, breathDepth: 2, breathPhase: 3.9 },
};

/**
 * Deforma o tempo do golpe sem mexer no instante do contato.
 *
 * O preparo (0..wf) e o acompanhamento (wf..1) ganham cada um sua curva. Como as duas são potências
 * que valem 0 na ponta de baixo e 1 na de cima, `easePhase(wf) === wf` sempre: o quadro de contato
 * continua caindo no mesmo instante em que o motor aplica o dano.
 *
 * @param p progresso real da animação (0..1)
 * @param wf fração em que a arma encosta
 */
export function easePhase(p: number, wf: number, windup: number, follow: number): number {
  const q = Math.max(0, Math.min(1, p));
  const w = Math.max(0.001, Math.min(0.999, wf));
  if (q < w) return w * Math.pow(q / w, windup);
  return w + (1 - w) * Math.pow((q - w) / (1 - w), follow);
}

/** Deslocamento do corpo durante o golpe, em fração do tamanho do herói. */
export type BodyOffset = {
  /** Na direção da mira: positivo avança, negativo recua (coice). */
  fwd: number;
  /** Para cima (o corpo se ergue no preparo). */
  rise: number;
  /** Perpendicular à mira: o corpo abre para o lado antes do golpe largo. */
  side: number;
};

/**
 * Peso do golpe: recua e ergue no preparo, avança no contato e volta ao lugar.
 *
 * @param p progresso real da animação (0..1)
 * @param wf fração em que a arma encosta
 */
export function bodyOffset(st: WeaponStyle, p: number, wf: number): BodyOffset {
  const q = Math.max(0, Math.min(1, p));
  const w = Math.max(0.001, Math.min(0.999, wf));
  // Armar: cresce até o contato e se desfaz logo depois.
  const coil = q < w ? Math.pow(q / w, 2) : Math.max(0, 1 - (q - w) / (1 - w) / 0.45);
  // Golpear: nasce no contato e volta devagar.
  const strike = q < w ? 0 : Math.max(0, 1 - (q - w) / (1 - w) / 0.55);
  return {
    fwd: st.lunge * strike - st.coil * coil,
    rise: st.rise * coil,
    side: st.side * coil,
  };
}

/**
 * Fôlego de quem está parado, em pixels do quadro LPC de 64. Em degraus (não é uma onda suave):
 * pixel art respira em pixel inteiro, como o idle de 2 quadros do LPC.
 */
export function breathAt(now: number, st: Pick<ClassStyle, 'breathRate' | 'breathDepth' | 'breathPhase'>, phase = 0): number {
  const a = Math.sin((now / 520) * st.breathRate + st.breathPhase + phase);
  if (st.breathDepth >= 2) return a > 0.6 ? 2 : a > 0 ? 1 : 0;
  return a > 0.35 ? 1 : 0;
}

/**
 * Piscada de quem levou dano: rápida no susto e desacelerando até a invulnerabilidade acabar,
 * em vez do liga-desliga de ritmo fixo. Devolve a opacidade do corpo (0..1).
 *
 * @param left segundos que faltam de invulnerabilidade
 * @param total duração total da invulnerabilidade
 */
export function hurtAlpha(left: number, total: number): number {
  if (left <= 0) return 1;
  const k = Math.max(0, Math.min(1, left / Math.max(0.001, total)));
  // Quanto mais perto do fim, mais lenta a piscada e mais fraca a transparência.
  const rate = 7 + 16 * k;
  const blink = (Math.sin(left * rate * Math.PI) + 1) / 2;
  return 1 - blink * (0.2 + 0.4 * k);
}

export type MonsterStyle = {
  /** Curva do aviso do golpe. >1 arma devagar e desaba; <1 já vem vindo. */
  windup: number;
  /** Curva da recuperação depois do golpe. */
  follow: number;
  /** Avanço do bicho sobre o herói no golpe, em casas. */
  lunge: number;
  breathRate: number;
  breathDepth: number;
  breathPhase: number;
};

/** Cada monstro também arma o golpe e respira do seu jeito. */
export const MONSTER_STYLE: Record<MonsterArchetypeId, MonsterStyle> = {
  // Impressora: engasga, trava e cospe de uma vez.
  impressora: { windup: 2.2, follow: 0.6, lunge: 0.1, breathRate: 1.3, breathDepth: 1, breathPhase: 0.4 },
  // Serpente do Loop: bote seco, sem aviso, e volta na mesma velocidade.
  autenticacao: { windup: 0.5, follow: 0.7, lunge: 0.26, breathRate: 1.5, breathDepth: 1, breathPhase: 2 },
  // Bug intermitente: nervoso, mas some e volta — a recuperação se arrasta.
  bug: { windup: 0.6, follow: 1.6, lunge: 0.18, breathRate: 1.9, breathDepth: 1, breathPhase: 3.7 },
  // Espectro da Latência: tudo nele atrasa, inclusive o golpe.
  latencia: { windup: 1.6, follow: 1.9, lunge: 0.06, breathRate: 0.5, breathDepth: 1, breathPhase: 1.3 },
  // Mímico: fica quieto e dá o bote de uma vez só.
  inventario: { windup: 2.6, follow: 0.55, lunge: 0.22, breathRate: 0.8, breathDepth: 2, breathPhase: 5 },
  // Colosso 503: peso de chefe. Arma devagar, desaba e demora a se recompor.
  api503: { windup: 1.9, follow: 1.3, lunge: 0.14, breathRate: 0.55, breathDepth: 2, breathPhase: 0.9 },
  // Ticket Esquecido: insiste no mesmo ritmo, sem pressa nenhuma.
  esquecido: { windup: 1.05, follow: 1.05, lunge: 0.08, breathRate: 0.7, breathDepth: 1, breathPhase: 4.4 },
};

/** Reação de quem levou pancada: cambaleia para trás, encolhe o tronco e leva um clarão. */
export type HitShove = {
  /** Deslocamento no sentido da pancada, em fração do tamanho do herói. */
  back: number;
  /** Tronco afundado, em pixels do quadro LPC (0, 1 ou 2): o corpo encolhe no impacto. */
  crouch: number;
  /** Clarão branco por cima do corpo (0..1). */
  flash: number;
};

const NO_SHOVE: HitShove = { back: 0, crouch: 0, flash: 0 };

/**
 * Cambaleio depois do golpe: sai depressa e volta devagar, sem passar do lugar.
 *
 * Arranhão quase não mexe no corpo; pancada forte joga o herói para trás, encolhe o tronco dois
 * pixels e estoura um clarão. Pancada forte é a que tira 30% ou mais da vida (power = 1).
 *
 * @param p progresso da reação (0..1)
 * @param power peso da pancada (0..1)
 */
export function hitShove(p: number, power: number): HitShove {
  if (p < 0 || p >= 1) return NO_SHOVE;
  const w = Math.max(0, Math.min(1, power));
  // Empurrão: pico em 25% da reação (saída rápida), volta amortecida.
  const out = p < 0.25 ? Math.sin((p / 0.25) * (Math.PI / 2)) : Math.pow(1 - (p - 0.25) / 0.75, 1.6);
  return {
    back: (0.035 + 0.11 * w) * out,
    crouch: w < 0.2 ? 0 : p < 0.55 ? (w >= 0.55 ? 2 : 1) : 0,
    flash: Math.max(0, 1 - p / 0.3) * (0.3 + 0.7 * w),
  };
}

/**
 * Piscada de quem está para sumir (invocação acabando, chamado indo embora): começa devagar e acelera,
 * ficando mais fraca conforme o tempo acaba — em vez do liga-desliga de ritmo fixo, que parece defeito.
 *
 * @param left segundos que faltam
 * @param total janela em que a piscada acontece (antes disso, opaco)
 */
export function fadeBlink(left: number, total: number): number {
  if (left >= total) return 1;
  if (left <= 0) return 0;
  const k = left / Math.max(0.001, total); // 1 = começou a piscar, 0 = sumiu
  // Quanto menos tempo resta, mais rápida a piscada e mais fundo o apagão
  const rate = 3 + 11 * (1 - k);
  const blink = (Math.sin(left * rate * Math.PI) + 1) / 2;
  return Math.max(0, k * (1 - blink * (0.45 + 0.55 * (1 - k))));
}

/**
 * Tombo de quem morreu: a queda tem o peso do bicho (os pesados demoram a cair e ficam mais tempo no chão)
 * e o corpo some só depois de assentar.
 *
 * @param el segundos desde a morte
 * @param follow curva de queda (MONSTER_STYLE.follow: >1 cai devagar, <1 desaba)
 * @returns quadro (0..1 da animação de queda do LPC) e opacidade
 */
export function deathFall(el: number, follow: number): { frame: number; alpha: number } {
  const queda = 0.45 * Math.max(0.6, Math.min(1.6, follow));
  const frame = Math.max(0, Math.min(1, Math.pow(Math.min(1, el / queda), 1 / Math.max(0.4, follow))));
  // Fica no chão um tempo e só então some; nada de desaparecer no meio da queda
  const fim = queda + 0.25;
  const alpha = el < fim ? 1 : Math.max(0, 1 - (el - fim) / 0.5);
  return { frame, alpha };
}
