---
title: Web bag inspection and item use - Plan
type: feat
date: 2026-11-06
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
origin: docs/design/bag/README.md
execution: code
---

# Web bag inspection and item use - Plan

## Goal Capsule

- Objective: A signed-in trainer can look through the items they own and see where a ball, a Mint, or a held item would go, without losing an item or being paid for opening the page.
- Means: A read of the owned backpack, the Play list and phone Back, and a Use button that stays on Bag (KTD1, KTD3, KTD6).
- Authority: The accepted bag study at `docs/design/bag/README.md` and the decisions in this Product Contract govern behavior. `docs/web-ui-style-guide.md` and `web/AGENTS.md` govern presentation. Server authority for identity and quantities stays with the player service.
- Delivery: One implementation on a new branch. Do not add it to the dungeon or tower branch. No new worktree, merge, or standing monitoring loop.
- Stop conditions: Stop if opening the bag would grant experience or money, or if Use would change a quantity. Routine layout and copy choices that already match the study do not need another approval.

---

## Product Contract

### Summary

Add a signed-in Bag that lists owned backpack items, scrolls on desktop, and on a phone shows one item with Back above the panel. Balls, Mints, and held items get a Use button that names Catch, a nature change, or equipping and leaves the count unchanged. Item pictures the game already uses are published with the web app, and a picture that cannot be copied stays ◆. Discord's backpack stays a list.

### Problem Frame

Trainers can list a backpack in Discord and cannot inspect it on the web. Catch, nature change, and equipping are also still ahead of this release, so the web bag has to show those destinations without spending anything or opening a screen that cannot receive the item. Several item pictures used by Discord are not in the public web folder, so those rows would otherwise render as a missing-art mark.

### Key Decisions

- The desktop list scrolls inside itself (session-settled: user-directed — chosen over a list that grows the page: the trainer list on Play already stops and scrolls). Governs R2.
- On a phone, Back sits above the item panel (session-settled: user-directed — chosen over a control inside the panel: that placement matches Play). Governs R3.
- Shards, Star Pieces, and Raid Passes have no Use button (session-settled: user-directed — chosen over upgrade, wish, and raid actions: those destinations are not in this web release). Governs R6.
- A Mint's named destination is Pokémon, so the trainer can pick a Pokémon (session-settled: user-approved — chosen over changing the nature from the bag: the bag does not own a Pokémon). This release stays on Bag. Governs R5.
- Use names where the item goes and does not spend it (session-settled: user-approved — chosen over the bag debiting on click: the destination owns the spend, and those screens are not in this release). Governs R5.

### Requirements

#### Owned list

- R1. A signed-in trainer opens Bag from the header icon and sees the items they own. A signed-out trainer still gets today's unavailable Bag page, which points them at Discord.
- R2. On desktop the owned rows scroll inside the list. When the list has rows and no item is addressed, the first visible row is open beside the list.
- R3. On a phone the list and one item take turns. Back sits above the item panel and returns to the list. After a pick, the browser's Back control returns to the list as well.
- R4. The open item shows its category, quantity, and the shared description. A missing picture is ◆. A zero quantity is omitted. Money stays in the header. Dream Cards stay off the page.

#### Use

- R5. A ball, a Mint, and a held item each have one enabled Use button, labeled Catch, Change nature, or Equip. Pressing it shows that action's closed line, stays on Bag, and leaves the quantity unchanged.
- R6. A Knowledge Shard, Emotion Shard, Willpower Shard, Star Piece, or Raid Pass has no Use button.

#### Pictures and failures

- R7. Each backpack item shows the picture Discord already uses for it, once that file is in the public item folder. A picture that cannot be copied stays ◆, and the catalog does not name a file that is absent.
- R8. An empty bag, an empty category, a first load that fails, and a refresh that fails use the sentences in `docs/design/bag/study.js`. A failed refresh keeps the last quantities.
- R9. A category chip or a successful read that no longer contains the open item clears that item and its closed line.

### Scope Boundaries

Catch, nature change, and equipping stay on #249, #250, and #251. Shard upgrades, wishes, and raid hosting stay closed with #252, #253, and #254. Crafting, the shop, and reward claims stay out. Discord `/backpack` stays a read-only list. Bag stays a header icon and does not join Play, Pokémon, Catch, Rewards, and More.

#### Deferred to Follow-Up Work

- Teach Catch to open with the ball from the bag, then debit it there (#249).
- Teach Pokémon to pick a Pokémon for a Mint, then debit the Mint there (#250).
- Teach Pokémon to give the held item from the bag (#251).
- Let a later Discord control bind the same action ids. The web copy for a closed destination stays on the web.
- The NPC reward icon map in `src/services/npcBattle.js` still names only three items. Leave it unless a reward-icon fix is scheduled on its own.

### Acceptance Examples

- AE1. Given 24 Poké Balls and Poké Ball open, pressing Catch shows the closed line and the count stays 24. Covers R5.
- AE2. Given a Knowledge Shard open, the detail has no Use button. Covers R6.
- AE3. Given a loaded bag, a failed refresh keeps the quantities and shows the study's stale alert. Covers R8.
- AE4. Given only a Mint, choosing Held Items shows "No items in this category." and clears the Mint. Covers R8, R9.
- AE5. Given a signed-out trainer, the Bag icon still shows the unavailable page that points at Discord. Covers R1.

### Sources

- `docs/design/bag/README.md` and `docs/design/bag/item-use.cjs`: accepted list, Use language, and closed lines. The HTML study stays editable evidence and is not imported by the client.
- `docs/design/bag/study.js`: empty, loading, error, stale, and empty-category sentences.
- `web/src/play/play.css` and `web/src/play/PlayFeature.tsx`: the scrolling list and the phone Back this screen follows.
- `src/services/player.js`: reads return projections; `interact` grants experience and money after a successful command.
- `src/config/backpackConfig.js` and `web/public/images/items/README.md`: catalog, emoji ids, and the eight pictures already published.
- #201 inspects the bag. #249, #250, and #251 are the later destinations.

---

## Planning Contract

### Key Technical Decisions

- KTD1. Add `GET /player/bag` beside the dungeon and tower reads. The same session check, player-id check, and read rate limit apply. The client loads it with the player data read used for those catalogs, on the same 15-second refresh. `interact` is not on this path, and `/api/me` does not grow a backpack.
- KTD2. Project one row per configured item from `trainer.backpack[category][itemId]`, in category order and then catalog order. Keep a positive finite quantity. Keep the string id `"0"`. Skip any other id, any other bucket, and a missing backpack, which is an empty list. Do not include `cost`, emoji markup, or the raw backpack.
- KTD3. Copy Play's inner-scrolling rows and its phone Back, including the 760px swap (session-settled: user-directed — chosen over the collection sheet: the collection keeps its list on a phone and puts its collapse control inside the panel). Governs R2, R3.
- KTD4. After a pick, store the item id in `item` on the Bag query. Clear it with Back, when a category chip hides that item, and when a successful payload drops that id. `routeHref` removes `item` on every page other than Bag, the same way it removes `owned` off Pokémon. The string `"0"` remains a real selection. With no query, desktop opens the first visible row and a phone shows the list.
- KTD5. Resolve Use in the web bag module: an item override, otherwise the category default, otherwise no button. Poké Balls default to `catch`. Held items default to `equip`. Mint is the only override, `change-nature`. Labels and closed lines are the study's. The live backpack catalog does not gain a use field, because Discord reads that catalog for names, emoji, and descriptions.
- KTD6. The Use press is local page state for the open item. It does not send a request. The closed line clears when that item is no longer the open one. Governs R5.
- KTD7. For each item that has no public file, copy the custom emoji image already named on that item into `web/public/images/items/`, using the same provenance note the shard files used, and set `icon` only after the file is in the tree. Focus Band and Focus Sash share one emoji id, so they get two filenames with the same bytes. A failed copy leaves that item without `icon`.

### High-Level Technical Design

The page reads a projection. Use is decided in the browser and ends on the page.

```mermaid
flowchart TB
  header[Header Bag icon] --> page[Signed-in Bag]
  page --> read[Player data read]
  read --> route["GET /player/bag"]
  route --> rows[Owned-row projection]
  rows --> catalog[Backpack catalog]
  page --> use[Web Use table]
  use --> line[Closed line on Bag]
```

Desktop keeps the list and one item together. A phone replaces the list until Back.

```mermaid
flowchart TB
  rows[Rows loaded] --> desktop[Desktop: scrolling list and one open item]
  rows --> phoneList[Phone: list]
  phoneList --> phoneItem[Phone: item, Back above the panel]
  phoneItem --> phoneList
```

### Sequencing

U1 lands the read. U3 builds the page on that read. U4 adds Use on that page. U2 can land at any time before the browser check that pictures show, and the page still renders ◆ for an item with no file.

---

## Output Structure

```text
web/src/bag/
  BagFeature.tsx
  BagFeature.test.ts
  bag.css
  itemUse.ts
  itemUse.test.ts
```

The implementer may rename a file inside `web/src/bag/`. The feature, its test, the stylesheet, and the Use table stay together. Public images stay in `web/public/images/items/`.

---

## Implementation Units

### U1. Read the owned bag

- **Goal:** Return the signed-in trainer's owned rows without granting experience or money.
- **Requirements:** R1, R4, R8
- **Dependencies:** None
- **Files:** `src/services/player.js`, `src/services/__tests__/player.test.js`, `src/web/playerApi.js`, `src/web/__tests__/playerApi.test.js`
- **Approach:** Follow KTD1 and KTD2. Mirror `dungeons` and `tower` for the route and the service method. The response is the projected rows plus the actor id the other player routes already add.
- **Execution note:** Prove the read against a backpack fixture before the page calls it. The costly failure is a grant, or dropping the Poké Ball because its id is `"0"`.
- **Patterns to follow:** `src/web/playerApi.js` read routes and `src/services/__tests__/player.test.js` for the split between reads and `interact`.
- **Test scenarios:**
  - A backpack `{ "0": { "0": 24, "1": 0 }, "3": { "h1178": 1 } }` returns the Poké Ball at 24 and Heavy-Duty Boots at 1, in category order, and omits the zero.
  - A missing backpack returns an empty row list.
  - A non-finite quantity, an unknown id, and a quantity stored under the wrong category are omitted.
  - The result has no `cost`, no emoji markup, and no raw `trainer.backpack`.
  - The service does not call the experience-and-money grant.
  - `GET /player/bag` without a session is rejected, a mismatched player id is rejected, and a matching session returns the rows and does not call `interact`.
- **Verification:** The player service and player API tests cover the cases above.

### U2. Publish the missing item pictures

- **Goal:** Put each item's existing Discord picture in the public item folder and point the catalog at the file that was written.
- **Requirements:** R7
- **Dependencies:** None
- **Files:** `src/config/backpackConfig.js`, `web/public/images/items/`, `web/public/images/items/README.md`, `src/config/__tests__/backpackIcons.test.js`
- **Approach:** Follow KTD7. The eight files already named by `icon` stay as they are. Great Ball, Ultra Ball, and the 22 held items are the ones to add. Record where each new file came from in the item-icon README. Do not rewrite item descriptions.
- **Patterns to follow:** `web/public/images/items/README.md` for the shard, ball, and Mint provenance notes.
- **Test scenarios:**
  - Every `icon` value on a backpack item names a file present in `web/public/images/items/`.
  - Focus Band and Focus Sash can share bytes and still have their own filenames.
  - An item left without `icon` is not given a filename.
- **Verification:** The icon test passes, and the new files are the emoji images already named in the catalog.

### U3. Show the bag

- **Goal:** Replace the signed-in unavailable Bag with the owned list, the open item, and the study's empty and failure states.
- **Requirements:** R1, R2, R3, R4, R8, R9
- **Dependencies:** U1
- **Files:** `web/src/App.tsx`, `web/src/bag/BagFeature.tsx`, `web/src/bag/bag.css`, `web/src/bag/BagFeature.test.ts`, `web/src/player/PlayerData.ts`, `web/src/player/types.ts`, `web/src/player/PlayerData.test.ts`, `web/src/navigation/routes.ts`, `web/src/navigation/routes.test.ts`
- **Approach:** Follow KTD1, KTD3, and KTD4. Mount the feature only when the trainer profile exists. Leave the signed-out branch on the unavailable page. Image addresses use the web base path, as Play's reward images do. A null icon, and an image that fails to load, render ◆. Category chips are All plus the four catalog categories. A chip clears the closed line, and clears the open item only when that chip hides it. While the first bag read has not settled, show the study's waiting panel, "Loading your bag…", with no Try again.
- **Patterns to follow:** `web/src/play/PlayFeature.tsx` for the list, the phone Back, and the query. `web/src/player/PlayerData.ts` `dungeons` for the read. `web/src/navigation/routes.ts` for dropping a page-specific query key.
- **Test scenarios:**
  - A signed-in profile renders the rows from the bag read. The header Bag icon is current. The sidebar stays Play, Pokémon, Catch, Rewards, and More.
  - A signed-out Bag still shows the unavailable page.
  - Desktop markup includes the scrolling row container. With no `item` query, the first row is open.
  - On a phone-width query, the list is shown and Back is absent. After a pick, Back reads "‹ All items", sits outside the item panel, and activating it returns to the list.
  - `item=0` selects the Poké Ball. A trip to another page drops `item`. Browser Back from an open item returns to the list.
  - An empty payload shows "Your bag is empty." A category with no rows shows "No items in this category."
  - While the first bag read has not settled, the page shows "Loading your bag…" and does not show "Your bag is empty."
  - A failed first read shows "Couldn't load your bag." and Try again. A later error keeps the previous rows and shows the stale alert.
  - With a Poké Ball and a Mint owned, and the Poké Ball open, choosing Pokeballs keeps the ball. Choosing Materials clears it.
  - A successful payload that no longer includes the open id clears that selection.
  - A response whose actor id is not the signed-in user is rejected by the player data layer.
  - A row with a null icon renders ◆.
- **Verification:** The bag, player-data, and route tests pass. In the browser, at a desktop width and at 390px and 320px, the list scrolls inside itself, Back sits above the panel, and the empty and error states match the study.

### U4. Add Use without spending

- **Goal:** Show Catch, Change nature, or Equip, and keep the press on the page.
- **Requirements:** R5, R6, R9
- **Dependencies:** U3
- **Files:** `web/src/bag/itemUse.ts`, `web/src/bag/itemUse.test.ts`, `web/src/bag/BagFeature.tsx`, `web/src/bag/BagFeature.test.ts`, `docs/efforts/web-battler.md`
- **Approach:** Follow KTD5 and KTD6. Port the resolution in `docs/design/bag/item-use.cjs` into the web module. Do not import the design study. Update the bag paragraph in `docs/efforts/web-battler.md` so it describes this read and these closed buttons.
- **Patterns to follow:** `docs/design/bag/item-use.cjs` for the action ids, labels, and closed lines.
- **Test scenarios:**
  - A Poké Ball, a Great Ball, and a Master Ball resolve to Catch. A Mint resolves to Change nature. A held item resolves to Equip. A new ball or held item inherits its category. A shard, Star Piece, and Raid Pass resolve to no button.
  - Pressing Catch on 24 Poké Balls shows the closed line, leaves the count at 24, and does not call fetch.
  - Pressing Change nature and Equip do the same for a Mint and a held item.
  - A Knowledge Shard detail has no Use button.
  - Changing category, going Back, opening a different item, or loading a payload that drops the item clears the closed line.
  - Pressing Catch on a Poké Ball and then opening a Mint shows Change nature and no Catch line.
- **Verification:** The Use and bag tests pass. In the browser, Catch, Change nature, and Equip leave the quantity on screen, and a shard has no button.

---

## System-Wide Impact

- Opening Bag is a read. It must not join `interact`, or every visit pays 5 experience and 10 money.
- The trainer profile on `/api/me` stays the shell. A test already feeds a private backpack and expects it to stay off that response.
- `routeHref` keeps unrelated query keys on purpose. Leaving `item` in place would carry a bag selection onto Play, Catch, and Pokémon.
- Discord backpack commands, embeds, and the gacha debit stay as they are. This page does not write the trainer.

---

## Risks & Dependencies

- The emoji image for a missing file may fail to download in the implementation environment. KTD7 leaves that item on ◆ and does not block the page.
- Focus Band and Focus Sash share one Discord image today. Two filenames keep a later unique picture from changing both rows.
- #249, #250, and #251 cannot be finished in this plan. Catch is still an unavailable page, and the collection can deep-link a Pokémon but cannot stage a held item or a Mint.

---

## Documentation / Operational Notes

U4 updates the bag paragraph in `docs/efforts/web-battler.md`. U2 extends `web/public/images/items/README.md` with provenance for the new files. Item descriptions stay the shared catalog text, including the Poké Ball lines that mention the Discord gacha command.

---

## Verification Contract

- `npm test -- src/services/__tests__/player.test.js src/web/__tests__/playerApi.test.js src/config/__tests__/backpackIcons.test.js` after U1 and U2.
- `npm run typecheck` and `npm run lint -- src/services/player.js src/web/playerApi.js src/config/backpackConfig.js` for the backend files touched. Report new checkJs errors, including errors at callers. The existing baseline is not a pass.
- `npm test --prefix web` and `npm run build --prefix web` after U3 and U4. The production base path is `/pokestar/`, and item image addresses have to survive it.
- Browser check of the signed-in bag at a desktop width, 390px, and 320px: scrolling list, Back above the panel, empty category, failed refresh, Use on a ball and a shard, and a picture that loads. A single screenshot is not the check.

---

## Definition of Done

- R1 through R9 hold, and AE1 through AE5 are covered by the tests named on U1, U3, and U4.
- U1 returns rows for the Poké Ball id `"0"` and does not grant experience or money.
- U2 leaves no `icon` pointing at a missing file.
- U3 and U4 match the study's list, phone Back, and closed Use, and the browser check has been done.
- `docs/efforts/web-battler.md` describes the implemented bag. The design study remains the evidence, not a production import.
- Abandoned experiments are not left in the diff.
