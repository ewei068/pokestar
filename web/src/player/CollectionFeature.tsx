import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { ApiError } from "../http";
import { pageScroller, pageScrollTop } from "../components/viewport";
import { PartyPresetsFeature } from "../collection/PartyPresetsFeature";
import { CollectionWorkspace } from "../collection/CollectionWorkspace";
import { ReleaseReview } from "../collection/ReleaseReview";
import { useCollectionActions } from "../collection/useCollectionActions";
import { usePlayer } from "./PlayerProvider";
import { partyPresetsHref, pokemonHref, pokemonUpgradeHref, pokemonUpgradeTabs, readOwnedPokemon, readPartyPreset, readPokemonUpgrade } from "../navigation/routes";
import { PokemonUpgradeWorkspace } from "../upgrades/PokemonUpgradeWorkspace";
import { EquipmentFeature } from "../upgrades/EquipmentFeature";
import type { PokemonUpgradeRoute } from "../navigation/routes";
import { ItemNatureFeature } from "../upgrades/ItemNatureFeature";
import { TransformationFeature } from "../upgrades/TransformationFeature";
import { TrainingFeature } from "../upgrades/TrainingFeature";
import type { CollectionQuery, PlayerOperation } from "./types";

const upgradeFeatures = {
  train: TrainingFeature,
  build: ItemNatureFeature,
  equipment: EquipmentFeature,
  transformation: TransformationFeature,
};

const selectionFromUrl = () => readOwnedPokemon(new URL(window.location.href));
const initialQuery: CollectionQuery = { page: 1, pageSize: 24, search: "", sort: "recent", order: "asc" };
const operationError = (error: unknown) => {
  if (error instanceof ApiError && error.status < 500) {
    if (error.code === "party_changed") return "Your party changed. Check the refreshed positions and choose again.";
    if (error.status === 429) return "Too many requests. Wait a moment, then try again.";
    if (error.status === 404) return "This Pokémon is no longer in your collection.";
    if (error.code === "account_changed" || error.status === 401) return "Your session changed. Loading your account…";
    return "That change couldn't be made. Check your party and choose again.";
  }
  return "The request may have completed. Check your refreshed collection before trying again.";
};

export const CollectionFeature = () => {
  const data = usePlayer();
  const [query, setQuery] = useState<CollectionQuery>(initialQuery);
  const [selectedId, setSelectedId] = useState<string | null>(selectionFromUrl);
  const [upgrade, setUpgrade] = useState(() => readPokemonUpgrade(new URL(window.location.href)));
  const [presetNumber, setPresetNumber] = useState(() => readPartyPreset(new URL(window.location.href)));
  const presetsOpen = presetNumber !== null;
  const subpage = presetsOpen ? "presets" : upgrade ? "upgrade" : null;
  const [message, setMessage] = useState<string | null>(null);
  const collectionView = useRef<HTMLDivElement>(null);
  const returnContext = useRef<{ href: string; focus: HTMLElement | null; scroll: number; panels: number[] } | null>(null);
  const previousSubpage = useRef(subpage);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const sync = () => {
      setSelectedId(selectionFromUrl());
      setUpgrade(readPokemonUpgrade(new URL(window.location.href)));
      setPresetNumber(readPartyPreset(new URL(window.location.href)));
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => { mounted.current = false; window.removeEventListener("popstate", sync); window.removeEventListener("hashchange", sync); };
  }, []);
  useEffect(() => {
    if (subpage || upgrade) {
      document.querySelector<HTMLElement>(presetsOpen ? ".party-presets h1" : ".pokemon-upgrade-workspace h1")?.focus({ preventScroll: true });
    } else if (previousSubpage.current && returnContext.current) {
      const context = returnContext.current;
      const timer = window.setTimeout(() => {
        collectionView.current?.querySelectorAll<HTMLElement>(".collection-grid-scroll, .collection-inspect-scroll")
          .forEach((panel, index) => { panel.scrollTop = context.panels[index] || 0; });
        if (context.focus?.isConnected) context.focus.focus({ preventScroll: true });
        pageScroller().scrollTo(0, context.scroll);
      }, 0);
      previousSubpage.current = subpage;
      return () => window.clearTimeout(timer);
    }
    previousSubpage.current = subpage;
  }, [subpage, presetsOpen, upgrade]);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!presetsOpen && url.searchParams.has("upgrade") && !readPokemonUpgrade(url)) {
      window.history.replaceState(window.history.state, "", pokemonHref(url, readOwnedPokemon(url)));
    }
  }, [presetsOpen, upgrade]);
  const mutation = useMutation({ mutationKey: [...data.prefix, "interaction"], mutationFn: (operation: PlayerOperation) => data.perform(operation),
    onError: error => { if (mounted.current) setMessage(operationError(error)); } });
  const collection = useQuery({ ...data.collection(query), placeholderData: keepPreviousData, enabled: !subpage && !mutation.isPending });
  const party = useQuery({ ...data.party(), enabled: !subpage && !mutation.isPending });
  const detail = useQuery({ ...data.pokemon(selectedId || ""), enabled: !subpage && Boolean(selectedId) && !mutation.isPending });
  const [selection, setSelection] = useState<string[] | null>(null);
  const actions = useCollectionActions(collection.data?.pendingRelease, ids => {
    setSelection(null);
    if (selectedId && ids.includes(selectedId)) {
      setSelectedId(null);
      window.history.replaceState(window.history.state, "", pokemonHref(new URL(window.location.href), null));
    }
    setMessage(null);
  });
  useEffect(() => {
    if (!collection.isPlaceholderData && collection.data && query.page > collection.data.totalPages) {
      setQuery({ ...query, page: collection.data.totalPages });
    }
  }, [query, collection.data, collection.isPlaceholderData]);
  const perform = (operation: PlayerOperation) => {
    if (subpage || mutation.isPending) return;
    setMessage(null);
    mutation.mutate(operation);
  };
  const fresh = (key: readonly unknown[]) => {
    const state = data.client.getQueryState(key);
    return state?.status === "success" && !state.isInvalidated && Date.now() - state.dataUpdatedAt < 10000;
  };
  const queryChange = (next: CollectionQuery, explicit: boolean) => {
    if (explicit && mutation.isPending) return;
    if (selection) setSelection([]);
    setQuery(next);
    if (explicit && !fresh(data.collection(next).queryKey)) perform({ kind: "collection", query: next });
  };
  const inspect = (id: string) => {
    if (mutation.isPending) return;
    setSelectedId(id);
    const url = new URL(window.location.href);
    if (readOwnedPokemon(url) !== id) window.history.pushState(null, "", pokemonHref(url, id));
    if (!fresh(data.pokemon(id).queryKey)) perform({ kind: "inspect", pokemonId: id });
  };
  const openSubpage = (href: string, fallbackFocus: string, historyKey: string) => {
    if (mutation.isPending || !collectionView.current) return;
    const focus = document.activeElement instanceof HTMLElement && collectionView.current.contains(document.activeElement)
      ? document.activeElement : collectionView.current.querySelector<HTMLElement>(fallbackFocus);
    returnContext.current = { href: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      focus, scroll: pageScrollTop(),
      panels: [...collectionView.current.querySelectorAll<HTMLElement>(".collection-grid-scroll, .collection-inspect-scroll")].map(panel => panel.scrollTop) };
    window.history.pushState({ ...window.history.state, [historyKey]: returnContext.current.href }, "", href);
    window.dispatchEvent(new window.PopStateEvent("popstate"));
    pageScroller().scrollTo(0, 0);
  };
  const train = (id: string) => openSubpage(pokemonUpgradeHref(new URL(window.location.href), id), ".collection-train", "pokemonUpgradeFrom");
  const openPresets = () => openSubpage(partyPresetsHref(new URL(window.location.href)), ".collection-party-header-actions button", "partyPresetsFrom");
  const selectPreset = (number: number) => {
    window.history.replaceState(window.history.state, "", partyPresetsHref(new URL(window.location.href), number));
    setPresetNumber(number);
  };
  const changeUpgrade = (feature: PokemonUpgradeRoute["feature"]) => {
    if (!upgrade || feature === upgrade.feature) return;
    window.history.replaceState(window.history.state, "", pokemonUpgradeHref(new URL(window.location.href), upgrade.pokemonId, feature));
    window.dispatchEvent(new window.PopStateEvent("popstate"));
  };
  const closeSubpage = () => {
    const historyKey = presetsOpen ? "partyPresetsFrom" : "pokemonUpgradeFrom";
    if (returnContext.current && window.history.state?.[historyKey] === returnContext.current.href) window.history.back();
    else {
      window.history.replaceState(window.history.state, "", pokemonHref(new URL(window.location.href), selectedId));
      window.dispatchEvent(new window.PopStateEvent("popstate"));
    }
  };
  const missing = detail.error instanceof ApiError && detail.error.status === 404;
  const readError = missing ? "This Pokémon is no longer in your collection." :
    collection.isError || party.isError || (selectedId && detail.isError) ? "Couldn't refresh your Pokémon. Try again when you're connected." : null;
  const UpgradeFeature = upgrade && upgradeFeatures[upgrade.feature];
  return <main className="page-shell owned-page">
    <div ref={collectionView} hidden={Boolean(subpage)}><h1>Your Pokémon</h1>
    {(actions.pending || actions.notice) && <div role="status" className="collection-action-status">
      <span>{actions.notice || (actions.busy ? "Releasing…" : "Check your last release before trying again.")}</span>
      {actions.pending && <button type="button" className="ui-button" disabled={actions.busy}
        onClick={() => void actions.submit(actions.pending!)}>Check result</button>}
    </div>}
    <CollectionWorkspace collection={collection.data} party={party.data} pokemon={missing ? undefined : detail.data}
      query={query} onQueryChange={queryChange} selectedId={selectedId} onInspect={inspect}
      onTrain={train} onPresets={openPresets} active={!subpage}
      selection={selection} onSelection={setSelection} onReview={(ids, batch) => actions.setReview({ ids, batch })}
      onLock={actions.lock} blocked={Boolean(actions.pending)}
      actionStatus={actions.notice || actions.pending?.requestId}
      onOperation={perform} pending={mutation.isPending || actions.busy} loading={collection.isPending || collection.isPlaceholderData} detailUnavailable={missing} detailLoading={Boolean(selectedId) && detail.isPending}
      error={message || readError} onRefresh={() => { setMessage(null); void data.refresh(); }} /></div>
    {!subpage && actions.review && <ReleaseReview ids={actions.review.ids} batch={actions.review.batch}
      sprites={new Map([...(collection.data?.items ?? []), ...(detail.data ? [detail.data] : [])].map(item => [item.id, item.spriteUrl]))}
      busy={actions.busy} onDeselect={setSelection} onConfirm={actions.submit} onClose={() => actions.setReview(null)} />}
    {presetNumber !== null && <PartyPresetsFeature number={presetNumber} onSelect={selectPreset} onBack={closeSubpage} />}
    {upgrade && UpgradeFeature && <PokemonUpgradeWorkspace pokemonId={upgrade.pokemonId} title={pokemonUpgradeTabs[upgrade.feature]}
      feature={upgrade.feature} onFeatureChange={changeUpgrade} onBack={closeSubpage}>
      <UpgradeFeature pokemonId={upgrade.pokemonId} />
    </PokemonUpgradeWorkspace>}
  </main>;
};
