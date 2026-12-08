# -*- coding: utf-8 -*-
"""Retratos de conversa dos donos dos lugares (T122).

A folha vem do ChatGPT como as outras (fundo verde chroma, grade de 4 por 2), e a importação é a mesma do
`import_gpt_art.py` — este arquivo só reaproveita as funções de lá para não mexer no pacote inteiro:
rodar o `main()` daquele script regenera toda a arte da interface, e isso já apagou arte da pasta errada uma vez.

Uso:
    python -I tools/import_npc_portraits.py tools/art_src/gpt src/assets/ui

Sai em `src/assets/ui/retratos_npc/<lugar>.png`, 64x64, um por dono — o nome é o `place` do `shopkeepers.ts`,
que é como o `NpcPortrait` procura o arquivo.
"""
import os
import sys

# `import_gpt_art` lê SRC e OUT do argv ao ser carregado, então o argv tem de estar pronto antes do import.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

# Ordem das folhas: linha de cima da esquerda para a direita, depois a de baixo.
# Donos dos lugares: o nome é o `place` do `shopkeepers.ts`.
LINHAS = [
    ['taverna', 'academia', 'biblioteca', 'torre'],
    ['masmorra', 'arena', 'ferreiro', 'botica'],
]
# Classes: o nome é o `ClassId`. Serve para o colega da praça, que não tem desenho próprio — o recorte da folha
# LPC dele ficava grosseiro do lado do retrato desenhado do dono do lugar.
LINHAS_CLASSES = [
    ['arquimago', 'guardiao_firewall', 'cacador_bugs', 'ferreiro_codigo', 'druida_redes'],
    ['paladino_suporte', 'alquimista_dados', 'arqueiro_nuvem', 'oraculo_ia', 'cavaleiro_hardware'],
]
# 64 px (e não os 48 dos monstros): o rosto humano precisa dos olhos, da boca e da sobrancelha legíveis, e
# em 48 a boca some. A caixa de fala desenha em 80 px com `image-rendering: pixelated`.
LADO = 64


def folha(arquivo, grade):
    """Corta uma folha de retratos na grade pedida e devolve os nomes gravados."""
    rgb, art = gpt.load(arquivo)
    linhas = gpt.rows_of(gpt.pieces(art, 10000))
    esperado = sum(len(l) for l in grade)
    achado = sum(len(l) for l in linhas)
    if achado != esperado:
        raise SystemExit(
            '{}: devia ter {} retratos em {} linhas, e as peças encontradas foram {} ({}). '
            'Retrato encostado no vizinho vira uma peça só; peça solta vira retrato a mais.'
            .format(arquivo, esperado, len(grade), achado, [len(l) for l in linhas]))
    dest = os.path.join(gpt.OUT, 'retratos_npc')
    os.makedirs(dest, exist_ok=True)
    feitos = []
    for linha, nomes in zip(linhas, grade):
        for caixa, nome in zip(linha, nomes):
            gpt.shrink(rgb, art, caixa, LADO, LADO).save(os.path.join(dest, nome + '.png'), optimize=True)
            feitos.append(nome)
    return feitos


def main():
    donos = folha('tiquest_retratos_npc.png', LINHAS)
    print('retratos dos donos:', len(donos), donos)
    classes = folha('tiquest_retratos_classes.png', LINHAS_CLASSES)
    print('retratos das classes:', len(classes), classes)


if __name__ == '__main__':
    main()
