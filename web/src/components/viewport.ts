// iOS Chrome can clip fixed layers when scrolling the document. Its game
// shell scrolls internally, so route changes and tutorial alignment use it too.
export function pageScroller() {
  const app = document.querySelector<HTMLElement>(".app.ios-chrome");
  return app && window.getComputedStyle(app).overflowY === "auto" ? app : window;
}

export function pageScrollTop() {
  const scroller = pageScroller();
  return "scrollTop" in scroller ? scroller.scrollTop : scroller.scrollY;
}

// Both fixed elements and getBoundingClientRect use layout viewport coordinates.
export function visibleBounds() {
  const visual = window.visualViewport;
  const left = visual?.offsetLeft ?? 0;
  const top = visual?.offsetTop ?? 0;
  return { left, top, right: left + (visual?.width ?? innerWidth), bottom: top + (visual?.height ?? innerHeight) };
}
