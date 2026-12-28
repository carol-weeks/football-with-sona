// SPDX-License-Identifier: AGPL-3.0-or-later
// Football with Sona: every line that is spoken by a recorded voice. The words shown on the screen
// come from here too, so the screen and the voices always say the same thing.
// art/build_voices.py records them into www/voices/<id>.flac.
// The first letter of an id is the speaker: p play-by-play, c color commentator, r referee,
// s score announcer, q players on the field, k the training coach,
// h the cheerleaders (art/build_cheers.py makes their chants on a beat), j the cheer captain.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var CAST = {
  p: "Buzz Harlan, play-by-play", c: "Tess Morgan, commentator", r: "Referee", s: "Big Earl, score announcer", q: "Players", k: "Coach Pepper, training coach", h: "Cheerleaders", j: "Captain Joy, cheer captain"
};
// Every name a team can have. The first 16 are the league; the rest are for teams you make yourself.
var NICKS = {
  sonateam: "Sona Team", thunderbolts: "Thunderbolts", lumberjacks: "Lumberjacks", rattlers: "Rattlers", polarbears: "Polar Bears", barracudas: "Barracudas", hammers: "Hammers", tornadoes: "Tornadoes",
  owls: "Owls", moose: "Moose", bison: "Bison", cougars: "Cougars", gators: "Gators", scorpions: "Scorpions", comets: "Comets", knights: "Knights",
  anchors: "Anchors", dragons: "Dragons", tigers: "Tigers", wildcats: "Wildcats", wolves: "Wolves", sharks: "Sharks", hawks: "Hawks", rockets: "Rockets", pirates: "Pirates",
  wizards: "Wizards", unicorns: "Unicorns", firebirds: "Firebirds", bulldogs: "Bulldogs", shootingstars: "Shooting Stars", monarchs: "Monarchs"
};
// Sona Team, the whole team: name and role. The number is the place in this list. The lines never say "he" or "she" about them.
var ROSTER = [["Chase", "captain"], ["Josh", "co-captain"], ["Carol"], ["Brandon"], ["Jason"], ["Jess"], ["Danny"], ["Kevin"], ["Anthony"], ["Liz"], ["Nash"], ["Seth"], ["Aaron"], ["Kody"]];
// What Buzz says when one of them makes a play. NAME and NUM are filled in below.
var NAMED = {
  run: "NAME takes the ball, and drives ahead.", runbig: "Look at NAME go! Number NUM is loose!", stuff: "NAME runs into a wall of tacklers. Nowhere to go!", loss: "NAME is hit behind the line!",
  short: "Quick pass to NAME, and it's caught.", mid: "Over the middle, to NAME! What a catch!", big: "Deep ball to NAME! It's caught! Unbelievable!", miss: "The pass is for NAME, but it's incomplete.",
  knock: "Knocked down by NAME! Great defense!", tackle: "Tackled by NAME, number NUM.", sackby: "NAME gets the sack! What a hit!", int: "Intercepted by NAME! What a play!", fum: "Fumble! And NAME jumps on it!",
  tdrun: "NAME dives for the goal line, and it's in!", tdpass: "NAME makes the catch in the end zone!", tddef: "NAME takes it all the way back! Nobody can catch number NUM!",
  kick: "NAME will kick it.", punt: "NAME kicks it away, high and deep.", ret: "NAME catches it, and brings it back.", retbig: "NAME is flying down the sideline! What a return!"
};
var PASSER = { sacked: "NAME is sacked!", away: "NAME throws it away. That's a smart play." };   // only the captains throw the ball
var ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function words(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : ""); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var ORD = ["", "First", "Second", "Third", "Fourth"], QUARTERS = ["", "first quarter", "second quarter", "third quarter", "fourth quarter"];

// Groups of lines: one is chosen each time, so the talk stays fresh.
var GROUPS = {
  // ---- Buzz Harlan calls the plays
  p_hello: ["Hello, everybody, and welcome to Football with Sona!", "Good afternoon, football fans! Welcome to Football with Sona!", "It is game day, and you are in the right place! Welcome to Football with Sona!"],
  p_playoff: ["Welcome to the playoffs! Win, and you play again. Lose, and you go home!"],
  p_bowl: ["This is it! The biggest game of the year! Welcome to the Sona Bowl!"],
  p_kickoff: ["Here comes the kickoff. It's high, and it's deep.", "The kick is away!", "And we are ready for the kickoff. There it goes!"],
  p_touchback: ["Into the end zone for a touchback.", "Nobody touches it. That's a touchback."],
  p_return: ["He catches it, and he brings it out.", "Here comes the return!", "He finds a little room on the return."],
  p_bigreturn: ["Look at this return! He is flying down the sideline!"],
  p_punt: ["The punt is away. It's a high spiral.", "Oh, what a booming punt!", "They send in the punter, and he gets it off."],
  p_runstuff: ["Stuffed at the line!", "Nowhere to go!", "He runs right into a pile.", "The defense was waiting for that one."],
  p_runloss: ["Dropped in the backfield!", "They got to him before he could get started!", "Oh, he's hit behind the line!"],
  p_runmid: ["Good hard running.", "He lowers his shoulder and drives ahead.", "Nice blocking up front.", "He squeezes through and falls forward."],
  p_runbig: ["He's got running room!", "Look at him go!", "He breaks a tackle, and he's loose!", "Oh, what a run!"],
  p_passshort: ["Quick throw, and it's caught.", "Complete, and he's brought down right away.", "Nice, easy throw and catch."],
  p_passmid: ["Caught over the middle!", "That's a strike, right on the money!", "Good throw, and a good catch!"],
  p_passbig: ["Deep ball! He's got it! What a throw!", "He was wide open, and he made the catch!", "Oh, my! What a catch!"],
  p_incomplete: ["Incomplete.", "Off his fingertips!", "Overthrown, and out of bounds.", "Oh, he dropped it! He had it in his hands!"],
  p_broken: ["Knocked down! Great defense!", "Batted away at the last second!"],
  p_away: ["He throws it away. That's a smart play."],
  p_sack: ["He's going down! It's a sack!", "The pocket falls apart, and he's buried!", "Sacked! They got him!"],
  p_int: ["Intercepted! Oh, what a play!", "It's picked off! The defense has the ball!"],
  p_fumble: ["Fumble! The ball is loose! And the defense has it!", "Oh, he lost the football! The defense jumps on it!"],
  p_snap: ["The snap. The hold. The kick is up!", "Here's the snap, and the kick is on the way!"],
  p_good: ["It's good! Right down the middle!", "It sneaks through! It's good!", "And it's good!"],
  p_left: ["No good! It's wide to the left!"],
  p_right: ["No good! It's wide to the right!"],
  p_shortkick: ["No good! It falls short!"],
  p_xpgood: ["The extra point is good.", "And the extra point goes right through."],
  p_xpbad: ["Oh, no! He missed the extra point!"],
  p_two: ["They're going for two!"],
  p_twogood: ["They got it! Two big points!"],
  p_twobad: ["Stopped short! No extra points this time."],
  p_tdrun: ["He's at the ten! The five! He's in there!", "He's going all the way! Nobody will catch him!", "He dives for the goal line, and he's in!"],
  p_tdpass: ["It's caught in the end zone!", "He's got it, and he takes it all the way!", "What a throw! He catches it, and he scores!"],
  p_tddef: ["He's got nothing but green grass in front of him! He takes it all the way back!"],
  p_safety: ["He's tackled in the end zone! That's a safety!"],
  p_downs: ["They don't get it! The defense holds!", "Stopped! They turn the ball over on downs!"],
  p_first: ["That's enough for a first down!", "Move the chains! First down!", "And that is a first down."],
  p_fourth: ["Fourth down. This is a big decision."],
  p_redzone: ["They are knocking on the door now."],
  p_flag: ["Wait a minute. There's a flag on the play.", "We have a flag down on the field."],
  p_half: ["And that's halftime. Take a breath, everybody."],
  p_second: ["Welcome back. The second half is under way."],
  p_final: ["And that's the ball game!", "It's all over!"],
  p_ot: ["Hold on to your hats! We are going to overtime!"],
  p_champs: ["They are the champions! What a season! What a team!"],
  p_bye: ["Thanks for joining us. So long, everybody!", "Until next time, this is Buzz Harlan. So long!"],
  p_timeout: ["They want to stop the clock and talk it over."],
  p_goforit: ["They're going to go for it!"],
  // ---- Tess Morgan adds her thoughts
  c_hello: ["Thanks, Buzz. I can't wait for this one. Both teams look ready to play.", "Hi, Buzz. Listen to this crowd! They have been singing since breakfast.", "I love a day like this, Buzz. Fresh grass, fresh paint, and two good teams."],
  c_goodrun: ["The big folks up front did their job on that one.", "That runner has legs like tree trunks.", "You can feel the confidence growing in that huddle."],
  c_stuff: ["The defense read that play like an open book.", "You have to mix it up. The defense knew what was coming."],
  c_goodpass: ["That ball was thrown before the receiver even turned around. Beautiful.", "Great timing. You only get that with a lot of practice.", "That's how you find the soft spot in the defense."],
  c_big: ["Somebody check the grass, Buzz. I think it's on fire!", "Oh, that will be on every highlight show tonight!", "I spilled my hot chocolate on that one, Buzz!"],
  c_incomplete: ["He'll want that one back.", "Good idea. It just didn't work out.", "Shake it off, and go again."],
  c_sack: ["You can't hold the ball that long, Buzz.", "That's going to hurt in the morning!"],
  c_turnover: ["Oh, that changes everything!", "You have to take care of the football. That one hurts.", "The whole stadium just gasped, Buzz."],
  c_td: ["That is how you finish a drive!", "Listen to this place! They're shaking the building!", "Pure joy, Buzz. That's what this game is all about."],
  c_kickgood: ["Cool as a cucumber.", "Three points may not sound like much, but they add up."],
  c_kickbad: ["Kickers have the loneliest job in football.", "Oh, you could hear the whole crowd groan."],
  c_punt: ["Sometimes the smart play is to give it back and trust your defense."],
  c_close: ["Neither one of these teams is going to give up, Buzz.", "I'm on the edge of my seat!"],
  c_ahead: ["The team in front can breathe a little easier now."],
  c_hold: ["What a stand by that defense! That's all heart.", "Give that defense a big round of applause."],
  c_flag: ["Oh, that's a costly mistake."],
  c_half: ["Both coaches have a lot to talk about in the locker room."],
  c_final: ["What a game, Buzz. Shake hands, everybody. That's good football."],
  // ---- The referee
  r_toss: ["Captains, welcome to the coin toss. Coach, please call it: heads, or tails?"],
  r_heads: ["It is heads."], r_tails: ["It is tails."],
  r_wontoss: ["You have won the toss."], r_losttoss: ["You have lost the toss."],
  r_first: ["First down!"], r_td: ["Touchdown!"], r_good: ["It goes through. The kick is good!"], r_nogood: ["The kick is no good."],
  r_twogood: ["The two-point try is good."], r_twobad: ["The two-point try is no good."], r_safety: ["Safety! Two points."],
  r_warning: ["Two-minute warning."], r_endq1: ["That is the end of the first quarter."], r_endhalf: ["That is the end of the first half."], r_endq3: ["That is the end of the third quarter."], r_endgame: ["That is the end of the game."],
  r_ot: ["We will play overtime. Each team gets one chance with the ball. If it is still tied after that, the next score wins."],
  r_falsestart: ["False start, offense. Five-yard penalty. Repeat the down."],
  r_offside: ["Offside, defense. Five-yard penalty. Repeat the down."],
  r_holding: ["Holding, offense. Ten-yard penalty. Repeat the down."],
  r_interference: ["Pass interference, defense. Fifteen-yard penalty. Automatic first down."],
  r_facemask: ["Face mask, defense. Fifteen-yard penalty. Automatic first down."],
  r_decline: ["The penalty is declined. The play stands."],
  // ---- Big Earl gives the score
  s_score: ["The score."], s_final: ["The final score."], s_tied: ["The game is tied."], s_ot: ["Overtime."], s_zero: ["No time left on the clock."],
  s_meetall: ["Ladies and gentlemen, here they are: the players of Sona Team!"],
  s_caps: ["Here are the captains of Sona Team. Number one, Chase! And number two, Josh!"],
  s_welcome: ["Ladies and gentlemen, please welcome your teams!"],
  // ---- The tutorial before the first game. TUTOR in www/world.js puts these lines in order.
  // The same words are heard in "listen" and shown in "read", so they have to make sense both ways.
  k_tut_ask: ["Hi, coach! I'm Coach Pepper. Before you play, I can show you how everything works. You can listen to me, or read it yourself."],
  k_tut_goal: ["Two teams play on a field that is one hundred yards long. You want to get the ball into the end zone at the other end. You can run with it, or throw it. That is a touchdown, and it is worth six points.",
    "Then the other team gets the ball, and you try to stop them. When the time runs out, the team with the most points wins."],
  k_tut_downs: ["You get four tries to move the ball ten yards. Each try is called a down. If you make the ten yards, you get four new tries. If you don't, the other team gets the ball.",
    "In the picture of the field, the blue line shows where the ball is, and the yellow line shows how far you have to go."],
  k_tut_plays: ["Before each try, you choose a play from a list. Press its number, or touch its button. For your first game, choose Run up the middle, or Quick pass.",
    "When the other team has the ball, you choose a defense. Balanced defense is always a good choice."],
  k_tut_run: ["When you run with the ball, tacklers come at you. Always get away from them. Is there a tackler on your left?", "Press the Right arrow. Is there a tackler on your right?", "Press the Left arrow. And when one is right in front of you?", "Press the Up arrow, and jump over.",
    "In the picture, a red circle shows the tackler, and a big yellow arrow shows which way to go. On a touch screen, use the big buttons, or swipe on the picture."],
  k_tut_pass: ["When you throw the ball, you have three receivers: left, middle, and right. They call out to you. One of them may say:", "Throw to that side: Left arrow, Up arrow for the middle, or Right arrow. But another one may say:", "Don't throw to that one. If nobody is open, the Down arrow throws the ball away safely.",
    "In the picture, a green circle means open, and a red circle means covered."],
  k_tut_kick: ["To kick a field goal, listen to the tone. It moves from one ear to the other, and it is highest in the middle.", "Press Space when it is in the middle, or touch the Kick button.",
    "In the picture, a white line moves from side to side. Kick when it is in the green part."],
  k_tut_stop: ["When the other team has the ball, everything turns around. Now you go toward the sound. If the runner goes left, press the Left arrow. If the runner goes right, press the Right arrow. If the runner comes up the middle, press the Up arrow. Do the same to knock down a pass.",
    "In the picture, a blue circle shows the runner or the ball, and a big yellow arrow shows where to go."],
  k_tut_help: ["During a game, press S for the score, D for the down, and T for the time. There are buttons for these too. Press R to hear something again, and P to pause. F1 opens the help. Your game saves by itself.",
    "Is the game too fast for you? Open Game settings, and choose the Relaxed pace. Then it always waits for you. If you can see the screen and don't need the reading voice, turn it off in the Settings tab, or press F2."],
  k_tut_end: ["That's it! You know everything you need. If you want more practice, come and see me in training camp. It is number three in the locker room. Now go out there, and have fun!"],
  // ---- Coach Pepper runs the training camp. k_how_ explains a lesson, k_miss_ helps after a mistake.
  k_how_foot: ["Hi, I'm Coach Pepper! Let's start with your feet. When you hear a tackler, get away from the sound. If he is on your left, go right. If he is on your right, go left. If he is right in front of you, press Up, and jump over him. Listen to all three."],
  k_how_long: ["Now for a long run. The tacklers come one after another, and there are more of them each time. Don't think about the last one. Just listen for the next one."],
  k_how_short: ["Time to throw. You have three receivers: left, middle, and right. When one of them says, I'm open, throw to that side. Up is for the middle. If he says, I'm covered, wait for somebody else."],
  k_how_deep: ["A long pass takes patience. Most of your receivers will be covered. Wait for the one who is open. But when the defense gets close, you have to throw!"],
  k_how_kick: ["Let's kick some field goals. A tone moves from one ear to the other. It is highest in the middle. Kick when it is in the middle. Every kick is a little farther than the last one."],
  k_how_tackle: ["Now you are on defense, so everything turns around. Don't run away from the sound. Go toward it! If the runner goes left, you go left. Up is for the middle."],
  k_how_defend: ["Let's stop some passes. Listen for the ball, and go to the same side. Left, right, or Up for the middle. Get there, and knock it down."],
  k_how_call: ["Put on your headset, because now you are the coach. I tell you what is happening in the game, and you choose what to do. Take all the time you need."],
  k_how_ref: ["Do you know what the referee is talking about? Listen to the call, and then tell me what it means."],
  k_how_final: ["This is your final test! Seven tries, and a little bit of everything. Take a deep breath. You know how to do this."],
  k_demo_l: ["This one is on your left. Go right."], k_demo_r: ["This one is on your right. Go left."], k_demo_m: ["And this one is in front of you. Go up, and over."],
  k_yes: ["Yes! Just like that!", "That's it! Good work!", "Beautiful! Do it again!", "Now you've got it!", "Perfect!"],
  k_miss_run: ["He got you. Remember, go away from the sound.", "Oof! Get up, and shake it off. Go away from the sound."],
  k_miss_pass: ["Not that time. Wait until you hear, I'm open, and then throw right away."],
  k_miss_kick: ["That one missed. Listen for the highest tone, and kick right then."],
  k_miss_tackle: ["He got past you. On defense, go toward the sound."],
  k_miss_defend: ["He caught that one. Go to the same side as the ball."],
  k_miss_quiz: ["Not quite. Here is the answer.", "Good try. Let me help you."],
  k_star_0: ["That was hard work, and you didn't quit. Try it again. I know you can do it."],
  k_star_1: ["You passed! That's one star. Come back any time to earn more."],
  k_star_2: ["Two stars! That was very good."],
  k_star_3: ["Three stars! You got every single one! I am so proud of you!"],
  k_graduate: ["You passed every lesson in training camp! You are ready for the big game!"],
  k_whatcall: ["What does that call mean?"],
  // The questions about calling plays, and their answers. The choices are in www/world.js.
  k_ask_sneak: ["It is third down, and you need just one yard. What do you call?"], k_ans_sneak: ["Call the quarterback sneak. It almost always gets you one yard."],
  k_ask_punt: ["It is the first quarter. It is fourth down, you need twelve yards, and you are close to your own end zone. What do you do?"], k_ans_punt: ["You should punt. Kick the ball far away, and then the other team has a long way to go."],
  k_ask_fg: ["It is fourth down, and you need eight yards. You are very close to the goal posts, and the game is tied. What do you do?"], k_ans_fg: ["Kick the field goal. That is three points, and you take the lead."],
  k_ask_fake: ["The defense is sure that you are going to run. How do you fool them?"], k_ans_fake: ["Fake the run, and then pass. They run the wrong way, and your receiver is open."],
  k_ask_deep: ["You are behind by six points. There are ten seconds left, and the end zone is forty yards away. What do you call?"], k_ans_deep: ["Throw the deep pass. Only a touchdown can help you now."],
  k_ask_clock: ["You are ahead by three points, with two minutes left. You have the ball. How do you use up the time?"], k_ans_clock: ["Run up the middle. The clock keeps moving after a run, but it stops after a missed pass."],
  k_ask_long: ["You are on defense. It is third down, and they need fifteen yards. What do you choose?"], k_ans_long: ["Guard the deep pass. They need a lot of yards, so they will probably throw it far."],
  k_ask_wall: ["You are on defense. It is third down, and they need only one yard. What do you choose?"], k_ans_wall: ["Stop the run. For one yard, most teams run right up the middle."],
  k_ask_two: ["You just scored a touchdown, but you are still behind by two points. There are five seconds left. What do you do?"], k_ans_two: ["Go for two points. One point is not enough, but two points tie the game."],
  k_ask_stop: ["You are behind, the clock is running, and there is almost no time left. How do you stop the clock?"], k_ans_stop: ["Call a time out. You get three of them in each half, so save some for the end."],
  // What the referee's calls mean.
  k_ref_falsestart: ["Somebody on offense moved too soon, before the play began."], k_ref_offside: ["A defender crossed the line too soon, before the play began."], k_ref_holding: ["A player on offense grabbed a defender, and held on to him."],
  k_ref_interference: ["A defender got in the way of a receiver, before the ball got there."], k_ref_facemask: ["A defender grabbed the bars on the front of a player's helmet."], k_ref_safety: ["The team with the ball was tackled in its own end zone."],
  k_ref_first: ["The offense moved ten yards, so it gets four new tries."], k_ref_decline: ["The other team said, no thank you, because they liked how the play ended."],
  // ---- The cheerleaders. Each short shout starts on a beat. h_go_ (with the team's name) is made below.
  h_start: ["Clap your hands! (clap, clap) Stomp your feet! (clap, clap) This is a team! That can't be beat!"],
  h_td: ["Six points! Six points! Jump and shout! (clap, clap) Six points! Six points! Let it out!", "Hey, hey! What do you say? (clap, clap) We just scored! A touchdown today!"],
  h_first: ["First and ten! Do it again! (clap, clap)", "Move that ball! (clap, clap) Move that ball! (clap, clap)"],
  h_def: ["Defense! (clap, clap) Defense! (clap, clap)", "Push them back! Push them back! Way back! (clap, clap)"],
  h_stop: ["Hey, hey! Look at that! (clap, clap) Our defense! Got it back!"],
  h_kick: ["Kick it high! Kick it far! (clap, clap) Kick it over! Where you are!"],
  h_good: ["Three more points! (clap, clap) On the board! (clap, clap)"],
  h_behind: ["Don't give up! (clap, clap) Don't slow down! (clap, clap) Turn this game! Turn it around!"],
  h_half: ["Left, left! Right, right! We can cheer! All day and night! (clap, clap) Jump up high! Touch the sky! Watch our team! Go running by! (clap, clap)"],
  h_win: ["We did it! (clap, clap) We did it! (clap, clap) Shout it out! We are the winners!"],
  h_lose: ["Win or lose! Rain or shine! (clap, clap) We love our team! All the time!"],
  h_train: ["You can do it! (clap, clap) Yes, you can! (clap, clap)", "Way to go! (clap, clap) Way to go! (clap, clap)"],
  // ---- Captain Joy teaches the cheers
  j_how_moves: ["Hi, I'm Captain Joy! Welcome to the cheer squad! We have four moves. Left arrow: pompoms to the left. Right arrow: pompoms to the right. Up arrow: jump! Down arrow: clap! I call the moves, and then you do them."],
  j_how_short: ["Now let's put the moves together. Listen to the whole routine first. When I say, your turn, do the same moves in the same order."],
  j_how_long: ["Time for longer routines! Here is a secret. Say the moves softly to yourself, like a little song. Then they are easy to remember."],
  j_how_pick: ["A good cheerleader knows what is happening in the game. I tell you what happened, and you pick the cheer that fits."],
  j_how_show: ["It's the halftime show! The whole stadium is watching. Every routine is one move longer than the last one. Smile, and let's go!"],
  j_move_l: ["Left!"], j_move_r: ["Right!"], j_move_m: ["Jump!"], j_move_d: ["Clap!"],
  j_turn: ["Your turn!"],
  j_yes: ["Woo! That was perfect!", "Yes! You've got spirit!", "Wonderful! Big smile!", "That's my cheerleader!"],
  j_miss: ["Oops! That's okay. Shake your pompoms, and try the next one.", "Almost! Listen to the whole routine first."],
  j_missquiz: ["Not that one. Listen, this is the cheer we need."],
  j_star_0: ["Every cheerleader falls down sometimes. We always get back up! Let's try it again."],
  j_star_1: ["You passed! One star for you!"], j_star_2: ["Two stars! The crowd loves you!"], j_star_3: ["Three stars! You were amazing! Everybody is on their feet!"],
  j_graduate: ["You passed every cheer lesson! You are a real member of the squad now!"],
  j_show: ["Come on down, coach! Do the halftime show with us!"],
  j_ask_td: ["Our team just scored a touchdown! Which cheer fits?"], j_ask_first: ["Our team just made a first down. Which cheer fits?"], j_ask_def: ["The other team has the ball, and we want to stop them. Which cheer fits?"],
  j_ask_kick: ["Our kicker is getting ready for a field goal. Which cheer fits?"], j_ask_behind: ["Our team is losing, and the players look tired. Which cheer fits?"], j_ask_lose: ["The game is over, and our team lost. Which cheer fits?"],
  // ---- The levels: what to do, and what the coaches say at the end. "Level one." and so on is made below.
  k_goal_long: ["Get away from every tackler."], k_goal_short: ["Throw to the open receiver."], k_goal_deep: ["Throw it long, to the open receiver."], k_goal_kick: ["Kick it through the posts."],
  k_goal_tackle: ["Tackle the runner. He may slip away, so stay with him."], k_goal_defend: ["Knock the pass down."], k_goal_mix: ["A little bit of everything. Stay sharp!"],
  k_goal_score: ["You are behind by three points, and you have the ball. A touchdown wins it. A field goal ties it."], k_goal_stop: ["You are ahead by three points, and the other team has the ball. Don't let them score!"],
  k_lvpass: ["Level complete! Great job!", "You did it! On to the next one!", "That's how it's done! Level complete!"], k_lvfail: ["So close! Take a breath, and try that level again.", "Not this time. Every champion misses sometimes. Try again!"],
  j_goal_routine: ["Listen to my moves, and then do them in the same order."], j_goal_fast: ["This time I call the moves faster. Keep up with me!"], j_goal_pick: ["Pick the cheer that fits the game."],
  j_goal_mirror: ["Be my mirror! When I say left, you go right. When I say right, you go left. Jump and clap stay the same."], j_goal_grow: ["The routine stays the same, but every time I add one more move."],
  j_goal_back: ["Now do it backwards! Start with my last move, and end with my first one."], j_goal_mix: ["Everything mixed up! Listen to what I want each time."], j_goal_show: ["You're on stage! These are long routines. Smile, and show them what you've got!"],
  j_say_mirror: ["Mirror!"], j_say_back: ["Backwards!"], j_say_same: ["Same as me!"],
  j_lvpass: ["Level complete! Go, you!", "Wow! You did it! Next level, here we come!", "Level complete! Spirit fingers, everybody!"], j_lvfail: ["Almost! Shake it out, and try that level again.", "That was a hard one. Try it again. I'll cheer for you!"],
  s_stage: ["Ladies and gentlemen, a new stage is open!"], s_allfootball: ["Ladies and gentlemen, all fifty football levels are complete! We have a champion!"], s_allcheer: ["Ladies and gentlemen, all fifty cheer levels are complete! What a star!"],
  // ---- Players. _l is the left ear, _m the middle, _r the right ear.
  q_hut: ["Down! Set! Hut!", "Blue forty-two! Blue forty-two! Set! Hut, hut!", "Ready! Set! Hike!"],
  q_opphut: ["Set! Green eighty! Green eighty! Hut!", "Easy! Easy! Set! Go!"],
  q_open_l: ["I'm open! Throw it!", "Over here! I'm open!"], q_open_m: ["I'm open! Throw it!", "Over here! I'm open!"], q_open_r: ["I'm open! Throw it!", "Over here! I'm open!"],
  q_cov_l: ["I'm covered!", "No, no! Covered!"], q_cov_m: ["I'm covered!", "No, no! Covered!"], q_cov_r: ["I'm covered!", "No, no! Covered!"],
  q_spot_l: ["On your left!"], q_spot_m: ["Right in front!"], q_spot_r: ["On your right!"],
  q_run_l: ["Going left!"], q_run_m: ["Up the middle!"], q_run_r: ["Going right!"],
  q_ball_l: ["Ball! Left side!"], q_ball_m: ["Ball! In the middle!"], q_ball_r: ["Ball! Right side!"]
};
var LINES = {};
(function () {
  var g, k, i, d, n;
  for (g in GROUPS) GROUPS[g].forEach(function (t, j) { LINES[g + "_" + (j + 1)] = t; });
  for (k in NICKS) {
    var N = NICKS[k], one = k === "sonateam", The = one ? N : "The " + N;   // "Sona Team has", but "The Owls have"
    LINES["p_ball_" + k] = The + (one ? " has" : " have") + " the ball."; LINES["p_td_" + k] = "Touchdown, " + N + "!"; LINES["p_win_" + k] = The + (one ? " wins" : " win") + " the game!"; LINES["p_team_" + k] = "It's " + (one ? "" : "the ") + N + ".";
    LINES["r_time_" + k] = "Time out, " + N + "."; LINES["r_rec_" + k] = The + " will receive the kickoff."; LINES["s_" + k] = N + ","; LINES["h_go_" + k] = "Go, " + N + "! (clap, clap) Go, " + N + "! (clap, clap)"; LINES["s_lead_" + k] = The + (one ? " leads." : " lead.");
  }
  ROSTER.forEach(function (r, j) {
    var key = r[0].toLowerCase(), put = function (t) { return t.replace(/NAME/g, r[0]).replace(/NUM/g, words(j + 1)); }, e;
    LINES["s_meet_" + key] = "Number " + words(j + 1) + (r[1] ? ", the " + r[1] : "") + ", " + r[0] + "!";
    for (e in NAMED) LINES["p_x_" + e + "_" + key] = put(NAMED[e]);
    if (r[1]) for (e in PASSER) LINES["p_x_" + e + "_" + key] = put(PASSER[e]);
  });
  for (d = 1; d <= 4; d++) {
    for (n = 1; n <= 25; n++) LINES["p_d" + d + "_" + n] = ORD[d] + " and " + words(n) + ".";
    LINES["p_d" + d + "_g"] = ORD[d] + " and goal."; LINES["p_d" + d + "_l"] = ORD[d] + ", and a long way to go.";
  }
  for (n = 1; n <= 49; n++) { LINES["p_own_" + n] = "On their own " + words(n) + "-yard line."; LINES["p_opp_" + n] = "On the other team's " + words(n) + "-yard line."; }
  for (n = 1; n <= 50; n++) LINES["s_level_" + n] = "Level " + words(n) + ".";
  LINES.p_mid = "Right at midfield.";
  LINES.p_gain_0 = "No gain on the play.";
  for (n = 1; n <= 99; n++) LINES["p_gain_" + n] = "A gain of " + words(n) + ".";
  for (n = 1; n <= 25; n++) LINES["p_loss_" + n] = "A loss of " + words(n) + ".";
  for (n = 18; n <= 65; n++) LINES["p_fg_" + n] = "This will be a " + words(n) + "-yard field goal try.";
  for (n = 0; n <= 99; n++) LINES["s_num_" + n] = cap(words(n)) + ".";
  LINES.s_num_6 = "Six points.";   // the lone word is hard to hear
  for (i = 1; i <= 4; i++) {
    LINES["s_q" + i + "_0"] = "Less than one minute left in the " + QUARTERS[i] + ".";
    for (n = 1; n <= 10; n++) LINES["s_q" + i + "_" + n] = cap(words(n)) + (n === 1 ? " minute" : " minutes") + " left in the " + QUARTERS[i] + ".";
  }
})();
