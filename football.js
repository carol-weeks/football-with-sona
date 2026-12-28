// SPDX-License-Identifier: AGPL-3.0-or-later
// Football with Sona: the game engine. view(state) returns a screen: { title, text, prompt, talk, choices, input, back, live, field }.
// talk is what is heard: recorded lines { v: id } and sounds { s: name }. liveTick and liveKey run a play in real time.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
function makeRng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rnd(st) { st.seed = (st.seed + 0x6D2B79F5) >>> 0; var t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function ri(st, lo, hi) { return lo + Math.floor(rnd(st) * (hi - lo + 1)); }
function pick(st, list) { return list[Math.floor(rnd(st) * list.length)]; }
function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
var SIDES = ["l", "m", "r"], SIDE_NAME = { l: "left", m: "middle", r: "right" }, KEY_SIDE = { left: "l", up: "m", right: "r" };

function newState(seed) {
  return { v: 1, seed: seed >>> 0, name: "", team: null, own: null, page: "start", opts: { pace: "normal", level: 1, qlen: 4, style: "play", chatter: "full", spotter: true, squad: true },
    stats: { games: 0, wins: 0, losses: 0, points: 0, tds: 0, best: 0, longRun: 0, longPass: 0, longKick: 0, ints: 0, sacks: 0, seasons: 0, titles: 0, streak: 0 }, badges: [], game: null, season: null, live: null, pageNo: 0, camp: {}, train: null, levels: { f: {}, c: {}, tf: {}, tc: {} }, kept: null, tutor: null };
}
function fixState(s) {
  if (!s || s.v !== 1) return null;
  var d = newState(1), k;
  for (k in d) if (!(k in s)) s[k] = d[k];
  for (k in d.opts) if (!(k in s.opts)) s.opts[k] = d.opts[k];
  for (k in d.stats) if (!(k in s.stats)) s.stats[k] = d.stats[k];
  if (s.page === "live") s.page = "pause";   // a play you left in the middle waits for you
  return s;
}

// How hard it is: 1 Rookie, 2 Pro, 3 Legend. The levels have their own, from 1 to 3 in small steps.
function hard(st) { return (st.live && st.live.hard) || (st.game && st.game.kind === "level" && st.game.hard) || st.opts.level; }

// ---- What is heard ------------------------------------------------------------------------------------
var TALK = [];
function line(id) { if (LINES[id]) TALK.push({ v: id }); }
// st.neutral: the play is about Sona Team, so lines with "he" are left out.
var HE = /\b(he|him|his|he's|he'll)\b/i;
function any(st, group) {
  var g = GROUPS[group], last = (st.lastSaid = st.lastSaid || {}), n = ri(st, 1, g.length), i;
  if (st.neutral) { for (i = 0; i < g.length && HE.test(g[n - 1]); i++) n = n % g.length + 1; if (HE.test(g[n - 1])) return; last[group] = n; line(group + "_" + n); return; }
  if (g.length > 1 && last[group] === n) n = n % g.length + 1; last[group] = n; line(group + "_" + n);
}
var CHEERS = ["cheer", "cheer2", "cheer3"], cheers = 0;   // three real touchdown crowds take turns
function snd(name, wait) { if (name === "cheer") name = CHEERS[cheers++ % 3]; TALK.push({ s: name, wait: !!wait }); }
function color(st, group, chance) { if (st.opts.chatter === "full" && rnd(st) < chance) any(st, group); }
function squad(st, group, chance) { if (st.opts.squad && rnd(st) < chance) any(st, group); }   // the cheerleaders
function squadGo(st) { if (st.opts.squad) line("h_go_" + nickKey(st, st.team)); }
function talkText(talk) {
  var out = [], who = "", c, i;
  for (i = 0; i < talk.length; i++) {
    if (!talk[i].v) continue;
    c = talk[i].v.charAt(0);
    if (c === who) out[out.length - 1] += " " + LINES[talk[i].v]; else out.push(CAST[c].split(",")[0] + ": " + LINES[talk[i].v]);
    who = c;
  }
  return out.join("\n");
}

// ---- Teams --------------------------------------------------------------------------------------------
function teamOf(st, k) { if (st.own && k === "own") return st.own; for (var i = 0; i < TEAMS.length; i++) if (TEAMS[i].k === k) return TEAMS[i]; return TEAMS[0]; }
function nickKey(st, k) { return k === "own" ? st.own.nick : k; }
function nickName(st, k) { return NICKS[nickKey(st, k)]; }
function fullName(st, k) { return (teamOf(st, k).city + " " + nickName(st, k)).trim(); }
function stars(t) { return "Running " + t.run + ", passing " + t.pass + ", defense " + t.def + ", kicking " + t.kick + ", out of 5"; }
function leagueKeys(st) { var a = TEAMS.map(function (t) { return t.k; }); if (st.own) { a = a.filter(function (k) { return k !== st.own.nick; }).slice(0, 15); a.push("own"); } return a; }
// Sona Team waits in the Sona Bowl, whatever team you choose. If you are Sona Team yourself, there is no rival, and you pick one.
function rival(st) { return nickKey(st, st.team) === "sonateam" ? null : "sonateam"; }
function quickGame(st) { st.page = "quick"; st.pageNo = 0; return view(st); }
function theyHave(st, k) { return nickKey(st, k) === "sonateam" ? "Sona Team has" : "The " + nickName(st, k) + " have"; }

// ---- The Sona Team players ----------------------------------------------------------------------------
function isSona(st, i) { return nickKey(st, st.game.t[i]) === "sonateam"; }
// Buzz names a player of team i, when that is Sona Team. Says whether that happened. The captains throw the ball.
function named(st, i, what) {
  if (!isSona(st, i)) return false;
  var n = PASSER[what] ? ri(st, 0, 1) : ri(st, 0, ROSTER.length - 1);
  if (!PASSER[what] && n === st.lastWho) n = (n + 1) % ROSTER.length;
  st.lastWho = n; st.game.who = n; line("p_x_" + what + "_" + ROSTER[n][0].toLowerCase()); return true;
}
function rosterText() { return ROSTER.map(function (r, i) { return "Number " + (i + 1) + ", " + r[0] + (r[1] ? ", " + r[1] : "") + "."; }).join("\n"); }

// ---- Badges -------------------------------------------------------------------------------------------
function award(st, id) { if (st.badges.indexOf(id) >= 0) return; st.badges.push(id); (st.newBadges = st.newBadges || []).push(id); }
function badgeText(st) { var n = st.newBadges || []; st.newBadges = []; return n.map(function (b) { return "You earned the badge " + BADGES[b] + "."; }).join(" "); }

// ---- Starting a game ----------------------------------------------------------------------------------
function newGame(st, opp, kind) {
  st.live = null;
  st.game = { t: [st.team, opp], kind: kind || "quick", score: [0, 0], q: 1, clock: st.opts.qlen * 60, poss: 0, ball: 25, down: 1, first: 35, to: [3, 3], opener: 0, kick: -1, conv: -1, running: false, ot: null, done: false, half: null, fresh: true, warned: false,
    stat: [0, 1].map(function () { return { run: 0, pass: 0, first: 0, turn: 0, sacks: 0, tds: 0, pen: 0 }; }) };
  st.page = "toss"; TALK = [];
  line(kind === "bowl" ? "p_bowl_1" : ""); if (kind === "playoff") line("p_playoff_1"); if (!kind || kind === "quick" || kind === "season") any(st, "p_hello");
  snd("cheer"); color(st, "c_hello", 0.8); line("s_welcome_1"); line("s_" + nickKey(st, st.team)); line("s_" + nickKey(st, opp)); if (isSona(st, 0) || isSona(st, 1)) line("s_caps_1"); squadGo(st); squad(st, "h_start", 0.4); snd("whistle", true); line("r_toss_1");
  return view(st);
}
function toss(st, call) {
  var g = st.game, heads = rnd(st) < 0.5, won = heads === (call === "heads");
  snd("coin", true); line(heads ? "r_heads_1" : "r_tails_1"); line(won ? "r_wontoss_1" : "r_losttoss_1");
  g.opener = won ? 0 : 1; line("r_rec_" + nickKey(st, g.t[g.opener]));
  g.kick = 1 - g.opener; st.page = "call"; return next(st);
}

// ---- Moving the game along ----------------------------------------------------------------------------
function ddTalk(st) {
  var g = st.game, n = g.first - g.ball;
  line("p_d" + g.down + "_" + (g.first >= 100 ? "g" : n > 25 ? "l" : n));
  line(g.ball === 50 ? "p_mid" : g.ball < 50 ? "p_own_" + g.ball : "p_opp_" + (100 - g.ball));
}
function scoreTalk(st, final) {
  var g = st.game, a = g.score[0], b = g.score[1];
  line(final ? "s_final_1" : "s_score_1");
  line("s_" + nickKey(st, g.t[0])); line("s_num_" + Math.min(99, a)); line("s_" + nickKey(st, g.t[1])); line("s_num_" + Math.min(99, b));
  if (!final) line(a === b ? "s_tied_1" : "s_lead_" + nickKey(st, g.t[a > b ? 0 : 1]));
}
function clockTalk(g) { if (g.q > 4) line("s_ot_1"); else if (g.clock <= 0) line("s_zero_1"); else line("s_q" + g.q + "_" + Math.min(10, Math.floor(g.clock / 60))); }
function clockText(g) { return g.q > 4 ? "Overtime" : Math.floor(g.clock / 60) + ":" + ("0" + Math.floor(g.clock % 60)).slice(-2) + " left in the " + QUARTERS[g.q]; }
function setBall(g, team, ball) { g.poss = team; g.ball = clamp(Math.round(ball), 1, 99); g.down = 1; g.first = Math.min(100, g.ball + 10); g.fresh = true; }
function change(st, team, ball) { var g = st.game; if (g.ot) g.ot.had[g.poss] = true; setBall(g, team, ball); }
function trailing(g, i) { return g.score[i] < g.score[1 - i]; }
function spend(g, sec) { if (g.q <= 4) g.clock = Math.max(0, g.clock - sec); }

function kickoff(st) {
  var g = st.game, to = 1 - g.kick, r = rnd(st);
  g.kick = -1; g.who = null; st.neutral = isSona(st, to); snd("whistle", true); any(st, "p_kickoff"); snd("kick");
  if (g.ot) g.ot.had[1 - to] = g.ot.had[1 - to] || g.ot.started; if (g.ot) g.ot.started = true;
  if (r < 0.5) { any(st, "p_touchback"); setBall(g, to, 25); }
  else if (r < 0.95) { if (!named(st, to, "ret")) any(st, "p_return"); snd("tackle"); setBall(g, to, ri(st, 18, 37)); spend(g, 6); }
  else { if (!named(st, to, "retbig")) any(st, "p_bigreturn"); snd(to === 0 ? "cheer" : "groan"); setBall(g, to, ri(st, 48, 72)); spend(g, 9); }
  g.running = false;
}
function next(st) {
  var g = st.game, guard = 0;
  st.live = null; st.neutral = false;
  while (guard++ < 30) {
    if (g.kind === "level" && (g.score[0] !== g.from[0] || g.score[1] !== g.from[1] || g.poss !== g.side || g.clock <= 0)) return driveDone(st);
    // Overtime ends when both teams had a chance, or the defense scored.
    if (g.ot && g.score[0] !== g.score[1] && (g.ot.sudden || (g.ot.had[0] && g.ot.had[1]))) return finishGame(st);
    if (g.conv >= 0) {
      if (g.conv === 0) { st.page = "conv"; return view(st); }
      cpuTry(st); continue;
    }
    if (g.q <= 4 && g.clock <= 0) {
      if (g.q === 1 || g.q === 3) { snd("whistle", true); line(g.q === 1 ? "r_endq1_1" : "r_endq3_1"); g.q++; g.clock = st.opts.qlen * 60; g.running = false; g.warned = false; if (st.opts.chatter === "full" || g.kick < 0) scoreTalk(st); if (trailing(g, 0)) squad(st, "h_behind", 0.8); continue; }
      if (g.q === 2) {
        snd("whistle", true); line("r_endhalf_1"); any(st, "p_half"); scoreTalk(st); color(st, "c_half", 0.7); squad(st, "h_half", 1); snd("band"); if (st.opts.squad) line("j_show_1");
        g.half = g.score.slice(); st.page = "half"; return view(st);
      }
      if (g.score[0] === g.score[1]) {
        snd("whistle", true); any(st, "p_ot"); line("r_ot_1"); g.q = 5; g.clock = 0; g.ot = { had: [false, false], sudden: false, started: false }; g.to = [2, 2]; g.kick = ri(st, 0, 1); continue;
      }
      return finishGame(st);
    }
    if (g.kick >= 0) { kickoff(st); continue; }
    if (g.poss === 1 && g.down === 4) { if (cpuFourth(st)) continue; }
    st.page = "call";
    if (g.fresh) { if (g.down === 1 && g.poss !== g.lastPoss) line("p_ball_" + nickKey(st, g.t[g.poss])); g.fresh = false; g.lastPoss = g.poss; }
    if (g.poss === 1 && g.down === 3) squad(st, "h_def", 0.4);
    ddTalk(st);
    if (g.down === 4 && g.poss === 0) color(st, "p_fourth", 0.5);
    else if (g.ball >= 85 && g.down === 1) color(st, "p_redzone", 0.4);
    if (g.q === 4 && g.clock < 240 && Math.abs(g.score[0] - g.score[1]) <= 7) color(st, "c_close", 0.12);
    return view(st);
  }
  throw new Error("the game did not move on");
}
function finishGame(st) {
  var g = st.game, won = g.score[0] > g.score[1], w = won ? 0 : 1, s = st.stats;
  g.done = true; snd("whistle", true); if (g.q <= 4) line("r_endgame_1"); any(st, "p_final"); line("p_win_" + nickKey(st, g.t[w])); snd(won ? "cheer" : "groan"); squad(st, won ? "h_win" : "h_lose", 1); scoreTalk(st, true); any(st, "c_final");
  s.games++; s.points += g.score[0]; s.best = Math.max(s.best, g.score[0]); award(st, "firstgame");
  if (won) {
    s.wins++; s.streak++; award(st, "firstwin"); if (s.wins >= 10) award(st, "ten");
    if (!g.score[1]) award(st, "shutout"); if (g.half && g.half[0] < g.half[1]) award(st, "comeback"); if (g.ot) award(st, "overtime");
  } else { s.losses++; s.streak = 0; }
  if (g.score[0] >= 50) award(st, "fifty");
  if (g.kind !== "quick" && st.season) seasonResult(st, won); else any(st, "p_bye");
  snd("band"); st.page = "final"; return view(st);
}

// ---- The other team decides ---------------------------------------------------------------------------
function edgeOf(st, off, play, def, passing) {
  var g = st.game, o = teamOf(st, g.t[off]), d = teamOf(st, g.t[1 - off]), e = EDGE[play][["balanced", "run", "short", "deep", "blitz"].indexOf(def)];
  e += ((passing ? o.pass : o.run) - d.def) * 0.35;
  e += (off === 1 ? 1 : -1) * (hard(st) - 2) * 0.6;   // Rookie helps you, Legend helps them
  return e;
}
function isPass(p) { return p === "quick" || p === "medium" || p === "deep" || p === "fake"; }
function cpuDefense(st) {
  var g = st.game, n = g.first - g.ball, r = rnd(st);
  if (g.down >= 3 && n > 6) return r < 0.35 ? "deep" : r < 0.6 ? "short" : r < 0.8 ? "blitz" : "balanced";
  if (n <= 3) return r < 0.5 ? "run" : r < 0.7 ? "short" : r < 0.85 ? "blitz" : "balanced";
  return r < 0.35 ? "balanced" : r < 0.58 ? "run" : r < 0.76 ? "short" : r < 0.89 ? "deep" : "blitz";
}
function cpuPlay(st) {
  var g = st.game, n = g.first - g.ball, r = rnd(st), late = g.q === 4 && g.clock < 150 && trailing(g, 1), t = teamOf(st, g.t[1]), lean = (t.run - t.pass) * 0.06;
  if (late) return r < 0.2 ? "quick" : r < 0.6 ? "medium" : "deep";
  if (n <= 1) return r < 0.5 ? "sneak" : r < 0.8 ? "inside" : "fake";
  if (g.down === 3 && n >= 6) return r < 0.12 ? "outside" : r < 0.3 ? "quick" : r < 0.75 ? "medium" : "deep";
  return r < 0.28 + lean ? "inside" : r < 0.48 + lean ? "outside" : r < 0.67 ? "quick" : r < 0.84 ? "medium" : r < 0.92 ? "deep" : "fake";
}
function kickOdds(st, k, dist) { return clamp(1.12 - (dist - 18) * 0.0155 + (teamOf(st, k).kick - 3) * 0.05, 0.05, 0.98); }
function cpuFourth(st) {
  var g = st.game, n = g.first - g.ball, dist = 117 - g.ball, behind = g.score[0] - g.score[1], late = g.q === 4 && g.clock < 200;
  if ((late && behind > 3) || (g.ot && behind > 3)) return false;
  if (g.ot && behind === 3 && dist > 57) return false;
  if (dist <= 53 || (dist <= 57 && ((late && behind > 0) || g.ot))) { fieldGoalAuto(st, 1); return true; }
  if (n <= 1 && g.ball > 48 && rnd(st) < 0.5) { any(st, "p_goforit"); return false; }
  punt(st); return true;
}
function cpuTry(st) {
  var g = st.game, diff = g.score[1] - g.score[0], two = g.q >= 4 && (diff === -2 || diff === 1 || diff === -5) && rnd(st) < 0.8;
  g.conv = -1; g.kick = 1; spend(g, 0);
  if (two) { any(st, "p_two"); if (rnd(st) < 0.46) { g.score[1] += 2; any(st, "p_twogood"); line("r_twogood_1"); } else { any(st, "p_twobad"); line("r_twobad_1"); } }
  else if (rnd(st) < 0.94) { g.score[1]++; snd("kick"); any(st, "p_xpgood"); } else { snd("kick"); if (isSona(st, 1)) line("r_nogood_1"); else any(st, "p_xpbad"); snd("cheer"); }
  scoreTalk(st); if (g.q <= 4) clockTalk(g);
}
function snapClock(st) {   // the clock that ran in the huddle
  var g = st.game;
  if (!g.running || g.q > 4) return true;
  var o = g.poss, d = 1 - o, need = o === 0 ? g.score[0] <= g.score[1] : trailing(g, 1), run = g.q === 4 || g.q === 2 ? (g.clock < 150 && need ? 11 : 27) : 27;
  // The other team stops the clock when it is behind and time is short.
  if (g.q === 4 && g.clock < 130 && trailing(g, 1) && g.to[1] > 0 && g.running) { g.to[1]--; g.running = false; snd("whistle", true); line("r_time_" + nickKey(st, g.t[1])); return true; }
  if (g.clock <= run) { if (need && g.clock > 3) { g.clock = 1; return true; } g.clock = 0; return false; }
  var before = g.clock; g.clock -= run;
  if ((g.q === 2 || g.q === 4) && st.opts.qlen > 2 && before > 120 && g.clock <= 120 && !g.warned) { g.warned = true; g.clock = 120; snd("whistle", true); line("r_warning_1"); g.running = false; }
  return true;
}

// ---- Choosing plays -----------------------------------------------------------------------------------
function timeOut(st) {
  var g = st.game;
  if (g.to[0] < 1) return note(st, "You have no time outs left.");
  g.to[0]--; g.running = false; snd("whistle", true); line("r_time_" + nickKey(st, st.team)); color(st, "p_timeout", 0.6);
  st.page = "call"; ddTalk(st); return view(st);
}
function note(st, text) { st.note = text; return view(st); }
function callOffense(st, play) {
  var g = st.game;
  if (!snapClock(st)) return next(st);
  if (rnd(st) < 0.022) { flag(st, "falsestart", 0, -5); return next(st); }
  if (rnd(st) < 0.022) { flag(st, "offside", 0, 5); return next(st); }
  if (g.down === 4) any(st, "p_goforit");
  var def = cpuDefense(st), e = edgeOf(st, 0, play, def, isPass(play));
  return startPlay(st, 0, play, def, e);
}
function callDefense(st, def) {
  var g = st.game;
  if (!snapClock(st)) return next(st);
  if (rnd(st) < 0.022) { flag(st, "falsestart", 1, -5); return next(st); }
  if (rnd(st) < 0.022) { flag(st, "offside", 1, 5); return next(st); }
  var play = cpuPlay(st), e = edgeOf(st, 1, play, def, isPass(play));
  return startPlay(st, 1, play, def, e);
}
// A penalty: off is the team with the ball, yards is for or against it.
function flag(st, kind, off, yards, auto) {
  var g = st.game;
  snd("whistle", true); any(st, "p_flag"); line("r_" + kind + "_1"); g.stat[yards < 0 ? off : 1 - off].pen++;
  if (yards < 0) yards = -Math.min(-yards, Math.floor(g.ball / 2)); else yards = Math.min(yards, Math.max(0, Math.floor((99 - g.ball) / (g.ball > 85 ? 2 : 1))));
  g.ball = clamp(g.ball + yards, 1, 99); g.running = false;
  if (auto || g.ball >= g.first) { g.down = 1; g.first = Math.min(100, g.ball + 10); }
  color(st, "c_flag", 0.3);
}
function paceOf(st) { return st.tutor && st.tutor.trying ? "relaxed" : st.opts.pace; }   // in the tutorial the game waits
function pace(st) { return { relaxed: { win: 0, gap: 1.3, call: 2.3, swing: 5.2 }, normal: { win: 1.9, gap: 1.0, call: 1.5, swing: 3.6 }, fast: { win: 1.3, gap: 0.75, call: 1.1, swing: 2.6 } }[paceOf(st)]; }
function weighted(st, list) { var r = rnd(st), i; for (i = 0; i < list.length; i++) { r -= list[i]; if (r < 0) return i; } return list.length - 1; }

function startPlay(st, off, play, def, e, two) {
  st.game.who = null;
  var L = { off: off, play: play, def: def, e: e, two: !!two, yds: 0, air: 0, t: 0, i: 0, msg: "" };
  any(st, off === 0 ? "q_hut" : "q_opphut"); snd("hit");
  if (st.opts.style === "coach") { autoPlay(st, L); return settle(st, L); }
  if (isPass(play)) startPass(st, L); else startRun(st, L);
  st.live = L; st.page = "live"; return view(st);
}
// How many tacklers you can get past before the whole defense arrives.
function startRun(st, L) {
  var e = L.e;
  if (L.play === "sneak") { L.yds = rnd(st) < 0.75 + e * 0.05 ? 1 : 0; L.k = rnd(st) < 0.35 ? 1 : 0; }
  else if (L.play === "inside") { L.yds = clamp(Math.round(1 + e * 0.8 + rnd(st) * 2.2 - 0.6), -2, 5); L.k = 1 + weighted(st, [0.42 - e * 0.05, 0.33, 0.17, 0.08 + e * 0.02]); }
  else { L.yds = clamp(Math.round(0.6 + e * 1.1 + rnd(st) * 4 - 2), -4, 6); L.k = 1 + weighted(st, [0.42 - e * 0.05, 0.28, 0.19, 0.11 + e * 0.02]); }
  L.kind = L.off === 0 ? "run" : "tackle"; L.phase = "gap"; L.left = pace(st).gap; L.max = L.k;
  if (L.kind === "tackle") { L.i = L.play === "outside" || e > 1 ? 1 : 0; L.k = 3; if (L.play === "sneak") L.k = 2; }
}
function airYards(st, play) { return play === "quick" ? ri(st, 3, 7) : play === "medium" ? ri(st, 9, 16) : play === "deep" ? ri(st, 22, 42) : ri(st, 7, 22); }
function startPass(st, L) {
  var i, side, lastSide = "", open = { quick: 0.46, medium: 0.38, deep: 0.27, fake: 0.36 }[L.play] + L.e * 0.06, g = st.game, any1 = false;
  if (L.off === 1) {
    if (rnd(st) < 0.05 + (L.def === "blitz" ? 0.13 : 0) - L.e * 0.012) { L.sack = true; L.kind = "sack"; L.phase = "gap"; L.left = pace(st).gap * 1.6; return; }
    L.air = airYards(st, L.play); L.kind = "defend"; L.phase = "gap"; L.left = pace(st).gap * (L.play === "deep" ? 2 : 1.3); return;
  }
  L.kind = "pass"; L.calls = []; L.said = {}; L.n = clamp(Math.round(4 + L.e * 0.5 + rnd(st) * 2 - (L.def === "blitz" ? 1.4 : 0) + (L.play === "deep" ? 1 : 0)), 3, 7);
  for (i = 0; i < 24; i++) { do side = pick(st, SIDES); while (side === lastSide); lastSide = side; var o = rnd(st) < open; if (i < L.n - 1) any1 = any1 || o; if (i === L.n - 2 && !any1 && rnd(st) < 0.6) o = true; L.calls.push([side, o]); }
  if (!L.calls.some(function (c) { return c[1]; })) L.calls[10][1] = true;   // at the relaxed pace somebody gets open in the end
  if (L.train && !L.calls.slice(0, L.n - 1).some(function (c) { return c[1]; })) L.calls[ri(st, 1, L.n - 2)][1] = true;   // in training somebody is always open
  L.phase = "look"; L.left = 0.35;
}
// ---- One play in real time ----------------------------------------------------------------------------
function cue(st, id) { return id + "_" + ri(st, 1, GROUPS[id].length); }
function liveTick(st, dt) {
  var L = st.live, out = { msgs: [], finished: false }, P = pace(st), w;
  if (!L || st.page !== "live") return out;
  L.t += dt; L.left -= dt;
  if (L.kind === "kick") {
    var per = L.swing, ph = (L.t % per) / per, x = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4, step = Math.round((x + 1) * 4);
    L.x = x; if (step !== L.step) { L.step = step; out.msgs.push({ sound: "aim" + step }); } out.scene = true; return out;
  }
  if (L.kind === "cheer") {
    if (L.phase === "show") {
      if (L.left > 0) return out;
      if (L.shown < L.seq.length) { L.now = L.seq[L.shown++]; L.left = { relaxed: 1.4, normal: 1.05, fast: 0.75 }[paceOf(st)] * (L.callx || 1); L.msg = MOVES[L.now].toUpperCase(); out.msgs.push({ voice: "j_move_" + L.now + "_1", text: cap(MOVES[L.now]) + "!" }); }
      else { L.phase = "do"; L.now = ""; L.at = L.t + 0.6; L.msg = "YOUR TURN!"; out.msgs.push({ voice: "j_turn_1", text: "Your turn!" }); }
      out.scene = true;
    } else if (P.win && L.t - L.at > P.win * 2.4) { L.slow = true; finish(st, out); }
    return out;
  }
  if (L.kind === "sack") { if (L.left <= 0) { L.done = true; finish(st, out); } return out; }
  if (L.kind === "pass") {
    if (L.left <= 0) {
      if (paceOf(st) !== "relaxed" && L.i >= L.n) { L.sack = true; finish(st, out); return out; }
      var c = L.calls[L.i % L.calls.length]; L.said[c[0]] = { open: c[1], at: L.t }; L.i++; L.left = P.call;
      L.left *= L.callx || 1; out.msgs.push({ voice: cue(st, (c[1] ? "q_open_" : "q_cov_") + c[0]), text: cap(SIDE_NAME[c[0]]) + (c[1] ? ": open!" : ": covered.") }); L.msg = cap(SIDE_NAME[c[0]]) + (c[1] ? " is OPEN" : " is covered");
      if (paceOf(st) !== "relaxed" && L.i >= L.n - 1) { out.msgs.push({ sound: "pressure" }); L.msg += ". HURRY!"; }
      out.scene = true;
    }
    return out;
  }
  if (L.phase === "gap") {
    if (L.t - (L.stepAt || 0) > 0.27) { L.stepAt = L.t; out.msgs.push({ sound: "step", vol: 0.5 }); }
    if (L.left > 0) return out;
    if (L.kind === "run" && L.i >= L.k) { finish(st, out); return out; }
    L.side = pick(st, L.sides || SIDES); L.phase = "threat"; w = P.win ? P.win * (L.off === 1 ? 1 : 1) - L.i * 0.12 - (hard(st) - 2) * 0.2 - (L.fast || 0) : 1e9; L.win = P.win ? Math.max(P.win * 0.6, w) : 1e9; L.left = L.win; L.at = L.t; L.again = L.t;
    announceSide(st, L, out); return out;
  }
  if (L.phase === "threat") {
    if (L.left <= 0) { react(st, null, out); return out; }
    if (!P.win && L.t - L.again > 3) { L.again = L.t; announceSide(st, L, out); }
  }
  return out;
}
function announceSide(st, L, out) {
  var run = L.kind === "run", base = run ? "q_spot_" : L.kind === "defend" ? "q_ball_" : "q_run_", name = SIDE_NAME[L.side];
  out.msgs.push({ sound: L.kind === "defend" ? "ball_" + L.side : "rush_" + L.side });
  var text = run ? (L.side === "m" ? "Tackler in front! Press Up." : "Tackler on your " + name + "! Press " + (L.side === "l" ? "Right" : "Left") + ".") : (L.kind === "defend" ? "The ball is going " : "The runner is going ") + (L.side === "m" ? "up the middle! Press Up." : name + "! Press " + cap(name) + ".");
  L.msg = text; out.scene = true;
  if (st.opts.spotter) out.msgs.push({ voice: cue(st, base + L.side), text: text }); else out.msgs.push({ text: text, shown: true });
}
function liveKey(st, k) {
  var L = st.live, out = { msgs: [], finished: false };
  if (!L || st.page !== "live") return out;
  if (L.kind === "kick") { if (k === "kick" || k === "up") { L.err = L.x || 0; out.msgs.push({ sound: "kick" }); finish(st, out); } return out; }
  if (L.kind === "cheer") {
    var mv = { left: "l", right: "r", up: "m", down: "d", kick: "d" }[k];
    if (!mv || L.phase !== "do") return out;
    out.msgs.push({ sound: mv === "d" ? "clap" : "pom_" + mv }); L.now = mv; L.at = L.t; out.scene = true;
    if (mv !== (L.want || L.seq)[L.i]) { L.bad = mv; finish(st, out); return out; }
    L.i++; L.msg = MOVES[mv].toUpperCase() + "! " + L.i + " of " + L.seq.length; if (L.i >= L.seq.length) { L.good = true; finish(st, out); }
    return out;
  }
  if (L.kind === "pass") {
    if (k === "down") { L.away = true; out.msgs.push({ sound: "throw" }); finish(st, out); return out; }
    if (KEY_SIDE[k]) throwTo(st, KEY_SIDE[k], out);
    return out;
  }
  if (KEY_SIDE[k] && L.phase === "threat") react(st, KEY_SIDE[k], out);
  return out;
}
function throwTo(st, side, out) {
  var L = st.live, s = L.said[side], open = s && s.open && (paceOf(st) === "relaxed" || L.t - s.at < pace(st).call * 2.3), p, q = rnd(st);
  out.msgs.push({ sound: "throw" });
  p = open ? { quick: 0.88, medium: 0.74, deep: 0.42, fake: 0.68 }[L.play] + L.e * 0.03 : (s ? 0.2 : 0.35) * (L.play === "deep" ? 0.5 : 1);
  if (L.train) { L.good = !!open; p = open ? 1 : 0; }   // training looks at the choice, not at luck
  if (q < p) {
    L.air = airYards(st, L.play); L.caught = true; L.yds = L.air; out.msgs.push({ sound: "catch" });
    L.kind = "run"; L.k = L.two || L.train ? 0 : weighted(st, [0.5, 0.33, 0.13, 0.04]); L.max = L.k; L.i = 0; L.phase = "gap"; L.left = pace(st).gap; L.msg = "Caught!"; out.scene = true;
    if (!L.k || st.game && st.game.ball + L.yds >= 100) finish(st, out);
  } else { if (rnd(st) < (open ? 0.03 : 0.27)) L.int = true; else L.inc = true; L.broken = !open; finish(st, out); }
}
function gainPast(st, L) { return L.i >= 3 ? ri(st, 4, 9) : L.caught ? ri(st, 1, 5) : L.play === "outside" ? ri(st, 1, 4) : ri(st, 1, 3); }
function react(st, side, out) {
  var L = st.live, quick = side && L.t - L.at < L.win * 0.42;
  if (L.kind === "run") {
    // Get away: from the left go right, from the right go left, over the one in front.
    var good = { l: "r", r: "l", m: "m" }[L.side] === side;
    if (!good) { L.hit = true; finish(st, out); return; }
    L.i++; L.yds += gainPast(st, L); out.msgs.push({ sound: "dodge" }); L.msg = "You got away!"; out.scene = true;
    if (L.i >= L.k) { if (L.k >= 4 && rnd(st) < 0.35) { L.yds += ri(st, 15, 60); L.loose = true; } L.phase = "gap"; L.left = 0.5; } else { L.phase = "gap"; L.left = pace(st).gap * 0.8; }
    if (st.game && !L.practice && st.game.ball + L.yds >= 100) finish(st, out);
    return;
  }
  if (L.train) {
    L.good = side === L.side; L.got = (L.got || 0) + 1;
    if (!L.good || L.got >= (L.need || 1)) { finish(st, out); return; }
    L.msg = "The runner slips away! Stay close!"; L.phase = "gap"; L.left = pace(st).gap * 0.8; out.msgs.push({ sound: "dodge" }); out.scene = true; return;
  }
  var ok = side === L.side, luck = rnd(st), base = 0.58 - L.e * 0.06 - (hard(st) - 2) * 0.07;
  if (L.kind === "defend") {
    if (ok && quick && luck < 0.07) { L.int = true; finish(st, out); return; }
    if (ok && luck < base + (L.play === "deep" ? 0.2 : 0)) { L.inc = true; L.broken = true; finish(st, out); return; }
    if (!ok && luck < { quick: 0.18, medium: 0.28, deep: 0.55, fake: 0.28 }[L.play] - L.e * 0.03) { L.inc = true; finish(st, out); return; }
    L.caught = true; L.yds = L.air; L.msg = "Caught! Make the tackle!"; out.msgs.push({ sound: "catch" }); L.kind = "tackle"; L.i = 1; L.k = 3; L.phase = "gap"; L.left = pace(st).gap; out.scene = true;
    if (L.two || (st.game && !L.practice && st.game.ball + L.yds >= 100)) finish(st, out);
    return;
  }
  if (ok && luck < base + 0.08) { L.yds += L.i ? 0 : ri(st, -1, 2); finish(st, out); return; }
  L.yds += [ri(st, 2, 4), ri(st, 3, 6), rnd(st) < 0.3 ? ri(st, 12, 45) : ri(st, 5, 11)][clamp(L.i, 0, 2)]; L.i++; L.msg = ok ? "The runner slips out of your tackle!" : "The runner gets past you!"; out.msgs.push({ sound: "dodge" }); out.scene = true;
  if (L.i >= L.k || (st.game && !L.practice && st.game.ball + L.yds >= 100)) { finish(st, out); return; }
  L.phase = "gap"; L.left = pace(st).gap * 0.8;
}
function finish(st, out) { out.finished = true; out.screen = settle(st, st.live); }   // out.screen is the next screen, with all that is said
// Coach only: the players do it by themselves.
function autoPlay(st, L) {
  var o = L.off, skill = 0.74 + (o === 0 ? -1 : 1) * (hard(st) - 2) * 0.03, i;
  if (isPass(L.play)) {
    if (rnd(st) < 0.065 + (L.def === "blitz" ? 0.09 : 0) - L.e * 0.012) { L.sack = true; return; }
    if (rnd(st) < { quick: 0.72, medium: 0.6, deep: 0.38, fake: 0.6 }[L.play] + L.e * 0.05) { L.caught = true; L.air = L.yds = airYards(st, L.play); if (!L.two) for (i = weighted(st, [0.45, 0.35, 0.15, 0.05]); i > 0 && rnd(st) < skill; i--) L.yds += ri(st, 2, 7); return; }
    if (rnd(st) < 0.07) L.int = true; else L.inc = true; return;
  }
  var save = L.off; L.off = 0; startRun(st, L); L.off = save;
  while (L.i < L.k && rnd(st) < skill) { L.i++; L.yds += gainPast(st, L); if (L.i >= 4 && rnd(st) < 0.35) { L.yds += ri(st, 15, 60); } }
}

// ---- What happened ------------------------------------------------------------------------------------
function settle(st, L) {
  if (L.practice) return practiceDone(st, L);
  if (L.kind === "kick") { doKick(st, L); return next(st); }
  if (L.two) { twoDone(st, L); return next(st); }
  var g = st.game, o = L.off, d = 1 - o, me = o === 0, s = g.stat[o], pass = isPass(L.play), good = me ? "cheer" : "groan", bad = me ? "groan" : "cheer", y = Math.round(L.yds), at;
  st.live = null; spend(g, 6); g.running = true; st.neutral = isSona(st, o);
  if (L.sack) {
    y = -ri(st, 4, 9); snd("tackle"); if (!named(st, o, "sacked") && !named(st, d, "sackby")) any(st, "p_sack"); snd(bad); g.stat[d].sacks++; if (!me) { st.stats.sacks++; award(st, "sack"); } s.pass += y;
    if (g.ball + y <= 0) return safety(st, o);
    line("p_loss_" + -y); g.ball += y; color(st, "c_sack", 0.4); return down(st, 0);
  }
  if (L.int) {
    if (!named(st, d, "int")) any(st, "p_int"); snd(bad); s.turn++; if (!me) { st.stats.ints++; award(st, "pick"); squad(st, "h_stop", 0.5); }
    at = clamp(g.ball + (L.air || airYards(st, L.play)), 1, 105); var spot = 100 - at, ret = ri(st, 0, 14) + (rnd(st) < 0.06 ? 90 : 0);
    if (spot < 0) { spot = 20; ret = 0; }
    change(st, d, spot);
    if (spot + ret >= 100) { if (!named(st, d, "tddef")) { st.neutral = false; any(st, "p_tddef"); } return touchdown(st, d, true); }
    snd("whistle", true); setBall(g, d, spot + ret); g.running = false; color(st, "c_turnover", 0.7); return next(st);
  }
  if (L.away) { if (!named(st, o, "away")) any(st, "p_away"); g.running = false; return down(st, 0); }
  if (L.inc) {
    if (!(L.broken && named(st, d, "knock")) && !named(st, o, "miss")) any(st, L.broken ? "p_broken" : "p_incomplete"); g.running = false;
    if (rnd(st) < 0.05) { flag(st, "interference", o, 15, true); return next(st); }
    color(st, L.broken ? "c_hold" : "c_incomplete", 0.25); return down(st, 0);
  }
  // A run or a catch.
  if (y < 0 && rnd(st) < 0.06) { snd("tackle"); if (!named(st, o, "loss")) any(st, "p_runloss"); snd("whistle", true); any(st, "p_flag"); line("r_decline_1"); line("p_loss_" + -y); if (g.ball + y > 0) { g.ball += y; s.run += y; return next(st, ++g.down > 4 ? over(st) : 0); } }
  if (g.ball + y >= 100) {
    y = 100 - g.ball; if (pass) s.pass += y; else s.run += y; records(st, me, pass, y);
    if (!named(st, o, pass ? "tdpass" : "tdrun")) any(st, pass ? "p_tdpass" : "p_tdrun"); return touchdown(st, o, false);
  }
  if (g.ball + y <= 0) { snd("tackle"); return safety(st, o); }
  if (y >= 5 && rnd(st) < 0.018) { snd("tackle"); flag(st, "holding", o, -10); return next(st); }
  snd("tackle"); if (!named(st, o, pass ? (y >= 20 ? "big" : y >= 9 ? "mid" : "short") : y < 0 ? "loss" : y <= 1 ? "stuff" : y >= 12 ? "runbig" : "run")) any(st, pass ? (y >= 20 ? "p_passbig" : y >= 9 ? "p_passmid" : "p_passshort") : y < 0 ? "p_runloss" : y <= 1 ? "p_runstuff" : y >= 12 ? "p_runbig" : "p_runmid");
  if (rnd(st) < 0.5) named(st, d, "tackle");
  if (y >= 12) snd(good);
  if (rnd(st) < (L.hit ? 0.028 : 0.012)) {
    if (!named(st, d, "fum")) any(st, "p_fumble"); snd(bad); if (!me) squad(st, "h_stop", 0.5); s.turn++; if (pass) s.pass += y; else s.run += y;
    change(st, d, 100 - (g.ball + y)); g.running = false; color(st, "c_turnover", 0.7); return next(st);
  }
  line(y < 0 ? "p_loss_" + -y : "p_gain_" + y); g.ball += y; if (pass) s.pass += y; else s.run += y; records(st, me, pass, y);
  if (rnd(st) < 0.015) { flag(st, "facemask", o, 15, true); return next(st); }
  if (y >= 20) color(st, "c_big", 0.6); else if (y >= 5) color(st, pass ? "c_goodpass" : "c_goodrun", 0.22); else if (y <= 1 && !pass) color(st, "c_stuff", 0.2);
  return down(st, y);
}
function records(st, me, pass, y) { if (!me) return; if (pass) { st.stats.longPass = Math.max(st.stats.longPass, y); if (y >= 40) award(st, "longpass"); } else { st.stats.longRun = Math.max(st.stats.longRun, y); if (y >= 40) award(st, "longrun"); } }
function down(st, y) {
  var g = st.game;
  snd("whistle", true);
  if (g.ball >= g.first) { g.stat[g.poss].first++; any(st, "p_first"); line("r_first_1"); if (g.poss === 0) squad(st, "h_first", 0.3); g.down = 1; g.first = Math.min(100, g.ball + 10); return next(st); }
  if (++g.down > 4) { over(st); color(st, "c_hold", 0.5); }
  return next(st);
}
function touchdown(st, team, byDefense) {
  var g = st.game;
  g.score[team] += 6; g.stat[team].tds++; g.running = false; g.conv = team; if (g.ot) { g.ot.had[team] = true; if (byDefense) g.ot.sudden = true; }
  line("p_td_" + nickKey(st, g.t[team])); snd(team === 0 ? "cheer" : "groan"); snd("whistle", true); line("r_td_1"); if (team === 0) { snd("band"); squad(st, "h_td", 0.8); st.stats.tds++; award(st, "td"); }
  color(st, "c_td", 0.7);
  return next(st);
}
function over(st) { var g = st.game; any(st, "p_downs"); snd(g.poss === 0 ? "groan" : "cheer"); if (g.poss === 1) squad(st, "h_stop", 0.5); change(st, 1 - g.poss, 100 - g.ball); g.running = false; }
function safety(st, off) {
  var g = st.game, d = 1 - off;
  any(st, "p_safety"); g.score[d] += 2; snd("whistle", true); line("r_safety_1"); snd(d === 0 ? "cheer" : "groan"); scoreTalk(st); if (g.ot) g.ot.sudden = true; g.kick = off; g.running = false; return next(st);
}
function twoDone(st, L) {
  var g = st.game, ok = L.caught || (!isPass(L.play) && L.yds >= 2) ? !L.sack && !L.int && !L.inc : false;
  st.live = null; g.conv = -1; g.kick = 0; snd("tackle"); any(st, ok ? "p_twogood" : "p_twobad"); snd(ok ? "cheer" : "groan"); line(ok ? "r_twogood_1" : "r_twobad_1");
  if (ok) { g.score[0] += 2; award(st, "two"); } scoreTalk(st); if (g.q <= 4) clockTalk(g);
}
// ---- Kicking ------------------------------------------------------------------------------------------
function kickDist(g) { return 117 - g.ball; }
function tol(st, dist, h) { return clamp(0.8 - (dist - 18) * 0.0125, 0.14, 0.8) + (teamOf(st, st.team).kick - 3) * 0.035 - ((h || hard(st)) - 2) * 0.06; }
function startKick(st, dist, xp) {
  var L = { kind: "kick", off: 0, dist: dist, xp: xp, t: 0, x: -1, step: -1, swing: pace(st).swing, msg: "Press Space when the tone is in the middle." };
  st.game.who = null; if (!xp) { line("p_fg_" + clamp(dist, 18, 65)); named(st, 0, "kick"); squad(st, "h_kick", 0.4); }
  if (st.opts.style === "coach") { L.err = 0; L.auto = true; return settle(st, L); }
  st.live = L; st.page = "live"; return view(st);
}
function doKick(st, L) {
  var g = st.game, ok, short = L.dist > 53 + teamOf(st, st.team).kick * 2.5, side = L.err < 0 ? "p_left" : "p_right";
  st.live = null; any(st, "p_snap"); if (L.auto) snd("kick");
  if (L.auto) { ok = rnd(st) < (L.xp ? 0.95 : kickOdds(st, st.team, L.dist)); if (rnd(st) < 0.5) side = "p_left"; else side = "p_right"; } else ok = Math.abs(L.err) <= tol(st, L.dist);
  if (short) ok = false;
  if (L.xp) { g.conv = -1; g.kick = 0; if (ok) { g.score[0]++; any(st, "p_xpgood"); snd("cheer"); line("r_good_1"); } else { if (!isSona(st, 0)) any(st, "p_xpbad"); snd("groan"); line("r_nogood_1"); } scoreTalk(st); if (g.q <= 4) clockTalk(g); return; }
  spend(g, 5); g.running = false; kickResult(st, 0, ok, short, side, L.dist);
}
function kickResult(st, team, ok, short, side, dist) {
  var g = st.game;
  if (ok) {
    any(st, "p_good"); snd(team === 0 ? "cheer" : "groan"); line("r_good_1"); if (team === 0) squad(st, "h_good", 0.6); g.score[team] += 3; color(st, "c_kickgood", 0.4); scoreTalk(st); if (Math.abs(g.score[0] - g.score[1]) >= 17) color(st, "c_ahead", 0.5); if (g.q <= 4) clockTalk(g);
    if (g.ot) g.ot.had[team] = true; g.kick = team; if (team === 0) { st.stats.longKick = Math.max(st.stats.longKick, dist); if (dist >= 50) award(st, "longkick"); }
  } else { any(st, short ? "p_shortkick" : side); snd(team === 0 ? "groan" : "cheer"); line("r_nogood_1"); color(st, "c_kickbad", 0.4); change(st, 1 - team, Math.max(20, 100 - g.ball + 7)); }
}
function fieldGoalAuto(st, team) {
  var g = st.game, dist = kickDist(g), ok = rnd(st) < kickOdds(st, g.t[team], dist);
  line("p_fg_" + clamp(dist, 18, 65)); named(st, team, "kick"); any(st, "p_snap"); snd("kick"); spend(g, 5); g.running = false; kickResult(st, team, ok, false, rnd(st) < 0.5 ? "p_left" : "p_right", dist);
}
function punt(st) {
  var g = st.game, o = g.poss, len = ri(st, 36, 52), at = g.ball + len;
  g.who = null; if (!named(st, o, "punt")) any(st, "p_punt"); snd("kick"); spend(g, 9);
  if (at >= 100) { any(st, "p_touchback"); change(st, 1 - o, 20); }
  else { var ret = ri(st, 0, 11) + (rnd(st) < 0.04 ? 25 : 0); if (ret > 3) { if (!named(st, 1 - o, "ret")) any(st, "p_return"); snd("tackle"); } change(st, 1 - o, clamp(100 - at + ret, 3, 97)); }
  g.running = false; color(st, "c_punt", 0.2);
}

// ---- The season ---------------------------------------------------------------------------------------
function newSeason(st) {
  var keys = leagueKeys(st), i, j, t, a, weeks = [];
  for (i = keys.length - 1; i > 0; i--) { j = ri(st, 0, i); t = keys[i]; keys[i] = keys[j]; keys[j] = t; }
  for (i = 0; i < 8; i++) { a = []; for (j = 0; j < 8; j++) a.push([keys[j], keys[15 - j]]); weeks.push(a); keys.splice(1, 0, keys.pop()); }
  var rec = {}; keys.forEach(function (k) { rec[k] = [0, 0, 0]; });
  st.season = { weeks: weeks, week: 0, rec: rec, stage: "season", bracket: null, over: false, note: "", team: st.team };
}
function strength(st, k) { var t = teamOf(st, k); return t.run + t.pass + t.def * 1.3 + t.kick * 0.4; }
function simGame(st, a, b) {
  var d = strength(st, a) - strength(st, b), x = 0, y = 0;
  while (x === y) { x = ri(st, 0, 5) * 7 + ri(st, 0, 3) * 3; y = ri(st, 0, 5) * 7 + ri(st, 0, 3) * 3; if (d > 0 && rnd(st) < d * 0.09) x += 7; if (d < 0 && rnd(st) < -d * 0.09) y += 7; }
  return [x, y];
}
function addResult(rec, a, b, s) { rec[a][s[0] > s[1] ? 0 : 1]++; rec[b][s[0] > s[1] ? 1 : 0]++; rec[a][2] += s[0] - s[1]; rec[b][2] += s[1] - s[0]; }
function standings(st) { var r = st.season.rec; return Object.keys(r).sort(function (a, b) { return r[b][0] - r[a][0] || r[b][2] - r[a][2] || (a < b ? -1 : 1); }); }
function seasonOpp(st) { var s = st.season, list = s.stage === "season" ? s.weeks[s.week] : s.bracket, m; for (var i = 0; i < list.length; i++) { m = list[i]; if (m[0] === s.team) return m[1]; if (m[1] === s.team) return m[0]; } return null; }
// Sona Team is always in the playoffs, on the other side, so you can only meet it in the Sona Bowl.
function placeRival(st, t) {
  var r = rival(st), me = t.indexOf(st.season.team), side = function (i) { return [0, 7, 3, 4].indexOf(i) >= 0; }, at, i;
  if (!r) return;
  at = t.indexOf(r); if (at < 0) { at = me === 7 ? 6 : 7; t[at] = r; }
  if (side(at) === side(me)) { for (i = 7; side(i) === side(me); i--); t[at] = t[i]; t[i] = r; }
}
var STAGES = { quarter: "Quarterfinal", semi: "Semifinal", bowl: "The Sona Bowl" };
function seasonResult(st, won) {
  var s = st.season, g = st.game, winners = [];
  if (s.over) return;
  if (s.stage === "season") {
    s.weeks[s.week].forEach(function (m) { if (m[0] === s.team || m[1] === s.team) addResult(s.rec, s.team, g.t[1], g.score); else addResult(s.rec, m[0], m[1], simGame(st, m[0], m[1])); });
    s.week++;
    if (s.week >= 8) {
      var t = standings(st); if (s.rec[s.team][0] === 8) award(st, "perfect");
      if (t.indexOf(s.team) < 8) { s.stage = "quarter"; t = t.slice(0, 8); placeRival(st, t); s.bracket = [[t[0], t[7]], [t[3], t[4]], [t[1], t[6]], [t[2], t[5]]]; s.note = "You are in the playoffs! You finished number " + (standings(st).indexOf(s.team) + 1) + "." + (rival(st) ? " Sona Team waits for you in the Sona Bowl." : ""); award(st, "playoffs"); }
      else { s.over = true; s.note = "The season is over. You finished number " + (t.indexOf(s.team) + 1) + ". The top 8 teams go to the playoffs. Try again next season!"; st.stats.seasons++; }
    } else s.note = "Week " + s.week + " is done.";
    return;
  }
  if (!won) { s.over = true; s.note = "Your season is over. You made it to the " + (s.stage === "bowl" ? "Sona Bowl" : STAGES[s.stage].toLowerCase()) + ". Well played!"; st.stats.seasons++; return; }
  if (s.stage === "bowl") { s.over = true; s.note = "You are the Sona Bowl champions!"; st.stats.seasons++; st.stats.titles++; award(st, "champ"); any(st, "p_champs"); snd("cheer"); return; }
  s.bracket.forEach(function (m) { if (m[0] === s.team || m[1] === s.team) winners.push(s.team); else if (rival(st) && m.indexOf(rival(st)) >= 0) winners.push(rival(st)); else { var r = simGame(st, m[0], m[1]); winners.push(r[0] > r[1] ? m[0] : m[1]); } });
  s.bracket = []; for (var i = 0; i < winners.length; i += 2) s.bracket.push([winners[i], winners[i + 1]]);
  s.stage = s.stage === "quarter" ? "semi" : "bowl"; if (s.stage === "bowl" && rival(st)) s.bracket = [[s.team, rival(st)]]; s.note = "You won! Next: " + STAGES[s.stage] + ".";
}

// ---- Practice -----------------------------------------------------------------------------------------
var DRILLS = [["run", "Get away from tacklers"], ["pass", "Throw to the open receiver"], ["kick", "Kick a field goal"], ["tackle", "Tackle the runner"], ["defend", "Stop a pass"]];
function startDrill(st, id) {
  var L = { practice: true, drill: id, off: id === "tackle" || id === "defend" ? 1 : 0, play: id === "pass" || id === "defend" ? "medium" : "inside", def: "balanced", e: 0, yds: 0, air: 0, t: 0, i: 0, msg: "" };
  st.drill = id;
  if (id === "kick") { L.kind = "kick"; L.dist = [25, 35, 45][Math.min(2, Math.floor((st.inRow || 0) / 2))]; L.x = -1; L.step = -1; L.swing = pace(st).swing; L.msg = "Press Space when the tone is in the middle."; line("p_fg_" + L.dist); }
  else { any(st, L.off ? "q_opphut" : "q_hut"); if (id === "run") { startRun(st, L); L.k = 3; } else if (id === "tackle") startRun(st, L); else if (id === "pass") startPass(st, L); else { L.kind = "defend"; L.air = 9; L.phase = "gap"; L.left = pace(st).gap; } }
  st.live = L; st.page = "live"; return view(st);
}
function practiceDone(st, L) {
  var ok, text;
  if (L.show) return showDone(st, L);
  if (L.train) return tryDone(st, L);
  st.live = null; st.page = "drilldone";
  if (L.drill === "run") { ok = !L.hit; text = ok ? "Great! You got away from all " + L.k + " tacklers." : "Tackled! You got away from " + L.i + ". Remember: go away from the sound. In front means press Up."; snd(ok ? "cheer" : "tackle"); }
  else if (L.drill === "pass") { ok = !!L.caught; text = ok ? "Caught! That is a complete pass." : L.sack ? "Sacked! Throw sooner next time." : L.away ? "You threw it away. That is safe, but try to find an open receiver." : L.int ? "Intercepted! Throw only to a receiver who says, I'm open." : "Not caught. Throw soon after a receiver says, I'm open."; snd(ok ? "cheer" : L.sack ? "tackle" : "groan"); }
  else if (L.drill === "kick") { ok = Math.abs(L.err) <= tol(st, L.dist); text = ok ? "It's good, from " + L.dist + " yards!" : "Wide to the " + (L.err < 0 ? "left. You kicked while the tone was too far left." : "right. You kicked while the tone was too far right."); snd(ok ? "cheer" : "groan"); }
  else if (L.drill === "tackle") { ok = L.i < 2; text = ok ? "Good tackle!" : "He got past you. Go toward the sound."; snd(ok ? "tackle" : "groan"); }
  else { ok = !!(L.inc || L.int); text = L.int ? "You intercepted it! Wow!" : ok ? "You knocked the ball down!" : "He caught it. Go toward the sound, as fast as you can."; snd(ok ? "cheer" : "groan"); }
  st.inRow = ok ? (st.inRow || 0) + 1 : 0; if (st.inRow >= 5) award(st, "practice");
  st.note = text + (st.inRow > 1 ? " " + st.inRow + " in a row!" : "");
  if (st.tutor && st.tutor.trying) { st.tutor.trying = false; st.page = "tutortry"; }
  return view(st);
}

// ---- The tutorial ----------------------------------------------------------------------------------------
// st.tutor: from (the page to go back to), step, listen (or read), trying (a drill of the tutorial is on).
function openTutor(st) { if (st.page.slice(0, 5) !== "tutor" && !(st.tutor && st.tutor.trying)) st.tutor = { from: st.page === "live" ? "pause" : st.page, step: 0, listen: true, trying: false }; else st.tutor.trying = false; st.page = "tutorask"; return view(st); }
function tutorStep(st, n, listen) { st.tutor.step = n; st.tutor.listen = listen; st.page = "tutor"; return view(st); }
function leaveTutor(st) { st.page = st.team ? st.tutor.from : "teams"; st.pageNo = 0; st.tutor = null; return view(st); }
function tutorScreen(st) {
  var T = st.tutor, S = TUTOR[T.step], last = T.step === TUTOR.length - 1, cs = [], to = function (n, listen) { return function () { return tutorStep(st, n, listen); }; };
  var start = !st.team ? "choose your team" : T.from === "hub" || T.from === "learn" ? "go back" : "go on", tryIt = function () { T.trying = true; st.inRow = 0; return startDrill(st, S.try); };
  if (st.page === "tutorask") {
    line("k_tut_ask_1");
    return { title: "How to play", text: "The tutorial has " + TUTOR.length + " short steps, and it takes about four minutes. Every step has a picture too.", prompt: "Press 1 to listen, 2 to read, or 3 to " + start + ".", tutor: true,
      choices: [ch("Listen to the tutorial", to(0, true)), ch("Read the tutorial", to(0, false)), ch((st.team ? "" : "Skip it, and ") + (st.team ? cap(start) : start), function () { return leaveTutor(st); })], back: st.team ? function () { return leaveTutor(st); } : null };
  }
  var next = last ? ch(st.team ? cap(start) : "Choose your team, and play", function () { return leaveTutor(st); }) : ch("Next step: " + TUTOR[T.step + 1].name, to(T.step + 1, T.listen)), text = "", say = "Press 1 " + (last ? "to " + start : "for the next step");
  if (st.page === "tutortry") return { title: "Tutorial: " + S.name, text: "Try it again, or go on?", prompt: "Press 1 for the next step, or 2 to try it again.", choices: [next, ch("Try it again", tryIt), ch((T.listen ? "Hear" : "Read") + " this step again", to(T.step, T.listen))], back: go(st, "tutorask"), tutor: true };
  if (T.listen) S.say.forEach(function (x) { if (x.slice(0, 2) === "s:") snd(x.slice(2), true); else line(x.slice(0, 2) === "v:" ? x.slice(2) : "k_tut_" + x); });
  else { S.say.forEach(function (x) { if (x.slice(0, 2) === "v:") text = text.trim() + " \"" + LINES[x.slice(2)] + "\" "; else if (x.slice(0, 2) !== "s:") text += (/_[12]$/.test(x) && S.say.length === 2 && text ? "\n\n" : "") + LINES["k_tut_" + x] + " "; }); text = text.trim(); }
  cs = [next]; if (S.try && !st.live) cs.push(ch("Try it now. The game waits for you.", tryIt));
  if (T.step) cs.push(ch("The step before: " + TUTOR[T.step - 1].name, to(T.step - 1, T.listen)));
  cs.push(ch(T.listen ? "Read it instead" : "Listen to it instead", to(T.step, !T.listen))); if (!last) cs.push(ch("Skip the rest, and " + start, function () { return leaveTutor(st); }));
  say += (S.try && !st.live ? ", or 2 to try it" : "") + ".";
  // While listening, a step that has nothing to try goes on to the next one by itself.
  return { title: "Step " + (T.step + 1) + " of " + TUTOR.length + ": " + S.name, text: text || say, prompt: T.listen ? say : text + " " + say, choices: cs, back: go(st, "tutorask"), tutor: true, picture: true, auto: T.listen && !S.try && !last ? to(T.step + 1, true) : null };
}
// The picture of a step is the real field, with a made-up moment of a game.
function tutorPicture(st) {
  var pic = TUTOR[st.tutor.step].pic, my = st.team || "sonateam", them = nickKey(st, my) === "sonateam" ? "owls" : "sonateam", f = { seed: st.seed, team: my, own: st.own, opts: st.opts, tutor: st.tutor, page: "call", pom: true, train: null, live: null, game: null };
  var live = { practice: true, off: 0, phase: "threat", side: "l", yds: 0, msg: "", i: 0, x: 0.06, dist: 25, left: 0, win: 1, tut: true };
  if (pic === "game" || pic === "lines" || pic === "ready" || pic === "score") f.game = { t: [my, them], score: pic === "ready" ? [0, 0] : [14, 7], q: pic === "ready" ? 1 : 3, clock: pic === "ready" ? 240 : 95, poss: 0, ball: pic === "ready" ? 25 : 62, first: pic === "ready" ? 35 : 72, down: 1, to: [3, 3], who: null };
  else { f.page = "live"; f.live = live; live.kind = pic; live.msg = { run: "Tackler on your left! Press Right.", pass: "Left is OPEN. Throw to the left!", kick: "Now! Press Space, or KICK.", tackle: "The runner is going left! Press Left." }[pic]; if (pic === "tackle") live.off = 1; if (pic === "pass") live.said = { l: { open: true, at: 0 }, r: { open: false, at: 0 } }; if (pic === "pass") live.t = 0; }
  return f;
}

// ---- Training camp ------------------------------------------------------------------------------------
// st.train is the lesson now: id, the list of tries, n (how many are done), right. st.camp keeps the stars.
function shuffle(st, a) { for (var i = a.length - 1, j, t; i > 0; i--) { j = ri(st, 0, i); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function isSquad(id) { return id.slice(0, 2) === "s_"; }
function lessonOf(id) { if (id.slice(0, 5) === "s_lv_" || id.slice(0, 3) === "lv_") { var a = id.replace("s_", "").split("_"), n = +a[2]; return { id: id, name: "Level " + (n + 1) + ", " + LEVEL_KINDS[a[1]][n % 10][1], tip: goalText(a[1], n) }; } return CAMP.concat(SQUAD).filter(function (l) { return l.id === id; })[0] || CAMP[0]; }
function starText(n) { return n ? n + (n === 1 ? " star" : " stars") : "no stars yet"; }
function campCount(st, list) { var p = 0, s = 0; (list || CAMP).forEach(function (c) { var n = st.camp[c.id] || 0; s += n; if (n) p++; }); return { passed: p, stars: s }; }
function howTo(st, id) {   // Coach Pepper explains, and lets you hear it
  if (st.train && st.train.lvk) { line("s_level_" + (st.train.lv + 1)); line(goalId(st.train.lvk, st.train.lv)); return; }
  if (isSquad(id)) { line("j_how_" + id.slice(2) + "_1"); if (id === "s_moves") ["l", "r", "m", "d"].forEach(function (s) { line("j_move_" + s + "_1"); snd(s === "d" ? "clap" : "pom_" + s, true); }); if (id === "s_show") { snd("cheer"); squad(st, "h_half", 1); } return; }
  line("k_how_" + id + "_1");
  if (id === "foot") ["l", "r", "m"].forEach(function (s) { snd("rush_" + s, true); line("k_demo_" + s + "_1"); });
}
function openLesson(st, id) {
  var q = function (kind, list, n) { return shuffle(st, list.slice()).slice(0, n).map(function (x) { return [kind, x]; }); }, list;
  if (id === "call") list = q("call", Object.keys(CALLS), 5); else if (id === "ref") list = q("ref", REFS, 5); else if (id === "s_pick") list = q("pick", Object.keys(CHEERS_FOR), 5);
  else if (id === "final") list = [["long", 1], ["short", 2], ["kick", 2], ["tackle", 2], ["defend", 2]].concat(q("call", Object.keys(CALLS), 1), q("ref", REFS, 1));
  else list = [0, 1, 2, 3, 4].map(function (n) { return [id, n]; });
  st.train = { id: id, list: list, n: 0, right: 0, order: null }; st.live = null; st.page = "lessonstart"; howTo(st, id); return view(st);
}
function askTalk(st) { var x = st.train.list[st.train.n]; if (x[0] === "call") line("k_ask_" + x[1] + "_1"); else if (x[0] === "pick") line("j_ask_" + x[1] + "_1"); else { snd("whistle", true); line("r_" + x[1] + "_1"); line("k_whatcall_1"); } }
function nextTry(st) {
  var T = st.train, x = T.list[T.n], id = x[0], n = x[1], L;
  if (id === "drive") return startDrive(st, n);
  if (id === "s_lv") return startRoutine(st, T.id, n, false, x[2]);
  if (isSquad(id)) return startRoutine(st, id, lessonOf(id).n[n]);
  if (id === "call" || id === "ref" || id === "pick") {
    T.order = id === "call" ? shuffle(st, CALLS[n].map(function (_, i) { return i; })) : shuffle(st, [n].concat(shuffle(st, (id === "ref" ? REFS : Object.keys(CHEERS_FOR)).filter(function (r) { return r !== n; })).slice(0, 2)));
    st.page = "question"; askTalk(st); return view(st);
  }
  L = { practice: true, train: true, drill: id, off: id === "tackle" || id === "defend" ? 1 : 0, play: { short: "quick", deep: "deep", defend: "medium" }[id] || "inside", def: "balanced", e: 0, yds: 0, air: 0, t: 0, i: 0, msg: "", fast: n * 0.07 };
  if (id === "kick") { L.kind = "kick"; L.dist = 25 + n * 5; L.x = -1; L.step = -1; L.swing = pace(st).swing; L.msg = "Press Space when the tone is in the middle."; line("p_fg_" + L.dist); }
  else {
    any(st, L.off ? "q_opphut" : "q_hut");
    if (id === "short" || id === "deep") startPass(st, L); else if (id === "defend") { L.kind = "defend"; L.air = 9; L.phase = "gap"; L.left = pace(st).gap; } else startRun(st, L);
    if (id === "foot") { L.k = [1, 1, 1, 2, 3][n]; if (n < 3) L.sides = n < 2 ? ["l", "r"] : ["m"]; }
    if (id === "long") L.k = [3, 3, 4, 4, 5][n];
  }
  if (x[2]) { for (var o in x[2]) L[o] = x[2][o]; if (id === "kick") { L.swing *= L.callx; TALK = []; line("p_fg_" + L.dist); } }   // a level
  st.live = L; st.page = "live"; return view(st);
}
// Captain Joy calls the moves, and then you do them. show: at halftime of a real game.
function startRoutine(st, id, n, show, o) {   // o: a level. twist: mirror, back or grow. callx: how fast she calls
  var seq = o && o.twist === "grow" ? st.train.seq || [] : [], m, want = null;
  while (seq.length < n) { m = pick(st, ["l", "r", "m", "d"]); if (seq.length < 2 || m !== seq[seq.length - 1] || m !== seq[seq.length - 2]) seq.push(m); }
  if (o && o.twist === "grow") st.train.seq = seq.slice();
  if (o && o.twist === "mirror") want = seq.map(function (k) { return { l: "r", r: "l" }[k] || k; }); if (o && o.twist === "back") want = seq.slice().reverse();
  if (o && o.say) line("j_say_" + (o.twist === "mirror" || o.twist === "back" ? o.twist : "same") + "_1");
  st.live = { practice: true, train: !show, show: !!show, drill: id, kind: "cheer", want: want, twist: want ? o.twist : "", callx: o ? o.callx : 1, hard: o ? o.hard : 0, off: 0, seq: seq, i: 0, shown: 0, now: "", phase: "show", left: 0.5, t: 0, yds: 0, msg: "" }; st.page = "live"; return view(st);
}
function routineText(L) { return L.good ? "You did " + (L.seq.length === 1 ? "the move!" : "all " + L.seq.length + " moves!") : (L.slow ? "That took too long. " : "You did " + MOVES[L.bad] + ". ") + "Move " + (L.i + 1) + " was " + MOVES[(L.want || L.seq)[L.i]] + "."; }
function showDone(st, L) {   // back from the halftime show
  st.live = null; st.page = "half"; snd("cheer"); any(st, L.good ? "j_yes" : "j_miss"); if (L.good) award(st, "show"); st.note = routineText(L); return view(st);
}
function tryDone(st, L) {   // a try on the field
  if (L.kind === "cheer") { st.live = null; snd(L.good ? "cheer" : "wrong"); any(st, L.good ? "j_yes" : "j_miss"); return scoreTry(st, !!L.good, routineText(L)); }
  var d = L.drill, run = d === "foot" || d === "long", pass = d === "short" || d === "deep", ok, text;
  st.live = null;
  if (run) { ok = !L.hit; snd(ok ? "cheer" : "tackle"); text = ok ? "You got away from " + (L.k === 1 ? "the tackler." : "all " + L.k + " tacklers.") : "Tackled." + (L.k > 1 ? " You got away from " + L.i + " of " + L.k + "." : ""); }
  else if (pass) { ok = !!L.good; snd(ok ? "cheer" : L.sack ? "tackle" : "groan"); text = ok ? "Caught!" : L.sack ? "Sacked. You waited too long." : L.away ? "You threw it away. That is safe, but here we want a catch." : L.int ? "Intercepted." : "Not caught."; }
  else if (d === "kick") { ok = Math.abs(L.err) <= tol(st, L.dist, L.hard); snd(ok ? "cheer" : "groan"); text = ok ? "Good, from " + L.dist + " yards!" : "Wide to the " + (L.err < 0 ? "left" : "right") + ". You kicked while the tone was too far " + (L.err < 0 ? "left." : "right."); }
  else { ok = !!L.good; snd(ok && d === "tackle" ? "tackle" : ok ? "cheer" : "groan"); text = d === "tackle" ? (ok ? "You made the tackle!" : "The runner got away.") : ok ? "You knocked the ball down!" : "He caught it."; }
  any(st, ok ? "k_yes" : "k_miss_" + (run ? "run" : pass ? "pass" : d));
  return scoreTry(st, ok, text);
}
function answer(st, right) {   // an answer to a question
  var T = st.train, x = T.list[T.n];
  if (x[0] === "pick") { any(st, right ? "j_yes" : "j_missquiz"); line("h_" + x[1] + "_1"); return scoreTry(st, right, right ? "Right." : "Not right."); }
  any(st, right ? "k_yes" : "k_miss_quiz"); line((x[0] === "call" ? "k_ans_" : "k_ref_") + x[1] + "_1");
  return scoreTry(st, right, right ? "Right." : "Not right.");
}
function scoreTry(st, ok, text) {
  var T = st.train, all = T.list.length, stars, c, sq = isSquad(T.id), list = sq ? SQUAD : CAMP, who = sq ? "j" : "k";
  T.n++; if (ok) T.right++; T.order = null; st.note = text; st.page = "nexttry";
  if (T.n < all && ok && !sq) squad(st, "h_train", 0.35);
  if (T.n >= all && T.lvk) return levelDone(st, Math.max(0, 3 - (all - T.right)));
  if (T.n >= all) {
    stars = Math.max(0, 3 - (all - T.right)); T.stars = stars; st.page = "lessondone"; c = campCount(st, list).passed; st.camp[T.id] = Math.max(st.camp[T.id] || 0, stars);
    snd("whistle", true); line(who + "_star_" + stars + "_1"); if (stars === 3) snd("cheer"); if (stars && !sq) squad(st, "h_train", 1);
    if (campCount(st, list).passed === list.length) { if (c < list.length) line(who + "_graduate_1"); award(st, sq ? "squad" : "camp"); } if (!sq && campCount(st).stars === CAMP.length * 3) award(st, "campstar");
  }
  return view(st);
}
// ---- The levels -----------------------------------------------------------------------------------------
// st.levels: f and c keep the stars of each level, tf and tc how many times it was not passed.
function goalId(k, n) { return (k === "f" ? "k_goal_" : "j_goal_") + LEVEL_KINDS[k][n % 10][0] + "_1"; }
function goalText(k, n) { return LINES[goalId(k, n)]; }
function levelOpen(st, k, n) { return n === 0 || !!st.levels[k][n - 1] || (st.levels["t" + k][n - 1] || 0) >= 3 || !!st.levels[k][n]; }
function levelCount(st, k) { var p = 0, s = 0, i; for (i = 0; i < 50; i++) if (st.levels[k][i]) { p++; s += st.levels[k][i]; } return { passed: p, stars: s }; }
function nextLevel(st, k) { for (var i = 0; i < 50; i++) if (!st.levels[k][i] && levelOpen(st, k, i)) return i; return -1; }
function levelTries(st, k, n) {   // the tries of a level: [what, number, how]
  var s = Math.floor(n / 10), kind = LEVEL_KINDS[k][n % 10][0], h = 1 + s * 0.45 + (n % 10) * 0.02, late = n % 10 > 4 ? 1 : 0, five = function (f) { return [0, 1, 2, 3, 4].map(f); }, half = function (i) { return Math.floor(i / 2); };
  var foot = function (id, i) {
    var o = { hard: h, fast: s * 0.06 + i * 0.03, callx: 1 - s * 0.07 };
    if (id === "long") o.k = 1 + s + late + half(i); if (id === "tackle") o.need = [1, 1, 2, 2, 3][s] + (i > 2 ? 1 : 0); if (id === "kick") o.dist = 22 + s * 6 + i * 2;
    return [id, i, o];
  };
  var cheer = function (id, i) {
    if (id === "pick") return shuffle(st, Object.keys(CHEERS_FOR)).slice(0, 1).map(function (x) { return ["pick", x]; })[0];
    var len = { routine: 2 + s + half(i), fast: 2 + s + late + (i > 2 ? 1 : 0), mirror: 1 + s + half(i), grow: 1 + s + i, back: 2 + Math.floor(s * 0.75) + (i > 2 ? 1 : 0), show: 3 + s + half(i) }[id];
    return ["s_lv", len, { twist: id === "mirror" || id === "back" || id === "grow" ? id : "", callx: id === "fast" ? 0.74 - s * 0.06 - late * 0.03 : 1 - s * 0.05, hard: h }];
  };
  if (kind === "score" || kind === "stop") return [["drive", n]];
  if (kind === "pick") return shuffle(st, Object.keys(CHEERS_FOR)).slice(0, 5).map(function (x) { return ["pick", x]; });
  if (kind === "mix") return k === "f" ? ["long", "short", "kick", "tackle", "defend"].map(foot) : ["routine", "mirror", "pick", "back", "fast"].map(function (id, i) { var t = cheer(id, i); if (t[2]) t[2].say = 1; return t; });
  return five(function (i) { return k === "f" ? foot(kind, i) : cheer(kind, i); });
}
function openLevel(st, k, n) {
  if (!levelOpen(st, k, n)) return note(st, "Level " + (n + 1) + " is locked. Pass level " + n + " first.");
  st.train = { id: (k === "c" ? "s_lv_" : "lv_") + k + "_" + n, lvk: k, lv: n, list: levelTries(st, k, n), n: 0, right: 0, order: null }; st.lvk = k; st.lvStage = Math.floor(n / 10);
  st.live = null; st.page = "lessonstart"; howTo(st, st.train.id); return view(st);
}
// The last minutes of a close game. Your own game waits in st.kept.
function startDrive(st, n) {
  var s = Math.floor(n / 10), score = LEVEL_KINDS.f[n % 10][0] === "score", opp = (s === 4 && rival(st)) || pick(st, leagueKeys(st).filter(function (k) { return k !== st.team; }));
  st.kept = st.game; st.live = null;
  st.game = { t: [st.team, opp], kind: "level", hard: 1 + s * 0.4, side: score ? 0 : 1, score: score ? [14, 17] : [17, 14], q: 4, clock: score ? 200 - s * 15 : 150 + s * 15, poss: score ? 0 : 1, ball: score ? 72 - s * 10 : 40 + s * 6, down: 1, first: 0, to: [3, 1], opener: 0, kick: -1, conv: -1, running: false, ot: null, done: false, half: null, fresh: true, warned: false,
    stat: [0, 1].map(function () { return { run: 0, pass: 0, first: 0, turn: 0, sacks: 0, tds: 0, pen: 0 }; }) };
  var g = st.game; g.from = g.score.slice(); g.first = Math.min(100, g.ball + 10); scoreTalk(st); clockTalk(g); return next(st);
}
function driveDone(st) {
  var g = st.game, T = st.train, mine = g.score[0] - g.from[0], theirs = g.score[1] - g.from[1], stars, text;
  if (g.side === 0) { stars = mine >= 6 ? 3 : mine > 0 ? 2 : 0; text = mine >= 6 ? "Touchdown! You win the game!" : mine > 0 ? "The field goal is good. You tied the game!" : g.clock <= 0 && g.poss === 0 ? "Time ran out." : "The other team has the ball now."; }
  else { stars = theirs <= 0 ? 3 : theirs === 3 ? 1 : 0; text = theirs <= 0 ? "You stopped them! You win the game!" : theirs === 3 ? "They kicked a field goal, so the game is tied." : "They scored, and took the lead."; }
  snd("whistle", true); st.game = st.kept || null; st.kept = null; T.n = 1; T.right = stars ? 1 : 0; st.note = text; return levelDone(st, stars);
}
function leaveLevel(st) { if (st.game && st.game.kind === "level") { st.game = st.kept || null; st.kept = null; } st.live = null; st.page = "levellist"; return view(st); }
function levelDone(st, stars) {
  var T = st.train, k = T.lvk, n = T.lv, who = k === "f" ? "k" : "j", had = levelCount(st, k).passed, now, wasOpen = n < 49 && levelOpen(st, k, n + 1);
  T.stars = stars; st.live = null; st.page = "lessondone";
  if (stars) { st.levels[k][n] = Math.max(st.levels[k][n] || 0, stars); snd("cheer"); any(st, who + "_lvpass"); if (k === "f") squad(st, "h_train", 0.5); }
  else { st.levels["t" + k][n] = (st.levels["t" + k][n] || 0) + 1; any(st, who + "_lvfail"); if (st.levels["t" + k][n] === 3 && n < 49 && !wasOpen) st.note = (st.note || "") + " You worked hard on this one, so level " + (n + 2) + " is open for you now."; }
  now = levelCount(st, k).passed;
  if (n % 10 === 9 && n < 49 && !wasOpen && levelOpen(st, k, n + 1)) line("s_stage_1");
  if (now === 50 && had < 50) { line(k === "f" ? "s_allfootball_1" : "s_allcheer_1"); snd("band"); award(st, "lv" + k + "50"); }
  for (var i = 0, all = true; i < 10; i++) if (!st.levels[k][i]) all = false; if (all) award(st, "lv" + k + "10");
  return view(st);
}
function levelLabel(st, k, n) { var s = st.levels[k][n]; return "Level " + (n + 1) + ", " + LEVEL_KINDS[k][n % 10][1] + ". " + (s ? cap(starText(s)) : levelOpen(st, k, n) ? "Open" : "Locked") + "."; }
function levelScreen(st) {
  var k = st.lvk || "f", c = levelCount(st, k), n = nextLevel(st, k), what = k === "f" ? "Football levels" : "Cheer levels", cs = [], i, s, p;
  if (st.page === "levels") {
    return { title: "Levels", text: "Start easy, and climb to the Sona Bowl. There are 50 football levels and 50 cheer levels.", choices: ["f", "c"].map(function (x) { var a = levelCount(st, x); return ch((x === "f" ? "Football levels: " : "Cheer levels: ") + a.passed + " of 50 passed, " + a.stars + " of 150 stars", function () { st.lvk = x; st.page = "stages"; return view(st); }); }), back: go(st, "hub") };
  }
  if (st.page === "stages") {
    if (n >= 0) cs.push(ch("Go on with level " + (n + 1) + ", " + LEVEL_KINDS[k][n % 10][1], function () { return openLevel(st, k, n); }));
    STAGE_NAMES[k].forEach(function (name, j) { for (p = 0, i = 0; i < 10; i++) if (st.levels[k][j * 10 + i]) p++; cs.push(ch("Stage " + (j + 1) + ", " + name + ". Levels " + (j * 10 + 1) + " to " + (j * 10 + 10) + ". " + (levelOpen(st, k, j * 10) ? p + " of 10 passed." : "Locked."), function () { st.lvStage = j; st.page = "levellist"; return view(st); })); });
    return { title: what, text: "You passed " + c.passed + " of 50 levels, and you have " + c.stars + " of 150 stars." + (n < 0 ? " You passed them all! Play any level again when you like." : ""), choices: cs, back: go(st, "levels") };
  }
  s = st.lvStage || 0; for (i = 0; i < 10; i++) (function (m) { cs.push(ch(levelLabel(st, k, m), function () { return openLevel(st, k, m); })); })(s * 10 + i);
  return { title: "Stage " + (s + 1) + ", " + STAGE_NAMES[k][s], text: "Choose a level.", choices: cs, back: go(st, "stages") };
}
function campScreen(st) {
  var lv = !!(st.train && st.train.lvk && st.page !== "camp" && st.page !== "squad");
  var T = st.train, sq = st.page === "squad" || (st.page !== "camp" && T && isSquad(T.id)), list = sq ? SQUAD : CAMP, home = lv ? "levellist" : sq ? "squad" : "camp", place = lv ? "the levels" : sq ? "cheer training" : "training camp", who = sq ? "Captain Joy" : "Coach Pepper", hub = go(st, "hub"), camp = go(st, home), c = campCount(st, list), les = T && lessonOf(T.id), again = ch("Do this lesson again", function () { return openLesson(st, T.id); }), i, x, sum = T && "Right so far: " + T.right + " of " + T.n + ".";
  if (st.page === home || !T) {
    st.page = home; for (i = 0; i < list.length - 1 && st.camp[list[i].id]; i++);
    return { title: cap(place), text: who + " has " + list.length + " lessons. You passed " + c.passed + ", and you have " + c.stars + " of " + list.length * 3 + " stars.\n" + (c.passed === list.length ? "You passed them all! Do any lesson again when you like." : "Next for you: " + list[i].name + ". You can also choose any other lesson."), choices: list.map(function (l) { return ch(l.name + ". " + l.tip + " " + cap(starText(st.camp[l.id])) + ".", function () { return openLesson(st, l.id); }); }), back: hub };
  }
  if (st.page === "lessonstart") return { title: les.name, text: les.tip + (lv && T.list.length === 1 ? "" : " " + T.list.length + " tries." + (lv ? " You need " + (T.list.length - 2) + " to pass." : "")), prompt: "Ready? Press 1 to start.", choices: [ch("Start", function () { return nextTry(st); }), ch("Hear " + who + " again", function () { howTo(st, T.id); return view(st); }), ch("Back to " + place, camp)], back: camp };
  if (st.page === "question") {
    x = T.list[T.n]; var ref = x[0] === "ref", cheer = x[0] === "pick";
    return { title: les.name, text: "Question " + (T.n + 1) + " of " + T.list.length + "." + (TALK.length ? "" : "\n" + (ref ? "The referee says: " + LINES["r_" + x[1] + "_1"] + "\n" + LINES.k_whatcall_1 : LINES[(cheer ? "j_ask_" : "k_ask_") + x[1] + "_1"])), prompt: "Choose your answer.",
      choices: T.order.map(function (o) { return ch(ref ? LINES["k_ref_" + o + "_1"] : cheer ? CHEERS_FOR[o] : CALLS[x[1]][o] + ".", function () { return answer(st, ref || cheer ? o === x[1] : o === 0); }); }).concat([ch("Hear it again", function () { askTalk(st); return view(st); })]), back: camp };
  }
  if (st.page === "nexttry") return { title: les.name, text: sum + " " + (T.list.length - T.n) + " to go.", choices: [ch("Next", function () { return nextTry(st); }), ch("Hear how to do it again", function () { howTo(st, T.id); return view(st); }), ch("Stop, and go back to " + place, camp)], back: camp };
  if (lv) {
    i = T.lv + 1;
    return { title: les.name + (T.stars ? ": passed" : ": try again"), text: (T.list.length > 1 ? "You got " + T.right + " of " + T.list.length + " right. " : "") + (T.stars ? "You have " + starText(T.stars) + " for this level." : "No stars this time." + (T.list.length > 1 ? " You need " + (T.list.length - 2) + " to pass." : "")) + " You passed " + levelCount(st, T.lvk).passed + " of 50 levels.",
      choices: (i < 50 && levelOpen(st, T.lvk, i) ? (T.stars ? function (x) { return x; } : function (x) { return x.reverse(); })([ch("Next: level " + (i + 1) + ", " + LEVEL_KINDS[T.lvk][i % 10][1], function () { return openLevel(st, T.lvk, i); }), ch("Play this level again", function () { return openLevel(st, T.lvk, T.lv); })]) : [ch("Play this level again", function () { return openLevel(st, T.lvk, T.lv); })]).concat([ch("All the levels", go(st, "stages")), ch("Locker room", hub)]), back: camp };
  }
  i = list.indexOf(les);
  return { title: les.name + ": done", text: "You got " + T.right + " of " + T.list.length + " right: " + (T.stars ? starText(T.stars) : "no stars this time") + "." + (T.stars ? "" : " You need " + (T.list.length - 2) + " to pass.") + " You passed " + c.passed + " of " + list.length + " lessons.",
    choices: (i + 1 < list.length && T.stars ? [ch("Next lesson: " + list[i + 1].name, function () { return openLesson(st, list[i + 1].id); }), again] : [again]).concat([ch(cap(place), camp), ch("Locker room", hub)]), back: camp };
}

// ---- Screens ------------------------------------------------------------------------------------------
function ch(label, go) { return { label: label, go: go }; }
function go(st, page) { return function () { st.page = page; st.pageNo = 0; return view(st); }; }
function whereText(st) {
  var g = st.game, n = g.first - g.ball, b = g.ball;
  return ORD[g.down] + " and " + (g.first >= 100 ? "goal" : n) + ". " + (g.poss === 0 ? "You have" : theyHave(st, g.t[1])) + " the ball " + (b === 50 ? "at midfield" : b < 50 ? "on " + (g.poss === 0 ? "your own " : "their own ") + b : "on " + (g.poss === 0 ? "the other team's " : "your ") + (100 - b)) + ", " + (100 - b) + " yards from a touchdown.";
}
function scoreText(st) { var g = st.game; return nickName(st, g.t[0]) + " " + g.score[0] + ", " + nickName(st, g.t[1]) + " " + g.score[1]; }
function outs(n) { return n + (n === 1 ? " time out" : " time outs"); }
function gameKey(st, k) {   // S, D and T during a game: the announcers answer
  TALK = []; var g = st.game;
  if (!g || g.done) return null;
  if (k === "s") { scoreTalk(st); clockTalk(g); return { talk: take(), text: scoreText(st) + ". " + clockText(g) + "." }; }
  if (k === "d" && st.page === "call") { ddTalk(st); return { talk: take(), text: whereText(st) }; }
  if (k === "c") { if (!st.opts.squad) return { talk: [], text: "The cheerleaders are off. You can turn them on in the game settings." }; if (rnd(st) < 0.4) squadGo(st); else any(st, g.poss === 1 ? "h_def" : trailing(g, 0) && rnd(st) < 0.5 ? "h_behind" : "h_first"); var t = take(); return { talk: t, text: talkText(t) }; }
  if (k === "t") { clockTalk(g); return { talk: take(), text: clockText(g) + ". You have " + outs(g.to[0]) + " left. " + theyHave(st, g.t[1]) + " " + g.to[1] + "." }; }
  return null;
}
function take() { var t = TALK; TALK = []; return t; }
function statText(st) {
  var g = st.game, a = g.stat[0], b = g.stat[1], n0 = nickName(st, g.t[0]), n1 = nickName(st, g.t[1]), f = function (label, k) { return label + ": " + n0 + " " + a[k] + ", " + n1 + " " + b[k] + "."; };
  return [f("Running yards", "run"), f("Passing yards", "pass"), f("First downs", "first"), f("Touchdowns", "tds"), f("Turnovers", "turn"), f("Sacks", "sacks"), f("Penalties", "pen")].join("\n");
}
function teamPages(st, title, prompt, fn, skip, extra, back) {
  var keys = leagueKeys(st).filter(function (k) { return k !== skip; }), per = 8, p = st.pageNo % Math.ceil(keys.length / per), cs = keys.slice(p * per, p * per + per).map(function (k) { var t = teamOf(st, k); return ch(fullName(st, k) + ". " + cap(t.look) + ". " + stars(t) + ".", function () { return fn(k); }); });
  cs.push(ch("More teams", function () { st.pageNo = p + 1; return view(st); })); if (extra) cs.push(extra);
  return { title: title, text: prompt + " Page " + (p + 1) + " of " + Math.ceil(keys.length / per) + ".", choices: cs, back: back };
}
function choose(st, k) { st.team = k; st.season = null; st.game = null; st.live = null; st.page = "hub"; line("p_team_" + nickKey(st, k)); snd("cheer"); st.note = "You are now the coach of " + (k === "sonateam" ? "" : "the ") + fullName(st, k) + "." + (rival(st) ? " In the Sona Bowl you will play against Sona Team." : "") + (st.stats.games || campCount(st).passed ? "" : " Want to practice first? Training camp is number 3."); return view(st); }
function view(st) {
  var scr = screen(st), talk = take(), t = talkText(talk), badge = badgeText(st);
  if (scr.prompt === undefined) scr.prompt = scr.text;
  if (st.note) { scr.prompt = st.note + " " + scr.prompt; scr.text = st.note + "\n\n" + scr.text; st.note = ""; }
  if (badge) { scr.text = badge + "\n\n" + scr.text; scr.prompt = badge + " " + scr.prompt; scr.badge = true; }
  st.pom = talk.some(function (x) { return x.v && x.v.charAt(0) === "h"; });   // the cheerleaders in the picture jump
  scr.talk = talk; scr.text = (t ? t + "\n\n" : "") + scr.text;
  var inGame = st.game && !st.game.done && ["call", "conv", "live", "toss", "half", "pause"].indexOf(st.page) >= 0; scr.field = !!(inGame || (st.live && st.page === "live")); scr.crowd = !!((inGame && !(st.page === "live" && st.live.practice && !st.live.show)) || (st.page === "final"));
  return scr;
}
function screen(st) {
  var g = st.game, o = st.opts, cs, hub = go(st, "hub"), i;
  if (!st.name) return { title: "Welcome, coach", text: "Welcome to Football with Sona! You are the coach, and you play on the field too. What is your name?", choices: [], input: { label: "Your name", go: function (v) { st.name = String(v).trim().slice(0, 24) || "Coach"; st.page = "teams"; st.note = "Welcome, Coach " + st.name + "!"; return openTutor(st); } } };
  if (!st.team && st.page !== "teams" && st.page.indexOf("own") !== 0 && !st.tutor) st.page = "teams";
  switch (st.page) {
  case "tutorask": case "tutor": case "tutortry": return tutorScreen(st);
  case "teams": return teamPages(st, "Choose your team", "Choose your team. In the Sona Bowl, every team has to play against Sona Team. Strengths go from 1 to 5.", function (k) { return choose(st, k); }, null, ch(st.own ? "Change my own team" : "Make my own team", go(st, "own1")), st.team ? hub : null);
  case "own1": return { title: "Make my own team", text: "What city or place is your team from?", choices: [], input: { label: "City or place", go: function (v) { st.making = { city: String(v).trim().slice(0, 24) || "Hometown" }; st.page = "own2"; st.pageNo = 0; return view(st); } }, back: go(st, "teams") };
  case "own2": cs = Object.keys(NICKS); i = st.pageNo % 4; return { title: "Team name", text: "Choose a name for the team from " + st.making.city + ". The announcers will say it. Page " + (i + 1) + " of 4.", choices: cs.slice(i * 8, i * 8 + 8).map(function (k) { return ch(NICKS[k], function () { st.making.nick = k; st.page = "own3"; return view(st); }); }).concat([ch("More names", function () { st.pageNo = i + 1; return view(st); })]), back: go(st, "own1") };
  case "own3": return { title: "Team colors", text: "Choose your team colors.", choices: COLORS.map(function (c) { return ch(c[0], function () { st.making.look = c[0].toLowerCase(); st.making.c1 = c[1]; st.making.c2 = c[2]; st.page = "own4"; return view(st); }); }), back: go(st, "own2") };
  case "own4": return { title: "What is your team good at?", text: "What is your team good at?", choices: STYLES.map(function (s) { return ch(s[0], function () { var m = st.making; m.k = "own"; m.run = s[1]; m.pass = s[2]; m.def = s[3]; m.kick = s[4]; st.own = m; delete st.making; award(st, "own"); return choose(st, "own"); }); }), back: go(st, "own3") };
  case "hub":
    cs = [];
    cs.push(g && !g.done ? ch("Go on with your game: " + scoreText(st), function () { st.page = "resume"; return view(st); }) : ch("Quick game", function () { return quickGame(st); }));
    cs.push(ch(st.season && !st.season.over ? "Season: " + (st.season.stage === "season" ? "week " + (st.season.week + 1) + " of 8" : STAGES[st.season.stage]) : "Start a season", function () { if (!st.season || st.season.over) newSeason(st); st.page = "season"; return view(st); }));
    cs.push(ch("Training camp with Coach Pepper: " + campCount(st).passed + " of 10 lessons passed", go(st, "camp")), ch("Cheer training with Captain Joy: " + campCount(st, SQUAD).passed + " of 5 lessons passed", go(st, "squad")), ch("Practice field: one skill, as many tries as you like", go(st, "practice")), ch("Learn football: the rules and the sounds", go(st, "learn")), ch("Levels: football " + levelCount(st, "f").passed + " of 50, cheering " + levelCount(st, "c").passed + " of 50", go(st, "levels")), ch("Game settings", go(st, "opts")), ch("Change my team", go(st, "teams")), ch("My records and badges", go(st, "records")));
    return { title: "Locker room", text: "Coach " + st.name + ", " + fullName(st, st.team) + ". Wins " + st.stats.wins + ", losses " + st.stats.losses + ".", prompt: "Locker room. Choose what to do.", choices: cs };
  case "resume": st.page = st.live ? "pause" : g.conv === 0 ? "conv" : g.resume || "call"; return screen(st);
  case "quick": return { title: "Quick game", text: "Who will you play?", choices: [ch("Surprise me", function () { return newGame(st, pick(st, leagueKeys(st).filter(function (k) { return k !== st.team; }))); }), ch("Choose the other team", go(st, "opp"))].concat(rival(st) ? [ch("Play against Sona Team", function () { return newGame(st, rival(st)); })] : []), back: hub };
  case "opp": return teamPages(st, "Choose the other team", "Who will you play against?", function (k) { return newGame(st, k); }, st.team, null, go(st, "quick"));
  case "toss": g.resume = "toss"; return { title: "Coin toss", text: "Heads or tails?", choices: [ch("Heads", function () { delete g.resume; return toss(st, "heads"); }), ch("Tails", function () { delete g.resume; return toss(st, "tails"); })], back: go(st, "pause") };
  case "call": return callScreen(st);
  case "conv": return { title: "Touchdown! Now what?", text: scoreText(st) + ".\nKick for 1 extra point, or try one more play for 2 points?", prompt: "Kick for 1, or go for 2?", choices: [ch("Kick the extra point", function () { return startKick(st, 33, true); }), ch("Go for two points with a run", function () { return twoTry(st, "inside"); }), ch("Go for two points with a pass", function () { return twoTry(st, "quick"); })], back: go(st, "pause") };
  case "live": return liveScreen(st);
  case "half": g.resume = "half"; return { title: "Halftime", text: scoreText(st) + ".\n" + statText(st), prompt: "Halftime. Press 1 to start the second half.", choices: [ch("Start the second half", function () { delete g.resume; g.q = 3; g.clock = o.qlen * 60; g.to = [3, 3]; g.kick = g.opener; g.running = false; g.warned = false; any(st, "p_second"); return next(st); })].concat(o.squad ? [ch("Do the halftime show with the cheerleaders", function () { return startRoutine(st, "show", 4, true); })] : []), back: go(st, "pause") };
  case "pause": return { title: "Paused", text: "The game is paused. " + (g && !(st.live && st.live.practice) ? scoreText(st) + ". " + clockText(g) + "." : ""), choices: st.live && st.live.practice ? [ch("Go on", go(st, "live")), ch(st.tutor && st.tutor.trying ? "Back to the tutorial" : st.live.show ? "Leave the show" : st.live.train && st.train.lvk ? "Leave this level" : st.live.train ? "Leave this lesson" : "Leave practice", function () { if (st.tutor && st.tutor.trying) { st.tutor.trying = false; st.live = null; st.page = "tutor"; return view(st); } if (!st.live.show && st.live.train && st.train.lvk) return leaveLevel(st); st.page = st.live.show ? "half" : st.live.train ? (isSquad(st.live.drill) ? "squad" : "camp") : "practice"; st.live = null; return view(st); })] :
    [ch("Go on with the game", function () { st.page = st.live ? "live" : g.conv === 0 ? "conv" : g.resume || "call"; return view(st); }), ch("Hear the game numbers", function () { return note(st, statText(st)); }), ch("Game settings", go(st, "opts")), ch("Meet Sona Team: all " + ROSTER.length + " players", function () { return meet(st, "pause"); }), g.kind === "level" ? ch("Leave this level", function () { return leaveLevel(st); }) : ch("Go to the locker room. Your game is saved.", hub)], back: function () { st.page = st.live ? "live" : g && g.conv === 0 ? "conv" : g && g.resume || "call"; return view(st); } };
  case "final":
    var season = g.kind !== "quick"; return { title: "Final score", text: scoreText(st) + ".\n" + (g.score[0] > g.score[1] ? "You won!" : "You lost this one. Good try, coach.") + (season && st.season ? " " + st.season.note : "") + "\n" + statText(st), prompt: (g.score[0] > g.score[1] ? "You won! " : "You lost this one. Good try, coach. ") + (season && st.season ? st.season.note : ""), choices: [season ? ch("Go to the season page", go(st, "season")) : ch("Play again", function () { return quickGame(st); }), ch("Locker room", hub)], back: hub };
  case "season": return seasonScreen(st);
  case "table": var s = st.season, list = standings(st); return { title: "Standings", text: list.map(function (k, n) { return (n + 1) + ". " + fullName(st, k) + (k === s.team ? " (you)" : "") + ": " + s.rec[k][0] + " wins, " + s.rec[k][1] + " losses."; }).join("\n") + "\nThe top 8 teams go to the playoffs.", prompt: "Standings. You are number " + (list.indexOf(s.team) + 1) + " of 16.", choices: [ch("Back to the season", go(st, "season"))], back: go(st, "season") };
  case "camp": case "squad": case "lessonstart": case "question": case "nexttry": case "lessondone": return campScreen(st);
  case "practice": st.inRow = 0; return { title: "Practice field", text: "What do you want to practice?", choices: DRILLS.map(function (d) { return ch(d[1], function () { return startDrill(st, d[0]); }); }), back: hub };
  case "drilldone": return { title: "Practice field", text: "Again?", choices: [ch("Again", function () { return startDrill(st, st.drill); }), ch("Practice something else", go(st, "practice")), ch("Locker room", hub)], back: go(st, "practice") };
  case "learn": return { title: "Learn the rules", text: "Choose something to learn.", choices: [ch("The tutorial: listen to it, or read it", function () { return openTutor(st); })].concat(LEARN.map(function (l, n) { return ch(l[0], function () { st.page = "lesson"; st.pageNo = n; return view(st); }); })).concat([ch("Learn the sounds of the game", go(st, "sounds")), ch("Meet Sona Team: all " + ROSTER.length + " players", function () { return meet(st, "learn"); })]), back: hub };
  case "meet": return { title: "Meet Sona Team", text: rosterText(), prompt: "That is the complete Sona Team.", choices: [ch("Hear them again", function () { return meet(st, st.meetFrom); }), ch("Back", go(st, st.meetFrom || "learn"))], back: go(st, st.meetFrom || "learn") };
  case "levels": case "stages": case "levellist": return levelScreen(st);
  case "lesson": i = st.pageNo % LEARN.length; return { title: LEARN[i][0], text: LEARN[i][1], choices: [ch(i + 1 < LEARN.length ? "Next: " + LEARN[i + 1][0] : "Start again", function () { st.pageNo = (i + 1) % LEARN.length; return view(st); }), ch("Back to the list", go(st, "learn"))], back: go(st, "learn") };
  case "sounds": return { title: "Learn the sounds", text: "Choose a sound to hear it. Use headphones or two speakers to hear left and right.", choices: SOUND_LESSONS.map(function (x) { return ch(x[1], function () { snd(x[0], true); st.note = x[1]; return view(st); }); }), back: go(st, "learn") };
  case "opts": return optsScreen(st);
  case "records": return { title: "Records and badges", text: journal(st), prompt: "Records and badges. You have " + st.badges.length + " of " + Object.keys(BADGES).length + " badges.", choices: [ch("Locker room", hub)], back: hub };
  }
  st.page = "hub"; return screen(st);
}
function meet(st, from) { st.meetFrom = from; st.page = "meet"; line("s_meetall_1"); ROSTER.forEach(function (r) { line("s_meet_" + r[0].toLowerCase()); }); snd("cheer"); return view(st); }
function twoTry(st, play) { any(st, "p_two"); var g = st.game; g.ball = 98; g.first = 100; return startPlay(st, 0, play, cpuDefense(st), edgeOf(st, 0, play, "balanced", play === "quick") - 0.3, true); }
function callScreen(st) {
  var g = st.game, cs, info = (g.kind === "level" ? lessonOf(st.train.id).name + ". " + (g.side ? "Don't let them score. " : "A touchdown wins. A field goal ties. ") : "") + scoreText(st) + ". " + clockText(g) + ".\n" + whereText(st), dist = kickDist(g), pause = go(st, "pause");
  if (g.poss === 0) {
    cs = PLAYS.map(function (p) { return ch(p.name + ". " + p.tip, function () { return callOffense(st, p.id); }); });
    cs.push(ch(dist > 65 ? "Field goal. Too far from here." : "Field goal, " + dist + " yards", function () { if (dist > 65) return note(st, "The goal posts are too far away. That would be " + dist + " yards."); if (!snapClock(st)) return next(st); return startKick(st, dist, false); }));
    cs.push(ch("Punt: kick the ball far away to the other team", function () { if (g.down < 4 && !g.sure) { g.sure = true; return note(st, "It is not fourth down yet. Choose punt again if you are sure."); } g.sure = false; if (!snapClock(st)) return next(st); punt(st); return next(st); }));
    cs.push(ch("Time out. You have " + g.to[0] + " left.", function () { return timeOut(st); }));
    return { title: "Your ball", text: info + "\nChoose a play.", prompt: "Your ball. Choose a play.", choices: cs, back: pause };
  }
  cs = DEFENSES.map(function (d) { return ch(d.name + ". " + d.tip, function () { return callDefense(st, d.id); }); });
  cs.push(ch("Time out. You have " + g.to[0] + " left.", function () { return timeOut(st); }));
  return { title: "Your defense", text: info + "\nChoose a defense.", prompt: "Your defense. Choose a defense.", choices: cs, back: pause };
}
function liveScreen(st) {
  var L = st.live, how = { run: "Get away from the tacklers! Tackler on the left: press Right. Tackler on the right: press Left. In front: press Up.", pass: "Listen for \"I'm open\", then throw there: Left, Up for the middle, or Right. Down throws the ball away.",
    tackle: "Tackle the runner! Go toward the sound: Left, Up for the middle, or Right.", defend: "A pass is coming! Go toward the sound: Left, Up for the middle, or Right.", sack: "Your players rush the quarterback!", cheer: { mirror: "Be the mirror: when you hear left, go right, and when you hear right, go left. ", back: "Do the moves backwards, from the last one to the first. " }[L.twist] || "Listen to the moves, and then do them in the same order. Left arrow, Right arrow, Up to jump, and Down to clap.", kick: "Press Space when the tone is in the middle, where it is highest." }[L.kind];
  return { title: L.kind === "kick" ? "Kick!" : L.show ? "Halftime show" : L.train ? (st.train.lvk ? "Level " + (st.train.lv + 1) : "Training") : L.practice ? "Practice" : L.off === 0 ? "Run the play!" : "Stop them!", text: how, prompt: (st.seen || {})[L.kind] ? "" : how, live: true, kick: L.kind === "kick", choices: [], back: go(st, "pause") };
}
function optsScreen(st) {
  var o = st.opts, set = function (k, vals) { return function () { o[k] = vals[(vals.indexOf(o[k]) + 1) % vals.length]; st.note = "Changed."; return view(st); }; };
  var A = [["Pace: " + { relaxed: "Relaxed. The game waits for you.", normal: "Normal.", fast: "Fast." }[o.pace], set("pace", ["relaxed", "normal", "fast"])], ["Difficulty: " + ["", "Rookie.", "Pro.", "Legend."][o.level], set("level", [1, 2, 3])], ["Style: " + (o.style === "play" ? "Play it yourself." : "Coach only. You call the plays, and your players do the rest."), set("style", ["play", "coach"])],
    ["Length of each quarter: " + o.qlen + " minutes. This starts with the next quarter.", set("qlen", [2, 4, 6, 8])], ["Commentators: " + (o.chatter === "full" ? "Full talk." : "Short. Just the facts."), set("chatter", ["full", "short"])], ["A teammate shouts the direction: " + (o.spotter ? "Yes." : "No. Listen for the footsteps."), set("spotter", [true, false])], ["Cheerleaders: " + (o.squad ? "Yes." : "No."), set("squad", [true, false])]];
  var back = go(st, st.game && !st.game.done ? "pause" : "hub");
  return { title: "Game settings", text: A.map(function (a) { return a[0]; }).join("\n") + "\nChoose a line to change it.", prompt: "Game settings. Choose a line to change it.", choices: A.map(function (a) { return ch(a[0], a[1]); }).concat([ch("Done", back)]), back: back };
}
function seasonScreen(st) {
  var s = st.season, cs = [], text, opp;
  if (!s) { newSeason(st); s = st.season; }
  var r = s.rec[s.team];
  text = "Your record: " + r[0] + " wins, " + r[1] + " losses. You are number " + (standings(st).indexOf(s.team) + 1) + " of 16.";
  if (s.note) text = s.note + " " + text;
  if (!s.over) {
    opp = seasonOpp(st); text += "\n" + (s.stage === "season" ? "Week " + (s.week + 1) + " of 8" : STAGES[s.stage]) + ": you play " + (opp === "sonateam" ? "" : "the ") + fullName(st, opp) + ".";
    cs.push(st.game && !st.game.done && st.game.kind !== "quick" ? ch("Go on with the game", function () { st.page = "resume"; return view(st); }) : ch("Play the game", function () { return newGame(st, opp, s.stage === "season" ? "season" : s.stage === "bowl" ? "bowl" : "playoff"); }));
  } else cs.push(ch("Start a new season", function () { newSeason(st); return view(st); }));
  cs.push(ch("Hear the standings", go(st, "table")), ch("Locker room", go(st, "hub")));
  return { title: "Season", text: text, choices: cs, back: go(st, "hub") };
}
function rankOf(st) { var w = st.stats.wins; return st.stats.titles ? "Champion coach" : w >= 25 ? "Hall of Fame coach" : w >= 10 ? "Head coach" : w >= 3 ? "Assistant coach" : "Rookie coach"; }
function journal(st) {
  var s = st.stats;
  return ["Coach " + st.name + ", " + rankOf(st) + (st.team ? ", " + fullName(st, st.team) : "") + ".", "Games: " + s.games + ". Wins: " + s.wins + ". Losses: " + s.losses + ". Wins in a row: " + s.streak + ".", "Points: " + s.points + ". Most points in a game: " + s.best + ". Touchdowns: " + s.tds + ".",
    "Longest run: " + s.longRun + " yards. Longest pass: " + s.longPass + " yards. Longest field goal: " + s.longKick + " yards.", "Interceptions: " + s.ints + ". Sacks: " + s.sacks + ".", "Seasons: " + s.seasons + ". Sona Bowl titles: " + s.titles + ".", "Training camp: " + campCount(st).passed + " of 10 lessons passed, " + campCount(st).stars + " of 30 stars. Cheer training: " + campCount(st, SQUAD).passed + " of 5 lessons passed, " + campCount(st, SQUAD).stars + " of 15 stars.", "Football levels: " + levelCount(st, "f").passed + " of 50 passed, " + levelCount(st, "f").stars + " of 150 stars. Cheer levels: " + levelCount(st, "c").passed + " of 50 passed, " + levelCount(st, "c").stars + " of 150 stars.",
    "Badges, " + st.badges.length + " of " + Object.keys(BADGES).length + ":"].concat(Object.keys(BADGES).map(function (b) { return (st.badges.indexOf(b) >= 0 ? "Earned: " : "Not yet: ") + BADGES[b] + "."; })).join("\n");
}

// ---- The drawn field: a list of shapes that both apps can draw. [kind, color, numbers, text] -----------
function fieldOps(st, W, H) {
  if (st.page === "tutor" && st.tutor) st = tutorPicture(st);
  var ops = [], g = st.game, L = st.live, pr = !g || (L && L.practice), me = teamOf(st, st.team), op = pr ? { c1: "#777777", c2: "#ffffff" } : teamOf(st, g.t[1]);
  var top = Math.round(H * 0.2), fh = H - top, e = W * 0.075, x = function (yd) { return e + (W - 2 * e) * yd / 100; }, i, big = Math.max(12, H * 0.075);
  var R = function (c, a, b, w, h) { ops.push(["rect", c, [a, b, w, h]]); }, T = function (c, a, b, size, s, al) { ops.push(["text", c, [a, b, size], s, al || "center"]); }, C = function (c, a, b, r, edge) { ops.push(["circle", c, [a, b, r], edge]); };
  // A big arrow: which way to go. l, r, or m for up. Yellow with a black edge, so it stands out from the grass.
  var arrow = function (k, a, b, s) { var draw = function (c, z) { var p = [[s + z * 1.6, 0], [0, -s * 0.75 - z * 1.3], [0, -s * 0.3 - z], [-s - z, -s * 0.3 - z], [-s - z, s * 0.3 + z], [0, s * 0.3 + z], [0, s * 0.75 + z * 1.3]], n = []; p.forEach(function (v) { if (k === "r") n.push(a + v[0], b + v[1]); else if (k === "l") n.push(a - v[0], b + v[1]); else n.push(a + v[1], b - v[0]); }); ops.push(["poly", c, n]); }; draw("#000000", Math.max(3, s * 0.12)); draw("#ffe066", 0); };
  R("#0b1a10", 0, 0, W, top);
  if (!pr) {
    T("#ffffff", 8, top * 0.62, big, NICKS[nickKey(st, g.t[0])] + " " + g.score[0], "left"); T("#ffffff", W - 8, top * 0.62, big, g.score[1] + " " + NICKS[nickKey(st, g.t[1])], "right");
    T("#ffe066", W / 2, top * 0.62, big * 0.9, g.q > 4 ? "OT" : "Q" + g.q + "  " + Math.floor(g.clock / 60) + ":" + ("0" + Math.floor(g.clock % 60)).slice(-2));
  } else T("#ffe066", W / 2, top * 0.62, big, L && L.show ? "Halftime show" : L && L.hard ? "Level " + (st.train.lv + 1) + (L.twist ? ": " + { mirror: "mirror", back: "backwards" }[L.twist] : "") : L && L.kind === "cheer" ? "Cheer training" : L && L.train ? "Training camp" : st.tutor ? "Tutorial" : "Practice field");
  // Sona Team's silver sparkles: little white stars, in new places after every play.
  var spark = function (a, b, z) { R("#ffffff", a - z, b - z * 0.16, z * 2, z * 0.32); R("#ffffff", a - z * 0.16, b - z, z * 0.32, z * 2); };
  var glitter = function (t, a, w) { if (t.k === "sonateam") for (var n = 0; n < 16; n++) { var u = Math.abs(Math.sin(n * 12.9 + st.seed % 997)), v = (n + 0.5) / 16; if (n % 2) R(t.c2, a + u * w * 0.8, top + fh * v, w * 0.1, w * 0.1); spark(a + w * (0.12 + 0.76 * u), top + fh * v, w * (n % 3 ? 0.07 : 0.13)); } };
  for (i = 0; i < 10; i++) R(i % 2 ? "#2e8b3d" : "#277a35", x(i * 10), top, x(10) - x(0) + 1, fh);
  R(me.c1, 0, top, e, fh); R(op.c1, W - e, top, e, fh); glitter(me, 0, e); glitter(op, W - e, e);
  for (i = 0; i <= 10; i++) { R("#ffffff", x(i * 10) - 1, top, 2, fh); if (i > 0 && i < 10) { T("#ffffff", x(i * 10), top + fh * 0.2, big * 0.7, String(i > 5 ? 100 - i * 10 : i * 10)); } }
  var ball = pr ? 50 : g.poss === 0 ? g.ball : 100 - g.ball, dir = pr || (L ? L.off === 0 : g.poss === 0) ? 1 : -1, mid = top + fh * (st.opts.squad && !pr && !(L && st.page === "live") ? 0.5 : 0.6);
  if (!pr && g.first < 100) R("#ffd400", x(g.poss === 0 ? g.first : 100 - g.first) - 2, top, 4, fh);
  if (!pr) R("#4aa3ff", x(ball) - 1.5, top, 3, fh);
  var live = L && st.page === "live", at = x(clamp(ball + dir * (live && L.kind !== "pass" ? Math.max(0, L.yds || 0) : 0), 0, 100)), r = Math.max(5, H * 0.028);
  // A cheerleader, with pompoms where the arms are: l, r, m (up), d (a clap), or down at the sides.
  var leader = function (cx, foot, s, pose, k) {
    var up = pose === "m" ? s * 0.18 : 0, y0 = foot - s - up, skin = ["#f2c9a1", "#8d5524", "#c68642"][k % 3], p = { l: [-0.42, 0.22, -0.3, 0.42], r: [0.42, 0.22, 0.3, 0.42], m: [-0.3, -0.08, 0.3, -0.08], d: [-0.07, 0.3, 0.07, 0.3] }[pose] || [-0.27, 0.6, 0.27, 0.6];
    R(skin, cx - s * 0.1, y0 + s * 0.7, s * 0.07, s * 0.3); R(skin, cx + s * 0.03, y0 + s * 0.7, s * 0.07, s * 0.3);
    R(me.c1, cx - s * 0.12, y0 + s * 0.27, s * 0.24, s * 0.28); R(me.c2, cx - s * 0.17, y0 + s * 0.53, s * 0.34, s * 0.2); C(skin, cx, y0 + s * 0.14, s * 0.12, "#3b2410");
    C(me.c2, cx + p[0] * s, y0 + p[1] * s, s * 0.12, me.c1); C(me.c2, cx + p[2] * s, y0 + p[3] * s, s * 0.12, me.c1);
    if (me.k === "sonateam") { spark(cx + p[0] * s, y0 + p[1] * s, s * 0.08); spark(cx + p[2] * s, y0 + p[3] * s, s * 0.08); spark(cx + s * 0.04, y0 + s * 0.38, s * 0.06); }
  };
  if (L && L.kind === "cheer" && st.page === "live") {
    for (i = 0; i < 5; i++) leader(W * (0.18 + i * 0.16), H - big * 2.1, fh * 0.58, L.now, i);
    if (L.msg) { R("#000000", 0, H - big * 1.7, W, big * 1.7); T("#ffffff", W / 2, H - big * 0.5, big, L.msg); }
    return ops;
  }
  if (st.opts.squad && !pr && !(L && st.page === "live")) for (i = 0; i < 6; i++) leader(W * (0.3 + i * 0.08), H - 3, fh * 0.2, st.pom ? "m" : "", i);
  var off = dir > 0 ? me : op, dee = dir > 0 ? op : me;
  if (!live) for (i = -2; i <= 2; i++) { C(off.c1, at - dir * r * 2, mid + i * r * 2.6, r, off.c2); C(dee.c1, at + dir * r * 2, mid + i * r * 2.6, r, dee.c2); if (off.k === "sonateam") spark(at - dir * r * 2 + r * 0.3, mid + i * r * 2.6 - r * 0.3, r * 0.5); if (dee.k === "sonateam") spark(at + dir * r * 2 + r * 0.3, mid + i * r * 2.6 - r * 0.3, r * 0.5); }
  C("#8b4513", at, mid, r * 0.75, "#ffffff");
  if (!pr && !live && g.who >= 0 && g.who !== null && ROSTER[g.who]) { var tag = "#" + (g.who + 1) + " " + ROSTER[g.who][0], tw = big * (tag.length * 0.62 + 0.6), tx = clamp(at, tw / 2, W - tw / 2); R("#000000", tx - tw / 2, top + fh * 0.03, tw, big * 1.25); T("#ffe066", tx, top + fh * 0.03 + big * 0.95, big, tag); }
  if (live) {
    // Big signs across the field: left of the picture is Left, the middle is Up, the right is Right.
    var pos = { l: W * 0.17, m: W * 0.5, r: W * 0.83 }, y = top + fh * 0.5, s;
    if (L.kind === "kick") { R("#000000", W * 0.1 - 5, y - 19, W * 0.8 + 10, 38); R("#3ad15f", W * 0.5 - W * 0.4 * Math.min(1, tol(st, L.dist)), y - 14, W * 0.8 * Math.min(1, tol(st, L.dist)), 28); R("#ffffff", W * 0.5 + W * 0.4 * (L.x || 0) - 4, y - 24, 8, 48); }
    else if (L.kind === "pass") SIDES.forEach(function (k) { s = L.said[k]; if (s && s.open && !L.tut && paceOf(st) !== "relaxed" && L.t - s.at >= pace(st).call * 2.3) s = null; C(s ? (s.open ? "#0a6b2a" : "#a01818") : "#444444", pos[k], y, H * 0.17, "#ffffff"); T("#ffffff", pos[k], y + big * 0.3, big * 0.8, s ? (s.open ? "OPEN" : "COVERED") : "..."); });
    else if (L.phase === "threat") {
      var go2 = L.kind === "run" ? { l: "r", r: "l", m: "m" }[L.side] : L.side, sr = H * 0.17, up = L.side === "m" || go2 === "m";
      C(L.kind === "run" ? "#a01818" : "#123a8c", pos[L.side], y, sr, "#ffffff"); T("#ffffff", pos[L.side], y + big * 0.3, big * 0.85, L.kind === "run" ? "TACKLER" : L.kind === "defend" ? "BALL" : "RUNNER");
      // Away from a tackler; next to the runner or the ball when you defend.
      if (up) arrow("m", pos.m + sr * 1.75, y, sr * 0.6); else arrow(go2, L.kind === "run" ? pos[go2] : pos[go2] + (go2 === "l" ? 1 : -1) * sr * 1.9, y, sr * 0.7);
      if (L.win < 1e6 && !L.tut) { s = clamp(L.left / L.win, 0, 1); R("#000000", W * 0.3, top + fh * 0.04, W * 0.4, big * 0.6); R(s > 0.4 ? "#ffe066" : "#ff8a5c", W * 0.3 + 2, top + fh * 0.04 + 2, (W * 0.4 - 4) * s, big * 0.6 - 4); }   // the time that is left
    }
    if (L.msg) { R("#000000", 0, H - big * 1.7, W, big * 1.7); T("#ffffff", W / 2, H - big * 0.5, big, L.msg); }
  }
  return ops;
}
// ---- A test player. skill: how often it does the right thing ---------------------------------------------
function robotKey(st, skill) {
  var L = st.live, ok = rnd(st) < skill, s, i;
  if (L.kind === "kick") return Math.abs(L.x) < (ok ? 0.12 : 1.1) ? "kick" : null;
  if (L.kind === "cheer") { if (L.phase !== "do" || L.t - L.at < 0.2) return null; i = (L.want || L.seq)[L.i]; s = ok ? i : i === "l" ? "r" : "l"; return { l: "left", r: "right", m: "up", d: "down" }[s]; }
  if (L.kind === "pass") { if (L.robotAt === L.i || !L.i) return null; L.robotAt = L.i; for (i = 0; i < 3; i++) { s = L.said[SIDES[i]]; if (s && s.open && L.t - s.at < 0.3 && ok) return ["left", "up", "right"][i]; } return skill < 1 && rnd(st) < 0.03 ? "down" : null; }
  if (L.phase !== "threat" || L.t - L.at < 0.6) return null;
  s = L.kind === "run" ? { l: "right", r: "left", m: "up" }[L.side] : { l: "left", r: "right", m: "up" }[L.side];
  return ok ? s : "down" && (s === "left" ? "right" : "left");
}
