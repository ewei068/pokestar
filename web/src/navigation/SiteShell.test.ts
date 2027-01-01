import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterEach, describe, it } from "node:test";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { SiteShell, UnavailablePage } from "./SiteShell";
import { AudioSettingsProvider } from "../settings/AudioSettings";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://example.test/pokestar/?battle=first" });
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document,
  navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, localStorage: dom.window.localStorage })) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}
dom.window.scrollTo = () => {};
const { render, cleanup, act, waitFor } = await import("@testing-library/react");
const userEvent = (await import("@testing-library/user-event")).default;
afterEach(() => { cleanup(); dom.window.localStorage.clear(); dom.reconfigure({ url: "https://example.test/pokestar/?battle=first" }); });

const shell = (rewardsAvailable = false) => createElement(AudioSettingsProvider, { children: createElement(SiteShell, {
  rewardsAvailable,
  children: route => route.page === "play"
    ? createElement("main", {}, createElement("h1", {}, route.battleId ? `Battle ${route.battleId}` : "Play"),
      createElement("a", { href: "/pokestar/?battle=second" }, "Open second battle"))
    : route.page === "rewards" ? createElement("h1", {}, "Rewards")
      : createElement(UnavailablePage, { page: route.page }),
}) });

describe("Jewel navigation", () => {
  it("returns the iOS Chrome scroll container to the top when switching pages", async () => {
    Object.defineProperty(window.navigator, "userAgent", { configurable: true, value: "Mozilla/5.0 (iPhone) CriOS/145.0" });
    const style = document.createElement("style");
    style.textContent = ".app.ios-chrome { overflow-y: auto; }";
    document.head.append(style);
    try {
      const page = render(shell());
      const app = page.getByRole("navigation").closest<HTMLElement>(".app")!;
      app.scrollTop = 420;
      app.scrollTo = () => { app.scrollTop = 0; };
      await userEvent.setup({ document: dom.window.document }).click(page.getByRole("link", { name: "Rewards" }));
      assert.equal(app.scrollTop, 0);
      assert.ok(page.getByRole("heading", { name: "Rewards" }));
    } finally {
      style.remove();
      Reflect.deleteProperty(window.navigator, "userAgent");
    }
  });

  it("tracks both directions of a visible viewport change without accumulating the inset", () => {
    const visual = Object.assign(new dom.window.EventTarget(), {
      offsetLeft: 0, offsetTop: 0, width: 390, height: 844, scale: 1,
    });
    const style = document.createElement("style");
    style.textContent = ".system-bar { position: fixed; }";
    document.head.append(style);
    Object.defineProperty(window, "visualViewport", { configurable: true, value: visual });
    let frame: FrameRequestCallback | undefined;
    Object.assign(window, {
      requestAnimationFrame: (callback: FrameRequestCallback) => { frame = callback; return 1; },
      cancelAnimationFrame: () => { frame = undefined; },
    });
    try {
      const page = render(shell());
      const nav = page.getByRole("navigation");
      const app = nav.closest<HTMLElement>(".app")!;
      const inset = () => parseFloat(app.style.getPropertyValue("--system-bar-inset")) || 0;
      nav.getBoundingClientRect = () => new dom.window.DOMRect(0, 776 - inset(), 390, 68);
      const change = (event: string, height: number, offsetTop: number) => {
        Object.assign(visual, { height, offsetTop });
        visual.dispatchEvent(new dom.window.Event(event));
        assert.ok(frame);
        frame(0);
      };
      change("resize", 764, 0);
      assert.equal(inset(), 80);
      change("scroll", 764, 30);
      assert.equal(inset(), 50);
      change("resize", 904, 0);
      assert.equal(inset(), -60);
      change("resize", 844, 0);
      assert.equal(inset(), 0);
      page.unmount();
      assert.equal(app.style.getPropertyValue("--system-bar-inset"), "");
    } finally {
      cleanup();
      style.remove();
      Reflect.deleteProperty(window, "visualViewport");
      for (const key of ["requestAnimationFrame", "cancelAnimationFrame"]) {
        Reflect.deleteProperty(window, key);
      }
    }
  });

  it("opens the support server invite from the header without leaving the current battle", async () => {
    const { SUPPORT_SERVER_INVITE } = createRequire(import.meta.url)("../../../src/config/helpConfig.js");
    const page = render(shell());
    const link = page.getByRole("link", { name: "Join our Discord" });
    assert.equal(link.getAttribute("href"), SUPPORT_SERVER_INVITE);
    assert.equal(link.getAttribute("target"), "_blank");
    await userEvent.setup({ document: dom.window.document }).click(link);
    assert.equal(dom.window.location.search, "?battle=first");
  });

  it("closes an owned upgrade subview and notifies its URL consumers", async () => {
    dom.reconfigure({ url: "https://example.test/pokestar/?owned=one&upgrade=train&item=0&unrelated=one#pokemon" });
    let changes = 0;
    const changed = () => { changes++; };
    dom.window.addEventListener("popstate", changed);
    try {
      const page = render(shell());
      const user = userEvent.setup({ document: dom.window.document });
      await user.click(page.getByRole("link", { name: "Pokémon" }));
      assert.equal(dom.window.location.search, "?owned=one");
      assert.equal(changes, 1);
      assert.equal(dom.window.location.hash, "#pokemon");
    } finally { dom.window.removeEventListener("popstate", changed); }
  });
  it("navigates in place, restores a direct battle with Back, and follows another battle link", async () => {
    const page = render(shell());
    const user = userEvent.setup({ document: dom.window.document });
    assert.ok(page.getByRole("heading", { name: "Battle first" }));
    await user.click(page.getByRole("link", { name: "Pokémon" }));
    assert.equal(dom.window.location.pathname, "/pokestar/");
    assert.equal(dom.window.location.hash, "#pokemon");
    assert.equal(dom.window.location.search, "");
    assert.ok(page.getByRole("heading", { name: "Pokémon" }));
    assert.equal(dom.window.document.activeElement?.id, "site-content");
    await act(async () => { dom.window.history.back(); });
    await waitFor(() => assert.ok(page.getByRole("heading", { name: "Battle first" })));
    await user.click(page.getByRole("link", { name: "Open second battle" }));
    assert.ok(page.getByRole("heading", { name: "Battle second" }));
    assert.equal(dom.window.document.title, "Battle | Pokestar");
  });

  it("clears Play filters from other destinations and restores them with browser Back", async () => {
    const encounter = "/pokestar/?playView=trainers&npc=blue&difficulty=hard#play";
    dom.reconfigure({ url: `https://example.test${encounter}` });
    const page = render(shell());
    const user = userEvent.setup({ document: dom.window.document });
    await user.click(page.getByRole("link", { name: "Pokémon" }));
    assert.equal(dom.window.location.href, "https://example.test/pokestar/#pokemon");
    await act(async () => { dom.window.history.back(); });
    await waitFor(() => assert.equal(dom.window.location.href, `https://example.test${encounter}`));
  });

  it("uses native keyboard links and truthful destinations without making requests", async () => {
    const originalFetch = globalThis.fetch;
    let requests = 0;
    globalThis.fetch = async () => { requests++; throw new Error("Unexpected request"); };
    try {
      const page = render(shell());
      const user = userEvent.setup({ document: dom.window.document });
      assert.deepEqual([...page.getByRole("navigation").querySelectorAll("a")].map(a => a.textContent?.replace("›", "")),
        ["Play", "Pokémon", "Catch", "Rewards", "More"]);
      page.getByRole("link", { name: "Rewards" }).focus();
      await user.keyboard("{Enter}");
      assert.ok(page.getByRole("heading", { name: "Rewards" }));
      assert.equal(page.getByRole("link", { name: "Rewards" }).getAttribute("aria-current"), "page");
      await user.click(page.getByRole("link", { name: "Skip to content" }));
      assert.equal(dom.window.location.hash, "#rewards");
      assert.equal(dom.window.document.activeElement?.id, "site-content");
      await user.click(page.getByRole("link", { name: "Bag" }));
      assert.ok(page.getByRole("heading", { name: "Bag" }));
      assert.equal(requests, 0);
    } finally { globalThis.fetch = originalFetch; }
  });

  it("keeps the claimable badge visible across navigation and removes it when rewards clear", async () => {
    const page = render(shell(true));
    const user = userEvent.setup({ document: dom.window.document });
    await user.click(page.getByRole("link", { name: "Rewards, rewards available" }));
    assert.ok(page.getByRole("heading", { name: "Rewards" }));
    await user.click(page.getByRole("link", { name: "Play" }));
    assert.ok(page.getByRole("link", { name: "Rewards, rewards available" }).querySelector(".nav-rewards-dot"));
    page.rerender(shell());
    assert.equal(page.getByRole("link", { name: "Rewards" }).querySelector(".nav-rewards-dot"), null);
  });

  it("keeps audio preferences under the cog, persists them and closes with Escape", async () => {
    const page = render(shell());
    const user = userEvent.setup({ document: dom.window.document });
    const cog = page.getByLabelText("Settings");
    await user.click(cog);
    await user.click(page.getByRole("checkbox", { name: "Mute all audio" }));
    assert.equal(JSON.parse(dom.window.localStorage.getItem("pokestar:audio-settings")!).muted, true);
    await user.keyboard("{Escape}");
    assert.equal(cog.parentElement?.hasAttribute("open"), false);
    assert.equal(dom.window.document.activeElement, cog);
  });

  it("reacts to hash navigation and recovers unknown destinations to Play", async () => {
    const page = render(shell());
    await act(async () => { dom.window.location.hash = "#catch"; });
    await waitFor(() => assert.ok(page.getByRole("heading", { name: "Catch" })));
    await act(async () => { dom.window.location.hash = "#unknown"; });
    await waitFor(() => assert.ok(page.getByRole("heading", { name: "Battle first" })));
    assert.equal(page.getByRole("link", { name: "Play" }).getAttribute("aria-current"), "page");
  });
});
