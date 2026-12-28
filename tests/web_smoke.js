// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests the phone, Windows and web app on a hidden display: electron tests/web_smoke.js (SF_URL tests a web address).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
app.commandLine.appendSwitch("mute-audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "sf-")));
const HELPERS = `
  const tick = ms => new Promise(r => setTimeout(r, ms));
  const btns = () => [...document.querySelectorAll("#main button")];
  const go = t => { const b = btns().find(b => b.textContent.includes(t)); if (!b) throw new Error("no button " + t + " on " + document.title + ": " + btns().map(b => b.textContent).join(" | ")); b.click(); };
  const key = k => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  const ok = (c, m) => { if (!c) throw new Error(m); };
  const said = []; window.speechSynthesis.speak = u => said.push(u.text); window.speechSynthesis.cancel = () => {};
  const until = async (f, m, ms) => { const t = Date.now(); while (!f()) { if (Date.now() - t > (ms || 25000)) throw new Error("waited too long: " + m); await tick(50); } };
`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 420, height: 900, show: false, webPreferences: { autoplayPolicy: "no-user-gesture-required", backgroundThrottling: false } });
  const errors = []; win.webContents.on("render-process-gone", (_e, d) => console.log("PAGE STOPPED " + d.reason));
  win.webContents.on("console-message", (e, level, message) => { const m = e.message || message, l = e.level !== undefined ? e.level : level; if (l === "error" || l === 3 || l === "warning" || l === 2) errors.push(m); });
  const shot = async n => { if (process.env.SF_SHOTS) fs.writeFileSync(path.join(process.env.SF_SHOTS, n + ".png"), (await win.webContents.capturePage()).toPNG()); };
  const run = code => win.webContents.executeJavaScript("(async () => { " + HELPERS + code + " })()");
  let out;
  try {
    if (process.env.SF_URL) await win.loadURL(process.env.SF_URL); else await win.loadFile(path.join(__dirname, "..", "www", "index.html"));
    await run(`
      go("New profile"); const ins = document.querySelectorAll("#main input"); ins[0].value = "Sam"; ins[1].value = ins[2].value = "pw1"; go("Make my profile"); await tick(300);
      await until(() => document.activeElement.id === "answer", "the name box");
      const nm = document.getElementById("answer"); nm.value = "Casey"; nm.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      ok(st.page === "tutorask" && btns().some(b => b.textContent === "1. Listen to the tutorial") && btns().some(b => b.textContent === "2. Read the tutorial"), "listen or read, before the game");
      // Read it: every step has its words, a picture, and a try that waits. Nothing is wider than the phone.
      key("2"); for (let n = 0; n < 9; n++) { ok(st.page === "tutor" && document.querySelector("canvas") && document.querySelector(".reading").textContent.length > 100 && !talk, "read step " + n); ok(document.documentElement.scrollWidth <= innerWidth + 1 && getComputedStyle(document.getElementById("status")).width === "1px", "it fits"); ok(document.activeElement.textContent.startsWith("1. ") && said[said.length - 1].includes(LINES["k_tut_" + TUTOR[n].say[0]]), "it is read aloud");
        if (TUTOR[n].try) { window.noLiveTimer = true; key("2"); ok(st.page === "live", "try " + n); let q = 0; while (st.page === "live" && q++ < 3000) { const k = robotKey(st, 1); if (k) key({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", kick: " " }[k]); else { if (talk) skipTalk(); liveOut(liveTick(st, 0.1)); } } ok(st.page === "tutortry", "tried " + n); if (talk) skipTalk(); window.noLiveTimer = false; }
        if (n < 8) key("1"); }
      // Listen to it: the voice, then the next step by itself. Enter goes on, Escape goes back.
      key("Escape"); ok(st.page === "tutorask", "Escape"); key("1"); ok(st.tutor.listen && talk && document.activeElement === document.body, "listening: no button has the focus yet, so a screen reader does not talk over the coach"); await until(() => st.tutor.step === 1, "the next step comes by itself", 60000); ok(talk && st.page === "tutor", "still listening");
      await tick(2700); key("Enter"); ok(st.tutor.step === 2, "Enter goes on"); key("1"); ok(TUTOR[st.tutor.step].try === "run" && talk, "running"); skipTalk(); ok(st.tutor.step === 3 && !talk && document.activeElement.textContent.startsWith("1. Next step") && said[said.length - 1].includes("or 2 to try it"), "a step to try waits"); key("Escape"); key("3");
      ok(st.page === "teams", "choose a team"); key("1"); ok(st.team === "sonateam" && st.page === "hub", "Sona Team");
      ok(talk && talk.list, "the announcer is talking"); const b = await loadSound("voices/c_big_1"); ok(b && b.duration > 0.4 && b.numberOfChannels === 2, "a recorded voice loads"); ok((await loadSound("sfx/crowd")).duration > 20, "the crowd loads");
      await until(() => !talk, "the talk ends"); ok(document.activeElement.tagName === "BUTTON", "then a button has the focus");
      key("1"); key("1"); ok(st.page === "toss" && document.querySelector("canvas"), "the coin toss, with the field"); key("Enter"); ok(!talk && said[said.length - 1].includes("Heads or tails"), "Enter skips the voices");
      key("1"); ok(st.game.kick < 0, "the kickoff");
      // One real play, with the real clock.
      st.game.poss = 0; st.game.down = 1; st.game.running = false; st.seed = 5; let n = 0; while (st.page !== "live" && n++ < 5) { showScreen(st.page === "call" ? callOffense(st, "inside") : view(st)); }
      ok(st.page === "live" && document.querySelectorAll(".pad").length === 3, "the big buttons"); ok(document.activeElement.className === "padbox", "the play has the focus");
      if (talk) await until(() => !talk, "the quarterback calls"); await until(() => st.page !== "live" || st.live.phase === "threat", "a tackler comes"); if (st.page === "live") drawField(); return 1;`);
    await shot("play");
    await run(`
      const sideKey = { l: "ArrowRight", r: "ArrowLeft", m: "ArrowUp" };
      if (st.page === "live") { const i = st.live.i; key(sideKey[st.live.side]); ok(st.page !== "live" || st.live.i === i + 1, "got away with the arrow key"); }
      if (st.page === "live") { key("Escape"); ok(st.page === "pause", "Escape pauses"); key("1"); ok(st.page === "live", "go on"); }
      return 1;`);
    // The rest of the game, as fast as it can go.
    out = await run(`
      window.noLiveTimer = true; let g = 0; stopLive(); S.voices = false; S.sounds = false;
      while (st.page !== "final" && g++ < 60000) {
        if (st.page === "live") { const k = robotKey(st, 0.9); if (!k) { liveOut(liveTick(st, 0.1)); continue; } if (g % 2) key({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", kick: " " }[k]); else document.querySelector(".pad." + (k === "kick" ? "whole" : k)).click(); continue; }
        if (st.page === "call") { key("s"); key("d"); key("t"); key("c"); key(st.game.poss ? "1" : st.game.down === 4 ? (st.game.ball > 65 ? "8" : "9") : String(1 + g % 5)); } else key("1");
        if (g % 200 === 0) await tick(1);
      }
      ok(st.page === "final" && /You won|You lost/.test(shown.text), "the game finished"); S.voices = S.sounds = true;
      ok(JSON.parse(localStorage.getItem("footballwithsona")).users.Sam.game.stats.games === 1, "saved");
      // One football level, one with a real drive, and three cheer levels.
      const own = JSON.stringify(st.game); st.levels.f = { 3: 1 }; st.levels.c = { 3: 1, 6: 1 }; let q = 0; S.voices = S.sounds = false;
      for (const [k, n] of [["1", "1"], ["1", "5"], ["2", "1"], ["2", "5"], ["2", "8"]]) {
        st.page = "hub"; showScreen(view(st)); key("7"); key(k); btns().find(b => b.textContent.includes("Stage 1,")).click(); key(n); ok(st.page === "lessonstart" && shown.title.startsWith("Level " + n + ","), "level " + n + " " + shown.title); key("1"); if (st.page === "live") drawField();
        while (st.page !== "lessondone" && q++ < 30000) {
          if (st.page === "live") { const m = robotKey(st, 1); if (!m) liveOut(liveTick(st, 0.1)); else key({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", kick: " " }[m]); }
          else if (st.page === "call") key(st.game.down === 4 ? "8" : "3"); else key("1");
        }
        ok(st.page === "lessondone" && (n === "5" && k === "1" || st.train.stars === 3), "level " + k + " " + n + " " + st.train.stars); ok(JSON.stringify(st.game) === own, "your own game is still there");
      }
      { const kept = st.game; st.game = null; st.team = "owls"; st.page = "hub"; showScreen(view(st)); go("Quick game"); go("Play against Sona Team"); ok(st.page === "toss" && st.game.t.join() === "owls,sonateam", "the Owls play against Sona Team"); st.team = "sonateam"; st.game = kept; }
      ok(JSON.parse(localStorage.getItem("footballwithsona")).users.Sam.game.levels.c[7] === 3, "levels are saved"); S.voices = S.sounds = true;
      const end = scoreText(st); for (const t of ["Records", "Sign In and Save", "Settings", "About"]) { btns().find(b => b.textContent === t).click(); }
      btns().find(b => b.textContent === "Play").click(); key("3"); ok(st.page === "tutorask", "the tutorial from the Play page"); { const f = st.tutor.from; key("3"); ok(st.page === f && !st.tutor, "and back"); } btns().find(b => b.textContent === "Play").click(); key("1"); ok(pageId === "game", "back in the game");
      ok(document.documentElement.scrollWidth <= innerWidth + 1, "nothing is wider than the phone");
      // Training camp: three lessons, by keys and by the big buttons.
      const wide = () => ok(document.documentElement.scrollWidth <= innerWidth + 1, "training fits on the phone");
      st.page = "hub"; showScreen(view(st)); go("Training camp"); ok(st.page === "camp" && btns().some(b => b.textContent.startsWith("0. The final test")), "ten lessons"); wide();
      ok((await loadSound("voices/k_how_foot_1")).duration > 5, "Coach Pepper's voice loads"); S.voices = S.sounds = false; let c = 0;
      for (const l of ["1", "8", "0", "c1", "c4", "c5"]) {
        st.page = l[1] ? "squad" : "camp"; showScreen(view(st)); wide(); key(l[1] || l); ok(st.page === "lessonstart" && shown.text.includes(l[1] ? "Captain Joy" : "Coach Pepper"), "lesson " + l); key("1");
        while (st.page !== "lessondone" && c++ < 20000) {
          if (st.page === "live") { const k = robotKey(st, 1); if (!k) { liveOut(liveTick(st, 0.1)); continue; } if (c % 2) key({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", kick: " " }[k]); else document.querySelector(".pad." + (k === "kick" ? "whole" : k)).click(); }
          else if (st.page === "question") { wide(); const x = st.train.list[st.train.n]; btns().filter(b => /^[1-9]\\. /.test(b.textContent))[st.train.order.indexOf(x[0] === "call" ? 0 : x[1])].click(); }
          else key("1");
        }
        ok(st.page === "lessondone" && st.train.right >= st.train.list.length - 1, "lesson " + l + " done, " + st.train.right);
      }
      ok(campCount(st).passed === 3 && campCount(st, SQUAD).stars === 9 && JSON.parse(localStorage.getItem("footballwithsona")).users.Sam.game.camp.foot === 3, "the stars are saved"); S.voices = S.sounds = true;
      // Saving: last saved, a backup, bringing it back, a profile from a backup, a guest who signs in, staying signed in.
      const sleep = () => tick(60); accountPage(); wide(); ok(/Last saved: today at/.test(document.getElementById("main").textContent), "last saved"); go("Save my game now"); go("Make a backup"); wide(); const code = document.getElementById("code").value; ok(code.startsWith("FWS1."), "a code"); go("Copy the code"); await sleep(); ok(/Copied|did not let/.test(said[said.length - 1]), "copy answers");
      const games = storyOf().stats.games; storyOf().stats.games = 99; accountPage(); go("Bring back a saved game"); wide(); ok(document.activeElement.id === "code", "the box has the focus"); document.getElementById("code").value = "nonsense"; go("Bring back this game"); ok(pageId === "bringback" && said[said.length - 1].includes("not a Football with Sona"), "a bad code");
      document.getElementById("code").value = code; go("Bring back this game"); ok(pageId === "replace", "it asks first"); wide(); go("No, keep"); ok(storyOf().stats.games === 99, "no keeps the game"); go("Bring back a saved game"); document.getElementById("code").value = code; go("Bring back this game"); go("Yes, use"); ok(storyOf().stats.games === games && pageId === "story", "the game is back");
      signInPage(); go("Bring back a saved game"); document.getElementById("code").value = code; go("Bring back this game"); ok(user === "Sam 2" && storyOf().stats.games === games, "a profile from a backup");
      signInPage(); go("Play as a guest"); st = guestGame; st.name = "Gus"; st.page = "hub"; accountPage(); go("Sign in as someone else"); P.users.New = { salt: "", hash: "", settings: {}, game: null }; useProfile("New"); ok(storyOf().name === "Gus", "a guest's game goes into an empty profile");
      accountPage(); go("Stay signed in: No"); ok(document.activeElement.textContent === "Stay signed in: Yes", "the focus stays on the button");
      return "OK web: a whole game by keys and big buttons, " + end + ", the tutorial, " + said.length + " things read aloud, 3 training lessons, 3 cheer lessons, 5 levels, backups";`);
    await new Promise(r => { win.webContents.once("did-finish-load", r); win.webContents.reload(); });
    await run(`await tick(300); ok(signedIn && user === "New" && pageId === "story", "still signed in after opening again: " + user + " " + pageId); btns(); signInPage(); return 1;`);
    await new Promise(r => { win.webContents.once("did-finish-load", r); win.webContents.reload(); });
    await run(`await tick(300); ok(!signedIn && pageId === "signin", "after switching, it asks who is playing"); return 1;`);
  } catch (e) { out = "FAILED " + e.message; }
  await shot("end"); console.log(out);
  if (errors.length) console.log("CONSOLE: " + errors.slice(0, 5).join(" | "));
  app.exit(/^OK/.test(out) && !errors.length ? 0 : 1);
});
