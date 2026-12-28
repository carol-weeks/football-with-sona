// SPDX-License-Identifier: AGPL-3.0-or-later
// Robot coaches play whole games, seasons and drills: node tests/test_football.js [games]
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const fs = require("fs"), path = require("path"), W = path.join(__dirname, "..", "www");
(0, eval)(["lines.js", "world.js", "football.js", "saves.js"].map(f => fs.readFileSync(path.join(W, f), "utf8").replace(/^"use strict";$/m, "")).join("\n;\n"));
const ok = (c, m) => { if (!c) throw new Error(m); };
const heard = {}; let screens = 0;
function look(scr) {
  screens++;
  ok(scr && scr.title && typeof scr.text === "string" && !/undefined|NaN|null/.test(scr.title + scr.text + scr.choices.map(c => c.label).join()), "bad text: " + JSON.stringify(scr));
  ok(scr.live || scr.choices.length || scr.input, "a dead end: " + scr.title); ok(scr.choices.length <= 10, "too many choices on " + scr.title);
  for (const t of scr.talk) { if (t.v) { ok(LINES[t.v], "no line " + t.v); heard[t.v] = 1; } else ok(t.s && fs.existsSync(path.join(W, "sfx", t.s + ".flac")), "no sound " + t.s); }
  return scr;
}
function sane(g) { ok(g.ball >= 1 && g.ball <= 99 && g.down >= 1 && g.down <= 4 && g.first > g.ball && g.first <= 100 && g.clock >= 0 && g.score[0] >= 0 && g.score.every(Number.isInteger) && Number.isInteger(g.ball), "bad game: " + JSON.stringify(g)); }
function runLive(st, skill) {
  let n = 0, out;
  while (st.page === "live") {
    ok(n++ < 4000, "a play that never ends: " + JSON.stringify(st.live));
    fieldOps(st, 800, 300).forEach(o => o[2].forEach(v => ok(Number.isFinite(v), "drawing " + JSON.stringify(o))));
    const k = robotKey(st, skill); out = k ? liveKey(st, k) : liveTick(st, 0.1);
    out.msgs.forEach(m => { if (m.voice) { ok(LINES[m.voice], "voice " + m.voice); heard[m.voice] = 1; } });
    ok(out.finished === (st.page !== "live"), "finished flag");
    if (n === 7 && st.page === "live") { const j = JSON.parse(JSON.stringify(st)); fixState(j); ok(j.page === "pause", "a saved play comes back paused"); }
  }
  return look(out.screen);
}
function playGame(st, scr, skill) {
  let n = 0;
  while (st.page !== "final") {
    ok(n++ < 900, "a game that never ends");
    if (st.game && st.page === "call") sane(st.game);
    if (n % 40 === 0) { const j = JSON.stringify(st); ok(JSON.stringify(fixState(JSON.parse(j))) === j || st.page === "live", "saving"); for (const k of ["s", "d", "t", "c"]) { const r = gameKey(st, k); if (r) { ok((r.talk.length || k === "c") && r.talk.every(x => LINES[x.v]) && r.text, "key " + k); r.talk.forEach(x => heard[x.v] = 1); } } look(view(st)); }
    if (st.page === "live") { scr = runLive(st, skill); continue; }
    if (st.page === "half" && scr.choices[1] && !st.game.showed) { const sc = st.game.score.join(); st.game.showed = 1; look(scr.choices[1].go()); ok(st.live.show, "the halftime show"); look(view(st).back()); look(view(st).choices[0].go()); scr = runLive(st, skill); ok(st.page === "half" && st.game.score.join() === sc, "back to halftime"); continue; }
    if (st.page !== "call") { scr = look(scr.choices[st.page === "conv" && st.game.score[0] % 3 === 0 ? 1 + ri(st, 0, 1) : 0].go()); continue; }
    const g = st.game; let c;
    if (g.poss === 0) {
      const need = g.first - g.ball, d = 117 - g.ball;
      if (g.down === 4 && !(g.q >= 4 && g.score[0] < g.score[1] && g.clock < 150)) c = d <= 48 ? 7 : need <= 1 && g.ball > 45 ? 6 : 8;
      else c = need > 7 ? ri(st, 2, 4) : ri(st, 0, 5);
      if (rnd(st) < 0.01) c = 9;
    } else c = ri(st, 0, rnd(st) < 0.03 ? 5 : 4);
    scr = look(scr.choices[c].go());
  }
  ok(st.game.score[0] !== st.game.score[1], "no ties"); return scr;
}
function fresh(seed, team) { const st = newState(seed); view(st).input.go("Casey"); leaveTutor(st); st.team = team || pick(st, TEAMS).k; st.page = "hub"; return st; }
const many = parseInt(process.argv[2], 10) || 60;
for (const [name, set, skill] of [["Rookie", { level: 1 }, 0.75], ["Pro, good player", { level: 2 }, 0.95], ["Pro, average player", { level: 2 }, 0.75], ["Rookie, beginner", {}, 0.5], ["Relaxed, perfect", { level: 2, pace: "relaxed" }, 1], ["Legend, good player", { level: 3, pace: "fast" }, 0.95], ["Coach only", { level: 2, style: "coach", chatter: "short" }, 1], ["Short quarters", { qlen: 2, spotter: false }, 0.8]]) {
  let w = 0, a = 0, b = 0, ot = 0, plays = [0, 0, 0, 0], fin = { run: 0, pass: 0, orun: 0, opass: 0, to: 0 }, pl = 0;
  for (let i = 0; i < many; i++) {
    const st = fresh(i * 7919 + 13); Object.assign(st.opts, set); let scr = look(newGame(st, pick(st, leagueKeys(st).filter(k => k !== st.team)))); scr = playGame(st, scr, skill);
    const g = st.game; w += g.score[0] > g.score[1]; a += g.score[0]; b += g.score[1]; ot += !!g.ot; fin.run += g.stat[0].run; fin.pass += g.stat[0].pass; fin.orun += g.stat[1].run; fin.opass += g.stat[1].pass; fin.to += g.stat[0].turn + g.stat[1].turn;
  }
  const f = x => Math.round(x / many); console.log(name + ": wins " + f(w * 100) + "%, score " + f(a) + " to " + f(b) + ", overtime " + ot + ", yards " + f(fin.run) + " run " + f(fin.pass) + " pass, them " + f(fin.orun) + " run " + f(fin.opass) + " pass, turnovers " + (fin.to / many).toFixed(1));
}
// Seasons, with a team of our own.
let champs = 0, po = 0;
for (let i = 0; i < 12; i++) {
  const st = newState(i + 500); let scr = look(view(st).input.go("Casey")); ok(st.page === "tutorask", "the tutorial is offered first"); scr = look(scr.choices[2].go()); ok(scr.title === "Choose your team" && !st.tutor, "team page");
  if (i % 2) { scr = look(scr.choices[9].go()); scr = look(scr.input.go("Tulsa")); scr = look(scr.choices[8].go()); scr = look(scr.choices[i % 8].go()); scr = look(scr.choices[1].go()); scr = look(scr.choices[1].go()); ok(st.team === "own" && st.badges.includes("own"), "own team"); }
  else { scr = look(scr.choices[8].go()); scr = look(scr.choices[2].go()); }
  ok(st.page === "hub", "locker room"); st.opts.qlen = 2; st.opts.level = 1; scr = look(scr.choices[1].go()); let games = 0;
  ok(new Set(st.season.weeks.map(w => w.find(m => m.includes(st.team)).find(k => k !== st.team))).size === 8, "eight different teams");
  while (!st.season.over) { scr = look(scr.choices[0].go()); scr = playGame(st, scr, 0.95); games++; ok(games < 12, "season length"); scr = look(scr.choices[0].go()); ok(st.page === "season", "season page"); look(scr.choices[1].go()); scr = look(view(Object.assign(st, { page: "season" }))); }
  champs += st.stats.titles; po += games > 8; look(view(Object.assign(st, { page: "records" })));
}
console.log("Seasons: 12 played, playoffs " + po + ", titles " + champs);
// Whatever team you choose, Sona Team waits in the Sona Bowl. Other games can be against any team.
{ let bowls = 0, early = 0;
  for (const t of TEAMS.map(t => t.k).concat("own")) for (let i = 0; i < 6; i++) {
    const st = fresh(i * 77 + 5, "owls"); if (t === "own") st.own = Object.assign({}, TEAMS[3], { k: "own", nick: i % 2 ? "sharks" : "sonateam", city: "Tulsa" }); st.team = t; const me = t === "sonateam" || (t === "own" && i % 2 === 0);
    const qs = look(look(view(st)).choices[0].go()); ok(st.page === "quick" && qs.choices.length === (me ? 2 : 3), "the other team is your choice"); if (!me) { look(qs.choices[2].go()); ok(st.game.t[1] === "sonateam", "or Sona Team"); } st.game = null;
    look(startLevel(st, 44)); ok(me ? nickKey(st, st.game.t[1]) !== "sonateam" : st.game.t[1] === "sonateam", "the last levels are against Sona Team"); leaveLevel(st);
    newSeason(st); const met = [];
    while (!st.season.over) { const o = seasonOpp(st); ok(o && o !== t, "somebody to play"); met.push(o); if (st.season.stage !== "season") { const all = st.season.bracket.flat(); ok(new Set(all).size === all.length && all.includes(t), "a team is in the playoffs one time"); } if (st.season.stage === "bowl") { bowls++; if (!me) ok(o === "sonateam", "the Sona Bowl is against " + o); } st.game = { t: [t, o], score: [21, i < 3 ? 0 : 20], kind: "season" }; seasonResult(st, true); }
    ok(met.length === 11 && new Set(met.slice(0, 8)).size === 8 && (me || (met[10] === "sonateam" && met[8] !== "sonateam" && met[9] !== "sonateam")), "Sona Team last: " + met); if (met.slice(0, 8).includes("sonateam")) early++; st.game = null; look(view(Object.assign(st, { page: "season" })));
  }
  function startLevel(st, n) { st.levels.f[n - 1] = 1; return openLevel(st, "f", n).choices[0].go(); }
  console.log("Sona Team: " + bowls + " Sona Bowls, and " + early + " seasons met it earlier too"); }
// Practice, lessons, settings, pausing.
{ const st = fresh(5); let scr = look(view(st));
  for (const l of [5, 6]) { st.page = "hub"; scr = look(look(view(st)).choices[5].go()); if (l === 6) scr = look(scr.choices[scr.choices.length - 2].go()); else { scr = look(scr.choices[scr.choices.length - 1].go()); ok(scr.talk.filter(t => /^s_meet_/.test(t.v)).length === 14 && scr.text.includes("Number 1, Chase, captain.\nNumber 2, Josh, co-captain.\nNumber 3, Carol.") && scr.text.includes("Number 12, Seth.\nNumber 13, Aaron.\nNumber 14, Kody."), "all 14 players"); look(scr.choices[0].go()); scr = look(view(st).choices[1].go()); } for (let i = 0; i < scr.choices.length - (l === 5 ? 1 : 0); i++) { st.page = l === 5 ? "learn" : "sounds"; look(view(st).choices[i].go()); } }
  for (let d = 0; d < 5; d++) for (let i = 0; i < 25; i++) { st.page = "practice"; look(view(st).choices[d].go()); scr = runLive(st, 0.9); ok(st.page === "drilldone", "drill " + d); }
  st.page = "opts"; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) look(view(st).choices[i].go());
  look(newGame(st, "owls" === st.team ? "moose" : "owls")); look(view(st).back()); ok(st.page === "pause", "pause"); look(view(st).choices[0].go()); ok(st.page === "toss", "back to the toss"); look(view(st).choices[0].go()); look(view(st).back()); look(look(view(st).choices[3].go()).choices[1].go()); ok(st.page === "pause", "back from meeting the team"); look(view(st).choices[4].go()); ok(st.page === "hub", "hub"); look(view(st).choices[0].go()); ok(["call"].includes(st.page), "the game goes on"); }
// The tutorial: listen and read, with every try, before there is a team, from the locker room, and in the middle of a game.
{ let tries = 0;
  const shapes = st => { for (const [w, h] of [[960, 380], [360, 142]]) fieldOps(st, w, h).forEach(o => { ok(["rect", "circle", "text", "poly"].includes(o[0]), "a shape"); o[2].forEach(v => ok(Number.isFinite(v), "drawing " + JSON.stringify(o))); }); };
  for (const how of [0, 1]) for (const where of ["new", "learn", "game", "play"]) for (const skill of [1, 0]) {
    const st = newState(60 + how); let scr = look(view(st).input.go("Casey")); ok(st.page === "tutorask" && scr.choices.length === 3, "asks first");
    if (where !== "new") { leaveTutor(st); st.team = where === "learn" ? "sonateam" : "owls"; st.page = "hub"; if (where === "learn") { st.page = "learn"; scr = look(look(view(st)).choices[0].go()); } else { look(newGame(st, "moose")); look(toss(st, "heads")); if (where === "play") { st.game.poss = 0; st.opts.style = "play"; for (let i = 0; i < 20 && st.page !== "live"; i++) look(st.page === "call" ? callOffense(st, "inside") : view(st).choices[0].go()); ok(st.page === "live", "in a play"); } scr = look(openTutor(st)); } }
    const from = st.tutor.from, was = JSON.stringify([st.game, st.live]); scr = look(scr.choices[how].go());
    for (let n = 0; n < TUTOR.length; n++) {
      ok(st.page === "tutor" && st.tutor.step === n && scr.picture && scr.title.startsWith("Step " + (n + 1) + " of 9"), "step " + n + " " + scr.title); shapes(st); ok(how ? !scr.talk.length && !scr.auto : scr.talk.length && !!scr.auto === (!TUTOR[n].try && n < 8), "listen or read"); TUTOR[n].say.filter(x => x[1] !== ":").forEach(x => ok(scr.text.includes(LINES["k_tut_" + x]), "the words are on the screen: " + x));
      ok(JSON.stringify(fixState(JSON.parse(JSON.stringify(st)))) === JSON.stringify(st), "saving the tutorial"); const t = scr.choices.find(c => c.label.startsWith("Try it now"));
      ok(!!t === (!!TUTOR[n].try && where !== "play"), "try it"); const other = look(scr.choices.find(c => /instead$/.test(c.label)).go()); ok(!!other.talk.length === !!how, "the other way"); scr = look(other.choices.find(c => /instead$/.test(c.label)).go());
      if (t) { look(t.go()); ok(st.page === "live" && paceOf(st) === "relaxed", "the game waits"); shapes(st); look(view(st).back()); ok(st.page === "pause", "pause a try"); const b = JSON.parse(JSON.stringify(st)); look(look(view(b)).choices[1].go()); ok(b.page === "tutor" && !b.live && !b.tutor.trying, "back to the tutorial"); look(view(st).choices[0].go()); scr = runLive(st, skill); ok(st.page === "tutortry" && !st.live && !st.tutor.trying, "after a try"); look(scr.choices[2].go()); st.page = "tutortry"; scr = look(view(st)); look(scr.choices[1].go()); scr = runLive(st, 1); tries++; }
      if (scr.auto) { const c = JSON.stringify(st); look(scr.auto()); ok(st.tutor.step === n + 1, "goes on by itself"); Object.assign(st, JSON.parse(c)); } scr = look(scr.choices[0].go());
    }
    ok(!st.tutor && st.page === (where === "new" ? "teams" : from), "back where you were: " + st.page); ok(where === "new" || JSON.stringify([st.game, st.live]) === was, "your game waits"); ok(!st.stats.games, "no game counted");
  }
  const st = newState(3); let scr = view(st).input.go("Casey"); scr = scr.choices[0].go(); for (let i = 0; i < 3; i++) scr = scr.choices[0].go(); ok(look(scr.choices[2].go()).title.startsWith("Step 3"), "the step before"); scr = look(view(st).back()); ok(st.page === "tutorask", "Escape"); scr = scr.choices[1].go(); look(scr.choices[scr.choices.length - 1].go()); ok(st.page === "teams", "skip the rest");
  console.log("Tutorial: 9 steps, listen and read, " + tries + " tries"); }
// Training camp: every lesson, by good and bad pupils, at every pace.
{ let stars = 0, n = 0;
  for (const [skill, pc] of [[1, "relaxed"], [1, "normal"], [1, "fast"], [0.8, "normal"], [0.5, "normal"], [0, "fast"]]) for (let i = 0; i < 6; i++) {
    const st = fresh(900 + i * 31, "sonateam"); st.opts.pace = pc; st.opts.level = 1 + i % 3; for (const [door, CL] of [[2, CAMP], [3, SQUAD]]) { st.page = "hub"; const home = door === 2 ? "camp" : "squad"; let scr = look(look(view(st)).choices[door].go()); ok(st.page === home && scr.choices.length === CL.length, "the camp page");
    for (let l = 0; l < CL.length; l++) {
      st.page = home; scr = look(view(st).choices[l].go()); ok(st.page === "lessonstart" && scr.talk.length, "the coach explains"); look(scr.choices[1].go()); scr = look(scr.choices[0].go()); let guard = 0;
      while (st.page !== "lessondone") {
        ok(guard++ < 40, "a lesson that never ends");
        if (st.page === "live") { if (guard === 3) { look(view(st).back()); ok(st.page === "pause", "pause a lesson"); look(view(st).choices[0].go()); } scr = runLive(st, skill); }
        else if (st.page === "question") { const x = st.train.list[st.train.n], right = st.train.order.indexOf(x[0] === "call" ? 0 : x[1]); ok(right >= 0 && new Set(scr.choices.map(c => c.label)).size === scr.choices.length, "the right answer is there once"); const ask = LINES[{ ref: "r_", call: "k_ask_", pick: "j_ask_" }[x[0]] + x[1] + "_1"]; ok(scr.text.split(ask).length === 2 && look(view(st)).text.split(ask).length === 2, "the question is shown one time"); look(scr.choices[scr.choices.length - 1].go()); scr = look(scr.choices[rnd(st) < skill ? right : (right + 1) % st.train.order.length].go()); }
        else { ok(st.page === "nexttry", "page " + st.page); ok(JSON.stringify(fixState(JSON.parse(JSON.stringify(st)))) === JSON.stringify(st), "saving a lesson"); if (guard % 7 === 0) look(scr.choices[1].go()); scr = look(scr.choices[0].go()); }
      }
      const T = st.train; ok(T.n === T.list.length && T.stars === Math.max(0, 3 - (T.n - T.right)), "stars"); if (skill === 1 && T.id !== "kick" && T.id !== "final") ok(T.stars === 3, "a perfect pupil gets 3 stars in " + T.id + " " + pc + ": " + T.right); if (!skill && T.id !== "kick") ok(!T.stars, "wrong answers get no stars in " + T.id + ": " + T.right);
      stars += T.stars; n++;
    }
    } const c = campCount(st); ok((campCount(st, SQUAD).passed === 5) === st.badges.includes("squad"), "cheer badge"); ok((c.passed === 10) === st.badges.includes("camp") && (c.stars === 30) === st.badges.includes("campstar"), "camp badges"); look(view(Object.assign(st, { page: "records" })));
  }
  const old = JSON.parse(JSON.stringify(fresh(3, "owls"))); delete old.camp; delete old.train; ok(look(view(fixState(old))), "an older saved game still opens");
  console.log("Training: " + n + " lessons, " + (stars / n).toFixed(1) + " stars each"); }
{ // Rare things: a kick that is too long, a big lead, overtime by hand, the declined penalty.
  const st = fresh(77, "owls"); st.opts.style = "coach"; const go2 = (f, n) => { for (let i = 0; i < n; i++) { look(newGame(st, "moose")); look(toss(st, "heads")); f(st.game, i); } };
  go2(g => { g.poss = 0; g.ball = 40; g.first = 50; g.score = [24, 0]; look(startKick(st, 77, false)); }, 3); go2(g => { g.poss = 0; g.ball = 85; g.first = 95; g.score = [24, 0]; look(startKick(st, 30, false)); }, 30);
  go2(g => { g.poss = 0; g.ball = 40; g.first = 50; g.down = 1; look(settle(st, { kind: "run", off: 0, play: "inside", yds: -2, e: 0 })); sane(g); }, 90);
  go2(g => { g.q = 5; g.clock = 0; g.ot = { had: [false, false], sudden: false, started: true }; const r = gameKey(st, "t"); r.talk.forEach(t => heard[t.v] = 1); }, 1); }
// Levels: all 50 football and 50 cheer levels, by players of different skill, at every pace. Your own game waits.
{ let all = 0, tries = 0; const lost = {};
  for (const [skill, pc] of [[1, "relaxed"], [1, "normal"], [0.95, "fast"], [0.8, "normal"], [0, "normal"]]) {
    const st = fresh(4000 + skill * 100, "sonateam"); st.opts.pace = pc; look(newGame(st, "moose")); look(toss(st, "heads")); const own = JSON.stringify(st.game); let scr; st.page = "hub";
    scr = look(look(view(st)).choices[6].go()); ok(st.page === "levels", "the levels page");
    for (const k of ["f", "c"]) {
      st.page = "levels"; scr = look(view(st).choices[k === "f" ? 0 : 1].go()); look(scr.choices[2].go()); ok(look(view(st).choices[4].go()).text.includes("locked"), "a locked level"); st.page = "stages"; let n = 0;
      while (nextLevel(st, k) >= 0 && n++ < 400) {
        const lv = nextLevel(st, k), first = !levelOpen(st, k, lv + 1); if (st.levels["t" + k][lv] >= 3) { if (lv === 49 || !skill && n > 60) break; }
        scr = look(openLevel(st, k, lv)); look(scr.choices[1].go()); scr = look(scr.choices[0].go()); let guard = 0; tries++;
        while (st.page !== "lessondone") {
          ok(guard++ < 300, "a level that never ends"); if (guard === 2 && n % 9 === 0 && scr.back) { look(scr.back()); if (st.page === "pause") { const c = JSON.parse(JSON.stringify(st)); const away = look(view(c)).choices.find(x => x.label === "Leave this level"); ok(away, "leave the level"); look(away.go()); ok(c.page === "levellist" && JSON.stringify(c.game) === own, "leaving gives your game back"); scr = look(view(st).choices[0].go()); } else scr = look(view(Object.assign(st, { page: "nexttry" }))); }
          if (st.page === "live") scr = runLive(st, skill); else if (st.page === "question") { const right = st.train.order.indexOf(st.train.list[st.train.n][1]); scr = look(scr.choices[rnd(st) < skill ? right : (right + 1) % 3].go()); }
          else if (st.page === "call") { sane(st.game); const g = st.game; scr = look(scr.choices[g.poss ? ri(st, 0, 4) : g.down === 4 && 117 - g.ball < 50 ? 7 : ri(st, 1, 3)].go()); } else if (st.page === "nexttry") scr = look(scr.choices[0].go());
        }
        ok(JSON.stringify(st.game) === own && !st.kept, "your own game is back"); all += st.train.stars; const kind = LEVEL_KINDS[k][lv % 10][0]; if (!st.train.stars) lost[kind + " " + skill] = (lost[kind + " " + skill] || 0) + 1;
        if (skill === 1 && !["kick", "score", "stop", "mix"].includes(kind)) ok(st.train.stars === 3, "a perfect player passes " + k + lv + ": " + JSON.stringify(st.train)); if (!skill && !["kick", "score", "stop"].includes(kind)) ok(!st.train.stars, "always wrong does not pass");
        if (st.train.stars || st.levels["t" + k][lv] >= 3) { ok(lv === 49 || levelOpen(st, k, lv + 1), "the next level is open"); if (lv === 49) { if (!st.train.stars) break; } else if (!st.levels[k][lv]) st.levels[k][lv] = 1; }
      }
      if (skill === 1) ok(levelCount(st, k).passed === 50 && st.badges.includes("lv" + k + "50") && st.badges.includes("lv" + k + "10"), "all levels passed " + levelCount(st, k).passed); st.page = "stages"; scr = look(view(st)); for (let i = 0; i < 5; i++) { st.page = "stages"; const v = view(st).choices; look(v[v.length - 5 + i].go()); } look(view(Object.assign(st, { page: "records" })));
    }
  }
  console.log("Levels: " + tries + " played, " + (all / tries).toFixed(1) + " stars each. Not passed: " + JSON.stringify(lost)); }
// Backup codes: every kind of saved game comes back the same, and bad codes are refused in plain words.
{ const st = newState(4); view(st).input.go("Zoë 李 🏈"); st.tutor = null; st.team = "owls"; st.page = "hub"; st.camp = { foot: 3 }; newSeason(st); let scr = view(st).choices[1].go(); scr = scr.choices[0].go(); scr = scr.choices[0].go(); let n = 0;
  while (st.page !== "live" && n++ < 200) scr = scr.choices[0].go();
  const code = makeBackup("Zoë", st), b = readBackup("  My code:\n" + code.replace(/(.{60})/g, "$1\n") + "\n"); ok(!b.error && b.name === "Zoë" && b.game.name === st.name && b.game.page === "pause" && b.game.camp.foot === 3, "a backup in the middle of a play: " + b.error);
  ok(JSON.stringify(b.game.season) === JSON.stringify(st.season) && JSON.stringify(b.game.game.score) === JSON.stringify(st.game.score), "the same season"); look(view(b.game)); look(view(b.game).choices[0].go());
  const evil = f => { const x = JSON.parse(JSON.stringify(st)); f(x); return makeBackup("x", x); };
  for (const bad of ["", "hello", code.slice(0, -9), code.replace(/.$/, c => c === "A" ? "B" : "A"), makeBackup("x", null), makeBackup("x", {}), makeBackup("x", 5), evil(x => { x.name = ""; }), evil(x => { x.name = { a: 1 }; }), evil(x => { x.stats.wins = "<b>"; }), evil(x => { x.opts.pace = "warp"; }), evil(x => { x.game = { t: 1 }; }), evil(x => { x.v = 9; })]) { const r = readBackup(bad); ok(r.error && !r.game && /^[A-Z].*\.$/.test(r.error), "a bad code is refused: " + bad.slice(0, 30)); }
  ok(freeName("Sam", { sam: 1, "Sam 2": 1 }) === "Sam 3" && /today at \d+:\d\d [AP]M\.$/.test(savedText(Date.now())), "names and times"); console.log("Backup codes: " + code.length + " letters for a season in the middle of a play"); }
// Sona Team players: every one of them is named, on both sides of the ball, and nobody on Sona Team is called "he".
{ const heardX = {}; const word = /\b(he|she|him|her|his|he's|he'll|she's)\b/i; for (const k of Object.keys(LINES)) if (/^(p_x_|s_meet|s_caps|q_run)/.test(k)) ok(!word.test(LINES[k]), k);
  const about = /^(p_(return|bigreturn|runstuff|runloss|runmid|runbig|passshort|passmid|passbig|incomplete|away|sack|tdrun|tdpass|punt))_\d/;
  for (let i = 0; i < 40; i++) { const st = fresh(i * 31 + 9, i % 2 ? "sonateam" : "owls"); st.opts.style = "coach"; let scr = look(newGame(st, i % 2 ? "owls" : "sonateam")), n = 0, sona = i % 2 ? 0 : 1; ok(scr.talk.some(t => t.v === "s_caps_1"), "the captains");
    while (st.page !== "final" && n++ < 900) { const off = st.game.poss, call = st.page === "call"; scr = look(scr.choices[call && !st.game.poss ? (st.game.down === 4 ? (st.game.ball > 60 ? 7 : 8) : ri(st, 0, 5)) : 0].go()); for (const t of scr.talk) if (/^p_x_/.test(t.v || "")) heardX[t.v] = 1; if (call && off === sona && scr.talk.length && about.test(scr.talk.map(t => t.v || "").find(v => about.test(v) || /^p_x_/.test(v)) || "")) throw new Error("no name for Sona Team: " + scr.talk.map(t => t.v).join(" ")); } }
  for (let i = 0; i < 16; i++) { const st = fresh(i * 17 + 3, i % 2 ? "sonateam" : "owls"); st.opts.level = 2; playGame(st, look(newGame(st, i % 2 ? "owls" : "sonateam")), 0.7); }
  Object.keys(heard).forEach(k => { if (/^p_x_/.test(k)) heardX[k] = 1; });
  const st = fresh(1, "owls"); newGame(st, "moose"); ok(!named(st, 0, "run") && !named(st, 1, "run"), "other teams have no names"); const want = Object.keys(LINES).filter(k => /^p_x_/.test(k)), miss = Object.keys(NAMED).concat(Object.keys(PASSER)).filter(e => !want.some(k => k.startsWith("p_x_" + e + "_") && heardX[k])); ok(!miss.length || miss.join() === "tddef", "never said: " + miss); ok(ROSTER.every(r => Object.keys(heardX).some(k => k.endsWith("_" + r[0].toLowerCase()))), "everybody plays");
  console.log("Players: " + Object.keys(heardX).length + " of " + want.length + " name lines heard"); }
const all = Object.keys(LINES), never = Object.keys(GROUPS).filter(g => !GROUPS[g].some((_, i) => heard[g + "_" + (i + 1)]));
ok(!never.length, "never heard: " + never.join(" "));
console.log("OK: " + screens + " screens, " + Object.keys(heard).length + " of " + all.length + " lines heard");
