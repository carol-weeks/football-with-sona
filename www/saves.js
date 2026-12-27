// SPDX-License-Identifier: AGPL-3.0-or-later
// Football with Sona: backup codes. A code holds one coach's whole game as letters and numbers, so it can be
// copied, e-mailed to yourself, and opened on another device. Passwords are never in it.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function b64enc(text) {
  var s = unescape(encodeURIComponent(text)), out = "", i, n;
  for (i = 0; i < s.length; i += 3) { n = s.charCodeAt(i) << 16 | (s.charCodeAt(i + 1) || 0) << 8 | (s.charCodeAt(i + 2) || 0); out += B64[n >> 18] + B64[n >> 12 & 63] + (i + 1 < s.length ? B64[n >> 6 & 63] : "") + (i + 2 < s.length ? B64[n & 63] : ""); }
  return out;
}
function b64dec(code) {
  var out = "", i, j, n, part;
  for (i = 0; i < code.length; i += 4) { part = code.slice(i, i + 4); n = 0; for (j = 0; j < 4; j++) n = n << 6 | (j < part.length ? B64.indexOf(part[j]) : 0); out += String.fromCharCode(n >> 16 & 255) + (part.length > 2 ? String.fromCharCode(n >> 8 & 255) : "") + (part.length > 3 ? String.fromCharCode(n & 255) : ""); }
  return decodeURIComponent(escape(out));
}
function checkMark(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
function makeBackup(name, game) { var body = b64enc(JSON.stringify({ name: name || "", game: game })); return "FWS1." + checkMark(body) + "." + body; }
// Gives { name, game }, or { error } in plain words. A code can come from anywhere, so everything in it is checked.
function readBackup(text) {
  var m, d, g, k, o;
  text = String(text || "").replace(/\s+/g, "");
  if (!text) return { error: "There is no code here yet. Paste your backup code first." };
  m = /FWS1\.([0-9a-f]{8})\.([A-Za-z0-9_-]+)/.exec(text);
  if (!m) return { error: "That is not a Football with Sona backup code. It starts with F W S 1." };
  if (checkMark(m[2]) !== m[1]) return { error: "Part of the code is missing or changed. Copy the whole code, and try again." };
  try {
    d = JSON.parse(b64dec(m[2])); g = fixState(d.game); o = g.opts;
    if (typeof g.name !== "string" || !g.name || g.name.length > 24 || !(g.seed >= 0) || !Array.isArray(g.badges)) throw new Error("coach");
    for (k in g.stats) if (!(g.stats[k] >= 0)) throw new Error("stats");
    if (["relaxed", "normal", "fast"].indexOf(o.pace) < 0 || [1, 2, 3].indexOf(o.level) < 0 || [2, 4, 6, 8].indexOf(o.qlen) < 0) throw new Error("settings");
    g.badges = g.badges.filter(function (b) { return Object.prototype.hasOwnProperty.call(BADGES, b); });
    view(JSON.parse(JSON.stringify(g))); journal(g);   // it must open
  } catch (e) { return { error: "This backup code does not work in this version of the game." }; }
  return { name: String(d.name || g.name).trim().slice(0, 30) || g.name, game: g };
}
function gameLine(g) { return "Coach " + g.name + (g.team ? ", " + fullName(g, g.team) : "") + ". " + g.stats.wins + (g.stats.wins === 1 ? " win, " : " wins, ") + g.badges.length + (g.badges.length === 1 ? " badge." : " badges."); }
function freeName(name, users) { var n = name, i = 2, has = function (x) { return Object.keys(users).some(function (k) { return k.toLowerCase() === x.toLowerCase(); }); }; while (has(n)) n = name.slice(0, 26) + " " + i++; return n; }
function savedText(at) {
  if (!at) return "";
  var d = new Date(at), now = new Date(), h = d.getHours(), day = d.toDateString() === now.toDateString() ? "today" : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  return " Last saved: " + day + " at " + (h % 12 || 12) + ":" + ("0" + d.getMinutes()).slice(-2) + (h < 12 ? " AM." : " PM.");
}
var GUEST_NOTE = "You are a guest, so this is not saved. To keep it, choose Sign In and Save.";
