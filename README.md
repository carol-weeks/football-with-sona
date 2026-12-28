# Football with Sona

American football for blind and sighted players. Choose your team, call the plays, and then run, pass, kick and tackle by ear. Recorded, human-sounding voices tell you everything: two commentators, a referee, a stadium announcer who gives the score, and your players on the field.

Everything works with the keyboard, a screen reader, or a touch screen. For sighted players there is a drawn field with a scoreboard: signs show the tacklers and the open receivers, a big yellow arrow shows where to go, and a bar shows the time you have left. Everything the voices say is written on the screen too.

Runs on Linux (GTK 3), Android, Windows and in any web browser (iPhone too): https://sona-groop.github.io/football-with-sona/

## Who you will hear

- Buzz Harlan calls every play.
- Tess Morgan sits next to Buzz and tells you what she thinks.
- The referee does the coin toss, the penalties, the first downs and the scores.
- Big Earl, the stadium announcer, gives the score and the time.
- Coach Pepper teaches you in training camp.
- The cheerleaders chant your team's name and cheer you on, and Captain Joy teaches you their moves.
- Your quarterback calls for the ball, and your players shout to you.
- The crowd, the cheers and the referee's whistle were recorded at real American football games.

## Your team

Choose one of 16 teams, starting with Sona Team, each with its own strengths in running, passing, defense and kicking. Or make your own: type your city, then choose from 30 names, your colors, and what your team is good at. The announcers say your team's name.

In the Sona Bowl, the biggest game of the year, you always play against Sona Team, whatever team you choose. In all the other games you can play against any team. The last football levels are against Sona Team too. If you choose Sona Team yourself, another team waits for you in the Sona Bowl.

The other teams and their people are made up. Real league and team names belong to other companies, so they are not used.

## Sona Team

1. Chase, captain
2. Josh, co-captain
3. Carol
4. Brandon
5. Jason
6. Jess
7. Danny
8. Kevin
9. Anthony
10. Liz
11. Nash
12. Seth
13. Aaron
14. Kody

Their uniforms are royal purple and sparkly silver.

Buzz Harlan calls them by name when they run, catch, tackle and score, and Big Earl introduces them. The picture of the field shows the name and number too.

## Playing by ear

- Running: tacklers come from the left, the right or the front. Get away. Tackler on the left: Right arrow. Tackler on the right: Left arrow. In front: Up arrow.
- Passing: three receivers call out. Throw to one who says "I'm open": Left, Up for the middle, or Right. Down throws the ball away safely.
- Kicking: a tone moves from ear to ear. Press Space when it is in the middle, where it is highest.
- Defense: go toward the sound to tackle the runner or knock down the pass.

On a touch screen, use the big buttons, or swipe on the picture of the field.

## Ways to play

- Quick game, or a season of 8 games, with playoffs and the Sona Bowl.
- Levels: 50 football levels and 50 cheer levels, in 5 stages from the backyard to the Sona Bowl. They get harder step by step, with up to 3 stars each. Some football levels are the last minutes of a close game. In some cheer levels you mirror the moves, or do them backwards.
- Training camp with Coach Pepper: 10 short lessons, from your first tackler to a final test. Running, passing, kicking, tackling, choosing the right play, and what the referee's calls mean. She tells you how, helps you after a mistake, and gives up to 3 stars for each lesson.
- Cheer training with Captain Joy: 5 lessons. Learn four moves, repeat longer and longer routines, and pick the right cheer. At halftime of a real game you can join the show.
- Tutorial: before your first game you can listen to it, or read it. Nine short steps with pictures, about four minutes, and in four of them you can try it yourself. You can open it again from the Play tab.
- Practice field: running, passing, kicking, tackling and stopping passes.
- Learn the rules of football, and learn the sounds.
- Pace: Relaxed (always waits for you), Normal or Fast. Difficulty: Rookie, Pro or Legend.
- Style: play it yourself, or Coach only, where you call the plays and your players do the rest.
- 27 badges, and records of your best games.

The real rules are in the game: downs, punts, field goals, extra points and two-point tries, safeties, fumbles, interceptions, penalties, time outs, the two-minute warning and overtime.

## Keys

Number keys choose plays (0 is a time out). S is the score, D is the down and where the ball is, T is the time, C is a cheer. R says it again. Enter or Space skips the voices. P or Escape pauses. F1 is help, F2 the reading voice, F3 the sounds, F4 the recorded voices, F5 repeat. Control and 1 to 5 open the tabs on Linux.

## Saving

Make a profile (a password is optional) and your game saves by itself after every play. You can stay signed in, and a guest can make a profile later and keep the game.

A backup code or a backup file holds your whole game. Use it to move your game to another phone or computer, or to keep it safe. There is no online account: everything stays on your own device, unless you copy the code somewhere yourself.

## Install

Linux, with Nix (Sona, NixOS): `nix-build` in this folder, or run `bash scripts/build-linux.sh`. On other Linux systems the same script installs it for your user (it needs GJS, GTK 3 and GStreamer).

Windows: FootballWithSona-Setup.exe on the release page. Android: FootballWithSona.apk on the release page.

## Voices and sounds

The voices were made with Kokoro-82M (Apache 2.0), a computer voice, by `art/build_voices.py` and, for the cheerleaders, `art/build_cheers.py`. They are not recordings of real announcers. Where the sounds come from is in `www/sfx/SOURCES.md`; the crowd, cheers and whistle are from real football games, shared under Creative Commons licenses. All voices and sounds are 24-bit, 48,000 Hz, stereo.

## For developers

- `www/lines.js`: every line that is spoken. `www/world.js`: teams, plays, badges, help. `www/football.js`: the game engine.
- `www/app.js`: the phone, Windows and web app. `linux/main.js`: the Linux app.
- `node tests/test_football.js`: robot coaches play whole games and seasons. `tests/web_smoke.js` (Electron) and `FOOTBALL_WITH_SONA_SELFTEST=1` (Linux) test the real apps on a hidden screen.

## License

Football with Sona
Copyright (C) 2026 Carol and Josh (jhdrummer3)

Free software under the GNU Affero General Public License, version 3 or later. See LICENSE. The football game recordings have Creative Commons licenses; see `www/sfx/SOURCES.md`.
