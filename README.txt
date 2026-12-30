SILVERCORE 0.3.1 — JRPG SANDBOX
==============================

UPDATE VIA GITHUB (existing GitHub-installed extension)
1. Download this ZIP, extract it, and upload all twelve files inside
   its SilverCore folder to the ROOT of your Silvercore repository.
   Replace same-name files on main; leave GitHub README.md alone.
   Do not upload the ZIP or an enclosing SilverCore folder.
2. Commit changes (e.g. "SilverCore v0.3.1").
3. SillyTavern: Extensions > Manage Extensions > SilverCore (Sandbox)
   > update/download icon. Reload after completion.
4. Verify version 0.3.1. Open a NEW disposable test chat with function
   calling enabled. Do not resume a prior in-memory sandbox encounter.
For a manual installation, close SillyTavern; move old folder outside
extensions; extract new SilverCore folder there, start and reload.
Never keep two versions active with the same tool names.

NEW IN 0.3.1: COMBAT SAVES, CHECKPOINTS AND HELP
SilverCore is a standalone JRPG sandbox. Saves are scoped to the
current SillyTavern chat. Every committed move, delegation and
checkpoint updates a deterministic journal, with an immediate
browser backup and a SillyTavern chat-metadata save request.
Reload the same chat and SilverCore reconstructs the battle,
including the current actor, status durations and combat log.
On local recovery, use Save again before changing devices.
Use only one open combat tab/device at a time; a conflicting
save branch is refused rather than silently merged. A server save
request is not proof of durable storage; test by reopening the
chat. Browser storage may be lost if site data is cleared.
Version 0.2.x in-memory fights cannot be migrated automatically.

The Combat saves section contains an automatic Encounter start
checkpoint plus up to 11 manual checkpoints. Create checkpoint
at any idle decision point. Restore requires confirmation and
discards later combat actions and checkpoints, but NOT chat
messages. The panel-only input preference stays as currently set.
After restoring, the ledger is authoritative. Prepare GM handoff
or read State to synchronize before allowing GM actions. Do not
replay already committed actions. Journal limit: 1000 entries.

Hover an ability/status/affinity note for explanations, or tap
the adjacent information button or status chip (mobile friendly).
Actor information includes stats, effective stats and affinities.
Explanations are local; no model call is made for help or panel
actions. Existing combat mechanics and fixed scenarios unchanged.

NEW IN 0.2.3: GENERATION-LOCK RECOVERY
When a generation-end event is missing, the panel now reconciles the
lock with SillyTavern’s live generation API (if exposed) or its
visible Send/Stop controls. Stable idle evidence for at least 1.5
seconds releases a stale lock; time alone cannot release it. Actual
turn, controller, action, target and duplicate validation are unchanged.

MOVABLE, RESIZABLE PANEL
Drag the title/header to position the open panel. Drag either bottom
corner grip to resize width and height (mouse, touch or pen). The
header and handles stay available while the contents scroll. Reset
restores original responsive size and position. The compact launcher
always stays at its original dock. The layout preference is saved
locally in this browser, independent of chat and battle state; it is
clamped into the viewport when the window changes size. A temporary
smaller viewport does not overwrite your preferred layout. Keyboard:
focus the title or a corner grip, then use arrow keys (Shift = larger
steps). No combat changes or API requests are made by these controls.

MOBILE COMBAT PANEL
After starting an encounter, the panel opens automatically in that
chat. Minimize to return to the chat, tap its launcher to reopen.
See HP/MP meters, formation, statuses, turn order, controller,
current eligible abilities and targets, affinity notes, and log.
For a PLAYER turn: select an ability, target, then Execute. Single
targets are selected automatically but still require Execute.
This commits locally without any model/API request. A companion
can instead be delegated for its current turn using the panel.
For a GM turn: Prepare GM handoff writes a draft to the empty chat
input and minimizes the panel. Review and press Send yourself.
It includes the latest locally committed actions, round, actor,
ledger and legal choices. No model is called automatically.
Wait until generation finishes before using the panel again.
The log contains committed chat and panel actions, status events,
and delegation. The latest 30 entries are displayed; 150 retained.
If the panel detects unsupported generation events, use chat tools.

Optional Panel-only player actions: when checked, the model cannot
resolve or delegate PLAYER turns via tools, even from a fresh chat
message. Off by default to preserve normal text control. If using
chat rather than the prepared handoff after a panel action, first
ask SilverCoreState once: it reports the local commits and current
state to reconcile narration. Never replay already committed actions.
Drafts already in chat input are preserved. Rejected actions and
stale panel clicks do not consume turns. This is not a persistent
save system and does not change enemy AI or automatically run turns.

First mobile check: run the start prompt below in a fresh sandbox
chat. Use Prepare GM handoff, send it, wait for the next PLAYER.
Select Shield Bash and Scout, then Execute. A1 should become the
next actor without a new API request. Execute Mage Firebolt on Scout,
then use the GM handoff to continue. Confirm GM stops at A2.
If a provider stops mid-response, read State rather than repeating
an already committed action. Do not retry blindly.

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
Chat-controlled PLAYER actions require a fresh explicit user message
per controlled action; direct panel actions require a manual click.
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
and stop.)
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
No changes to other extensions, character files or API keys.
Only fixed sandbox fixtures (3v3 max). No real encounter import,
loot, equipment triggers, class/progression, recovery, revival,
AOE or mixed components yet.
Local combat and tooltips do not make AI requests; server saves
use SillyTavern itself. Tool enforcement cannot guarantee AI
calls or truthful narration. Verify actual results.
47 automated Node tests pass:
  node --test tests.mjs panel-tests.mjs persistence-tests.mjs
Including mock host/DOM checkpoint restoration and reload
using server metadata. Live SillyTavern server durability,
cross-device recovery and visual tooltip behavior still need
testing on the actual installation.
