/**
 * Donos dos lugares da vila (T104).
 *
 * Antes toda porta abria o painel sozinha: a praça tinha colegas andando à toa e nenhum rosto atrás do balcão,
 * e o usuário resumiu como "cidade fantasma". Agora cada lugar tem alguém parado na porta, que se apresenta e
 * só então abre a janela — o botão de entrar continua a um clique de distância, então quem já conhece o
 * caminho não perde tempo.
 *
 * O visual sai do mesmo montador LPC do herói (`composeSheet`), então o dono respira e anda com a mesma
 * identidade de classe dos outros (`CLASS_STYLE`). Nada aqui vira XP nem avaliação: é cenário e conversa.
 */
import type { ClassId } from '../domain/types';
import { CLASS_LOOK, normalizeAppearance, type Appearance } from '../domain/appearance';
import type { PlaceId } from './villageMap';

export type Shopkeeper = {
  place: PlaceId;
  /** Nome que aparece em cima da cabeça e no topo da caixa de fala. */
  name: string;
  /** O que ele é na guilda, dito na primeira linha. */
  role: string;
  /** Classe só para o jeito de se mexer (respiração e cadência); não dá poder nenhum. */
  classId: ClassId;
  look: Appearance;
  /** Texto do botão que abre o painel do lugar. */
  enter: string;
  /** Falas de apresentação, uma por linha da caixa. */
  lines: string[];
};

/** Base da classe com uns ajustes, para dois donos nunca saírem idênticos a um colega da praça. */
const look = (base: ClassId, patch: Partial<Appearance> = {}): Appearance =>
  normalizeAppearance({ ...CLASS_LOOK[base], ...patch });

export const SHOPKEEPERS: Shopkeeper[] = [
  {
    place: 'taverna',
    name: 'Brida',
    role: 'taverneira da guilda',
    classId: 'paladino_suporte',
    look: look('paladino_suporte', { body: 'female', hair: 'bob', hairColor: 'ginger', beard: false, outfitColor: 'maroon', cape: null }),
    enter: 'Ver o quadro de chamados',
    lines: [
      'Senta aí. Sou a Brida, taverneira da guilda — e quem anota chamado que chega fora do horário.',
      'O quadro ali do fundo tem tudo que foi aberto no seu nome. Chamado fechado e pontuado vira monstro lá fora.',
      'Bebida é por conta da casa. Chamado reaberto, não.',
    ],
  },
  {
    place: 'academia',
    name: 'Mestre Aurélio',
    role: 'reitor da Academia Arcana',
    classId: 'oraculo_ia',
    look: look('oraculo_ia', { hair: 'plain', hairColor: 'white', beard: true, outfitColor: 'navy', cape: 'navy' }),
    enter: 'Entrar na Academia',
    lines: [
      'Bem-vindo à Academia Arcana. Aurélio, reitor, e já fui estagiário como você.',
      'Aqui se estuda o que a guilda cobra na prova: a trilha do seu PDI, passo por passo.',
      'Ninguém decora feitiço na véspera. Nem documentação.',
    ],
  },
  {
    place: 'biblioteca',
    name: 'Edwiges',
    role: 'bibliotecária',
    classId: 'arquimago',
    look: look('arquimago', { hair: 'bob', hairColor: 'gray', hat: null, glasses: true, outfitColor: 'blue' }),
    enter: 'Abrir o Grimório',
    lines: [
      'Silêncio, por favor. Edwiges, bibliotecária desta casa há mais tempo do que o sistema guarda registro.',
      'O Grimório é onde seus feitiços ficam escritos. Ler é de graça; aprender custa ponto.',
      'E devolva no prazo. O último que não devolveu virou um chamado em aberto.',
    ],
  },
  {
    place: 'torre',
    name: 'Sibila',
    role: 'arauta da Torre',
    classId: 'arqueiro_nuvem',
    look: look('arqueiro_nuvem', { hairColor: 'black', cape: 'purple', outfitColor: 'navy' }),
    enter: 'Subir a Torre do Arauto',
    lines: [
      'Subiu tudo isso só para falar comigo? Sou a Sibila, arauta — daqui de cima eu vejo o que está para cair.',
      'A Torre mostra o que a guilda inteira anda fazendo: quem subiu, quem fechou, quem está devendo.',
      'Quando eu toco o sino, alguém esqueceu de avisar que ia mexer em produção.',
    ],
  },
  {
    place: 'masmorra',
    name: 'Gorm',
    role: 'vigia da Masmorra',
    classId: 'guardiao_firewall',
    look: look('guardiao_firewall', { skin: 'brown', beard: true, hair: 'messy1', hairColor: 'gray', cape: 'charcoal', outfitColor: 'charcoal' }),
    enter: 'Descer à Masmorra',
    lines: [
      'Para aí. Gorm, vigia desta entrada — lá embaixo é a Masmorra dos Incidentes.',
      'O que mora aí não é chamado de ninguém: nasce sozinho e volta sempre. Serve para treinar e juntar moeda.',
      'Desce quantas vezes quiser, mas a casa tem limite diário. Eu conto.',
    ],
  },
  {
    place: 'arena',
    name: 'Reinaldo',
    role: 'mestre de armas',
    classId: 'cavaleiro_hardware',
    look: look('cavaleiro_hardware', { beard: true, hairColor: 'gray', cape: 'red' }),
    enter: 'Entrar na Arena',
    lines: [
      'Reinaldo, mestre de armas. Se chegou até a cerca, é porque quer apanhar com propósito.',
      'Aqui dentro dá para treinar contra qualquer chamado seu sem valer XP. Erre à vontade na areia.',
      'Quem não treina na areia, aprende no chamado do cliente.',
    ],
  },
  {
    place: 'ferreiro',
    name: 'Osmar',
    role: 'ferreiro da guilda',
    classId: 'ferreiro_codigo',
    look: look('ferreiro_codigo', { beard: true, hairColor: 'black', outfitColor: 'charcoal', glasses: false }),
    enter: 'Entrar na Forja',
    lines: [
      'Cuidado com a bigorna. Osmar, ferreiro — eu forjo, eu vendo, e eu não visto ninguém.',
      'Peça comprada vai para a mochila. Para vestir, abra o Inventário na tecla I.',
      'Já me pediram elmo que resiste a deploy de sexta. Ainda estou tentando.',
    ],
  },
  {
    place: 'botica',
    name: 'Marta',
    role: 'boticária',
    classId: 'alquimista_dados',
    look: look('alquimista_dados', { hair: 'long', hairColor: 'chestnut', outfitColor: 'forest' }),
    enter: 'Entrar na Botica',
    lines: [
      'Entra, entra, mas não encosta nos vidros. Marta, boticária da guilda.',
      'Poção de vida, de mana e elixir. Levar na mochila custa moeda; precisar e não ter custa mais caro.',
      'Elixir é para emergência. Como aquele backup que ninguém testou.',
    ],
  },
];

export const SHOPKEEPER_BY_PLACE = new Map(SHOPKEEPERS.map((k) => [k.place, k]));

/** Id do ator na vila. O prefixo separa o dono do colega de verdade, que vem da lista de personagens. */
export const keeperId = (place: PlaceId) => `dono:${place}`;
export const isKeeperId = (id: string) => id.startsWith('dono:');
export const keeperFromId = (id: string) => SHOPKEEPER_BY_PLACE.get(id.slice('dono:'.length) as PlaceId) ?? null;
