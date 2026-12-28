// SPDX-License-Identifier: AGPL-3.0-or-later
// Football with Sona for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game, voices and sounds are the same files the Linux app uses.
"use strict";
const NAME = APP_NAME;
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "footballwithsona";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { say("Could not save. The storage for this app may be full.", true); return false; } }
const READER = !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
const DEFAULTS = { speech: true, rate: 1, voices: true, sounds: true, effectsVolume: 80, crowdVolume: 35, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; return s; }
let user = null, signedIn = false, S = fillSettings({}), guestGame = null;
const rng = makeRng((Date.now() ^ 0x5eed) >>> 0);
function storyOf() { const u = user ? P.users[user] : null; if (!u) return guestGame; u.game = fixState(u.game); return u.game; }
function setStory(st) { const u = user ? P.users[user] : null; if (u) { u.game = st; const was = u.savedAt; u.savedAt = Date.now(); if (!persist()) u.savedAt = was; } else guestGame = st; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the host's voice (the device's voice) reads every screen, unless turned off.
let lastText = "", alt = false;
function speak(text, urgent) {
  if (!S.speech || !text) return;
  if (native && native.speak) native.speak(text, S.rate, !!urgent);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = S.rate; u.lang = "en-US"; speechSynthesis.speak(u); }
}
function say(text, urgent, spoken) {
  if (!text) return;
  lastText = spoken || text; alt = !alt;
  $("status").textContent = text + (alt ? "" : " ");
  if (spoken) { const was = S.speech; S.speech = true; speak(spoken, urgent); S.speech = was; } else speak(text, urgent);
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: recorded voices and real stadium sounds (24-bit, 48,000 Hz, stereo).
let ac = null; const buffers = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function loadSound(path) {
  if (!buffers[path]) buffers[path] = fetch(path + ".flac").then(r => { if (!r.ok) throw new Error("no file"); return r.arrayBuffer(); }).then(d => ac.decodeAudioData(d)).catch(() => { delete buffers[path]; return null; });
  return buffers[path];
}
function startBuffer(b, vol, done) {
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; g.gain.value = vol; src.connect(g).connect(ac.destination); if (done) src.onended = done; src.start(); return src;
}
function playSound(name, vol) { if (!S.sounds || !audio()) return; const asked = Date.now(); loadSound("sfx/" + name).then(b => { if (b && Date.now() - asked < 1200) startBuffer(b, (vol === undefined ? 1 : vol) * S.effectsVolume / 100); }); }
function playVoice(id) { if (!audio()) return; const asked = Date.now(); loadSound("voices/" + id).then(b => { if (b && Date.now() - asked < 900) startBuffer(b, S.effectsVolume / 80); }); }
// Everything that is heard after a play, one after the other: recorded voices wait for each other, most sounds do not.
let talk = null;
function sayTalk(list, done) {
  stopTalk();
  const run = talk = { list: list.filter(x => x.v ? S.voices : S.sounds), done: done, now: null };
  if (!run.list.length || !audio()) { talk = null; if (done) done(); return; }
  run.list.forEach(x => loadSound(x.v ? "voices/" + x.v : "sfx/" + x.s));   // get them all ready, so there are no gaps
  duck(true);
  const step = async () => {
    while (talk === run && run.list.length) {
      const x = run.list.shift(), late = new Promise(r => setTimeout(() => r(null), 5000)), b = await Promise.race([loadSound(x.v ? "voices/" + x.v : "sfx/" + x.s), late]);
      if (talk !== run) return;
      if (!b) continue;
      const wait = x.v || x.wait, vol = x.v ? S.effectsVolume / 80 : S.effectsVolume / 100 * (/^(band|cheer\d?|groan)$/.test(x.s) ? 0.55 : 0.9);
      if (!wait) { startBuffer(b, vol); continue; }
      await new Promise(r => { run.go = r; run.now = startBuffer(b, vol, r); setTimeout(r, b.duration * 1000 + 1500); });
    }
    if (talk !== run) return;
    talk = null; duck(false); if (run.done) run.done();
  };
  step();
}
function stopTalk() { const t = talk; talk = null; if (t) { if (t.now) { t.now.onended = null; try { t.now.stop(); } catch (e) { /* over already */ } } duck(false); } return t; }
// The crowd goes around and around, softer while somebody speaks.
let crowd = null, crowdOn = false;
function setCrowd(on) {
  crowdOn = on && S.sounds && S.crowdVolume > 0;
  if (!crowdOn) { if (crowd) { crowd.src.stop(); crowd = null; } return; }
  if (crowd) { duck(!!talk); return; }
  if (audio()) loadSound("sfx/crowd").then(b => { if (!b || !crowdOn || crowd) return; const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; src.loop = true; src.connect(g).connect(ac.destination); src.start(); crowd = { src: src, g: g }; duck(!!talk); });
}
function duck(low) { if (crowd) crowd.g.gain.setTargetAtTime(S.crowdVolume / 100 * (low ? 0.45 : 1), ac.currentTime, 0.15); }
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); }

// ---- Building pages -----------------------------------------------------------------------
const TABS = [["story", "Play"], ["journal", "Records"], ["account", "Sign In and Save"], ["settings", "Settings"], ["about", "About"]];
let backFn = null, pageId = "", keyFn = null, timers = [];
function clearTimers() { timers.forEach(t => clearTimeout(t)); timers = []; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); playSound("click", 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
const reading = (text, label) => el("div", { cls: "reading", tabindex: "-1", role: "region", "aria-label": label || "Text", text: text });
function nav(current) {
  const n = el("nav", { "aria-label": "Tabs" });
  TABS.forEach(([id, label]) => { const b = btn(label, () => openTab(id)); if (id === current) { b.setAttribute("aria-current", "page"); b.className = "current"; } n.appendChild(b); });
  return n;
}
function page(id, title, kids, focus, back, tab) {
  clearTimers(); stopLive(); stopTalk(); resting = null; keyFn = null; if (id !== "game") setCrowd(false);
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  if (tab !== null && signedIn) m.appendChild(nav(tab || ""));
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.body.classList.toggle("tutor", id === "game" && !!shown && !!shown.tutor);   // the words are on the page already
  document.title = title + " - " + NAME; if (focus !== false) (focus || h).focus(); window.scrollTo(0, 0);
}
function openTab(id) { if (!signedIn) return; ({ story: () => storyPage(), journal: () => journalPage(), account: () => accountPage(), settings: () => settingsPage(), about: () => helpPage(() => storyPage()) })[id](); }

// ---- Sign in ------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false; P.stay = false; if (!first) persist();
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + (P.users[n].game && P.users[n].game.name ? "Coach " + P.users[n].game.name : "No game yet"), "Sign in as " + n));
  const fresh = btn("New profile", () => newProfilePage(), "Make a profile so your game is saved");
  page("signin", "Welcome to " + NAME, [p_(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
    ...people, fresh, btn("Bring back a saved game", () => bringBackPage(), "With a backup code from this or another device"), btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh, null, null);
  playSound("hello");
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, bring back a saved game, or play as a guest.", true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const inp = el("input", { type: "password", id: "pw", autocomplete: "current-password" });
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { playSound("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [el("label", { for: "pw", text: "Password" }), inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage(), null);
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newProfilePage(keepGuest, made) {
  const name = el("input", { type: "text", id: "nm", maxlength: "30", autocomplete: "off" }), pw = el("input", { type: "password", id: "p1" }), pw2 = el("input", { type: "password", id: "p2" });
  const back = () => (made ? storyPage() : signedIn ? accountPage() : signInPage());
  const make = btn("Make my profile", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { playSound("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: fillSettings({}), game: keepGuest && !user ? guestGame : null };
    if (made) { persist(); playSound("hello"); made(n); return; }
    user = n; persist(); useProfile(n, true);
  });
  page("newprofile", "New profile", [el("label", { for: "nm", text: "Your name" }), name, el("label", { for: "p1", text: "Password (you can leave it empty)" }), pw, el("label", { for: "p2", text: "Type the password again" }), pw2, make, btn("Back", back)], name, back, null);
  say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.game = fixState(u.game); S = u.settings; if (!u.game && guestGame && guestGame.name) { u.game = guestGame; u.savedAt = Date.now(); } guestGame = null; P.last = n; persist(); }
  else { S = fillSettings({}); guestGame = null; }
  applyLooks(); playSound("hello");
  storyPage(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hi, guest! Your game will not be saved. Choose Sign In and Save to make a profile.");
}

// ---- Game: go on, or start a new coach -------------------------------------------------------
let st = null, shown = null;
function storyPage(greet) {
  const g = storyOf();
  if (!g || !g.name) {
    page("story", "Football with Sona", [p_("Make a new coach to begin.")], null, null, "story");
    return beginNew(greet);
  }
  const playing = g.game && !g.game.done, info = "Coach " + g.name + ", " + rankOf(g) + "." + (g.team ? " Team: " + fullName(g, g.team) + "." : "") + (playing ? " You are in the middle of a game: " + scoreText(g) + "." : "");
  const cont = btn(playing ? "1. Go on with your game" : "1. Play", () => { if (playing && !g.live && g.page === "hub") g.page = "resume"; play(g); });
  const fresh = btn("2. Start over with a new coach", () => confirmNew());
  const tutor = btn("3. How to play: listen to the tutorial, or read it", () => { st = g; act(() => openTutor(g)); });
  page("story", "Football with Sona", [p_(info), cont, fresh, tutor, btn("Hear my records", () => journalPage())], cont, null, "story");
  keyFn = e => { const b = { 1: cont, 2: fresh, 3: tutor }[e.key]; if (b) b.click(); return !!b; };
  say((greet ? greet + " " : "") + info + " Press 1 to " + (playing ? "go on with your game" : "play") + ", 2 to start over, or 3 for how to play.", true);
}
function beginNew(greet) {
  const g = newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0);
  setStory(g); play(g, greet);
}
function confirmNew() {
  const g = storyOf(), no = btn("No, keep " + g.name, () => storyPage());
  page("new", "Start over?", [p_("This replaces " + g.name + "'s game, with the team, the season, the records and the badges. It cannot be undone."), no, btn("Yes, start over", () => beginNew())], no, () => storyPage(), "story");
  say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
}
function play(g, greet) { st = g; showScreen(view(st), greet); }
// Every choice changes the game, and the game is saved right away.
function act(fn) {
  let next;
  try { next = fn(); } catch (e) { say("Something went wrong: " + e.message, true); return; }
  setStory(st); showScreen(next);
}
// The voices speak first. Then the focus moves and the screen is read, so nobody talks over anybody.
// A number key or a button goes on at once; Enter or Space skips the voices.
let resting = null, canvas = null;
function showScreen(scr, greet) {
  if (!greet && !user && st.page === "final") greet = GUEST_NOTE;
  shown = scr; canvas = null;
  const kids = []; let focus = null, bs = [];
  if (scr.field || scr.picture) kids.push(fieldPicture());
  if (scr.live) { kids.push(pad(scr)); }
  kids.push(reading(scr.text, "Text"));
  if (scr.input) {
    const inp = el("input", { type: "text", id: "answer", maxlength: "24", autocomplete: "off" });
    const send = () => { if (!inp.value.trim()) { say("Type something first.", true); inp.focus(); return; } const v = inp.value; act(() => scr.input.go(v)); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    kids.push(el("label", { for: "answer", text: scr.input.label }), inp, btn("Enter", send));
    focus = inp;
  }
  if (scr.choices.length) {
    bs = scr.choices.map((c, i) => btn((i < 9 ? (i + 1) + ". " : "0. ") + c.label, () => act(() => c.go())));
    kids.push(...bs, btn("Hear it again", () => repeat(), "Key R"));
    if (scr.field) kids.push(btn("Score", () => ask("s"), "Key S"), btn("Down and ball", () => ask("d"), "Key D"), btn("Time", () => ask("t"), "Key T"), btn("Cheer", () => ask("c"), "Key C"));
  }
  if (scr.back) kids.push(scr.field ? btn("Pause", () => act(scr.back), "Key P or Escape") : btn("Back", () => act(scr.back), "Escape"));
  const voiced = scr.talk.some(x => x.v) && S.voices && !!audio(), words = voiced || scr.live ? scr.prompt : scr.text;
  // During a play the field has the focus, so a screen reader on Windows lets the arrow keys through.
  page("game", scr.title, kids, scr.live ? padBox : false, scr.back ? () => act(scr.back) : () => storyPage(), scr.live ? null : "story");
  setCrowd(!!scr.crowd); drawField();
  keyFn = e => {
    const k = e.key, low = k.toLowerCase();
    if (talk && resting && (k === "Enter" || k === " ")) { skipTalk(); return true; }
    if (low === "p" && scr.back) { act(scr.back); return true; }
    if (scr.live) { if (low === "r") { repeat(); return true; } if (LIVE_KEYS[low]) { if (!e.repeat) liveDo(LIVE_KEYS[low]); return true; } return false; }
    const n = k === "0" ? 10 : parseInt(k, 10);
    if (n >= 1 && n <= Math.min(10, scr.choices.length)) { playSound("click", 0.5); act(() => scr.choices[n - 1].go()); return true; }
    if (low === "r") { repeat(); return true; }
    if (scr.field && (low === "s" || low === "d" || low === "t" || low === "c")) return ask(low);
    return false;
  };
  hush(); $("status").textContent = "";
  const first = focus || (scr.live ? null : bs[0]), began = Date.now();
  const rest = () => {
    resting = null;
    // Listening to the tutorial: the next step comes by itself, but not when the voices could not be loaded.
    if (scr.auto && voiced && Date.now() - began > 2500) { act(scr.auto); return; }
    if (first) first.focus({ preventScroll: true });
    if (scr.badge) playSound("badge");
    say((greet ? greet + " " : "") + words, true); lastText = scr.text;
    if (scr.live) startLive((S.speech || READER) && words ? Math.min(12, words.length / (14 * Math.max(0.7, S.rate))) : 0);
  };
  if (scr.live && st.live) { const seen = (st.seen = st.seen || {}); seen[st.live.kind] = 1; }
  resting = rest; sayTalk(scr.talk, rest);
}
function skipTalk() { const t = stopTalk(); if (t && t.done) t.done(); }
function repeat() { const scr = shown, rest = resting; if (scr.talk.some(x => x.v) && S.voices && audio()) { hush(); sayTalk(scr.talk.filter(x => x.v), rest || (() => say(scr.prompt, true))); } else say(scr.text, true); }
// S, D and T: the announcers answer.
function ask(k) {
  const r = gameKey(st, k); if (!r) return false;
  hush(); lastText = r.text;
  if (S.voices && audio()) { $("status").textContent = READER ? "" : r.text; sayTalk(r.talk, resting); } else { stopTalk(); say(r.text, true); }
  return true;
}
// ---- the drawn field, for sighted players. You can swipe on it, or tap it to kick.
function fieldPicture() {
  canvas = el("canvas", { width: innerWidth < 600 ? 620 : 960, height: 380, "aria-hidden": "true" });
  let from = null;
  canvas.addEventListener("pointerdown", e => { from = [e.clientX, e.clientY]; e.preventDefault(); if (shown.kick) { audio(); if (!(talk && resting)) { from = null; liveDo("kick"); } } });
  window.onpointerup = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; audio(); if (talk && resting) { skipTalk(); return; } if (shown && shown.live) { if (Math.abs(dx) > 20 || Math.abs(dy) > 20) liveDo(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down"); } };
  return canvas;
}
function drawField() {
  if (!canvas || !st) return;
  const c = canvas.getContext("2d");
  for (const [kind, col, n, x, al] of fieldOps(st, canvas.width, canvas.height)) {
    c.fillStyle = col;
    if (kind === "rect") c.fillRect(n[0], n[1], n[2], n[3]);
    else if (kind === "circle") { c.beginPath(); c.arc(n[0], n[1], n[2], 0, 2 * Math.PI); c.fill(); c.strokeStyle = x; c.lineWidth = 3; c.stroke(); }
    else if (kind === "poly") { c.beginPath(); for (let i = 0; i < n.length; i += 2) c.lineTo(n[i], n[i + 1]); c.closePath(); c.fill(); }
    else { c.font = "bold " + n[2] + "px sans-serif"; c.textAlign = al; c.fillText(x, n[0], n[1], canvas.width * (al === "center" ? 0.98 : 0.38)); }
  }
}
let padBox = null;
function pad(scr) {
  // A finger acts as soon as it touches; a keyboard or a screen reader sends a click.
  const big = (label, k, name, cls) => { const b = el("button", { type: "button", cls: "pad " + cls, "aria-label": name, text: label }); let touched = 0;
    b.addEventListener("pointerdown", () => { touched = Date.now(); audio(); liveDo(k); }); b.addEventListener("click", () => { if (Date.now() - touched > 900) { audio(); liveDo(k); } }); return b; };
  const kids = scr.kick ? [big("KICK", "kick", "Kick", "whole")] : [st.live && st.live.kind === "cheer" ? big("UP: jump", "up", "Up, jump", "up") : big("UP: middle", "up", "Up, the middle", "up"), big("LEFT", "left", "Left", "left"), big("RIGHT", "right", "Right", "right")];
  if (st.live && st.live.kind === "pass") kids.push(big("DOWN: throw it away", "down", "Down, throw the ball away", "down"));
  if (st.live && st.live.kind === "cheer") kids.push(big("DOWN: clap", "down", "Down, clap", "down"));
  padBox = el("div", { cls: "padbox", role: "application", tabindex: "0", "aria-label": scr.kick ? "Kick" : "Play" }, kids); return padBox;
}
// ---- a play in real time. liveTick runs twenty times a second, but only when nobody is talking.
const LIVE_KEYS = { arrowleft: "left", arrowright: "right", arrowup: "up", arrowdown: "down", a: "left", d: "right", w: "up", s: "down", " ": "kick", enter: "kick" };
let liveTimer = null;
function stopLive() { if (liveTimer) { clearInterval(liveTimer); liveTimer = null; } }
function startLive(wait) {
  stopLive(); let last = performance.now(), hold = wait || 0;
  if (window.noLiveTimer) return;
  if (audio()) (st.live.kind === "cheer" ? ["sfx/clap", "sfx/pom_l", "sfx/pom_m", "sfx/pom_r", "voices/j_turn_1", "voices/j_move_l_1", "voices/j_move_r_1", "voices/j_move_m_1", "voices/j_move_d_1"] : st.live.kind === "pass" ? ["l", "m", "r"].flatMap(x => ["voices/q_open_" + x + "_1", "voices/q_open_" + x + "_2", "voices/q_cov_" + x + "_1", "voices/q_cov_" + x + "_2"]) : st.live.kind === "kick" ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map(x => "sfx/aim" + x) : ["l", "m", "r"].flatMap(x => ["sfx/rush_" + x, "sfx/ball_" + x, "voices/q_spot_" + x + "_1", "voices/q_run_" + x + "_1", "voices/q_ball_" + x + "_1"])).concat(["sfx/step", "sfx/dodge", "sfx/tackle", "sfx/throw", "sfx/catch"]).forEach(loadSound);
  liveTimer = setInterval(() => { const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now; if (hold > 0) { hold -= dt; return; } liveOut(liveTick(st, dt)); }, 50);
}
function liveDo(k) { if (talk && resting) { if (k === "kick" || k === "up") skipTalk(); return; } if (shown && shown.live && st.page === "live") liveOut(liveKey(st, k)); }
function liveOut(out) {
  for (const m of out.msgs) {
    if (m.sound) playSound(m.sound, m.vol);
    if (m.voice && S.voices && audio()) playVoice(m.voice); else if (m.text && !m.shown) say(m.text, true);
  }
  if (!out.finished) { drawField(); return; }   // the signs, the tone and the time bar move all the time
  stopLive(); setStory(st); showScreen(out.screen);
}
// ---- Records ----------------------------------------------------------------------------------------
function journalPage() {
  const g = storyOf();
  const text = g && g.name ? journal(g) : "No coach yet. Start the game to make one.";
  const body = reading(text, "Records");
  page("journal", "Records", [body, btn("Back to the game", () => storyPage())], body, () => storyPage(), "journal");
  say("Records. " + (g && g.name ? "Coach " + g.name + ", " + rankOf(g) + ". " : "") + "The records have focus.", true);
}
// ---- Sign in tab, settings, help ----------------------------------------------------------------------
function accountPage(at) {
  const items = [];
  let text;
  if (user) {
    const g = storyOf();
    text = "You are signed in as " + user + ". Your game saves by itself after every choice." + savedText(P.users[user].savedAt) + (g && g.name ? " Your coach is " + g.name + "." : "");
    items.push(p_(text), btn("Save my game now", () => { if (!g) return; const u = P.users[user], was = u.savedAt; u.savedAt = Date.now(); const okSaved = persist(); if (!okSaved) u.savedAt = was; playSound(okSaved ? "badge" : "wrong"); if (okSaved) { accountPage(); say("Saved! Your game is safe.", true); } }), btn("Stay signed in: " + (P.stay ? "Yes" : "No"), () => { P.stay = !P.stay; persist(); accountPage(2); say(P.stay ? "Yes. The game opens with " + user + " signed in. Anyone who uses this device can play your game." : "No. The game asks who is playing when it opens.", true); }),
      btn("Make a backup of my game", () => backupPage()), btn("Bring back a saved game", () => bringBackPage()), btn("Change my password", () => passwordPage()), btn("Switch profile", () => signInPage()), btn("Make a new profile", () => newProfilePage()));
  } else {
    text = "You are a guest, so your game is not saved yet. Make a profile to keep it.";
    items.push(p_(text), btn("Make a profile and keep my game", () => newProfilePage(true)), btn("Bring back a saved game", () => bringBackPage()), btn("Sign in as someone else", () => signInPage()));
  }
  items.push(p_("Your game is kept on this device only, in this app's own storage. Nothing is sent anywhere. To play on another device, make a backup."));
  page("account", "Sign In and Save", items, items[at || 1], () => storyPage(), "account");
  if (!at) say("Sign In and Save. " + text, true);
}
// A backup code holds the whole game. Copy it, or save it as a file.
function backupPage() {
  const g = storyOf(); if (!g || !g.name) { playSound("wrong"); say("There is no game to back up yet. Play first.", true); return; }
  const code = makeBackup(user, g), box = el("textarea", { id: "code", rows: "4", readonly: "", spellcheck: "false" }); box.value = code;
  const copy = btn("Copy the code", async () => {
    let done = false; box.focus(); box.select(); try { done = document.execCommand("copy"); } catch (e) { /* try the other way */ }
    if (!done) try { await navigator.clipboard.writeText(code); done = true; } catch (e) { /* not allowed here */ }
    copy.focus(); playSound(done ? "badge" : "wrong"); say(done ? "Copied! Now paste it into a note, or an e-mail to yourself." : "This device did not let the game copy. Go to the box, select everything, and copy it.", true);
  });
  const file = native ? null : btn("Save it as a file", () => { const a = el("a", { href: URL.createObjectURL(new Blob([code + "\n"], { type: "text/plain" })), download: "Football with Sona backup.txt" }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say("Your device now saves the file, Football with Sona backup.", true); });
  page("backup", "Backup", [p_("This backup is for " + gameLine(g) + " It has your whole game in it, but not your password. Keep it somewhere safe. If you play more, make a new backup."), copy, file, el("label", { for: "code", text: "Your backup code" }), box, btn("Back", () => accountPage())], copy, () => accountPage(), "account");
  say("Backup of " + gameLine(g) + " Press Copy the code, then paste it somewhere safe.", true);
}
function bringBackPage() {
  const back = () => (signedIn ? accountPage() : signInPage()), box = el("textarea", { id: "code", rows: "4", autocomplete: "off", spellcheck: "false" });
  const use = text => { const b = readBackup(text); if (b.error) { playSound("wrong"); say(b.error, true); box.focus(); return; } restore(b); };
  let pickFile = null, inp = null;
  if (!native) { inp = el("input", { type: "file", id: "file", accept: ".txt,text/plain", hidden: "" }); inp.addEventListener("change", async () => { const f = inp.files[0]; if (!f) return; if (f.size > 500000) { use("too big"); return; } use(await f.text()); }); pickFile = btn("Choose a backup file", () => inp.click()); }
  page("bringback", "Bring back a saved game", [el("label", { for: "code", text: "Paste your backup code here" }), box, btn("Bring back this game", () => use(box.value)), pickFile, inp, btn("Back", back)], box, back, signedIn ? "account" : null);
  say("Bring back a saved game. Paste your backup code in the box, then press Bring back this game.", true);
}
function restore(b) {
  const old = signedIn ? storyOf() : null, put = () => {
    if (!signedIn) { const n = freeName(b.name, P.users); P.users[n] = { salt: "", hash: "", settings: fillSettings({}), game: b.game, savedAt: Date.now() }; useProfile(n, true); say("Your game is back! " + gameLine(b.game) + " Your profile here is " + n + ". It has no password yet. Press 1 to play.", true); return; }
    setStory(b.game); playSound("badge"); storyPage("Your game is back!");
  };
  if (!old || !old.name) { put(); return; }
  const no = btn("No, keep the game I have now", () => accountPage());
  page("replace", "Replace your game?", [p_("The game you have now: " + gameLine(old)), p_("The game in the backup: " + gameLine(b.game)), p_("The backup takes the place of the game you have now. It cannot be undone."), no, btn("Yes, use the backup", put)], no, () => accountPage(), "account");
  say("Replace your game? Now you have " + gameLine(old) + " The backup has " + gameLine(b.game) + " Choose No or Yes.", true);
}
function passwordPage() {
  const u = P.users[user], old = el("input", { type: "password", id: "op" }), pw = el("input", { type: "password", id: "np" }), pw2 = el("input", { type: "password", id: "np2" });
  const ok = btn("Change password", async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { playSound("wrong"); say("The old password is not right.", true); return; }
    if (pw.value !== pw2.value) { playSound("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(pw.value, u.salt) : "";
    persist(); accountPage(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
  });
  page("password2", "Change my password", (u.salt ? [el("label", { for: "op", text: "Old password" }), old] : []).concat([el("label", { for: "np", text: "New password (empty for none)" }), pw, el("label", { for: "np2", text: "Type the new password again" }), pw2, ok, btn("Back", () => accountPage())]), u.salt ? old : pw, () => accountPage(), "account");
  say("Change your password.", true);
}
function settingsPage() {
  const check = (key, label, after) => { const c = el("input", { type: "checkbox", id: "s_" + key }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; persist(); if (after) after(); playSound("click"); }); return el("label", {}, [c, document.createTextNode(" " + label)]); };
  const range = (key, label, lo, hi, step) => { const r = el("input", { type: "range", id: "s_" + key, min: lo, max: hi, step: step }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); persist(); }); return el("label", {}, [document.createTextNode(label + " "), r]); };
  const first = check("speech", "Reading voice (reads the menus and screens)");
  page("settings", "Settings", [first, range("rate", "Voice speed", 0.5, 2.5, 0.1), check("voices", "Recorded voices (announcers, referee and players)"), check("sounds", "Sound effects"), range("effectsVolume", "Volume of voices and sounds", 0, 100, 5), range("crowdVolume", "Volume of the crowd", 0, 100, 5),
    check("big", "Large text", applyLooks), check("contrast", "High contrast", applyLooks), p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Help", () => helpPage(() => settingsPage()))], first.querySelector("input"), () => storyPage(), "settings");
  say("Settings. Voices, sounds and looks.", true);
}
function helpPage(back) {
  const body = reading(HELP_TEXT, "Help");
  page("help", "About and Help", [body, btn("Back", back)], body, back, signedIn ? "about" : null);
  say("About and Help. The help text has focus.", true);
}
// ---- Keys, Back button ------------------------------------------------------------------------------
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { hush(); e.preventDefault(); if (backFn) backFn(); return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => storyPage() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); else say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); setCrowd(S.sounds && pageId === "game" && !!shown && !!shown.crowd); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F4" && !e.altKey) { e.preventDefault(); S.voices = !S.voices; persist(); if (!S.voices) stopTalk(); say(S.voices ? "Recorded voices on." : "Recorded voices off.", true); return; }
  if (e.key === "F5" && lastText) { e.preventDefault(); say(lastText, true); return; }
  const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (keyFn && !typing && !e.ctrlKey && !e.altKey && !e.metaKey && keyFn(e)) { e.preventDefault(); return; }
  if (native && e.ctrlKey && /^[1-5]$/.test(e.key) && signedIn) { e.preventDefault(); openTab(TABS[parseInt(e.key, 10) - 1][0]); }
});
window.appBack = () => { if (backFn) { backFn(); return true; } return false; };
// Leaving the app in the middle of a play pauses it.
window.appPause = () => { hush(); setCrowd(false); if (st && st.page === "live" && shown && shown.live) act(shown.back); stopTalk(); if (st) setStory(st); };
document.addEventListener("visibilitychange", () => { if (document.hidden) window.appPause(); else setCrowd(pageId === "game" && !!shown && !!shown.crowd); });
// The game also saves every 30 seconds, in the middle of a play too.
setInterval(() => { if (user && pageId === "game" && st && !document.hidden) setStory(st); }, 30000);
if (P.stay && P.last && P.users[P.last]) { const n = P.last; useProfile(n); } else signInPage(true);
