import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { createElement, StrictMode } from "react";
import { JSDOM } from "jsdom";
import { SoundPlayer } from "../battles/audio/SoundPlayer";
import { ToastFeed } from "../components/ToastFeed";
import type { ToastNotice } from "../components/ToastFeed";
import { AudioSettingsProvider, SettingsMenu } from "./AudioSettings";

const dom = new JSDOM("<!doctype html><body></body>", { url: "https://example.test/", pretendToBeVisual: true });
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document,
  navigator: dom.window.navigator, localStorage: dom.window.localStorage, Element: dom.window.Element,
  HTMLElement: dom.window.HTMLElement, AudioContext: class {} })) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}
const { render, cleanup, fireEvent, act, waitFor } = await import("@testing-library/react");
const played: string[] = [];
const originalPlay = SoundPlayer.prototype.play;
const originalUnlock = SoundPlayer.prototype.unlock;
beforeEach(() => {
  played.length = 0;
  SoundPlayer.prototype.unlock = async () => true;
  SoundPlayer.prototype.play = async ({ clip }) => { played.push(clip.src); return true; };
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  SoundPlayer.prototype.play = originalPlay;
  SoundPlayer.prototype.unlock = originalUnlock;
});

const withSound = (child: React.ReactNode) =>
  createElement(StrictMode, null, createElement(AudioSettingsProvider, { children: child }));

it("plays once per enabled control, including nested icons and keyboard clicks, and respects mute", async () => {
  const page = render(withSound(createElement("main", null,
    createElement(SettingsMenu),
    createElement("button", null, createElement("span", null, "Go")),
    createElement("button", { disabled: true }, "Disabled"),
    createElement("a", { href: "#more", "aria-disabled": true }, "Unavailable"),
    createElement("p", null, "Text"))));
  await act(async () => {
    fireEvent.click(page.getByText("Go"));
    fireEvent.click(page.getByRole("button", { name: "Go" }), { detail: 0 });
    fireEvent.click(page.getByText("Disabled"));
    fireEvent.click(page.getByText("Unavailable"));
    fireEvent.click(page.getByText("Text"));
    fireEvent.click(page.getByLabelText("Settings"));
  });
  assert.deepEqual(played, Array(3).fill("/audio/select.wav"));
  fireEvent.click(page.getByRole("checkbox"));
  await act(async () => { fireEvent.click(page.getByText("Go")); });
  assert.equal(played.length, 3);
  fireEvent.click(page.getByRole("checkbox"));
  fireEvent.change(page.getByLabelText("Sound effects volume"), { target: { value: "0" } });
  await act(async () => { fireEvent.click(page.getByText("Go")); });
  assert.equal(played.length, 3);
});

it("plays only the visible receipt, once per toast, and leaves errors silent", async () => {
  const reward: ToastNotice = { id: "one", kind: "reward", title: "Rewards", rewards: [{ kind: "money", quantity: 5 }] };
  const level: ToastNotice = { id: "two", kind: "levelUp", name: "Pikachu", fromLevel: 2, toLevel: 3 };
  const failure: ToastNotice = { id: "three", kind: "error", title: "Failed" };
  const feed = (notices: ToastNotice[]) => withSound(createElement(ToastFeed, { notices, dismiss() {} }));
  const page = render(feed([reward, level, failure]));
  await waitFor(() => assert.equal(played.length, 1));
  page.rerender(feed([{ ...reward }, level, failure]));
  assert.deepEqual(played, ["/audio/reward.mp3"]);
  page.rerender(feed([level, failure]));
  await waitFor(() => assert.equal(played.length, 2));
  page.rerender(feed([failure]));
  await act(async () => {});
  assert.deepEqual(played, ["/audio/reward.mp3", "/audio/level-up.mp3"]);
});
