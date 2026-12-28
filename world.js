// SPDX-License-Identifier: AGPL-3.0-or-later
// Football with Sona: the teams, plays, badges and help. Every team and person is made up.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var VERSION = "1.7.0", APP_NAME = "Football with Sona";
// Strengths go from 1 to 5. c1 and c2 are the jersey colors for the drawn field.
var TEAMS = [
  { k: "sonateam", city: "", look: "royal purple and sparkly silver", c1: "#7851a9", c2: "#dfe3ea", run: 3, pass: 4, def: 3, kick: 3 },
  { k: "thunderbolts", city: "Storm Valley", look: "yellow and black", c1: "#f2c200", c2: "#111111", run: 4, pass: 3, def: 3, kick: 3 },
  { k: "lumberjacks", city: "Cedar Falls", look: "red and green", c1: "#b3261e", c2: "#d8f0d0", run: 5, pass: 2, def: 3, kick: 3 },
  { k: "rattlers", city: "Red Canyon", look: "copper and tan", c1: "#a4501c", c2: "#f3e0c0", run: 3, pass: 3, def: 4, kick: 3 },
  { k: "polarbears", city: "Frost Lake", look: "ice blue and white", c1: "#bfe6f7", c2: "#0b3a53", run: 4, pass: 2, def: 5, kick: 2 },
  { k: "barracudas", city: "Sunny Coast", look: "teal and silver", c1: "#008b8b", c2: "#eeeeee", run: 2, pass: 5, def: 3, kick: 3 },
  { k: "hammers", city: "Iron Town", look: "gray and orange", c1: "#5a5f66", c2: "#ff9a3c", run: 4, pass: 2, def: 4, kick: 3 },
  { k: "tornadoes", city: "Prairie Wind", look: "maroon and white", c1: "#7b1e3a", c2: "#ffffff", run: 3, pass: 4, def: 2, kick: 4 },
  { k: "owls", city: "Moon River", look: "midnight blue and gold", c1: "#1b1f4b", c2: "#f5d76e", run: 2, pass: 4, def: 4, kick: 3 },
  { k: "moose", city: "Maple Creek", look: "brown and cream", c1: "#5d3a1a", c2: "#fff4dc", run: 5, pass: 2, def: 3, kick: 3 },
  { k: "bison", city: "Golden Plains", look: "gold and brown", c1: "#d9a520", c2: "#3b2410", run: 4, pass: 3, def: 4, kick: 2 },
  { k: "cougars", city: "Silver Peak", look: "silver and blue", c1: "#c3c9d1", c2: "#0c2c66", run: 3, pass: 3, def: 3, kick: 4 },
  { k: "gators", city: "Bayou Bend", look: "green and orange", c1: "#0f6b35", c2: "#ffb06b", run: 3, pass: 4, def: 3, kick: 3 },
  { k: "scorpions", city: "Desert Sun", look: "black and red", c1: "#161616", c2: "#ff6257", run: 2, pass: 4, def: 5, kick: 2 },
  { k: "comets", city: "Star City", look: "pink and midnight blue", c1: "#d6457f", c2: "#ffffff", run: 2, pass: 5, def: 2, kick: 4 },
  { k: "knights", city: "Stone Castle", look: "white and royal blue", c1: "#f7f7f7", c2: "#1d3fbb", run: 3, pass: 3, def: 4, kick: 3 }
];
var COLORS = [["Red and white", "#b3261e", "#ffffff"], ["Royal blue and gold", "#1d3fbb", "#ffd75e"], ["Green and white", "#0f6b35", "#ffffff"], ["Purple and gold", "#5b2a86", "#ffd75e"],
  ["Black and silver", "#161616", "#dddddd"], ["Orange and navy blue", "#e8731a", "#0b1d3f"], ["Pink and white", "#d6457f", "#ffffff"], ["Teal and black", "#17a2a2", "#0a0a0a"]];
var STYLES = [["Balanced: good at everything", 3, 3, 4, 3], ["Power running", 5, 2, 3, 3], ["Air attack: great passing", 2, 5, 3, 3], ["Iron defense", 3, 2, 5, 3], ["Golden foot: great kicking", 3, 3, 3, 5]];
// The plays. air and yards after are used by the engine.
var PLAYS = [
  { id: "inside", name: "Run up the middle", tip: "Steady. A few yards most of the time." },
  { id: "outside", name: "Run to the outside", tip: "Can go a long way, or lose a yard or two." },
  { id: "quick", name: "Quick pass", tip: "Short and safe." },
  { id: "medium", name: "Medium pass", tip: "About 9 to 16 yards." },
  { id: "deep", name: "Deep pass", tip: "A long bomb. Harder to catch." },
  { id: "fake", name: "Fake run, then pass", tip: "Best when the defense expects a run." },
  { id: "sneak", name: "Quarterback sneak", tip: "One or two yards. Best when you need just one." }
];
var DEFENSES = [
  { id: "balanced", name: "Balanced defense", tip: "Ready for anything." },
  { id: "run", name: "Stop the run", tip: "Big players up front. Weak against deep passes." },
  { id: "short", name: "Guard the short pass", tip: "Stops quick passes." },
  { id: "deep", name: "Guard the deep pass", tip: "Stops the long bomb. Weak against runs." },
  { id: "blitz", name: "Blitz the quarterback", tip: "More sacks, but risky." }
];
// How much each play likes each defense: balanced, run, short, deep, blitz.
var EDGE = { inside: [0, -2, 1, 1, 0], outside: [0, -1, 0, 1, 1], quick: [0, 1, -2, 1, 1], medium: [0, 1, -1, -1, 0], deep: [0, 2, 1, -2, 0], fake: [0, 3, 0, -1, -1], sneak: [0, -1, 1, 1, 0] };
var BADGES = {
  firstgame: "First Whistle: finish a game", firstwin: "Winner: win a game", td: "Touchdown Club: score a touchdown", longrun: "Off to the Races: run for 40 yards or more on one play", longpass: "Long Bomb: complete a pass of 40 yards or more",
  longkick: "Golden Foot: kick a field goal of 50 yards or more", pick: "Ball Hawk: intercept a pass", sack: "Sack Time: sack the quarterback", shutout: "Brick Wall: win without letting the other team score",
  fifty: "Scoreboard Breaker: score 50 points in one game", comeback: "Never Give Up: win after being behind at halftime", overtime: "Extra Innings: win in overtime", two: "Bold Coach: make a two-point try",
  playoffs: "Playoff Bound: reach the playoffs", champ: "Sona Bowl Champion: win the Sona Bowl", perfect: "Perfect Season: win all 8 season games", own: "Founder: make your own team", ten: "Veteran Coach: win 10 games", practice: "Hard Worker: get 5 right in a row on the practice field",
  camp: "Camp Graduate: pass every lesson in training camp", campstar: "Star Pupil: earn 3 stars in every lesson in training camp",
  squad: "Spirit Squad: pass every cheer lesson", show: "Halftime Star: do the halftime show without a mistake",
  lvf10: "Backyard Hero: pass the first 10 football levels", lvf50: "Level Legend: pass all 50 football levels", lvc10: "Pompom Pro: pass the first 10 cheer levels", lvc50: "Cheer Superstar: pass all 50 cheer levels"
};
var LEARN = [
  ["The big idea", "Two teams play on a field that is 100 yards long. There is an end zone at each end. You score by getting the ball into the other team's end zone, or by kicking it through the goal posts. The team with the most points at the end wins."],
  ["Downs", "The team with the ball gets four tries to move ten yards. Each try is called a down. If they make ten yards, they get a first down, which means four new tries. \"Second and seven\" means it is the second try, and they need seven more yards. \"Third and goal\" means the end zone is less than ten yards away."],
  ["Fourth down", "The fourth try is the last one. If you miss, the other team gets the ball right there. So most teams punt, which means they kick the ball far away. If you are close enough, you can try a field goal. If you feel brave, you can go for it."],
  ["Scoring", "A touchdown is 6 points. After it, you can kick for 1 extra point, or try one more play for 2 points. A field goal is 3 points. A safety is 2 points: that is when you tackle the other team in its own end zone."],
  ["Offense and defense", "The team with the ball is the offense. It can run with the ball, or throw it. The other team is the defense. It tries to stop them. An interception is when the defense catches a pass. A fumble is when a runner drops the ball. A sack is when the quarterback is tackled before he can throw."],
  ["The clock", "A game has four quarters, with halftime in the middle. The clock keeps running after most plays. It stops after a missed pass, and when a team calls a time out. You get 3 time outs in each half. If the score is tied at the end, you play overtime."],
  ["Penalties", "When a player breaks a rule, the referee throws a flag and tells everyone what happened. The ball moves 5, 10 or 15 yards."]
];
// The tutorial. say: Coach Pepper's lines (k_tut_), with sounds (s:) and players (v:) between them. try: a drill for trying it. pic: the picture.
var TUTOR = [
  { name: "The goal of the game", say: ["goal_1", "goal_2"], pic: "game" }, { name: "Four tries", say: ["downs_1", "downs_2"], pic: "lines" }, { name: "Choosing a play", say: ["plays_1", "plays_2"], pic: "ready" },
  { name: "Running", say: ["run_1", "s:rush_l", "run_2", "s:rush_r", "run_3", "s:rush_m", "run_4", "run_5"], pic: "run", try: "run" }, { name: "Passing", say: ["pass_1", "v:q_open_l_1", "pass_2", "v:q_cov_r_1", "pass_3", "pass_4"], pic: "pass", try: "pass" },
  { name: "Kicking", say: ["kick_1", "s:aim0", "s:aim1", "s:aim2", "s:aim3", "s:aim4", "s:aim5", "s:aim6", "s:aim7", "s:aim8", "kick_2", "kick_3"], pic: "kick", try: "kick" }, { name: "Stopping the other team", say: ["stop_1", "stop_2"], pic: "tackle", try: "tackle" },
  { name: "Keys and help", say: ["help_1", "help_2"], pic: "score" }, { name: "Ready to play", say: ["end_1", "s:cheer"], pic: "ready" }
];
// Training camp. Each lesson has a few tries. kick and k: how far, and how many tacklers, in each try.
var CAMP = [
  { id: "foot", name: "Footwork", tip: "Get away from one tackler." }, { id: "long", name: "The long run", tip: "Get away from many tacklers in a row." },
  { id: "short", name: "Short passes", tip: "Find the open receiver." }, { id: "deep", name: "Long passes", tip: "Wait for the right moment." },
  { id: "kick", name: "Field goals", tip: "Five kicks, from 25 to 45 yards." }, { id: "tackle", name: "Tackling", tip: "Stop the runner." },
  { id: "defend", name: "Stopping passes", tip: "Knock the ball down." }, { id: "call", name: "Choosing the right play", tip: "Think like a coach." },
  { id: "ref", name: "Knowing the referee", tip: "What do the calls mean?" }, { id: "final", name: "The final test", tip: "A little of everything." }
];
// The answers for choosing plays. The first one is right; the game mixes them. The questions are k_ask_ in www/lines.js.
var CALLS = {
  sneak: ["Quarterback sneak", "Deep pass", "Punt"], punt: ["Punt", "Run up the middle", "Field goal"], fg: ["Field goal", "Punt", "Quarterback sneak"], fake: ["Fake run, then pass", "Run up the middle", "Quarterback sneak"],
  deep: ["Deep pass", "Field goal", "Run up the middle"], clock: ["Run up the middle", "Deep pass", "Call a time out"], long: ["Guard the deep pass", "Stop the run", "Guard the short pass"], wall: ["Stop the run", "Guard the deep pass", "Guard the short pass"],
  two: ["Go for two points", "Kick the extra point"], stop: ["Call a time out", "Run up the middle", "Quarterback sneak"]
};
var REFS = ["falsestart", "offside", "holding", "interference", "facemask", "safety", "first", "decline"];
// Cheer training with Captain Joy. n: how many moves in each try.
var SQUAD = [
  { id: "s_moves", name: "The four moves", tip: "Left, right, jump and clap.", n: [1, 1, 1, 2, 2] }, { id: "s_short", name: "Short routines", tip: "Two or three moves in a row.", n: [2, 2, 3, 3, 3] },
  { id: "s_long", name: "Long routines", tip: "Four to six moves in a row.", n: [4, 4, 5, 5, 6] }, { id: "s_pick", name: "The right cheer", tip: "Which cheer fits the game?" },
  { id: "s_show", name: "The halftime show", tip: "Each routine is one move longer.", n: [3, 4, 5, 6, 7] }
];
var CHEERS_FOR = { td: "Six points, six points, jump and shout!", first: "First and ten, do it again!", def: "Defense! Defense!", kick: "Kick it high, kick it far!", behind: "Don't give up, don't slow down!", lose: "Win or lose, we love our team!" };
var MOVES = { l: "left", r: "right", m: "jump", d: "clap" };
// The levels: 5 stages of 10, for football (f) and for cheering (c). Every stage has the same 10 kinds, but harder.
var STAGE_NAMES = { f: ["The backyard", "The school field", "The college stadium", "The big league", "The Sona Bowl"], c: ["The backyard squad", "The school gym", "The pep rally", "The stadium sideline", "The Sona Bowl halftime show"] };
var LEVEL_KINDS = {
  f: [["long", "Break away"], ["short", "Quick hands"], ["tackle", "Bring him down"], ["kick", "Through the posts"], ["score", "Come from behind"], ["defend", "Knock it down"], ["deep", "The long bomb"], ["long", "Run for daylight"], ["mix", "A little of everything"], ["stop", "Hold the line"]],
  c: [["routine", "Warm up"], ["fast", "Quick steps"], ["pick", "The right cheer"], ["routine", "Smooth moves"], ["mirror", "Mirror, mirror"], ["grow", "Add a move"], ["fast", "Faster, faster"], ["back", "Backwards"], ["mix", "Mix it up"], ["show", "On stage"]]
};
var SOUND_LESSONS = [["rush_l", "A tackler on your left. Press the Right arrow to get away."], ["rush_r", "A tackler on your right. Press the Left arrow to get away."], ["rush_m", "A tackler right in front of you. Press the Up arrow to jump over."],
  ["dodge", "You got away from the tackler."], ["tackle", "A tackle."], ["throw", "The ball is thrown."], ["catch", "A catch."], ["pressure", "The defense is closing in. Throw the ball now!"], ["whistle", "The referee's whistle. The play is over."]];
var HELP_TEXT = "Football with Sona is American football for blind and sighted players. You choose your team, call the plays, and then play them by ear.\n\n" +
"Who you will hear\nBuzz Harlan calls every play. Tess Morgan sits next to Buzz and tells you what she thinks. The referee makes the calls. Big Earl, the stadium announcer, gives the score. Your players shout to you on the field. Coach Pepper teaches you in training camp. The cheerleaders cheer for your team, and Captain Joy teaches you their moves.\n\n" +
"Tutorial\nNew to the game? Start with the tutorial. It has 9 short steps, and it takes about four minutes. The game offers it before your first game. You can also open it from the Play tab, or from Learn football in the locker room. You can listen to it, and Coach Pepper tells you everything, or you can read it. Every step has a picture too. In four of the steps you can try it yourself, and the game waits for you.\n\n" +
"If you can see the screen\nThe picture of the field shows the score, the time, the ball and every play. The blue line is where the ball is, and the yellow line is where you need to go. When you run, a red circle shows the tackler, and a big yellow arrow shows which way to go. When you pass, green means open and red means covered. When you kick, press when the white line is in the green part. The bar under the signs shows how much time you have left. Everything the voices say is also written on the screen, so you can play with the sound off. If you don't need the reading voice, press F2, or turn it off in the Settings tab. There you can also choose large text or high contrast.\n\n" +
"Training camp\nDo you want more practice? Choose Training camp in the locker room. Coach Pepper has 10 short lessons: running, passing, kicking, tackling, choosing plays and knowing the referee's calls. She tells you how, you try it, and she helps you. You can earn 3 stars in each lesson. You can do the lessons in any order, and as often as you like. The last one is a final test.\n\n" +
"Cheerleaders\nThe cheerleaders chant your team's name, and they cheer at touchdowns, first downs and kicks. Press C during a game to hear a cheer. At halftime you can join their show. In the locker room, choose Cheer training to learn the moves. Left arrow: pompoms left. Right arrow: pompoms right. Up arrow: jump. Down arrow: clap. Captain Joy calls the moves. When she says, your turn, do them in the same order. You can turn the cheerleaders off in the game settings.\n\n" +
"Your opponent\nIn the Sona Bowl, the biggest game of the year, you always play against Sona Team, whatever team you choose. In all the other games you can play against any team. The last football levels are against Sona Team too. If you choose Sona Team yourself, another team waits for you in the Sona Bowl.\n\n" +
"The Sona Team players\nNumber 1, Chase, is the captain. Number 2, Josh, is the co-captain. Then come number 3, Carol; number 4, Brandon; number 5, Jason; number 6, Jess; number 7, Danny; number 8, Kevin; number 9, Anthony; number 10, Liz; number 11, Nash; number 12, Seth; number 13, Aaron; and number 14, Kody. Their uniforms are royal purple and sparkly silver. Buzz calls them by name. To hear Big Earl introduce them, choose Learn football, and then Meet Sona Team.\n\n" +
"Calling plays\nPress a number to choose a play. You can press it while the voices are still talking. When the other team has the ball, choose a defense.\n\n" +
"Running with the ball\nTacklers come from the left, from the right, or from the front. Get away from them. Tackler on your left: press the Right arrow. Tackler on your right: press the Left arrow. Tackler in front: press the Up arrow to jump over.\n\n" +
"Passing\nYou have three receivers: left, middle and right. Listen to them call out. When one says \"I'm open\", throw to that side: Left arrow, Up arrow for the middle, or Right arrow. Do not throw to one who is covered. The Down arrow throws the ball away safely. If you wait too long, you are sacked.\n\n" +
"Kicking\nA tone moves from ear to ear. It is highest in the middle. Press Space when it is in the middle. Long kicks need better aim.\n\n" +
"Playing defense\nHere you go toward the sound. If the runner goes left, press the Left arrow. If he comes up the middle, press the Up arrow. If he goes right, press the Right arrow. Do the same when the ball is thrown. If you are very quick, you may intercept it.\n\n" +
"With a touch screen\nUse the big Left, Up, Right and Down buttons, or swipe on the football field picture. Tap the picture to kick. With a screen reader on a phone, the Relaxed pace is best, because it always waits for you.\n\n" +
"Sign in and save\nChoose your name, or make a new profile. A password is optional. Your game saves by itself after every choice, and in the middle of long plays too. Open the tab Sign In and Save to stay signed in, to see when your game was last saved, or to make a backup code. A backup code holds your whole game: your team, season, stars, records and badges. Copy it, and keep it somewhere safe, or send it to yourself. To use it on another phone or computer, open the game there and choose Bring back a saved game. A backup code never has your password in it.\n\n" +
"Levels\nIn the locker room, choose Levels. There are 50 football levels and 50 cheer levels, in 5 stages, from the backyard to the Sona Bowl. They start easy and get harder. In football you run, pass, kick and tackle, and in some levels you play the last minutes of a close game. In cheer levels the routines get longer and faster, and you also mirror them, or do them backwards. Each level gives you up to 3 stars. Pass a level to open the next one. If a level is too hard, the next one opens after 3 tries.\n\n" +
"Keys during a game\nS: the score, from Big Earl. D: the down, and where the ball is. T: the time left and time outs. C: a cheer from the cheerleaders. R: hear the screen again. P or Escape: pause. Number keys choose plays, and 0 calls a time out. Enter or Space skips the voices.\n\n" +
"Keys everywhere\nF1: help. F2: the reading voice on or off. F3: sounds on or off. F4: the recorded voices on or off. F5: repeat. Control and 1 to 5 open the tabs.\n\n" +
"Game settings\nPace: Relaxed waits for you as long as you like. Normal and Fast have a time limit. Difficulty: Rookie, Pro or Legend. The levels have their own difficulty. Style: Play it yourself, or Coach only, where you call the plays and your players do the rest. You can also set how long the game is, how much the commentators talk, and whether a teammate shouts the direction.\n\n" +
"The other teams, their players and the announcers are made up. The voices were made with a computer voice called Kokoro. The crowd, the cheers and the whistle were recorded at real American football games by Paulmcdonald, elisfkc, Ryan Dickey, SGT Jose Torres Jr and Thalan, and shared under Creative Commons licenses or in the public domain. Those teams have nothing to do with this game.";
