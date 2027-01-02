ALPHA.3: See INSTALL_ALPHA3.txt in the archive root for upgrade instructions and changes.
The remaining text documents the previous alpha.2 feature set.

SILVERCORE 0.7.0-alpha.2 — UNIFIED CHARACTERS & FIELDING
=====================================================
Standalone, campaign-agnostic. No campaign writes or automatic combat
synchronization. Back up your prior extension folder, exported libraries,
roster JSON and chat JSONL; replace the SilverCore folder and refresh.

STUDIO > CHARACTERS
* Party and Roster are now a single tab. The Fielded party section contains
  actual encounter draft snapshots. Field or withdraw saved characters
  directly below; choose primary, row, formation and control. Clear fielded
  party removes all draft allies only. A draft can be temporarily empty,
  but Validate / Start require a legal encounter. HYBRID needs at least one
  controlled non-primary companion.
* Create character groups with any label (e.g. Main Story or Sandbox).
  Search by name, ID, class or group, or use the group filter. Same-named
  characters may belong to different groups and have separate stable IDs.
* Manage > Lock protects a saved character against edits, deletion and
  replacement by an imported backup. Manage > Unlock explicitly removes
  protection. Locks and groups persist in the existing registry key.
  Old alpha.1 entries load as unlocked and ungrouped without losing data;
  the new fields are stored on the next explicit save.
* Manage > Duplicate opens an independent, unlocked copy in the character
  editor; change name/group and Save. Source skills, stats, progression
  and resource values are copied. Source record is unchanged.
* Fielding deep-copies a character's saved stats, HP/MP and abilities.
  Locked characters may be fielded, but combat and temporary snapshot
  changes do not modify saved records. Fielded copies do not automatically
  refresh when the registry changes: withdraw and re-field, or Load lineup.
* Save lineup saves references to all currently fielded registered character
  IDs, plus control/formation. Temporary allies cannot be included until
  registered; encounter-only changes to registered snapshots are not saved.
  Existing saved parties remain available under Saved lineups, including
  reserves. Loading replaces draft allies; enemies remain.
* Register current draft party imports new character copies from the draft
  (optional group) with level 1 / EXP 0 and immediately fields the new
  registered copies. This intentionally creates NEW records, not an update
  to existing registered characters.
* Legacy profiles & previous encounter retains saved old party profiles,
  original starting-party and current-condition carry-over controls.
* Advanced encounter-only overrides retains temporary guest actors and
  per-encounter edits to a snapshot. It is collapsed by default and never
  updates saved characters or bypasses persistent locks.
* Registry backup / import continues to export and validate the roster.
  Import cannot replace or remove a currently locked record unless it is
  first explicitly unlocked. Storage remains browser-local.

All encounters are still sandbox encounters. Post-combat synchronization,
automatic leveling and inventory are not implemented yet. Registry locks
are application-level safeguards, not security against manually editing
browser storage. Existing combat mechanics and journals are unchanged.

SILVERCORE 0.7.0-alpha.1 — PERSISTENT CHARACTER REGISTRY
======================================================
Standalone, campaign-agnostic character infrastructure. This is still an
alpha; the combat engine remains a sandbox. No Multihog, Adventure!,
Adolion, lorebook or other campaign data is accessed or automatically changed.

Install: back up the old extension folder, exported libraries and chat JSONL,
then replace the SilverCore folder (keep only one enabled) and refresh.
Existing combat journals, saved encounter setups, party profiles and ability
libraries retain their formats and storage keys. They are NOT automatically
migrated into the roster.

GETTING STARTED
* Open SilverCore > New encounter > Roster.
* New character: edit name, optional class, manual level/EXP, HP/MP, all
  base combat stats, default row, affinities and susceptibilities. Add,
  edit or remove character-specific abilities using the graphical designer
  or copy built-in/custom library templates. Save character explicitly.
  New records have editable starter values; never treat them as canon.
* Register current draft party: load/edit any existing encounter or party
  profile in the normal Studio first, then register its allies under a
  name in Roster. Every ally becomes a NEW character with a stable generated
  C_ ID, copied stats and skills, manual level 1/EXP 0. Primary and hybrid
  control settings are mapped to the new IDs; no old profiles are changed.
* New persistent party: select 1–6 active characters, optional reserves,
  primary, formation and control mode. In HYBRID, select controlled companions.
  Saved parties reference character IDs; they use latest saved stats on load.
* Load a saved party into the current draft. It replaces only allies and
  party control/formation, not opponents. Review and Start encounter separately
  in Party/Encounter. Loading deep-copies stats/skills/current HP/MP and
  never shares mutable data with the registry. Reserves stay out of combat.
  Invalid or all-downed parties cannot start a battle; downed characters may
  still be stored. Changed formation or ID collisions are validated.
* Existing character records may be edited without changing old snapshots.
  Delete party retains its characters; referenced characters cannot be
  deleted until removed from all saved parties.
* Registry backup / import: Export roster JSON, copy it somewhere safe.
  Restore roster JSON validates the entire document, then asks confirmation
  before replacing the local roster. Explicit writes check the registry
  revision; stale editor sessions must reload before saving.
* Registry is stored on the current browser/origin under a separate key,
  with up to 100 characters / 50 parties / 2 MB. Cross-device use requires
  manual export/import. No server synchronization or multi-browser locking.

NOT IN ALPHA.1
No automatic combat result application, EXP earning, stat growth, equipment,
inventory, recovery, currencies or campaign integration. Combat results do
not modify the roster, even on victory. Future alpha releases will provide
reviewed post-combat application and configurable progression. Character
record revisions and stable IDs establish the foundation, but encounter
snapshots do not yet retain a source revision link for result application.

SILVERCORE 0.6.3 — COMPACT ABILITY LIBRARY
=========================================
Studio > Abilities: library name, saved library selector and library-wide
actions are grouped above a searchable custom ability list. Rows show
name, kind, MP cost and short Edit / Save / Delete buttons. Search matches
name or ID without changing the draft. Advanced JSON remains collapsed.
Existing load, merge, save, delete confirmations and actor-copy semantics
are unchanged. No combat or persistence changes beyond the version label.
Install as before: back up the old folder and exports, replace the
SilverCore folder, keep only one version enabled, then refresh.

SILVERCORE 0.6.2 — CONTEXT OPTIMIZATION / SCALING
================================================
Standalone, campaign-agnostic JRPG sandbox. Back up the old extension folder,
chat JSONL and local library exports; replace the SilverCore folder, keep
only one version enabled, then refresh. Verify 0.6.2 via SilverCoreState
DEBUG. Combat formulas, saved encounter configurations, checkpoints,
ability libraries and storage keys remain unchanged.

GM CONTEXT / REVISION
* Compressed handoff, dialogue, narration and proposal instructions.
  Declared affinities and status susceptibilities are separate; unlisted
  affinities remain neutral. Read State still provides the full legal menu;
  DEBUG retains all actor stats, abilities and traces.
* Successful COMPACT action results omit the next menu when the next actor
  is PLAYER (the panel already supplies it). No changes to the journal,
  actual calculations or engine legality. GM turns always report the
  current action index, including single-slot actors.
* Narration prompts omit redundant affinity tables, distinguish failed
  status rolls from actual applications, require committed outcomes and
  current statuses only. Dialogue may use DEBUG when recommending unknown
  ally abilities. These instructions cannot guarantee model compliance.
* Reject & revise recovers the actual sent player request, including text
  entered after Prepare proposal. It still rejects without advancing combat.
* No history mutation, automatic chat deletion, model-side token estimation
  or third-party extension changes. Old context remains in existing chats.
  No provider latency/availability guarantees.

ENEMY SCALING
New encounter > Encounter > Generate encounter > Enemy scaling:
ADAPTIVE (default): unchanged party-stat/readiness budget from alpha.6.
LEVEL: party-independent level-1 role/species profiles; absolute local
  enemy level drives linear growth: base * (1 + (level-1)*growth/100).
  Defaults HP +8%, ATK/DEF +5%, MP +3% per level. Speed uses one quarter
  stat growth and is not affected by base stat scale. HP/MP/ATK/MATK/
  DEF/MDEF/guard base scale defaults to 100%; editable (1–1000%).
FIXED: same numeric base profiles and rank irrespective of party stats,
  readiness, level and seed for a given template/role/rank. Level still
  gates availability of generated abilities. Difficulty can change rank;
  auto counts and action slots still use party size. For an exact individual
  enemy use named bestiary overrides (final precedence) or reuse a saved
  encounter setup. The template profiles are new generic defaults, not
  imported campaign progression. Preview and edit everything.
The existing generation seed and combat seed remain separate. Level/fixed
  modes do not automatically rebalance to the party; threat probes remain
  bounded estimates. Saved encounter setups contain explicit stats, so no
  regeneration is required to restore them.
GM Generate tool supports optional scaling and curve properties.

VERIFICATION
* 113 automated tests pass, including revision text entered after Prepare,
  fixed/level stat invariance, growth, overrides and compact metadata.
* The previous forest battle (26 entries) and mountain battle (27 entries)
  replayed identically; all results and final states except version matched.
* Offline reconstruction of the mountain export indicates smaller prompt
  and tool payloads. Real NanoGPT token use and latency remain to be tested.

EARLIER RELEASE NOTES (0.6.1)
==============================
SILVERCORE 0.6.1 — MAINTENANCE RELEASE
===================================
Standalone, campaign-agnostic JRPG sandbox. Adventure!, Adolion, or any
other campaign are optional narrative contexts; no campaign tracker is
required to start, use or review an encounter.

UPDATE: back up the old extension and chat JSONL; replace the SilverCore
folder, then refresh. Keep only one version enabled. Verify 0.6.1 via
SilverCoreState DEBUG. The save schema, combat rules, journal and local
library/profile/setup storage remain compatible with alpha.6.

CHANGES
* Studio and GM proposal editing now scroll only the form content. The
  Cancel/Apply and Validate/Start bars are outside the scrolling content.
* New encounter > Party > Carry current party HP/MP copies the original
  ally loadouts with the live HP/MP snapshot at Studio open. No healing,
  resurrection, XP, inventory, statuses, cooldowns or current row changes
  are carried. The original starting-party and full-setup buttons retain
  their distinct behavior. Review and save the draft before starting.
* Combat seed controls: Fresh combat seed selects a new seed once;
  Use fixed default seed restores the deterministic old default. Generated
  enemy drafts receive a fresh combat seed by default (uncheck to preserve
  your selected seed). Generation seed and combat seed are independent.
  Reopening a saved setup or restoring a checkpoint preserves its seed.
  Difficulty probes are estimates, not guaranteed combat results.
* GM requests and state reads explicitly identify the exact combat roster
  and affinities, with unlisted affinities neutral. Proposals request a
  state read first, mechanical limits must not be silently capped, and
  incorrect action cursors return more specific recovery instructions.
  Models may still disregard prompts; engine validation and human review
  remain authoritative. External model/provider freezes are not fixed.
* Reject & revise discards the uncommitted proposal and copies the original
  player request into chat with a revision prompt. Edit it, click Prepare
  proposal and Send manually. No action or MP is consumed.
* Verification: all 109 automated tests passed; the exported 26-action
  forest journal from alpha.6 replayed identically with the same final
  outcome, rolls, math and ledger. No combat formula changed.

EARLIER RELEASE NOTES (alpha.6)
=============================
SILVERCORE 0.6.0-alpha.6 — PROPOSAL PRECISION / REUSABLE SETUPS
============================================================
SANDBOX ONLY. Back up your SilverCore extension folder, chat JSONL saves
and important local library JSON. Replace the extension with this zip's
SilverCore folder, keep only one version enabled, then refresh SillyTavern.
Verify 0.6.0-alpha.6 via SilverCoreState DEBUG. The save schema, original
engine rules, actor ability schema and browser storage keys are preserved.
Keep the same browser and SillyTavern origin to retain local libraries
and profiles. Saved encounters contain starting config, not campaign state.

GM REVIEW
* Natural-language requests work as before. Structured DraftAbility now uses
  integer powerPercent (50 = 0.5x, 80 = 0.8x, 100 = 1x, 0 for status).
  coefficientPercent and factorPercent likewise represent percentages.
  The adapter converts these to canonical decimal definitions, so the
  graphical designer, saved abilities, journal and legacy Propose JSON
  retain their previous decimal schema. Do not mix the two schemas.
* Review the actual mechanics, not the GM prose. Click Edit proposed ability
  to open the existing graphical designer; adjust power, cost, effects,
  targeting, etc. For temporary moves, enter an exact target token if changed.
  Apply ability to draft validates the proposal and returns to human review.
  No MP or action is spent by editing. Approve & execute explicitly commits.
  Reusable drafts can be saved but cannot consume a turn.
* Edit proposal JSON (advanced) supports outcomes, conditions and target
  tokens. Type and actor/round/action cursor cannot change. Illegal target,
  unaffordable cost, failed requirements or invalid mechanics are rejected;
  prior review remains intact. Stale edit/approval buttons cannot commit.
  A refresh, checkpoint restore or save revision change invalidates pending
  review. Edits are memory-only until explicit save or approval.
* Invalid GM proposals now display the validation message and correction
  count in the GM tab. Two invalid attempts exhaust the request; open a
  fresh Prepare proposal and send it manually. The model may still call
  repeatedly, but extra calls cannot draft or advance combat.
* DRAIN_MP: target recipient (or omit), actual surviving-target MP drained
  transfers to caster up to max MP. ON_DAMAGE requires actual positive HP
  damage against a surviving target. No drain from a defeated target.

LIBRARIES / SETUPS
* GM review defaults to your last selected library when one is known.
  Choose a saved library or enter a name; Save ability to library preserves
  other entries, rejects a differing duplicate ID, and remembers the name.
  Studio permits explicitly confirmed replacement of individual templates.
* Abilities > Merge saved library into draft safely combines saved and
  unsaved definitions, rejecting conflicting IDs. Load replaces draft only
  after confirmation. Save current library merges into persistent storage.
  Actor copies remain independent, including character proficiency.
* New encounter > Encounter > Reusable encounter setups lets you save,
  load and delete named entire starting setups (both rosters, skills,
  stats, starting HP/MP, seed, formation, opening and control). Copy current
  encounter setup retrieves the original starting setup even mid-battle.
  Load and copy replace the Studio draft, never the active encounter.
  Then validate and start intentionally, or cancel to return to combat.
  Party profiles remain available to reuse only the allies. Both libraries
  are browser-local; portable encounter JSON is also available (control
  settings must be selected manually for the existing raw JSON import).
  Setup library limit: 30 setups / 1 MB.

LIVE SMOKE TESTS
1. SMOKE, FULL_PARTY, V's turn: ask for Shield Feint dealing 0.5x ATK,
   2 MP and 50% chance of Slow on HP damage. Prepare proposal, Send.
   Confirm factor 0.5. Try editing power to 0.6 then 0.5, validate.
   No turn or MP changes until approval. Fixed fixture gives 5 HP damage,
   V MP 12 -> 10, and seeded roll 63.88 (miss). Restore start, retest.
2. Ask for Arcane Reversal as a reusable library draft: 0.8x MATK, 3 MP,
   2 full-round cooldown, drain 5 MP from a surviving wounded target.
   Verify the review, edit if needed, save. In STATUS, add to Mage,
   choose Hexcaster while it has >14 HP and >=5 MP, with Mage missing MP.
   Expected neutral hit at MATK 30/MDEF 10: 14 HP damage, target -5 MP,
   caster net +2 MP unless capped. Actual damage may depend on effects.
3. Save a full encounter setup with custom abilities, cancel, reopen,
   load it, check both sides and control mode. Confirm live save unchanged
   until you explicitly start a new encounter.
4. Trigger an invalid proposal (e.g. powerPercent 400 for temporary skill).
   Verify clear failure and no battle changes. Retry with legal mechanics.

VALIDATION
107 automated tests pass (node --test *.mjs), including mock DOM/host
proposal editing and setup reuse, strict percentage inputs, seeded replay,
positive MP drain, missing/illegal/stale proposals and conflict safety.
The user's real alpha.5 journal was replayed independently: all 17 committed
actions, exact hit/effect traces and final ledger matched alpha.5.
No new battle math or save migration. Real SillyTavern/model cooperation,
layout and browser-local persistence across actual restart need live testing.
GM can still misunderstand natural language; always review. No boss scripting
or campaign integration in this release.

Earlier release documentation follows; newer instructions take precedence.
============================================================
SILVERCORE 0.6.0-alpha.5 — GM RELIABILITY / PARTY PROFILES
=========================================================
Sandbox-only. Install as usual: back up existing extension and chat saves,
replace files in the SilverCore extension with this package, refresh
SillyTavern, verify version via SilverCoreState DEBUG. Keep one version.

GM PROPOSALS
* Prepare proposal now directs the GM to SilverCoreDraftAbility or
  SilverCoreDraftOutcome. Structured enums and effect fields are exposed;
  actor, round and action index come from the validated current request.
  The original canonical proposal validator and human approval still apply.
  The legacy JSON tool remains for advanced use.
* Two invalid mechanical attempts per prepared request are allowed; after
  that the engine rejects further proposals until a fresh request. Sync
  requests do not count as validation failures. The model may still call
  repeatedly, but receives STOP instructions; no combat state changes.
* Outcome requirements are displayed as readable text. Speaker identity
  is still narrative; the active ally spends the turn.
* Try Shield Feint and Arcane Reversal through ordinary natural language.
  Review the proposal, including its effects, before approval or saving.
  Do not assume the model preserved all requested mechanics.

STUDIO / PARTY PROFILES
* New encounter > Party > Party profiles. Save a named profile with the
  draft's starting HP/MP, stats, abilities, rows, formation and control.
  Load a profile into a new draft; enemies remain unchanged. Review it
  before Start encounter. Profile loading is NOT a campaign update.
* Use current encounter starting party copies the original starting
  loadout (not current injured HP/MP) from an active encounter into the
  draft. Save the profile, then cancel to return to the existing battle.
  Profiles are local to the same browser/origin, with explicit replacement
  and deletion. Encounter JSON remains portable backup/export.

ABILITY LIBRARY
* Choose saved library lists local names. The last selected/saved library
  is automatically loaded for subsequent Studio drafts.
* Save current library now merges and rejects conflicting ability IDs.
  Save <ability> explicitly saves/replaces that one template; other saved
  abilities are preserved. Delete <ability> confirms removal from draft
  and named library. Actor copies remain independent.
* Older libraries are compatible; choose the old name once to activate
  automatic loading. Back up the JSON before updating.

VALIDATION
101 automated tests passed, including mocked structured proposal,
retry limit, library preservation, starting-party profiles and seeded
Shield Feint regression (5 damage, 63.88 roll). Live Gemma/SillyTavern
cooperation and visual layout require testing. No new combat math,
campaign integration, scripted phases, or automatic persistent party
progression. Advanced compound condition trees remain available through
the graphical designer or legacy JSON, not the simplified tool schema.

Earlier release documentation follows; newer instructions take precedence.
=========================================================
SILVERCORE 0.6.0-alpha.4 — GM INTEGRATION FOUNDATION
===================================================
Sandbox only. Back up extension and chat saves. Replace the extension
directory with this package's SilverCore folder; refresh SillyTavern,
verify 0.6.0-alpha.4 via SilverCoreState DEBUG. Keep only one version.
Existing alpha.3 and older compatible journals replay unchanged.
Do not downgrade a save containing PROPOSAL journal entries.

NEW GM TAB
----------
Battle, Log, Saves and Studio remain. The GM tab offers three modes:
* Prepare dialogue: type what you want to say in the chat input before
  preparing or add it beneath Player request afterward. Send manually.
  No action, delegation, or proposal tool is permitted in dialogue mode.
* Prepare proposal: type or add your intent beneath Player request,
  then Send manually. GM reads State if sync is required, then calls
  SilverCorePropose with a structured draft. On valid response the panel
  opens GM review. No turn is spent until Approve & execute, followed
  by confirmation. Reject proposal discards it. You can optionally
  save the definition to a named local ability library before approval.
* Prepare narration: requests narration of already committed local
  actions without advancing combat (optional immediate narration).
  GM handoff remains the default batch path. At encounter end,
  Prepare final narration includes the authoritative ending ledger.

Tagged requests are non-advancing; use the GM tab rather than simply
typing untagged dialogue if you want enforced free dialogue. The
existing ordinary untagged chat and panel handoff workflow is unchanged.
Review uses the current save revision/turn and is disabled during model
generation. Unapproved proposals are memory-only: refreshing, restoring
a checkpoint, changing combat, or changing the save revision invalidates
them. Library saves are deliberately separate from combat checkpoints.
Use one device at a time; no campaign tracker is written by SilverCore.

PROPOSAL TYPES
--------------
IMPROVISE: a single-use validated temporary ability, with exact current
actor, round, actionIndex, and target token. It uses existing damage,
healing, statuses, target groups, resource effects and conditions.
It cannot directly set HP, spawn combatants, add a new status type, run
scripts, or replace a permanent ability. It spends a turn and MP,
respects targeting, Silence and status protection. The temporary ID is
deterministically derived from the action index and removed afterward.
Bounds: power <=3, <=3 hits, proficiency 0, no cooldown, effects of up
to 3 duration, flat <=50, coefficient <=1, cap <=100. These are safety
bounds, NOT a calibrated balance guarantee. Review repeated/improvised
moves for fairness rather than using them to bypass known cooldowns.

ABILITY_DRAFT: GM supplies a complete validated reusable ability.
Save ability to library (explicit local scope) or reject; no combat
turn or actor loadout changes. Assign it via a future Studio encounter
draft. Request this with an active sandbox. Library storage is local.

OUTCOME: ESCAPED (party escapes), SURRENDERED (party yields),
ENEMY_SURRENDERED, NEGOTIATED. A living ally spends its current turn;
the GM proposes a living opponent, an affordable MP cost, and a
condition tree checked against the current state. Only already-met
conditions are approved as eligible. The player confirms the result;
no chance-based escape checks, automatic narrative consequences,
or campaign rewards are included. Enemy surrender requires human
approval of the proposed narrative context; the engine checks the
declared condition, not NPC willingness. Ending clears combat effects.

TEST PLAN
---------
1. Start SMOKE, FULL_PARTY. V goes first. Prepare dialogue: "I ask
   the Raider why he is attacking." Send; confirm no HP/MP/action changes.
2. GM > Prepare proposal: "V tries a shield feint on the Raider.
   Propose low physical damage and a 50% chance of Slow, costing 2 MP."
   Send, inspect title, mechanics, targets and cost. Reject once; no
   action changes. Request again, approve, verify one committed action.
3. Log > Calculation details: verify raw damage, defense, affinity,
   mitigation, guard, barrier and HP change. Reopen or restore the
   checkpoint and replay the identical proposal to verify seeded roll.
4. Ask for a reusable ability draft. Save to a named local library;
   open a new Studio draft and load that library to assign it.
5. On a living ally turn, request escape or negotiated retreat with
   an explicit in-game condition; reject invalid requirements. Review
   then approve an eligible outcome, check Log and final narration.
   Restore the start checkpoint to verify the encounter is active again.

VALIDATION
----------
96/96 automated tests passed (including mock SillyTavern interaction).
Five supplied sandbox journals (90 entries) replayed exactly against
alpha.3 apart from the displayed version. Live SillyTavern UI and GM
model cooperation remain to be tested. The GM cannot approve via
tools; special request tags enforce non-advance, pending review blocks
ordinary action calls, and accepted actions are replayable journal
operations. Other extensions are outside SilverCore's control.
Campaign visibility configuration, arbitrary battlefield modifications,
reinforcements and scripted phases remain future work.

Alpha.3 documentation follows for reference.
===================================================

SILVERCORE 0.6.0-alpha.3 — GRAPHITE INTERFACE / STUDIO
===================================================
Sandbox-only interface release. Replace the existing SilverCore
extension directory with this package's SilverCore directory, refresh
SillyTavern, and verify 0.6.0-alpha.3 via SilverCoreState DEBUG or
the extension version. Back up the previous release and chat saves.
Do not enable two versions at once. No campaign tracker writes.

WHAT CHANGED
* Charcoal and silver interface with champagne accents, green HP and
  muted plum MP. Existing drag/resize/reset preferences still work.
* Battle tab: battlefield first, action menu second; wide panels show
  both side by side. Selected targets are highlighted on the roster.
  Log and Saves have dedicated tabs. Party Abilities remains read-only.
* New encounter opens SilverCore Studio. Encounter = setup/generator;
  Party / Enemies = character editing; Abilities = reusable library;
  Bestiary = named/lorebook enemies and saved templates; JSON = transfer.
  Named inputs are used the next time Generate enemy draft is pressed.
* Abilities > Design new ability opens a graphical editor. Configure
  targeting, hit count, conditions, modifiers, effects, probabilities,
  cooldowns, resource effects and cleansing. The live preview validates
  using the same engine as battle. Apply adds a copy to the draft
  library. Use a unique ID and Save current library with a named scope
  to persist it locally; merely applying does not save the library.
* Assign it: Party or Enemies > expand actor > Library ability > select
  the new template > Add library ability. Expand an existing ability
  and select Edit ability visually to edit that actor's independent copy.
  Advanced JSON remains available; Cancel design discards only designer
  edits. Cancel in the Studio discards the encounter draft.
* Validate draft then Start encounter. Starting a new encounter while
  another exists requires confirmation; the old combat checkpoints are
  replaced, but chat messages remain. Use disposable chats for tests.

TEST SUGGESTION
1. Studio > Abilities > Design new ability. Name it Winter Verdict,
   MP 7, type Damage, Magical, Ice, Magic range, no weapon form,
   power 0.8, all legal targets, cooldown 1. Add a Slow effect lasting
   2 rounds, trigger On HP damage, chance 50. Apply.
2. Party > Mage > Library ability > Winter Verdict > Add library
   ability. Validate draft and Start encounter. Test a GM handoff,
   cast the spell and check individual targets and rolls in Log.
3. Create a checkpoint in Saves, play a turn, restore, and replay.
   Refresh the page in the same disposable chat and check the ledger.
4. Resize wide/narrow, inspect another party member during a GM turn,
   and confirm that browsing or canceling the designer spends no MP.

COMPATIBILITY
Engine and persistence schema unchanged (except displayed version).
All 92 automated tests passed, including 20 built-in ability round
trips and graphical-draft integration with the mock SillyTavern UI.
Four supplied chat journals (85 committed entries) replayed exactly
against alpha.2, ignoring only displayed version. A real browser /
live SillyTavern visual smoke test remains to be done.
No new mechanics, GM-assisted ability creation or scripted boss phases
in this release. Alpha.2 feature documentation follows for reference;
some navigation and button names in older instructions have changed.

SILVERCORE 0.6.0-alpha.2 — ADVANCED ABILITY LAB
===================================================
Experimental sandbox release; not the finished 0.6.0. Back up the
previous extension and chat saves. Replace the existing SilverCore
extension directory with this package's SilverCore directory, refresh
SillyTavern, and verify 0.6.0-alpha.2 using SilverCoreState DEBUG or
the extension version. Do not keep two SilverCore versions enabled.
Use disposable chats. Never downgrade a save containing alpha.2 fields.
No campaign tracker writes or live integration.

QUICK TEST
1. New disposable chat > SilverCore > New encounter > Load STATUS.
2. Open Mage. From Library ability select Chain Lightning, Add library
   ability. Repeat for Frost Nova. On V add Second Wind, Crescent Sweep,
   Executioner's Edge. On Healer add Purifying Light and Nullification.
   Mana Siphon can be added to any suitable caster.
3. Optionally enter Combat seed in the encounter editor (1–80 chars).
   Blank uses fixed "silvercore-default". Same setup, seed and committed
   action sequence reproduce rolls exactly; edit seed for variation.
   This is independent of the encounter generator seed.
4. Validate draft, Start encounter, prepare GM handoff, send it in chat.
5. On Mage's turn select Chain Lightning, click two or three enemy
   buttons, then Execute. Toggle targets off before confirmation if
   needed. One action and one MP payment; the log names all recipients.
   Frost Nova automatically offers ALL. Try Crescent Sweep against a
   protected FRONT row, then against an exposed BACK row.
6. Read the log for individual damage, seeded PASS/MISS and resource
   changes. Seal Magic, poison etc. remain part of the old mechanics.
   Second Wind is unavailable above 60% HP; try it at or below 60%.
7. Checkpoint before a random effect and restore to repeat the exact
   same action and roll. Refresh in the same chat and use the panel.
8. Ability Lab > Copy built-in definitions into JSON (20 examples).
   Validate/use or save by explicit library name. Copies assigned to
   actors remain independent. Export by copying JSON; import by pasting
   JSON. Libraries remain browser-local, up to 150 definitions / 180 KB.

ABILITY DATA CONTRACT (OPTIONAL FIELDS; LEGACY DEFAULTS UNCHANGED)
targetMode: SINGLE (default), SELECTED, ROW, ALL, SELF.
maxTargets: 2–6 only with SELECTED (default 2); select 1 to that many.
Target side is determined by DAMAGE (opponents), HEAL (allies),
or STATUS targetSide (ALLY, ENEMY, SELF). SELF mode is legal for
HEAL or self STATUS only. ROW uses current FRONT/BACK formation;
unavailable when formation is off. ALL/ROW/SELECTED include only
living legal targets, excluding protected rear from hostile melee,
targets that fail requirements, etc. No revival. All target IDs are
locked at cast start. Same cast resolves normal primary damage/healing
for all targets before effects; no retarget after defeat.
The GM tool still takes one string target, copied exactly from targets.
Example tokens: E1; E1,E2; FRONT; ALL. targetGroups maps tokens to
recipient IDs. Selected IDs appear in roster order, not click order.
MP/cooldown and initiative slot are committed once per cast. Per-target
damage/healing and defeat state are reported in targetResults.

chance: optional effect chance, 0–100 percent, up to 2 decimal places.
Omitted means deterministic. Explicit 0 and 100 record a roll and
always fail/pass, respectively. Rolls use combatSeed, committed action
index, source, ability ID, effect index, recipient ID. No draws on
inspection or failed calls. Effect is rolled only for eligible living
recipient after trigger/condition; a successful roll may still be
blocked by immunity, ward or Resolve. TARGET effects roll once per
recipient, SOURCE effects once per cast if any target qualifies.
Multi-hit effects still trigger once per recipient, not per hit.
A probability is a seeded pseudo-random sample, not a balance guarantee.

requirements: optional condition tree evaluated at action selection.
A target failing a requirement is not selectable (including group mode).
effects[].when: optional condition evaluated against pre-cast HP/MP/
statuses; ON_DAMAGE separately checks actual HP lost in primary hits.
powerModifiers: optional array (max 4) of {when: condition, factor: 0–3}.
Matching factors multiply primary power before defense; for HEAL they
scale the WIS term, not flat healing bonus. Conditions are pre-cast
snapshots per target; later damage/status/MP costs do not change them.

Condition grammar (no scripts or arbitrary calculations):
  {"subject":"SOURCE","metric":"HP_PERCENT","op":"LTE","value":60}
  {"subject":"TARGET","metric":"MP_PERCENT","op":"GT","value":0}
  {"subject":"TARGET","metric":"STATUS","status":"BURN"}
  {"subject":"SOURCE","metric":"ROUND","op":"GTE","value":3}
  {"all":[condition,condition]} / {"any":[condition,condition]}
  {"not":condition}
Subjects SOURCE or TARGET. HP/MP percentages 0–100; MP-less actor = 0%.
Numeric operators LT/LTE/EQ/GTE/GT; ROUND uses integer 1–1,000,000.
Groups 1–8 children; maximum depth 4 and 32 nodes per condition.
See built-in Executioner's Edge and Second Wind for examples.

effects: up to 5 entries. condition ON_USE / ON_DAMAGE (damage only;
requires actual HP lost). recipient TARGET (default) or SOURCE.
operation: APPLY_STATUS by default. Existing status schema unchanged:
status, duration; potency flat OR stat/coefficient when applicable.
New operations:
  {"operation":"REMOVE_STATUS","condition":"ON_USE","statuses":["POISON","BURN"]}
  {"operation":"REMOVE_STATUS","condition":"ON_USE","category":"NEGATIVE"}
  {"operation":"REMOVE_STATUS","condition":"ON_USE","category":"POSITIVE"}
  {"operation":"REMOVE_STATUS","condition":"ON_USE","category":"ALL"}
Exactly one of statuses or category. POSITIVE: regen, protect, shell,
haste, might, empower, ward, barrier. NEGATIVE: remaining listed
debuffs. ALL: both groups, not internal RESOLVE or Defend.
Removing a status is not damage, not blocked by wards, and is logged.
  {"operation":"RESTORE_HP","condition":"ON_USE","stat":"MAX_HP","coefficient":0.2}
  {"operation":"RESTORE_MP","condition":"ON_USE","flat":8}
  {"operation":"DRAIN_MP","condition":"ON_DAMAGE","flat":5}
Resource amount: flat OR stat/coefficient; stats ATK, MATK, WIS,
MAX_HP, MAX_MP from the caster (effective ATK/MATK), optional cap.
Restoration capped to recipient's maximum. DRAIN_MP: opponent only,
living target, drains up to current MP and restores actual drain to
caster capped at max MP. Resource effects never revive. Restoration
and transfer are recorded with before/after in RESOURCE events.
No new resource pools; MP still pays for abilities.

Previous alpha.1 optional fields remain: description plain text
<=1000 chars, cooldown integer 0–10 (N full subsequent rounds,
ready R+N+1; zero unrestricted), recipient SOURCE/TARGET.
Per-cast source effects execute once even if multiple victims qualify;
can apply if the last enemy dies, before combat cleanup. No effect
on dead recipients. Same legacy definitions preserve their results.

20 BUILT-IN ABILITIES
Previous 12: Bracing Cut, Bastion Bash, Twin Fang, Pinning Bolt,
Sundering Hammer, Glacial Prison, Cinder Brand, Storm Focus, Dawn Ray,
Restoring Gleam, Sanctuary, Battle Rhythm.
New 8: Crescent Sweep (row), Purifying Light (heal + named cleanse),
Executioner's Edge (conditional power), Chain Lightning (selected),
Second Wind (conditional self recovery), Mana Siphon (MP transfer),
Frost Nova (all + seeded chance), Nullification (positive dispel).

Scope limitations: sample abilities are not balanced campaign spells;
probes score group recipients heuristically (not probabilities or
precise predictions for conditional effects). Actor editor exposes target
mode and JSON conditions; full graphical effect editor is for alpha.3.
No revival, summons, phases, channeling, reactions, passives,
stamina, progression, or lorebook/campaign syncing. Species ability
pools are unchanged. Final local victory may still need narration.
Test the actual SillyTavern installation on a disposable chat.

----- Historical 0.5.2 manual below (superseded where conflicting) -----

SILVERCORE 0.5.2 — JRPG SANDBOX
==============================

UPDATE VIA GITHUB (existing GitHub-installed extension)
1. Download this ZIP, extract it, and upload all files inside
   its SilverCore folder to the ROOT of your Silvercore repository.
   Replace same-name files on main; leave GitHub README.md alone.
   Do not upload the ZIP or an enclosing SilverCore folder.
2. Commit changes (e.g. "SilverCore v0.5.2").
3. SillyTavern: Extensions > Manage Extensions > SilverCore (Sandbox)
   > update/download icon. Reload after completion.
4. Verify version 0.5.2. Open a disposable test chat with function
   calling enabled. Prior 0.3.1 fixed-scenario saves can still replay;
   test new custom encounters in a fresh chat first.
For a manual installation, close SillyTavern; move old folder outside
extensions; extract new SilverCore folder there, start and reload.
Never keep two versions active with the same tool names.

NEW IN 0.5.2: ENEMY IDENTITY, BESTIARY AND THREAT WARNINGS
- 75 species/templates, 16 families, native habitats, ecological
  associations, basic moves and species-specific optional move pools.
  Familiar species can repeat with bounded stat/loadout variation.
  AUTO picks compatible groups; an explicit family or named template
  can override ecology and will warn if outside its normal habitat.
  Terrain/time weight eligible species. No simulated wildlife behavior.
- Identity includes family, species, variant, role, level, origin and
  optional lore. Identity is saved with the exact combat definition.
  Names range from bare species to variants, exceptional species,
  proper names and titles; no compulsory location prefix.
- Named enemies: New encounter > Generate encounter > Named / lorebook
  enemies. Enter exact name, optional species, template, level (0
  automatic), lore notes; Add named enemy; Generate enemy draft.
  Review the enemy roster and edit stats/abilities before Start.
  If specifying a custom non-catalogue species, its name/lore remain
  exact and the chosen template supplies only provisional mechanics.
  Advanced JSON accepts objects with name, template OR family,
  optional species, role, level, lore and overrides. Example:
  [{"name":"Nemea","species":"Crowned Root Horror","family":"PLANT",
    "role":"guard","level":12,"lore":"Orchard guardian",
    "overrides":{"maxHP":250,"atk":35,"roundActions":2}}]
  Overrides use the current actor schema (HP/MP, stats, affinities,
  abilities, rank, row, resolve, roundActions); omitted values are
  drafted. Explicit maxHP/maxMP default current HP/MP to that maximum
  unless hp/mp is also provided. Exact overrides are NOT rebalanced.
  Named count auto defaults to the number of named inputs; select a
  larger explicit count to add compatible procedural enemies.
  GM may call SilverCoreGenerate with namedEnemiesJson (the same
  JSON array as a string) and approved partyJson. No automatic
  lorebook retrieval or interpretation: GM supplies structured lore.
  The result is a draft; no automatic start or writes.
- Campaign bestiary (local) in the editor: enter a unique campaign
  name, add named inputs to the bestiary, or save an exact edited
  generated enemy using its roster button. Load bestiary and copy
  its JSON for export; paste then Save bestiary JSON for import.
  Up to 100 templates per explicit campaign namespace on this browser.
  Changes are explicit, not performed by GM tool calls; different
  devices require JSON transfer. This is not live campaign integration.
- Threat estimates are warning-only: OVERWHELMING (both samples lose),
  DANGEROUS (loss, limit, downed ally or low remaining HP), LOW
  (both victories >=85% starting HP), MODERATE otherwise. No hidden
  post-probe adjustment. Two 96-action sample policies are not a
  calibrated win probability, and manual edits invalidate the snapshot.
- All sandbox actor information remains visible. Configurable fog of
  war for actual campaigns must wait for campaign integration.
- No changes to damage/status resolution or save rules. Existing
  0.5.1 saves replay exactly; new definitions carry optional identity
  and should not be downgraded. Seeds are version-specific.
- Local tests: node --test *.mjs. Includes species, custom definitions,
  bestiary isolation, legacy replay, panel and combat regression tests.

The 0.5.1 section below is historical; its auto-adjustment, naming
and family-count descriptions are superseded by 0.5.2.

NEW IN 0.5.1: ENCOUNTER BALANCE & ECOLOGY (SANDBOX)
- 38 environments, 14 families (+ AUTO), terrain, condition, time.
  These structured inputs weight plausible families and elemental
  themes. They do not model terrain physics, weather or travel.
- Varied rank- and family-specific names; no universal Sovereign
  suffix. Edit enemy Name in the roster. The GM draft tool also
  accepts optional enemyNames (ordered exact names).
- Family-specific legal abilities and affinities, with existing
  DAMAGE, HEAL, STATUS and damage-triggered effects. Casters now
  have a nonspell physical fallback. No new AoE or probabilities.
- Difficulty and enemy count are independent. Undernumbered enemy
  groups receive additional initiative slots (maximum 3 per actor);
  the generated total approaches party size, with fewer for EASY.
  Actual enemy attack pressure scales using the total slots.
- Solo, outnumbered, or elite/boss enemies receive Resolve.
  A skipped STUN/FREEZE/SLEEP slot clears those disabling statuses
  and grants RESOLVE until the enemy completes an action. During
  Resolve, further hard denial is blocked; damage still works.
  Other existing statuses retain old rules. Legacy encounters do
  not gain these mechanics automatically.
- Rank, actions per round, and Resolve are editable in the enemy
  roster. Rank is descriptive; roundActions/resolve govern actual
  mechanics. A boss can have 1–3 action slots; each slot spends
  normal MP and can be skipped. Round-end effects tick once per
  round, not once per slot.
- BOSS composition: SOLO (1), ADDS (boss + normal/elite), MULTIPLE
  (two bosses + optional normal enemies), AUTO (seeded choice or
  inferred from chosen count). Explicit count supports 1–6, subject
  to matching composition. No automatic narrative trigger or phases.
- Two bounded local policy simulations (PRESSURE and CONTROL,
  maximum 96 committed actions each) appear in the generation
  snapshot. They are deterministic sample outcomes, not win rates.
  An exceptionally easy HARD/ELITE/BOSS gets one modest pressure
  increase; an EASY/NORMAL losing both samples gets one reduction.
  Preview warnings identify comfortable wins or simulation limits.
  Review the final draft yourself. Policies are heuristic and may
  underestimate or overestimate tactical players, especially
  unusual builds. No model calls, no live state changes.

GM HANDOFF: MULTIPLE SLOTS
The same enemy may appear multiple times in the turn order. Follow
the exact next actor after each call. For a multi-slot actor, the
SilverCoreAct tool now requires actionIndex == current state.actions;
COMPACT includes nextActionIndex. This rejects stale retries even
when the same actor has another slot in the same round. The panel
handoff includes instructions. Legacy single-slot calls unchanged.
Resolve and slot counts are visible in the panel. Existing 0.5.0
saves replay the original mechanics and exact resolved stats; new
definitions use optional rank/roundActions/resolve fields. Do not
downgrade after starting a new 0.5.1 encounter.

Suggested test: STATUS party, FOREST, HARD, count 1, level 4, seed
983dfad6d4589f13. Compare to the old Wildwood Stalker stun-lock
test. Then try BOSS / ADDS / count 3, or MULTIPLE / count 2.
Generation seeds are version-specific: 0.5.1 will not regenerate
the same draft as 0.5.0, but old saved exact drafts are compatible.

The following 0.5.0 section is historical; the above supersedes its
original single-boss constraint, family counts and balance behavior.

NEW IN 0.5.0: CONTEXTUAL ENCOUNTER GENERATION (SANDBOX)
No campaign data is read, inferred or written. Existing saves and
combat formulas are unchanged. This is a draft generator, not a
random encounter trigger or campaign/boss director.

QUICK TEST (NO API REQUEST)
1. Open a disposable SillyTavern chat > SilverCore > New encounter.
2. Load an example preset, or edit/import your explicitly approved
   party. The initial STATUS roster is a TEST fixture, not your
   campaign party. Set actual HP/MP, stats, abilities and formation.
3. In Generate encounter, select Environment (e.g. FOREST), Enemy
   family (AUTO or specific), Difficulty, party level (1–100), and
   enemy count (0=Auto or 1–6). Choose Opening in the encounter
   basics to represent the tactical circumstances.
4. Type a seed, or leave blank for a new random seed. Generate enemy
   draft replaces only the draft enemies after confirmation; it never
   commits a live encounter. Randomize seed and generate creates a new
   seed. Same party, options, seed and 0.5.0 yield the same draft.
5. The snapshot shows enemy names, approximate levels, stats, skills,
   readiness, and limitations. Expand enemies to inspect exact skill
   effects, affinities and other stats; edit anything as needed.
6. Validate draft, then Start encounter. Use the existing control
   modes and GM handoff. No additional generation call is needed.

GENERATOR BEHAVIOR
- Ten environments, six enemy families, five difficulties. AUTO
  chooses from biome-specific families and plausible named archetypes.
- Count and HP/damage budgets are based on living party size, current
  HP/MP relative to maxima, actual attack/defense/speed stats and
  difficulty. Role, affinity, abilities and initiative are generated
  within the existing engine schema. Level guides relative enemy
  level and ability availability (no double-scaling of existing stats).
- BOSS must be selected explicitly, produces one tougher enemy,
  and has no novel boss phases, action slots or automatic story trigger.
  Setting count overrides the usual size except for BOSS.
- Tiers are HEURISTIC, not guaranteed win rates. Review/adjust, with
  particular care around weak parties, unusual builds, bosses and
  long encounters. No terrain traversal, rewards or campaign changes.
- The generator accepts structured context rather than understanding
  open-ended prose: GM/player maps setting and circumstances to
  environment, family, difficulty and opening. Names are original
  template combinations and can be edited. The GM should not invent
  actor stats or describe statuses absent from committed results.
- The generated exact custom definition is saved upon Start, and
  restores from the existing save mechanism. Generation options and
  seed are temporary preview data; note them separately for rerolls.
  Export draft JSON to keep all resolved stats and abilities.

OPTIONAL GM TOOL (READ-ONLY)
SilverCoreGenerate accepts partyJson (an explicitly approved allied
actor array OR full exported editor config, only allies retained),
level, biome, difficulty, optional family, seed, count, opening and
formation. The GM can map narrative context to those fields. Require
the player to provide exact party data; do not infer missing stats
from the narrative. Use BOSS only on explicit approval.
Example chat instruction (provide exported JSON alongside):
  (OOC — Generate a SilverCore sandbox draft with my supplied party
  JSON, level 4, FOREST, NORMAL, AUTO family, STANDARD opening.
  Call SilverCoreGenerate once, report the seed and exact config JSON
  for import. Do not start or advance combat or write trackers.)
Copy config (not the whole tool response) to New encounter >
Import / export encounter JSON > Import JSON. Review and Start
manually. This optional method uses a model request, unlike the
local panel generator. Tool cannot start or alter combat.

NEW IN 0.4.1: READ-ONLY PARTY ABILITY INSPECTION
At any time during combat (including GM turns), click Abilities
on any allied battlefield card or click an allied turn-order name.
Switch between allies in the inspection window and expand a skill
to read its original explanation. Hover its name for quick help.
All known skills appear, including custom abilities, even if there
is not enough MP or the character is silenced/down. Basic Defend
and Change row (formation encounters only) are also listed.
The labels reflect current MP, Silence and down status; actual
legal targets remain exclusive to that actor's normal action menu.
Inspection does not select, execute, delegate, advance, save or
call the AI. Enemy ability catalogs are not exposed by this feature.
Close the inspection window or press Escape to return to combat.
Existing 0.4.0 saves and custom encounters remain compatible.
No combat formula changes.

NEW IN 0.4.0: CUSTOM ENCOUNTER BUILDER
Open a saved chat and click the SilverCore · New encounter launcher,
or New encounter in the combat panel header. No chat command or model
call is needed to create an encounter. The builder starts with an
editable STATUS example (not inferred campaign stats). Load SMOKE,
PARTY or STATUS to use a different editable template.
- Choose name, opening, formation and control mode.
- Add/remove allies and enemies: one to six per side (12 total).
- Expand a character to edit ID, name, row, HP/MP, stats, affinities,
  susceptibilities, abilities and primary player selection.
- Add DAMAGE, HEAL or STATUS abilities; each can be named and tuned.
  Effects, affinities and susceptibilities use advanced JSON fields.
- HYBRID: check the allied companions to control; enemies stay GM.
- Validate draft before Start encounter. Invalid data does not commit.
- Import/export encounter definitions as JSON via the bottom section.
  Copy exported JSON to a file if you want to keep it. It is the
  initial definition, not an export of current HP or a battle save.
- Drafts are temporary; only Start encounter persists them.
- Starting a new encounter in a chat with one already running requires
  confirmation and replaces that encounter and all its checkpoints.
  Chat messages remain. Use a separate chat to retain an earlier fight.
- New encounters default to panel-only actions; you can toggle this
  after starting. Prepare GM handoff whenever the GM controls a turn.
- Custom definitions are included in the saved journal and restored
  exactly; do not downgrade to older versions with custom saves.

EXAMPLE STATUS/ABILITY EFFECT JSON
Affinities: {"FIRE":"WEAK","SLASH":"RESIST"}
Susceptibilities: {"STUN":"IMMUNE","BURN":"RESISTANT"}
Effects on a damaging ability:
  [{"status":"BURN","duration":2,"condition":"ON_DAMAGE","stat":"MATK","coefficient":0.3}]
Effects on a status ability:
  [{"status":"BARRIER","duration":2,"condition":"ON_USE","flat":18}]
  [{"status":"SILENCE","duration":1,"condition":"ON_USE"}]
  [{"status":"WARD","duration":2,"condition":"ON_USE","blocks":"POISON"}]
Use uppercase enum values, unique actor IDs (1–32 ASCII letters,
numbers, underscore or hyphen, no FRONT/BACK), unique skill IDs
per actor, explicit stats and single-target abilities. Any side
must have at least one living actor and exactly one ally must
be designated primary. Maximum 30 abilities per actor, 5 effects
per ability, 20 hits per damaging skill, 180 KB definition.
The editor creates no external RPG character sheets or rewards.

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
Fixed scenarios and editable custom encounters (6v6 max). No
external RPG imports, loot, equipment triggers, class/progression,
recovery, revival, AOE or mixed components yet.
Local combat and tooltips do not make AI requests; server saves
use SillyTavern itself. Tool enforcement cannot guarantee AI
calls or truthful narration. Verify actual results.
55 automated Node tests pass:
  node --test tests.mjs panel-tests.mjs persistence-tests.mjs encounter-tests.mjs generator-tests.mjs
Including mock host/DOM checkpoint restoration, new encounter creation,
replacement, custom roster reload and a full 6v6 battle. The new builder
and new inspection window need live visual testing on the actual
SillyTavern installation.
Cross-device server durability is not independently verified.
