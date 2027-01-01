import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { pageScroller, visibleBounds } from "../components/viewport";
import { SettingsMenu } from "../settings/AudioSettings";
import { DiscordLink } from "./DiscordLink";
import { isAboutRoute, isCraftingRoute, isShopRoute, mainPages, navigationHref, routeHref } from "./routes";
import type { SitePage, SiteRoute } from "./routes";
import { SiteIcon } from "./SiteIcon";
import { useSiteRoute } from "./useSiteRoute";

export const pageLabels: Record<SitePage, string> = {
  play: "Play", pokemon: "Pokémon", catch: "Catch", rewards: "Rewards", more: "More", bag: "Bag",
};

export const SiteShell = ({ children, account, resources, rewardsAvailable, rewardsHrefOverride }: {
  children: ReactNode | ((route: SiteRoute) => ReactNode); account?: ReactNode; resources?: ReactNode; rewardsAvailable?: boolean; rewardsHrefOverride?: string;
}) => {
  const { route, followLink } = useSiteRoute();
  const content = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const iosChrome = /\bCriOS\//.test(window.navigator.userAgent);
  useLayoutEffect(() => {
    if (iosChrome) return;
    const bar = navigation.current!;
    const shell = bar.closest<HTMLElement>(".app")!;
    const visual = window.visualViewport;
    if (!visual) return;
    let inset = 0;
    let frame = 0;
    const update = () => {
      frame = 0;
      // Some browsers already move fixed elements with their controls. Measure
      // the remaining gap, accounting for the inset applied on the last frame.
      const next = visual.scale === 1 && window.getComputedStyle(bar).position === "fixed" ?
        Math.round(bar.getBoundingClientRect().bottom + inset - visibleBounds().bottom) : 0;
      if (next === inset) return;
      inset = next;
      shell.style.setProperty("--system-bar-inset", `${inset}px`);
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    visual.addEventListener("resize", schedule);
    visual.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule);
    window.addEventListener("pageshow", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      visual.removeEventListener("resize", schedule);
      visual.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pageshow", schedule);
      shell.style.removeProperty("--system-bar-inset");
    };
  }, [iosChrome]);
  const currentUrl = new URL(window.location.href);
  const title = route.battleId ? "Battle" : isAboutRoute(currentUrl) ? "About" :
    isCraftingRoute(currentUrl) ? "Crafting" : isShopRoute(currentUrl) ? "Pokemart" : pageLabels[route.page];
  const previous = useRef({ route, title });
  useEffect(() => {
    document.title = `${title} | Pokestar`;
    if (previous.current.title !== title || previous.current.route.page !== route.page ||
      previous.current.route.battleId !== route.battleId) {
      content.current?.focus();
      pageScroller().scrollTo(0, 0);
    }
    previous.current = { route, title };
  }, [route, title]);
  return <div className={iosChrome ? "app ios-chrome" : "app"} onClick={followLink}>
    <a className="skip-link" href="#site-content" onClick={(event) => {
      event.preventDefault();
      content.current?.focus();
    }}>Skip to content</a>
    <header className={`site-header${resources ? " has-trainer" : ""}`}>
      <a href={routeHref(currentUrl, { page: "play", battleId: null })} className="brand" aria-label="Pokestar · Play">
        <span className="brand-mark" aria-hidden="true">✦</span>Pokestar</a>
      {resources}
      <div className="site-controls">
        <DiscordLink iconOnly />
        <a data-tutorial-nav="bag" className="icon-button bag-link" href={navigationHref(currentUrl, "bag")}
          aria-label="Bag" aria-current={route.page === "bag" ? "page" : undefined}><SiteIcon name="bag" /></a>
        {account}
        <SettingsMenu />
      </div>
    </header>
    <div className="site-layout">
      <nav ref={navigation} className="system-bar" aria-label="Main navigation">
        {mainPages.map(page => <a key={page} data-tutorial-nav={page} href={(page === "rewards" && rewardsHrefOverride) || navigationHref(currentUrl, page)}
          aria-current={route.page === page ? "page" : undefined}
          aria-label={page === "rewards" && rewardsAvailable ? "Rewards, rewards available" : undefined}>
          <SiteIcon name={page} /><span className="nav-label">{pageLabels[page]}
            {page === "rewards" && rewardsAvailable && <span className="nav-rewards-dot" aria-hidden="true" />}</span>
          <span className="nav-arrow" aria-hidden="true">›</span>
        </a>)}
      </nav>
      <div className="site-content" id="site-content" ref={content} tabIndex={-1}>{typeof children === "function" ? children(route) : children}</div>
    </div>
  </div>;
};

const availability: Record<Exclude<SitePage, "play" | "rewards">, string> = {
  pokemon: "Your Pokémon collection isn't available on the web yet. Manage your Pokémon in Discord.",
  catch: "Catching Pokémon isn't available on the web yet. Catch Pokémon in Discord.",
  more: "More activities will be available here as they come to the web. Keep playing in Discord.",
  bag: "Your Bag isn't available on the web yet. Use your items in Discord.",
};

export const UnavailablePage = ({ page }: { page: Exclude<SitePage, "play" | "rewards"> }) => (
  <main className="page-shell destination-page">
    <h1>{pageLabels[page]}</h1>
    <section className="site-panel availability-panel">
      <SiteIcon name={page} /><h2>Not on the web yet</h2><p>{availability[page]}</p>
      <a className="primary-button" href={routeHref(new URL(window.location.href), { page: "play", battleId: null })}>Back to Play <span aria-hidden="true">→</span></a>
    </section>
  </main>
);
