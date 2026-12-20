import { useCallback } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { BattleFeature } from "./battles/BattleFeature";
import { AudioSettingsProvider } from "./settings/AudioSettings";
import { LoginScreen } from "./auth/LoginScreen";
import { useAuth } from "./auth/useAuth";
import { SiteShell, UnavailablePage } from "./navigation/SiteShell";
import { TrainerAccount, TrainerResources, TrainerStatus } from "./trainer/TrainerAccount";
import { PlayerProvider, usePlayer } from "./player/PlayerProvider";
import { PlayFeature } from "./play/PlayFeature";
import { CollectionFeature } from "./player/CollectionFeature";
import { CraftingFeature, MorePage } from "./crafting/CraftingFeature";
import { isCraftingRoute } from "./navigation/routes";
import { CatchFeature } from "./catch/CatchFeature";
import { BagFeature } from "./bag/BagFeature";
import { RewardsFeature } from "./rewards/RewardsFeature";
import { ToastFeed, useToastQueue } from "./components/ToastFeed";
import type { ToastNotice } from "./components/ToastFeed";
import { useQuestRewards } from "./rewards/useQuestRewards";

type Auth = ReturnType<typeof useAuth>;
const ReadyContent = ({ auth }: { auth: Auth }) => {
  const data = usePlayer();
  const writing = useIsMutating({ mutationKey: [...data.prefix, "interaction"] }) > 0;
  const profile = useQuery({ ...data.trainer(), enabled: !writing && auth.pending !== "logout" });
  const trainer = { profile: profile.data ?? null, loading: profile.isPending, userId: data.userId };
  const toasts = useToastQueue();
  const rewards = useQuestRewards(Boolean(trainer.profile) && auth.pending !== "logout", toasts.enqueue);
  const enqueue = toasts.enqueue;
  const announceBattleCompletion = useCallback((notices: readonly ToastNotice[]) => {
    enqueue(notices);
    data.refreshBattleProgress();
  }, [data, enqueue]);
  const retry = () => { void profile.refetch(); };
  const account = <TrainerAccount {...trainer} pending={auth.pending === "logout"} onRetry={retry}
    onSignOut={() => { data.dispose(); void auth.signOut(); }} />;
  return <><SiteShell account={account} resources={<TrainerResources {...trainer} />}
    rewardsAvailable={auth.pending !== "logout" && rewards.catalog.data?.available}>{route => {
    if (!trainer.profile) return <TrainerStatus loading={trainer.loading} pending={auth.pending === "logout"} onRetry={retry} />;
    if (route.page === "more") return isCraftingRoute(new URL(window.location.href)) ? <CraftingFeature /> : <MorePage />;
    if (route.page === "catch") return <CatchFeature />;
    if (route.page === "bag") return <BagFeature />;
    if (route.page === "rewards") return <RewardsFeature rewards={rewards} />;
    return route.page === "pokemon" ? <CollectionFeature /> : route.battleId ? <BattleFeature key={route.battleId} battleId={route.battleId} onCompletion={announceBattleCompletion} /> : <PlayFeature />;
  }}</SiteShell>
  {auth.pending !== "logout" && <ToastFeed notices={toasts.notices} dismiss={toasts.dismiss} />}
  </>;
};

const AppContent = () => {
  const auth = useAuth();
  const { state, pending, retry } = auth;
  if (state.kind === "ready") return <PlayerProvider key={state.userId} userId={state.userId}
    trainer={state.trainer} onAccountChanged={auth.refreshSession}><ReadyContent auth={auth} /></PlayerProvider>;
  return <SiteShell>{route => {
    if (route.page === "more" && !isCraftingRoute(new URL(window.location.href))) return <MorePage />;
    if (route.page === "bag") return <UnavailablePage page={route.page} />;
    return state.kind === "loading" ? <TrainerStatus loading pending={pending === "logout"} onRetry={retry} /> :
      <LoginScreen error={state.error} pending={pending} onRetry={retry} homeHref={import.meta.env?.BASE_URL || "/"} />;
  }}</SiteShell>;
};

export const App = () => <AudioSettingsProvider><AppContent /></AudioSettingsProvider>;
