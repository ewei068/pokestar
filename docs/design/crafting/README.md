# Crafting study

Editable design for [#209](https://github.com/ewei068/pokestar/issues/209).
Run `node docs/design/crafting/serve.cjs` from the repository root and open
[the study](http://127.0.0.1:61815/). The recipe catalog uses the shipped item
configuration. Inventory, balance, and outcomes are simulated in the browser.

The proposal puts Crafting under More as a separate workspace. Search recipes
by name and select a row to inspect the item. On phones, All recipes returns to
the list. Discord offers Craft 1 and Craft 10. The study uses the same quantities,
with a preview that multiplies the required costs and shows available quantities
before the player chooses Craft. A receipt updates the owned counts in place.

Try Heavy-Duty Boots with ×10, then reset inventory and use the Design study
menu to simulate Materials changed or Connection lost. Check result shows the
original outcome after a lost response. The upcoming implementation should
use the existing server recipes and prove the recovery path independently.

Chrome verification at 320px and 1280px covered search, quantity, the success
receipt, insufficient materials, changed inventory, and a lost response. On
mobile, Back returned to the recipe list after resolving the result.

The inherited Discord cost check can skip ingredients absent from the backpack.
The web operation should treat a missing material as zero. Any separate
Discord change belongs in its own scope.

## Approved refinements

Use a transparent scrollbar track with a visible thumb. Use the Pokédollar
symbol `₽` for the money icon and for currency amounts. The original study is
retained as the layout reference.
