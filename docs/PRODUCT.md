# Mast Focus: product and architecture

## The idea

Willpower is weakest at the moment you need it. So decide earlier, while your head is clear, and make changing your
mind slow. The tactic comes from Odysseus, who had himself tied to the mast before the Sirens sang.

The story explains the name. It is not the product's language: on screen there is a mast, a rope and plain English.
Odysseus appears in the launch video, the post and one paragraph of the README.

## Decisions

| Question | Decision | Why |
|---|---|---|
| Which device? | Phones only. A computer shows a QR code | The phone is the real problem, and one product is easier to make good |
| What do you have to fill in? | Only the time, on a dial from 5 to 120 minutes in steps of 5 | Every extra question is another chance to hesitate |
| What does the screen show while you are tied? | The dial you just turned, now counting down, and a quiet way out | You see the time you chose being used up. Nothing new to learn |
| When does it end? | The heading says it: “Tie me to the mast until 16:50”, and the dial below says how long | People plan around the clock, not around minutes |
| What have I done today? | One line on the first screen, only once there is something to show. Time before leaving early counts | A good day should be visible. An empty one doesn't need pointing out |
| What does tying sound like? | Rope creaking and biting into the wood, tighter each turn, with no hiss behind it. Made in code, no audio file | The sound is the feedback, like the rope itself |
| How do you know it ended? | One notification, at the end only, with the minutes and coins. The phone asks once, after a tap on the tied screen | The phone is in another room, so the end has to reach you. Nobody is asked before they know why |
| Where are the instructions? | There are none | People try things. Small print looks cheap and nobody reads it |
| Where is the name? | On the icon, the share card and the computer page. Not on the app's screens | You know which app you opened |
| Can you leave early? | Always, slowly: wait 60s, then 120s, then 180s. The exit stays open for 60s, then closes again | Long enough for most impulses to pass, never traps anyone. A hard lock can be distressing for people with trauma |
| What is left after a session? | A voyage: one more ship on your sea, bigger for a longer session. No list, dates or graphs | It rewards finishing and makes you want one more. A log is homework |
| Coins? | A finished minute is a coin. Six ships, from free to 1800 coins. No penalties and no real money | A reason to come back tomorrow. The balance is on the first screen in the top right corner, next to a pirate's gold coin, and opens the ships. It is worked out from the log, so it can't drift |
| Is it new? | No, and we don't say it is. It is a tool its maker wanted | The test is whether they open it every day |
| Do sessions that ended early show? | No | Nothing is held against you |
| Breathing and grounding steps? | Removed | They belonged to Focus Anchor. One tactic, done well, is the product |
| Does getting pulled in count as a failure? | No. It is counted, and you came back | No streaks and no shame |
| Can it block other apps? | No, browsers don't allow it. The phone goes in another room. An iPhone automation (Shortcuts) was tried and removed: it is no fun to set up | Say what is true |
| Leaving the page | Ask on return: locked phone, or pulled in? | The browser reports both the same way, so guessing would make the count dishonest |
| Accounts, ads, tracking | None | One link that opens and works |
| How do we know if it's used? | Public counters with no data about people: visits, and sessions started, finished and ended early by length | Enough to learn from. Nothing to leak |
| Language | English only | One audience, one voice, less to maintain |

## Look

- One picture: the wooden mast and the rope. The rope is the button's feedback, the dial and the clock.
- Free and tied are the same layout. Light and warm before, dark blue while you are tied.
- One main button per screen, in the colour of the rope. The other options are smaller leaf-shaped buttons in the colour of the sea.
- Light type, a lot of space, no badges, no logo in the app, no explanations.

## Architecture

- Plain scripts that share `globalThis.MF`. No bundler: what is in the repository is what is served.
- `engine.js` is pure: every function takes `now`. A session is stored as timestamps, so sleep, reloads and closed
  tabs can't stop or stretch it.
- `count.js` calls [Abacus](https://github.com/JasonLovesDoggo/abacus), a free counter that needs no account. It sends only
  the counter's name, only from the real site, and not when the browser asks not to be tracked. `npm run stats` reads it.
- `push.js` asks `server/worker.js`, a Cloudflare Worker on the free plan, to knock when
  the time is up. The push is empty: the server knows an address and a time, and forgets both. Deploy with `npm run deploy` in `server/`.
- Text lives in `strings.js`. `npm run check` fails on a missing or unused text, a broken link between files, or a
  script the offline cache forgot.

## Later, only if a week of real use shows it helps

An iPhone app that closes everything except calls, messages and other essentials while you are tied, with rooms: up to
eight people behind a private link, nicknames only, no chat. A shared voyage counts only if everyone makes it.

## Known limits

- On an iPhone, notifications work only from the Home Screen icon. iOS adds “from Mast Focus” to them, and
  a website can't remove it. A countdown on the Lock Screen would need a real app.
- On an iPhone, Safari and the Home Screen icon keep separate data.
- The counter is run by one person and anyone can add to it, so the totals are an estimate. If it goes away, the app is unaffected.
- Anyone determined can clear the site's data. The rope is for impulses.

The project grew out of Focus Anchor, which also had a Chrome extension and grounding exercises.
