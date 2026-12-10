/**
 * Cursores do jogo (T144). A cruz do navegador (`crosshair`) sumia no cenário e o time reclamou que não
 * achava o ponto de mira. Cada arma tem a sua mira na arena e cada classe tem o seu ponteiro na vila.
 *
 * Arte do time (`tools/import_cursores.py`), 32x32 com alfa. Os dois são o desenho do objeto em si — arma
 * na arena, símbolo da classe na vila — apontando para cima à esquerda, com o ponto quente na ponta (2,2).
 * O retículo de alvo foi tentado e descartado: o que o time quer ver é a arma, cheia e opaca.
 */
import type { ClassId, WeaponId } from '../domain/types';

import miraLivro from '../assets/ui/cursores/arma_livro.png';
import miraCajado from '../assets/ui/cursores/arma_cajado.png';
import miraCajadoNodoso from '../assets/ui/cursores/arma_cajado_nodoso.png';
import miraEspadaEscudo from '../assets/ui/cursores/arma_espada_escudo.png';
import miraMacaEscudo from '../assets/ui/cursores/arma_maca_escudo.png';
import miraMartelo from '../assets/ui/cursores/arma_martelo.png';
import miraLanca from '../assets/ui/cursores/arma_lanca.png';
import miraBesta from '../assets/ui/cursores/arma_besta.png';
import miraArcoLongo from '../assets/ui/cursores/arma_arco_longo.png';
import miraFrascos from '../assets/ui/cursores/arma_frascos.png';

import ponteiroArquimago from '../assets/ui/cursores/classe_arquimago.png';
import ponteiroGuardiao from '../assets/ui/cursores/classe_guardiao_firewall.png';
import ponteiroCacador from '../assets/ui/cursores/classe_cacador_bugs.png';
import ponteiroFerreiro from '../assets/ui/cursores/classe_ferreiro_codigo.png';
import ponteiroDruida from '../assets/ui/cursores/classe_druida_redes.png';
import ponteiroPaladino from '../assets/ui/cursores/classe_paladino_suporte.png';
import ponteiroAlquimista from '../assets/ui/cursores/classe_alquimista_dados.png';
import ponteiroArqueiro from '../assets/ui/cursores/classe_arqueiro_nuvem.png';
import ponteiroOraculo from '../assets/ui/cursores/classe_oraculo_ia.png';
import ponteiroCavaleiro from '../assets/ui/cursores/classe_cavaleiro_hardware.png';

const MIRA: Record<WeaponId, string> = {
  livro: miraLivro,
  cajado: miraCajado,
  cajado_nodoso: miraCajadoNodoso,
  espada_escudo: miraEspadaEscudo,
  maca_escudo: miraMacaEscudo,
  martelo: miraMartelo,
  lanca: miraLanca,
  besta: miraBesta,
  arco_longo: miraArcoLongo,
  frascos: miraFrascos,
};

/** Valor de `cursor` para a arma equipada. Cai na cruz do navegador se a imagem não existir. */
export function weaponCursor(weapon: WeaponId): string {
  const url = MIRA[weapon];
  return url ? `url(${url}) 2 2, crosshair` : 'crosshair';
}

/** Valor de `cursor` para a classe do herói, na vila. Cai na seta do sistema. */
export function classCursor(classId: ClassId): string {
  const url = PONTEIRO[classId];
  return url ? `url(${url}) 2 2, default` : 'default';
}

const PONTEIRO: Record<ClassId, string> = {
  arquimago: ponteiroArquimago,
  guardiao_firewall: ponteiroGuardiao,
  cacador_bugs: ponteiroCacador,
  ferreiro_codigo: ponteiroFerreiro,
  druida_redes: ponteiroDruida,
  paladino_suporte: ponteiroPaladino,
  alquimista_dados: ponteiroAlquimista,
  arqueiro_nuvem: ponteiroArqueiro,
  oraculo_ia: ponteiroOraculo,
  cavaleiro_hardware: ponteiroCavaleiro,
};
