// Both fixed elements and getBoundingClientRect use layout viewport coordinates.
export function visibleBounds() {
  const visual = window.visualViewport;
  const left = visual?.offsetLeft ?? 0;
  const top = visual?.offsetTop ?? 0;
  return { left, top, right: left + (visual?.width ?? innerWidth), bottom: top + (visual?.height ?? innerHeight) };
}
