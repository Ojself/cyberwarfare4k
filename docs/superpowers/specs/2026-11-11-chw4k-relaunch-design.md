# CyberhackerWarfare4000 relaunch: design

Date: 2026-11-11
Status: draft, awaiting owner approval (builder check done)

## Intent

CyberhackerWarfare4000 (CHW4K) is a browser-based multiplayer text RPG in the Omerta tradition, with a hacker theme. The original (2019–2021, this repo, Express + MongoDB + CRA) is being rebuilt from scratch on modern tech with sound practices, so the owner and their friends can play it again.

The reason it exists is **social rivalry between families**. The memorable moments were wars between two families:
- spying on each other and sharing stat reports in the family forum
- jumping cities and switching weapons to counter enemies
- coordinating hits on a chosen player
- waiting for enemies to come online, or for a grace period to end, so you can hit again
- buying bodyguards and protection
- stealing money from the enemy family

Everything else (crimes, petty hacks, the economy) mostly exists to fund the war and the race for the top of the money ladder.

**Audience:** the owner and a group of friends, so tens of players, not thousands. They play on both phones and laptops.

**Success:** friends come back daily through a 4–12 week season, wars happen, and the season isn't decided in week one.

## Goals

- A playable PvP war game between families, with live updates while the site is open (online status, attacks against you, grace countdowns, messages, family chat).
- Seasons of 4–12 weeks that reset progress and record winners in a Hall of Fame.
- A server-authoritative, exploit-resistant economy. Friends at war will script and race anything they can.
- Balance that protects new players and lets trailing players catch up.
- Keep the original humour and voice.
- Cheap enough to run on free or hobby tiers.

## Non-goals

- Monetization. No token store, subscriptions, Patreon, Stripe or Vipps.
- Push notifications, email notifications, or anything that reaches players while the site is closed.
- A public global forum. Families get their own forum; general chatter can live in Discord.
- Earn-battery codes for Discord, Chessathor or MegaRPG.
- Scaling to large public audiences.
- Migrating old MongoDB data. Every season starts fresh.

## Anti-goals (failures even if it technically works)

- One player or family runs away with the season in week one and everyone stops logging in.
- Veterans can farm new players.
- Any money source has a predictable payoff that a script can milk. The old crypto exchange showed this: prices were a fresh uniform random number every hour inside a fixed band, so scripts bought low and sold high instantly.
- It loses the humour: rank names like "Basement Dweller", funerals with flowers, snarky error messages.

## Constraints

- **Hosting:** Vercel (the owner uses it). The database is Postgres on Neon through the Vercel integration. Supabase is acceptable only if its realtime features are needed.
- **Devices:** works on phones and laptops. Designed mobile-first.
- **Visual direction:** **Terminal** (owner's choice). Monospace, green on black, everything feels like a shell. The reference mockup is option A in `.superpowers/brainstorm/*/content/visual-direction.html`. It must stay readable and fast to use on a phone: big tap targets, short lines, WCAG AA contrast.
- **Assets:** no real people, film/TV stills or third-party logos. The old avatars (Mr. Robot, Matrix, CSI, Elon Musk and similar) and the NordVPN branding must be replaced with original art.

## Decisions

### Stack (builder's call, announced to the owner)

- TypeScript throughout.
- Next.js App Router on Vercel. Mutations go through Server Actions or route handlers. All game rules, prices and costs live only on the server; the client shows values the server sends.
- Postgres (Neon) with Drizzle ORM and migrations.
- Auth: Better Auth (or equivalent) with email and password. GitHub OAuth is used only to link a GitHub account for the star bonus. Login and action endpoints are rate-limited, with secure cookies.
- Realtime: Server-Sent Events or a hosted realtime service, chosen by the builder, for presence, the event feed, grace countdowns, messages and family chat. No page reloads to see new information.
- Scheduled work: Vercel Cron calling idempotent endpoints, used only for things that truly need a clock tick (market price ticks, season transitions).
- UI is built with the **impeccable** skill. Its first task is to turn the terminal direction into a design system.

### Engineering rules (from the audit of the old code)

- **Every money or resource change is atomic.** Use a conditional update or a transaction, for example `UPDATE ... SET coins = coins - $x WHERE coins >= $x`. Never read, check in JS, then save. Concurrent requests must never double-spend.
- **Validate every input with a schema** (Zod or similar): integer amounts, positive values, values from allow-lists.
- **Time-based resources regenerate lazily.** Store the value and the time it was last updated, and compute the current value on read (battery, datacenter income, honour recovery). No cron job that loads and saves every player.
- **Send no data by default.** Public views select only fields that are explicitly allowed. Never hide fields by nulling them out of a full record.
- **Return useful errors.** Every action reports clear success or failure, and the UI disables buttons while a request is pending.
- **Add indexes and unique constraints** where needed (email, player name per season, and so on).
- **Verify webhooks by signature.** Never trust a client-supplied secret, username or amount.

### Gameplay scope (everything ships; the build order is below)

**War core**
- Hack a player (attack): firewall damage, shutdown or death. Keeps the rock-paper-scissors weapon triangle: CPU beats AntiVirus, AntiVirus beats Encryption, Encryption beats CPU.
- Fraud: steal money from a player.
- Grace periods after being hit. The old values were 5 minutes if the victim was online and 60 minutes if offline; keep that idea.
- Online status.
- Locals: who is in your city.
- VPN city travel. Attacks require being in the same city.
- Espionage: vault, sending spies, spy reports that can be shared with your family.
- Wanted list and bounties.
- Service & Support: bodyguards, repairs, stat reset.
- Marketplace gear: CPU, AntiVirus, Encryption, Firewall.
- Funerals with condolences and paid flowers.

**Families**
- Create a family, invite members, roles and promotion. The server enforces each role's permissions.
- Family safe and tax.
- Family forum or chat. This is core, because coordination happens there.
- Organized crimes: group heists with roles.
- Datacenters: buy, attack, passive income. They work as contested territory.

**Money-making**
- Petty hacks. No auto-repeat loop; one action per click.
- Crimes across 4 skill types: Technical, Forensics, Social Engineering, Cryptography.
- Crypto exchange (redesigned, see below).
- Fence: buy stash goods in one city and sell in another, with prices per city.
- Ledger: bank deposit, withdraw, transfer. The builder may merge it with the vault if that simplifies things without losing the "protected money vs. money in hand" distinction.

**Progression and social**
- Profile, stat points, ranks and XP.
- Ladder (live season ranking) and Hall of Fame (past seasons).
- Public profiles.
- Messages and notifications, delivered live.

**Meta**
- Earn battery through a GitHub star. The player links their GitHub account via OAuth, and the game verifies the star with a signed webhook or a periodic check. The bonus is a small regen bonus.
- Short info, FAQ and tutorials.

**Cut:** the public forum, the token store, subscriptions, and the Patreon, Discord, Chessathor and MegaRPG codes.

**Battery** is the single energy resource. Everyone regenerates at the same rate; the GitHub star bonus is the only difference.

### Crypto exchange redesign (owner agreed)

- **Prices drift.** Each tick moves the price from its current value as a random walk with momentum. There is no fixed band to exploit.
- **Crashes.** Each tick has a small chance of a 50–90% crash or a delisting that wipes out holders.
- **Orders fill at the next tick's price**, which nobody knows when placing the order. Reading the screen faster gives no edge.
- **Spread, fee and battery cost on every trade**, so rapid flipping loses money.
- **War hook:** coins held on the exchange can be stolen by enemy hackers; money in the protected vault can't.
- **The general rule applies to every income source** (crimes, fence prices, datacenters): it needs either hidden information or real risk, and never a predictable payoff.

### Balance (owner's goals; the mechanics are my proposals and the owner said "go ahead")

- **Newbie shield:** new players can't be attacked for their first few days. The shield drops early if they attack someone.
- **Honour:** attacking a player well below your rank costs honour. Low honour means less loot, an automatic bounty, and a public dishonour title such as "Playground Bully". Honour recovers slowly.
- **Rank gap scales outcomes both ways.** Punching down earns almost nothing. Punching up does little damage, but a successful hit is rewarded generously.
- **Catch-up:**
  - The richest players face rising costs: repairs, bodyguards, and an automatic "wealth makes you a target" bounty.
  - Families have a size cap.
  - Players who join mid-season get boosted XP.
  - Leaders are visible on the ladder.
- **Seasons reset** everything except the Hall of Fame and the player's account.
- **Tension to watch:** death is a full wipe (owner's choice), so the shield and XP boost for new characters are what keep a dead player in the season. Tune them with that in mind.

### Tone (owner's goal)

- Keep the old rank names (Script kiddie, Family IT-Support, … Basement Dweller, Anonymous), funeral flowers and condolences, and the snarky error messages.
- Write new copy (crash news, dishonour titles, terminal output) in the same voice.
- Reuse the old seed content as the starting point: crimes, items, cities, stash goods, ranks, datacenters. It's in `server/bin/*Seeds.js` and `server/bin/consts/`.

### Death (owner decided)

- When your firewall reaches 0 you die, and you lose everything: money (hand, bank, vault), skills, gear, stash, crypto, datacenters, family membership and rank. A funeral is created for you.
- You then create a new character in the same season and start from the beginning.
- So an account owns many characters over time, and one live character per season at a time.
- *My call:* new characters get the newbie shield and the mid-season XP boost. That is the catch-up path after a death.
- *My call:* "shutdown" and death are the same thing, as in the old game.
- *My call:* a bounty on the dead player pays out to the killer.

### Winning a season (owner decided)

- The winner is the player with the highest net worth when the season ends: money in hand + bank + vault + datacenters.
- Crypto holdings and fence stash don't count. You have to sell them before the season ends.
- *My call:* a datacenter counts at its purchase price.
- *My call:* the season end date is set when the season starts (4–12 weeks), and the ladder shows a countdown.
- *My call:* the Hall of Fame records the winner and a few fun titles (most kills, most deaths, richest family). Only the individual winner is "the winner".
- The ladder ranks by the same net-worth number, so it must be cheap to compute and kept consistent with atomic money changes.

### Sign-up and alternate accounts (owner decided: open sign-up)

Anyone can sign up. Alt accounts are the obvious exploit among friends at war, so these are *my calls*:
- Email verification, and one live character per account.
- Shielded or brand-new characters can't send or receive transfers, family safe payouts or bounties.
- Shielded or brand-new characters can't join a family until the shield ends.
- Sign-up IPs and devices are recorded and shown to the admin as "possible alt" flags. There is no automatic blocking.
- A minimal admin page for the owner: ban players, review alt flags, start and end seasons.

### Build order (proposed; the owner agreed with no changes)

Ship in phases that friends can play between:

1. Accounts (including email verification, death and re-roll, and the admin page), profile and stats, crimes, petty hacks, attack, fraud, grace periods, bodyguards and repairs, travel, ladder, messages, notifications, online status, and the newbie shield and honour rules.
2. Families: roles, safe and tax, family forum, organized crimes, datacenters.
3. Espionage, bounties, crypto exchange, fence, marketplace gear, funerals.
4. Seasons and Hall of Fame, the GitHub star bonus, tutorials and info.

## Left to the builder

- Exact numbers: costs, damage formulas, regen rates, crash odds, honour thresholds, shield length, family size cap, price tick interval.
- Realtime mechanism (SSE or a hosted service).
- Data model and schema details.
- Repo layout. Recommended: build the new app in this repo, keep the old `client/` and `server/` only as reference until their content has been ported, then delete them.
- Testing approach. Game rules and money operations need automated tests, including concurrency tests for double-spend.
