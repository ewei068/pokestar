import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { JSDOM } from "jsdom";
import { useBattleTutorial } from "./useBattleTutorial";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://play.example/" });
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document,
  navigator: dom.window.navigator, localStorage: dom.window.localStorage })) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}
const { renderHook, cleanup, act } = await import("@testing-library/react");
const key = "battle-tour";
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("waits for a playable turn and records only a shown cue, even if the player leaves immediately", () => {
  const mount = (turn: string | null) => renderHook((scope: string | null) => useBattleTutorial(key, scope),
    { initialProps: turn });
  const first = mount(null);
  assert.equal(first.result.current.step, null);
  first.rerender("one");
  assert.equal(first.result.current.step, "team");
  first.unmount();
  assert.equal(localStorage.getItem(key), null);
  const second = mount("two");
  act(() => second.result.current.markSeen());
  assert.equal(second.result.current.step, "team");
  second.unmount();
  assert.equal(mount("three").result.current.step, null);
});

it("follows early move selection and cancellation, then stops when the player chooses a target", () => {
  const { result } = renderHook(() => useBattleTutorial(key, "turn"));
  act(() => result.current.markSeen());
  act(() => result.current.selectMove("quickattack"));
  assert.equal(result.current.step, "inspect");
  act(() => result.current.selectMove(null));
  assert.equal(result.current.step, "moves");
  act(() => result.current.selectMove("eruption"));
  act(() => result.current.next());
  assert.equal(result.current.step, "target");
  act(() => result.current.end());
  act(() => result.current.selectMove(null));
  assert.equal(result.current.step, null);
});

it("ends guidance when the turn changes without resetting the browser preference", () => {
  const { result, rerender } = renderHook((turn: string | null) => useBattleTutorial(key, turn),
    { initialProps: "first" as string | null });
  act(() => result.current.markSeen());
  act(() => result.current.next());
  assert.equal(result.current.step, "opponent");
  rerender(null);
  assert.equal(result.current.step, null);
  rerender("next");
  assert.equal(result.current.step, null);
});
