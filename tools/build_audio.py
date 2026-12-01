"""
Prepara os sons do jogo (efeitos e ambientes) a partir de pacotes CC0 do OpenGameArt.

Uso:
  python3 -I tools/build_audio.py <pasta_com_os_pacotes_extraidos> <saida: src/assets/audio>

A pasta de entrada deve ter (extraídos dos .zip / baixados das páginas):
  x_80-CC0-RPG-SFX_0/       https://opengameart.org/content/80-cc0-rpg-sfx        (rubberduck, CC0)
  x_100-CC0-SFX_0/          https://opengameart.org/content/100-cc0-sfx           (rubberduck, CC0)
  x_rpg_sound_pack/         https://opengameart.org/content/rpg-sound-pack        (artisticdude, CC0)
  x_RPGsounds_Kenney/OGG/   https://opengameart.org/content/50-rpg-sound-effects  (Kenney, CC0)
  amb_crickets-oneloop.mp3  https://opengameart.org/content/crickets-ambient-noise-loopable (Wolfgang_, CC0)
  amb_fire.wav              https://opengameart.org/content/fireplace-sound-loop  (PagDev, CC0)
  amb_dungeon_ambient_1.ogg https://opengameart.org/content/loopable-dungeon-ambience (JaggedStone, CC0)

Saída: <som>_<n>.mp3 (mono, volume normalizado) e amb_<nome>.mp3 (loops), mais audio.json com a lista.
Precisa do ffmpeg instalado.
"""
import json
import os
import subprocess
import sys

SRC, OUT = sys.argv[1], sys.argv[2]
R80 = 'x_80-CC0-RPG-SFX_0'
R100 = 'x_100-CC0-SFX_0'
RPG = 'x_rpg_sound_pack/RPG Sound Pack'
KEN = 'x_RPGsounds_Kenney/OGG'

SFX = {
    # Armas
    'swing': [f'{RPG}/battle/swing.wav', f'{RPG}/battle/swing2.wav', f'{RPG}/battle/swing3.wav'],
    'blade': [f'{R80}/blade_01.ogg', f'{R80}/blade_02.ogg', f'{R80}/blade_03.ogg'],
    'blunt': [f'{R100}/hit_01.ogg', f'{R100}/hit_02.ogg', f'{R100}/hit_03.ogg', f'{R100}/hit_04.ogg'],
    'slam': [f'{R100}/slam_01.ogg', f'{R100}/slam_03.ogg', f'{R80}/stones_01.ogg'],
    'crossbow': [f'{KEN}/metalLatch.ogg', f'{KEN}/metalClick.ogg'],
    'magic': [f'{RPG}/battle/magic1.wav', f'{RPG}/battle/spell.wav', f'{R80}/spell_01.ogg', f'{R80}/spell_02.ogg'],
    'fire': [f'{R80}/spell_fire_01.ogg', f'{R80}/spell_fire_02.ogg', f'{R80}/spell_fire_03.ogg'],
    'glass': [f'{R100}/glass_01.ogg', f'{R100}/glass_02.ogg', f'{R100}/glass_03.ogg', f'{R100}/glass_04.ogg'],
    'splash': [f'{R100}/splash_01.ogg', f'{R100}/splash_02.ogg'],
    'explosion': [f'{R100}/explosion.ogg'],
    # Herói e itens
    'drink': [f'{RPG}/inventory/bubble.wav', f'{RPG}/inventory/bubble2.wav', f'{RPG}/inventory/bubble3.wav'],
    'uncork': [f'{RPG}/inventory/bottle.wav'],
    'coin': [f'{RPG}/inventory/coin.wav', f'{RPG}/inventory/coin2.wav', f'{RPG}/inventory/coin3.wav'],
    'hurt': [f'{RPG}/inventory/armor-light.wav', f'{RPG}/inventory/chainmail2.wav'],
    'dodge': [f'{KEN}/cloth1.ogg', f'{KEN}/cloth2.ogg', f'{KEN}/cloth3.ogg', f'{KEN}/cloth4.ogg'],
    'step': [f'{KEN}/footstep0{i}.ogg' for i in range(10)],
    'equip': [f'{RPG}/inventory/chainmail1.wav', f'{RPG}/inventory/armor-light.wav', f'{RPG}/inventory/metal-small1.wav'],
    'ui': [f'{RPG}/interface/interface1.wav', f'{RPG}/interface/interface2.wav'],
    'book': [f'{KEN}/bookOpen.ogg', f'{KEN}/bookFlip1.ogg', f'{KEN}/bookFlip2.ogg'],
    'bell': [f'{R100}/bell_01.ogg', f'{R100}/bell_02.ogg'],
    'victory': [f'{R100}/gong_01.ogg'],
    'defeat': [f'{R100}/gong_02.ogg'],
    'summon': [f'{R80}/stones_02.ogg', f'{R80}/stones_03.ogg'],
    # Monstros (cada criatura usa um grupo)
    'ogre': [f'{RPG}/NPC/ogre/ogre{i}.wav' for i in range(1, 6)],
    'giant': [f'{RPG}/NPC/giant/giant{i}.wav' for i in range(1, 6)],
    'shade': [f'{RPG}/NPC/shade/shade{i}.wav' for i in range(1, 7)],
    'beast': [f'{RPG}/NPC/gutteral beast/mnstr{i}.wav' for i in range(1, 7)],
    'beetle': [f'{RPG}/NPC/beetle/bite-small.wav', f'{RPG}/NPC/beetle/bite-small2.wav', f'{RPG}/NPC/beetle/bite-small3.wav'],
    'slime': [f'{RPG}/NPC/slime/slime{i}.wav' for i in range(1, 5)],
    'wolf': [f'{RPG}/NPC/misc/wolfman.wav'],
    'roar': [f'{R80}/creature_roar_01.ogg', f'{R80}/creature_roar_02.ogg', f'{R80}/creature_roar_03.ogg'],
    'die': [f'{R80}/creature_die_01.ogg', f'{R80}/creature_misc_01.ogg', f'{R80}/creature_misc_02.ogg'],
}
AMBIENT = {
    # nome: (arquivo, início, duração em s)
    'vila': ('amb_crickets-oneloop.mp3', 0, None),
    'fogo': ('amb_fire.wav', 0, 20),
    'masmorra': ('amb_dungeon_ambient_1.ogg', 4, 32),
}


def ff(args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {'sfx': {}, 'ambient': []}
    for key, files in SFX.items():
        n = 0
        for f in files:
            src = os.path.join(SRC, f)
            if not os.path.exists(src):
                print('aviso: sem', f)
                continue
            dst = os.path.join(OUT, f'{key}_{n}.mp3')
            # Mono, corta silêncio do começo, volume normalizado e curto (efeito até 2,5 s)
            ff(['-i', src, '-t', '2.5', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5:LRA=11',
                '-ac', '1', '-ar', '44100', '-b:a', '64k', dst])
            n += 1
        manifest['sfx'][key] = n
    for name, (f, start, dur) in AMBIENT.items():
        dst = os.path.join(OUT, f'amb_{name}.mp3')
        args = ['-ss', str(start), '-i', os.path.join(SRC, f)]
        if dur:
            args += ['-t', str(dur)]
        # Pontas suaves para o loop não estalar
        total = dur or float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(SRC, f)],
                                            capture_output=True, text=True, check=True).stdout.strip())
        ff(args + ['-af', f'loudnorm=I=-24:TP=-3,afade=t=in:d=0.08,afade=t=out:st={total - 0.08:.2f}:d=0.08', '-ac', '1', '-ar', '44100', '-b:a', '48k', dst])
        manifest['ambient'].append(name)
    with open(os.path.join(OUT, 'audio.json'), 'w') as fh:
        json.dump(manifest, fh, indent=1)
    print('efeitos:', sum(manifest['sfx'].values()), '· ambientes:', len(manifest['ambient']))


main()
