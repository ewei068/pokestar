import { lazy, Suspense, useCallback } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { BattleFeature } from "./battles/BattleFeature";
import { AudioSettingsProvider } from "./settings/AudioSettings";
import { LoginScreen } from "./auth/LoginScreen";
import { isHomeVisit } from "./auth/loginState";
import { useAuth } from "./auth/useAuth";
import { SiteShell, UnavailablePage } from "./navigation/SiteShell";
import { TrainerAccount, TrainerResources, TrainerStatus } from "./trainer/TrainerAccount";
import { PlayerProvider, usePlayer } from "./player/PlayerProvider";
import { PlayFeature } from "./play/PlayFeature";
import { CollectionFeature } from "./player/CollectionFeature";
import { CraftingFeature, MorePage } from "./crafting/CraftingFeature";
import { ShopFeature } from "./shop/ShopFeature";
import { isCraftingRoute, isShopRoute, rewardsHref } from "./navigation/routes";
import { CatchFeature } from "./catch/CatchFeature";
import { BagFeature } from "./bag/BagFeature";
import { RewardsFeature } from "./rewards/RewardsFeature";
import { ToastFeed, useToastQueue } from "./components/ToastFeed";
import type { ToastNotice } from "./components/ToastFeed";
import { useQuestRewards } from "./rewards/useQuestRewards";

import { TutorialPointer, useTutorialGuidance } from "./rewards/TutorialPointer";
import { tutorialLessons } from "./rewards/tutorialLessons";

type Auth = ReturnType<typeof useAuth>;
const HomePage = lazy(() => import("./auth/home/HomePage").then(module => ({ default: module.HomePage })));
const ReadyContent = ({ auth }: { auth: Auth }) => {
  const data = usePlayer();
  const writing = useIsMutating({ mutationKey: [...data.prefix, "interaction"] }) > 0;
  const profile = useQuery({ ...data.trainer(), enabled: !writing && auth.pending !== "logout" });
  const trainer = { profile: profile.data ?? null, loading: profile.isPending, userId: data.userId };
  const toasts = useToastQueue();
  const rewards = useQuestRewards(Boolean(trainer.profile) && auth.pending !== "logout", toasts.enqueue);
  const tutorial = rewards.catalog.data?.tutorial;
  const guidance = useTutorialGuidance(data.userId, rewards.catalog.isRefetchError ? undefined : tutorial);
  const cue = guidance.cue;
  const lesson = cue && tutorialLessons[cue.id];
  const rewardsHrefOverride = cue && (cue.state === "complete" || !lesson?.page) ?
    rewardsHref(new URL(window.location.href), "tutorial", cue.id) :
    lesson?.gifts || rewards.giftsAvailable ? rewardsHref(new URL(window.location.href), "gifts") : undefined;
  const enqueue = toasts.enqueue;
  const announceBattleCompletion = useCallback((notices: readonly ToastNotice[]) => {
    enqueue(notices);
    data.refreshProgress();
  }, [data, enqueue]);
  const retry = () => { void profile.refetch(); };
  const account = <TrainerAccount {...trainer} pending={auth.pending === "logout"} onRetry={retry}
    onSignOut={() => { data.dispose(); void auth.signOut(); }} />;
  return <><SiteShell account={account} resources={<TrainerResources {...trainer} />}
    rewardsHrefOverride={rewardsHrefOverride}
    rewardsAvailable={auth.pending !== "logout" && Boolean(rewards.giftsAvailable || rewards.catalog.data?.available ||
      tutorial?.stages.some(stage => stage.state === "complete"))}>{route => {
    if (!trainer.profile) return <TrainerStatus loading={trainer.loading} pending={auth.pending === "logout"} onRetry={retry} />;
    const pointer = <TutorialPointer key={guidance.cue?.id} route={route} guidance={guidance} />;
    if (route.page === "more") {
      const url = new URL(window.location.href);
      if (isCraftingRoute(url)) return <CraftingFeature />;
      if (isShopRoute(url)) return <ShopFeature enqueue={enqueue} />;
      return <><MorePage />{pointer}</>;
    }
    if (route.page === "catch") return <><CatchFeature />{pointer}</>;
    if (route.page === "bag") return <BagFeature />;
    if (route.page === "rewards") return <RewardsFeature rewards={rewards} skipped={guidance.skipped} resume={guidance.resume} />;
    return route.page === "pokemon" ? <><CollectionFeature />{pointer}</> : route.battleId ? <BattleFeature key={route.battleId} battleId={route.battleId} onCompletion={announceBattleCompletion} /> : <><PlayFeature />{pointer}</>;
  }}</SiteShell>
  {auth.pending !== "logout" && <ToastFeed notices={toasts.notices} dismiss={toasts.dismiss} />}
  </>;
};

const AppContent = () => {
  const auth = useAuth();
  const { state, pending, retry } = auth;
  if (state.kind === "ready") return <PlayerProvider key={state.userId} userId={state.userId}
    trainer={state.trainer} onAccountChanged={auth.refreshSession}><ReadyContent auth={auth} /></PlayerProvider>;
  if (state.kind === "login" && !state.error && isHomeVisit(window.location)) {
    return <Suspense fallback={<p role="status">Loading Pokestar…</p>}>
      <HomePage onSignIn={retry} pending={pending === "login"} />
    </Suspense>;
  }
  return <SiteShell>{route => {
    const url = new URL(window.location.href);
    if (route.page === "more" && !isCraftingRoute(url) && !isShopRoute(url)) return <MorePage />;
    if (route.page === "bag") return <UnavailablePage page={route.page} />;
    return state.kind === "loading" ? <TrainerStatus loading pending={pending === "logout"} onRetry={retry} /> :
      <LoginScreen error={state.error} pending={pending} onRetry={retry} homeHref={import.meta.env?.BASE_URL || "/"} />;
  }}</SiteShell>;
};

export const App = () => <AudioSettingsProvider><AppContent /></AudioSettingsProvider>;
