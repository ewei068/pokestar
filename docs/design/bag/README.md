# Bag

2026-11-06, America/Los_Angeles. Design proposal for inspection and item Use. This file is the review record. It is not the production client, and it does not spend items.

Open the [editable review](http://127.0.0.1:8131/docs/design/bag/). From the repository root, `python3 -m http.server 8131 --bind 127.0.0.1` serves it. The study performs no gameplay writes.

- [Ready bag](http://127.0.0.1:8131/docs/design/bag/?width=desktop&state=ready&screen=detail)
- [Phone item](http://127.0.0.1:8131/docs/design/bag/?width=phone&state=ready&screen=detail)
- [Every item](http://127.0.0.1:8131/docs/design/bag/?width=desktop&state=dense&screen=browse)
- [Only a Mint](http://127.0.0.1:8131/docs/design/bag/?width=phone&state=mint&screen=detail)
- [Empty bag](http://127.0.0.1:8131/docs/design/bag/?width=desktop&state=empty)
- [Long name, missing art](http://127.0.0.1:8131/docs/design/bag/?width=narrow&state=long&screen=detail)

Regenerate fixtures with `node docs/design/bag/generate-fixtures.cjs`. Database access is blocked during generation. Quantities, money and the trainer are fixtures. Names, descriptions, categories and icons come from `src/config/backpackConfig.js`.

## Proposed screen

Bag keeps the shell. The header Bag icon is the current page. Play, Pokémon, Catch, Rewards and More stay in the main navigation and are outside this study. Money stays in the header, where the trainer screen already shows it. Dream Cards stay off until #214.

The list shows owned items only. A zero quantity is omitted, matching Discord's backpack filter. Items are grouped in the live category order: Pokeballs, Materials, Consumables, Held Items. Category chips filter that list. On desktop the rows stop at the same kind of viewport height Play uses and scroll inside the list. The selected item shows its category, quantity, shared description and, when configured, one Use button.

On a phone the list and the item take turns. Back sits above the item panel and returns to the list.

## Use

Use does not debit the bag. It names the screen that owns the spend, and it carries the item id. Until that screen exists, the button stays available and answers with the closed line from the action. The quantity does not change. A lost click cannot spend an item, because this screen never spends one.

The language lives in `item-use.cjs`. It is the proposal to add to `backpackItemConfig` when the bag is implemented. It is not on the live config yet.

An item's action is `itemUseOverrides[itemId]`, otherwise `categoryUse[category]`, otherwise no button. `action` is the stable id a later Discord control can bind. The label and the closed line live on the action, so every ball says Catch and every held item says Equip.

| Action | Items | Where Use goes, once that screen exists |
| --- | --- | --- |
| `catch` | Every Pokeball, from the category default | Catch, with this ball selected. Catch debits it. |
| `change-nature` | Mint | Pokémon, to choose the Pokémon whose nature changes. The nature screen debits the Mint. |
| `equip` | Every held item, from the category default | Pokémon, to give this item. Equipping debits or swaps it. |

Shards, the Star Piece and the Raid Pass stay in the list with their descriptions and have no Use button. They are not part of this web release. A new ball or held item inherits its category. A new material gets no button until it has an override.

## What the current game does

| Concern | Source and consequence |
| --- | --- |
| Categories | `backpackCategoryConfig`: Pokeballs, Materials, Consumables, Held Items. |
| Catalog | `backpackItemConfig`: 4 balls, 6 materials, 1 consumable, 21 held items. |
| Owned rows | Discord drops keys whose quantity is zero, then pages the rest. This study drops zeros and scrolls. |
| Descriptions | Shared config text. Poké Ball descriptions still mention the Discord gacha command. This study does not rewrite them. |
| Icons | `icon` on the item, served from `web/public/images/items/`. Missing files, and items with no `icon`, render ◆. Great Ball, Ultra Ball and the held items have no public file. `raid-pass.png` is in that folder, and the Raid Pass config has no `icon`, so the study shows ◆. |
| Money | Discord prints it on the backpack embed. The web header already shows it. |
| Dream Cards | Optional on the Discord embed. They are not backpack items. |
| Spending | Catch, nature and equip each debit in their own flow. None of those web flows exist yet. `/backpack` itself does not use an item. |

## Review states

| Fixture | What to look at |
| --- | --- |
| Ready | A mixed bag. Pokeball is selected. Use says Catch and, once pressed, leaves the 24 in place. |
| Every item | All 32 configured items, including a 1,250 count. |
| Only a Mint | One row. Use says Change nature. Held Items is an empty filter. |
| Empty | No rows and no Use button. |
| Loading / couldn't load | The list waits, or offers another try. |
| Refresh failed | The last quantities stay up, with an explicit stale warning. |
| Long name / missing art | Heavy-Duty Boots wraps, and its missing picture is ◆. |

## Evidence

Catch, nature change and equipping stay on their own tickets. This study does not open them.

The checks below are not production acceptance. At 1280 px the item rows scroll inside the list, the page does not grow a horizontal scrollbar, and Catch leaves the quantity at 24. A shard has no Use button. At 390 and 320 px the selected item replaces the list, Back sits above that panel and returns to the list. Heavy-Duty Boots stays inside the panel, and a missing picture is ◆. Real MongoDB, Discord OAuth and a signed-in bag were not exercised.
