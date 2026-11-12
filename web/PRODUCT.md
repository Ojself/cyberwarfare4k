# Product

<!-- impeccable:product-schema 1 -->

<!-- Written by an unattended implementer from the task brief and global constraints; no interview took place. Facts are taken from the brief, not invented. -->

## Platform

web

## Users
A closed group of friends (tens of players) playing on phones and laptops, often in short bursts while waiting for a battery tick, a grace period ending or an enemy coming online.

## Product Purpose
CyberhackerWarfare4000 is a browser-based multiplayer text crime/hacker RPG, relaunched from the 2019–2021 game. Players run crimes, hack and defraud each other, and families wage war through spying and well-timed attacks. Success means a season that friends keep coming back to.

## Operating Context
Seasons with an end date. Battery regenerates over time and gates actions. Grace periods and online presence decide when attacks are possible, so timing information must be visible at all times. Live events (attacks, messages, players coming online, deaths) stream in during play.

## Capabilities and Constraints
- All game rules, prices and costs live on the server; the client only displays server values.
- Phase 1 has no push or email notifications apart from account verification.
- Game copy lives in `src/game/copy.ts`.

## Brand Commitments
- Name: CyberhackerWarfare4000 (CHW4K).
- Visual direction chosen by the owner: Terminal (monospace, green on black, shell feel).
- Voice: the old game's snarky humour; rank names such as "Script kiddie" and "Basement Dweller".
- No real people, film/TV stills or third-party logos. Avatars are generated ASCII/initial glyphs.

## Product Principles
- Timing is the game: countdowns and state are always in view.
- Fast on a phone first, comfortable on a laptop.
- The joke lives in the copy, not in gimmicks that slow play.

## Accessibility & Inclusion
WCAG AA contrast, tap targets at least 44px, text at least 14px, no horizontal scroll at 375px.
