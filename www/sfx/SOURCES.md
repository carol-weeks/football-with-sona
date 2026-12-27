# Where the sounds come from

Every sound is saved as 24-bit, 48,000 Hz, stereo FLAC. FLAC is an exact copy of the sound in a smaller file. Some of the original recordings were 16-bit or 44,100 Hz, or compressed. Saving them in the new format does not add detail. `art/build_sounds.py` cuts and mixes them.

- Wikimedia Commons `File:WWS FootballAustriavs.Sweden.ogg`, by Torsten Nilsson, Work With Sounds project (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/): a real stadium crowd. Used for `crowd`, `cheer` and `groan`. It was cut, looped, mixed, and made deeper for the groan.
- Wikimedia Commons `File:218318 splicesound referee-whistle-blow-gymnasium.wav` by splicesound (CC0): `whistle`.
- BigSoundBank by Joseph Sardin (CC0), through the Open World game: punches 0105 and 2461 for `hit`, `tackle`, `kick`, `catch` and the heavy feet; applause of 300 people 0020 in `cheer`.
- Kenney Impact Sounds (CC0), through the Open World game: steps in the grass, for `step`, `rush` and `tackle`.
- Micro Pack - Organic Wooshes and free-sfx-library (CC0), through the Open World game: `throw`, `dodge`, `ball`.
- Made by the script: `aim`, `coin`, `click`, `wrong`, `badge`, `hello`, `pressure`, and `band`, a short marching tune written for this game.
