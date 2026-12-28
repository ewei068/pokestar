import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { it } from "node:test";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { PlayerProvider, usePlayer } from "../player/PlayerProvider";
import { RewardsFeature } from "./RewardsFeature";
import { useQuestRewards } from "./useQuestRewards";
import type { GiftClaim } from "./types";
import type { ToastNotice } from "../components/ToastFeed";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://example.test/?rewardsView=gifts#rewards" });
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document,
  navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node,
  sessionStorage: dom.window.sessionStorage, crypto: webcrypto, matchMedia: () => ({ matches: false }) })) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}
const { render, cleanup, fireEvent, waitFor } = await import("@testing-library/react");

it("recovers the exact daily gift after a lost reply and reload without claiming trainer levels", async () => {
  const originalFetch = globalThis.fetch;
  const notices: ToastNotice[] = [];
  const commands: GiftClaim[] = [];
  const saved = [{ kind: "money", quantity: 900 }, { kind: "item", name: "Great Ball", quantity: 5, icon: "great-ball.png" }];
  const resetAt = Date.now() + 90 * 60000;
  const json = (data: object) => new Response(JSON.stringify({ discordUserId: "alice", ...data }));
  globalThis.fetch = async (path, init) => {
    if (init?.method === "POST") {
      assert.equal(path, "/api/player/gifts");
      commands.push(JSON.parse(String(init.body)));
      if (commands.length === 1) throw new TypeError("Lost reply");
      return json({ summary: "Daily gift", rewards: saved });
    }
    return json({ day: 20000, daily: [], achievements: [], available: false, gifts: {
      resetAt,
      daily: { celebi: true, claimed: commands.length > 0, rewards: commands.length ? saved : [
        { kind: "item", name: "Random Poké Balls", quantity: 5, icon: "poke-ball.png" },
      ] },
      levels: { level: 5, available: [4, 5], claimed: [2, 3], rewards: [{ kind: "money", quantity: 1400 }] },
    } });
  };
  function Harness() {
    const player = usePlayer();
    player.client.setDefaultOptions({ queries: { ...player.client.getDefaultOptions().queries, gcTime: 0 } });
    const rewards = useQuestRewards(true, entries => notices.push(...entries));
    return createElement(RewardsFeature, { rewards, skipped: false, resume() {} });
  }
  const mount = () => render(createElement(PlayerProvider, {
    userId: "alice", trainer: null, onAccountChanged() {}, children: createElement(Harness),
  }));
  try {
    const initial = mount();
    fireEvent.click(await initial.findByRole("button", { name: "Claim daily gift" }));
    assert.ok(await initial.findByText(/Couldn't confirm the claim/));
    assert.ok(initial.getByText("Resets in 1h 30m"));
    assert.ok(initial.getByText("Levels 4–5"));
    assert.equal(initial.container.querySelector("details"), null);
    assert.equal(commands.length, 1);
    assert.equal(notices.length, 0);
    initial.unmount();
    const restored = mount();
    assert.ok(await restored.findByText("Great Ball"));
    assert.ok(restored.getByRole("button", { name: "Claim level rewards" }).hasAttribute("disabled"));
    fireEvent.click(restored.getByRole("button", { name: "Check result" }));
    await waitFor(() => assert.equal(notices.length, 1));
    assert.deepEqual(commands[1], commands[0]);
    assert.equal(commands[0].kind, "daily");
    assert.deepEqual(commands[0].levels, []);
    assert.deepEqual(notices[0], { id: commands[0].requestId, kind: "reward", title: "Rewards claimed",
      summary: "Daily gift", rewards: saved });
    assert.equal(restored.queryByRole("button", { name: "Check result" }), null);
    assert.ok(!restored.getByRole("button", { name: "Claim level rewards" }).hasAttribute("disabled"));
  } finally {
    cleanup();
    globalThis.fetch = originalFetch;
    dom.window.sessionStorage.clear();
  }
});
