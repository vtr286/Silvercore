SILVERCORE 0.1.2 — JRPG SANDBOX
==============================

UPDATE
1. Close SillyTavern's browser tab and server.
2. Move your old SilverCore folder OUT of its extensions directory
   (e.g. Documents/SilverCore-backups/v0.1.1/SilverCore).
3. Extract the new SilverCore folder into the same extensions directory.
4. Verify manifest.json, index.js, engine.js and scenarios.js are
   directly inside SilverCore.
5. Start SillyTavern, refresh and check SilverCore (Sandbox) 0.1.2.
6. Open a NEW disposable test chat with Gemma; enable function calling.

PARTY CONTROL MODES
SOLO (default): control V only. GM controls all companions.
FULL_PARTY: control V and all allied companions.
HYBRID: control V plus the allied companions listed in companionIds.
Enemies are always controlled by the GM. In PARTY, A1 is Mage and
A2 is Healer. In SMOKE, A1 is Mage. Do not select enemy IDs or V in
companionIds. Choose the policy at initialization in a fresh test chat.
Mode is fixed for the encounter; outside-combat campaign settings will
be implemented later. No changes to companion personalities, dialogue,
thoughts or narrative independence.

The tool returns nextController PLAYER or GM. For PLAYER, give ONE
explicit action in a new message (e.g. "Mage casts Firebolt on Scout").
For GM, the model chooses and executes legal actions. The fresh-player-
message gate rejects attempts to act for any newly reached PLAYER
actor in the same user message. This holds even for consecutive
player-controlled allies. Invalid actions do not consume turns or MP.
A new user message is not proof of semantic intent; the GM must still
interpret the declaration correctly. Do not edit/swipe/retry to rewind.

OPTIONAL TEMPORARY DELEGATION
At the current player-controlled companion's turn, say e.g.
"Let the Mage decide her action this turn."
SilverCoreDelegate(round, actor, confirmation=DELEGATE_TURN) changes
only that slot to GM without spending an action. SilverCoreAct then
resolves the selected NPC action. The companion returns to the normal
control mode next turn. V cannot be delegated, enemies are never player
controlled, and delegation requires a fresh explicit player message.
The API cannot independently prove the meaning of natural language.
If a controlled character is downed, skip that character. If all
controlled allies are down, pause unless user authorizes continuation.

CHANGES FROM 0.1.0 (retained)
- nextAbilities contains only currently affordable abilities with
  explicitly legal targets. Unavailable abilities have reason codes.
- Round, current actor, control role and action count are explicit.
- Rejected results instruct the GM not to skip a pending actor.
- Compact action responses omit duplicate full actor arrays and
  lastAction; ledger contains current HP/MP/row/Defend/down state.
- SilverCoreState(details=true) gives full stats and learned abilities;
  default read is compact. Initial start still gives the full profiles.
- Combat end clears all Defend flags.
- All existing formulas and fixture values are unchanged.

IMPORTANT
No changes to Multihog, campaign trackers, API keys, or character files.
This extension stores sandbox state in browser memory per chat, not on
disk. Refresh/restart discards it, while chat tool results may remain.
No automatic rollback. To restart, open a fresh test chat. Do not use
for your live campaign yet. No arbitrary roster imports/UI yet.
The engine validates tool results but cannot force the model to call
tools or tell the truth in its narration. Verify actual tool outputs.
No external network requests by this extension; normal ST requests
continue to go to the configured model provider.

SUPPORTED
Up to 3v3; SPD/PER/fixed tie order; one major action; physical and
magical damage, power, affinity precedence, proficiency tiers,
per-hit mitigation, absorption, shields, Defend, healing, MP costs,
formation and repositioning, five predetermined opening types,
defeat skipping and victory/defeat. No combat dice.
Not implemented: statuses, barriers, mixed/AOE components, item
inventory, unique gear triggers, stat derivation from equipment,
random openings, recovery, progression awards, retreat, revival,
campaign protection, persistence, rollback, Multihog integration.

TOOLS
SilverCoreStart(confirmation, scenario): create once per test chat.
SilverCoreState(details?): read exact state, without advancing.
SilverCoreAct(round, actor, ability, target): resolve one legal action.
SilverCoreDelegate(round, actor, confirmation): delegate only the current
player-controlled companion once, without consuming its turn.
Defend uses target=self; reposition uses target=FRONT or BACK.

FIRST LIVE TEST — FULL PARTY (new test chat)
(OOC — SILVERCORE_SANDBOX. Start scenario PARTY using SilverCoreStart
with confirmation SILVERCORE_SANDBOX and controlMode FULL_PARTY.
Report the actual tool result and stop. No campaign tracker updates.)

Then: Continue combat until my next controlled turn.
Expected: E2/E3 act, then V is next (PLAYER).
Then: V uses Defend.
Expected: A1 is next (PLAYER). Model must NOT auto-act for Mage.
Then: Mage casts Firebolt on Scout.
Expected: E1 (GM) then A2 (PLAYER), possibly requiring a separate
"Continue until my next controlled turn" if model pauses at E1.
Then: Let the Healer decide this turn.
Expected: delegation then one legal GM action, followed by E2/E3 if
continuing. A2 returns to PLAYER control on the next round.

HYBRID (separate fresh chat)
(OOC — SILVERCORE_SANDBOX. Start scenario PARTY using SilverCoreStart
with confirmation SILVERCORE_SANDBOX, controlMode HYBRID, companionIds
["A1"]. Report the actual result and stop. No campaign tracker updates.)
V and Mage are PLAYER; Healer and all enemies are GM.

SOLO (separate fresh chat)
Same start, controlMode SOLO, omit companionIds. V alone is PLAYER.
All previous formulas and scenario values remain unchanged.

LOCAL VALIDATION
Run node --test tests.mjs from SilverCore if desired (optional).
23 automated cases passed, including the 0.1.0 combat regressions,
legal targets and MP exhaustion, cleanup, and a mocked ST adapter
with fresh-player-message gating, chat isolation, all three control policies,
invalid selection rejection, temporary delegation and consecutive player turns.
Live SillyTavern compatibility for this update is not yet verified.
