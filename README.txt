SILVERCORE 0.2.0 — JRPG SANDBOX
==============================

UPDATE VIA GITHUB (existing GitHub-installed extension)
1. Download this ZIP, extract it, and upload all six files inside
   its SilverCore folder to the ROOT of your Silvercore repository.
   Replace same-name files on main; leave GitHub README.md alone.
   Do not upload the ZIP or an enclosing SilverCore folder.
2. Commit changes (e.g. "SilverCore v0.2.0").
3. SillyTavern: Extensions > Manage Extensions > SilverCore (Sandbox)
   > update/download icon. Reload after completion.
4. Verify version 0.2.0. Open a NEW disposable test chat with function
   calling enabled. Do not resume a prior in-memory sandbox encounter.
For a manual installation, close SillyTavern; move old folder outside
extensions; extract new SilverCore folder there, start and reload.
Never keep two versions active with the same tool names.

NEW: REPORT MODES
COMPACT (default): concise committed outcome, current authoritative
ledger, next actor/controller, only currently legal abilities/targets,
and status/round-end events. Start provides one-time tactical stats.
DETAILED: full per-hit calculation and current queue; read returns
the last action trace. DEBUG: full actor stats, effective stats,
effects, ability definitions and detailed trace. Available per-tool
override: SilverCoreState(report="DEBUG"), SilverCoreAct(...,
report="DETAILED"). SilverCoreState(details=true) remains an alias
for DEBUG. A session's default is set by SilverCoreStart(report=...).
Reads are free in mechanical terms; they still cost API tokens.
No extra tools needed for status application, expiry or skipped turns.
Tool calls are still sequential; the GM independently chooses NPC moves.

BENCHMARK (local mock SillyTavern adapter)
Same PARTY encounter, full party control, 11 committed actions, one
start, one delegation, one state read: identical final HP/MP and
action count. Serialized tool responses (UTF-8 bytes):
  v0.1.2: 27,617; v0.2.0: 14,018 (49.2% smaller).
  Action replies only: 19,630 -> 10,115 (48.5% smaller).
  All registered tool name/description/schema bytes: 3,495 -> 2,625.
This measures response payload size, NOT model tokens, API usage,
cost or full chat context. The new status scenario adds genuine
effects/menu information. Live request sizes depend on provider,
history, model and selected reporting mode.

STATUS KEYWORDS
POISON/BURN/BLEED/REGEN: snapshot ATK/MATK/WIS x declared coefficient
or flat potency (optional explicit cap). Tick once at round end,
including application round; decrement activation count. HP loss
bypasses armor, guard, Defend and barrier. Healing capped; no revival.
PROTECT/SHELL: incoming physical/magical x0.75.
BLIND: outgoing physical x0.75.
SLOW/HASTE: SPD x0.75/x1.25, sorted next round, never mid-round.
WEAKEN/ARMOR_BREAK: ATK/DEF x0.75.
MIGHT/EMPOWER: ATK/MATK x1.25.
Effective stats floored, base unchanged. Round-duration effects last
through end of first full subsequent round per duration unit.
STUN/FREEZE/SLEEP: automatically skip next eligible turns, with
remaining turn count; FREEZE can also end on explicitly configured
thawing hit with actual HP loss, SLEEP ends on actual HP damage.
SILENCE: spell abilities excluded from legal menu, techniques remain.
WARD: blocks its explicitly named status; does not cleanse prior
effects. Different named wards may coexist.
BARRIER: snapshotted fixed pool, consumed after Defend and guard per
hit, expires at specified duration or depletion.
Same status refresh retains stronger potency and longer duration;
does not sum. Distinct status types coexist. Normal, resistant,
immune susceptibility: resistant periodic potency halved (floor);
resistant stat penalties are x0.875. Immune/warded effects blocked.
Resistant turn-denial with undefined encounter conversion is rejected
before spending MP/turn; no invented STAGGER. Custom STAGGER definitions
are deferred. Effect triggers ON_USE or ON_DAMAGE explicitly defined;
ON_DAMAGE requires actual positive HP loss and a surviving target.
Explicit thaw is not a generic FIRE property.
At round end resolve POISON, BURN, BLEED, REGEN in that order per
fixed roster; skip effects after HP 0; check outcome after all ticks.
If both sides are down, DEFEAT. Immediate final defeat ends combat
before any pending round-end ticks. Clear combat-only effects at end.
Only combat statuses exist in this isolated sandbox; persistent
out-of-combat conditions will require campaign persistence.

SCENARIOS
SMOKE and PARTY unchanged. STATUS is a separate 3v3 test using the
PARTY stats with additional predefined abilities:
 V Shield Bash (4 MP, BLUNT 0.8, STUN 1 on HP damage), Rally (3 MP,
 MIGHT 2 self).
 A1 Ember (3 MP, FIRE 0.6, BURN MATK x0.3 for 2 on HP damage),
 Seal Magic (4 MP, SILENCE 1), Chill (3 MP, SLOW 2).
 A2 Renew (4 MP, REGEN WIS x0.25 for 3), Barrier (4 MP, MATK x1
 pool, duration 2), Poison Ward (3 MP, WARD POISON 2), Protect and
 Shell (3 MP each, duration 2).
 E1 Sentinel: immune to STUN, resistant to BURN.
 E2 Scout: Venom Bite (0 MP, PIERCE 1, POISON ATK x0.2 for 2 on HP damage).
 E3 Hexcaster: Sleep Hex (4 MP, SLEEP 1).
All fixture skills/MP/stats are test-only, not campaign grants.

PARTY CONTROL MODES
SOLO (default): V only. FULL_PARTY: all allies. HYBRID: V plus
companionIds selected at start. Enemies always GM. Control never
grants companion dialogue/personality/thought control.
PLAYER requires a fresh explicit user message per controlled action.
The boundary gate rejects same-message actions on newly reached
PLAYER turns. It is not semantic proof of user intent.
Explicit SilverCoreDelegate(round,actor,confirmation="DELEGATE_TURN")
temporarily lets GM resolve CURRENT PLAYER companion; no slot cost.
Cannot delegate V/enemies. Control restores automatically. If all
controlled allies are down, GM should pause unless user authorizes
continuation. No automatic arbitrary actions for a player.
Rejection does not consume turns, HP or MP; follow latest tool state.

FIRST LIVE TEST
New disposable chat:
(OOC — SILVERCORE_SANDBOX. Start scenario STATUS using
SilverCoreStart with confirmation SILVERCORE_SANDBOX,
controlMode FULL_PARTY and report COMPACT. Report actual result
and stop. Do not update campaign trackers.)
For a reproducible status probe explicitly request:
E2 uses venom_bite on V, then E3 uses shadow_bolt on V in Round 1;
stop at V. Then say "I use Shield Bash on the Scout."
The Mage must wait. "Mage casts Firebolt on Scout. Continue until
my next controlled turn." Sentinel may choose an action.
"Healer casts Renew on V. Continue until my next controlled turn."
If Sentinel attacked V and Hexcaster used Shadow Bolt, before the
Round 2 Hexcaster action V is 48 HP, Scout 10 HP, POISON has one
activation left, REGEN two. Scout automatically skips Round 2
because STUN was applied after its Round 1 turn. No extra tool call
for Scout's skip. Verify actual events and cursor, not AI prose.
To verify exact traces: call SilverCoreState(report="DEBUG"), stop.

IMPORTANT
No changes to Multihog, campaign trackers, API keys, character files,
or existing campaign data. Only fixed sandbox fixtures (3v3 max).
State is volatile browser memory per chat, not synced across devices.
Refresh/restart discards it while chat logs may remain. No rollback;
use a NEW chat after refresh. No real encounter import, loot,
equipment triggers, class/progression, recovery, revival, AOE,
mixed components, persistent saves or campaign protection yet.
No external network requests by this extension. Tool enforcement
cannot guarantee AI calls or truthful narration. Verify actual results.
39 automated tests pass using Node, including existing regressions,
status mechanics, reporting modes and mocked ST tool registration.
Live SillyTavern 1.19.1 compatibility of 0.2.0 not yet verified.
