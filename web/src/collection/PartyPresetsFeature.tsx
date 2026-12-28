import { useState } from "react";
import { useIsMutating, useMutation, useQuery } from "@tanstack/react-query";
import { ApiError } from "../http";
import { OverlayDialog } from "../components/OverlayDialog";
import { usePlayer } from "../player/PlayerProvider";
import type { PartyPresetCommand, PresetFormation } from "../player/types";
import { CollectionArtwork } from "./CollectionArtwork";
import { PartyView } from "./PartyView";

const partySize = (party: PresetFormation) => party.slots.filter(Boolean).length;

function FormationPanel({ party, title, compact = false }: { party: PresetFormation; title: string; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const count = partySize(party);
  return <section className="ui-panel party-preset-board" aria-label={title} data-compact={compact && !expanded}>
    <header className="ui-panel-heading">
      <h2>{title}</h2><small>{party.empty ? "Empty" : `${count} / ${party.capacity}`}</small>
      {compact && <button className="party-preset-expand" type="button" aria-expanded={expanded}
        aria-controls="preset-active-formation" onClick={() => setExpanded(!expanded)}>{expanded ? "Hide formation" : "View formation"}</button>}
    </header>
    {compact && !expanded && <div className="party-preset-mini">
      {count ? party.slots.map((pokemon, index) => pokemon && <CollectionArtwork key={index} src={pokemon.spriteUrl} alt={pokemon.name} />)
        : <span>{party.empty ? "No Pokémon in your active party." : "No available Pokémon."}</span>}
    </div>}
    <div id={compact ? "preset-active-formation" : undefined} className="collection-workspace">
      <PartyView party={party} readOnly />
    </div>
  </section>;
}

function errorMessage(error: unknown, command?: PartyPresetCommand) {
  if (error instanceof ApiError) {
    if (error.code === "party_presets_changed") return "Your party changed elsewhere. Refresh before trying again.";
    if (error.code === "invalid_saved_party") return `Couldn’t load Preset ${command?.number}. Save your active party to replace it.`;
    if (error.code === "invalid_active_party") return "Couldn’t save your active party. Check its Pokémon and try again.";
    if (error.status === 429) return "Too many requests. Wait a moment, then try again.";
    if (error.status < 500) return "Couldn’t change your party. Try again.";
  }
  return "The change may have gone through. Refresh your parties to check.";
}

export function PartyPresetsFeature({ number, onSelect, onBack }: { number: number; onSelect: (number: number) => void; onBack: () => void }) {
  const data = usePlayer();
  const [confirmation, setConfirmation] = useState<PartyPresetCommand | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const mutationKey = [...data.prefix, "change-party-preset"];
  const pending = useIsMutating({ mutationKey }) > 0;
  const needsRefresh = data.needsPartyPresetRefresh;
  const catalog = useQuery({ ...data.partyPresets(), enabled: !pending && !needsRefresh });
  const change = useMutation({
    mutationKey, mutationFn: (command: PartyPresetCommand) => data.changePartyPreset(command),
    onSuccess: (result, command) => {
      const slot = result.presets.find(preset => preset.number === command.number);
      setNotice(command.kind === "save" ? `Active party saved to Preset ${command.number}.` :
        !result.active.empty ? `Preset ${command.number} loaded! ${slot?.empty ? "This preset is now empty." : "Your previous party is in its place."}` :
          `Your previous party is in Preset ${command.number}.`);
    },
  });
  const refresh = useMutation({ mutationFn: () => data.refreshPartyPresets(), onSuccess: () => {
    change.reset();
    setNotice("Parties refreshed.");
  } });

  const active = catalog.data?.active;
  const selected = catalog.data?.presets.find(preset => preset.number === number);
  const same = active?.version === selected?.version;
  const busy = pending || refresh.isPending;
  const blocked = busy || needsRefresh;
  const submit = (command: PartyPresetCommand) => {
    if (blocked) return;
    setConfirmation(null);
    setNotice(null);
    change.mutate(command);
  };
  const choose = (kind: PartyPresetCommand["kind"]) => {
    if (!active || !selected || same || blocked) return;
    const command = { number, kind, expectedActive: active.version, expectedPreset: selected.version };
    if (kind === "save" ? !selected.empty : selected.empty) setConfirmation(command);
    else submit(command);
  };
  const hint = same ? "These parties match." : selected?.empty ?
    active?.canSave ? "Save a copy here, or swap to an empty party." : "Swapping leaves your active party empty." :
    active?.empty ? "Loading moves this party into play and leaves the preset empty." :
      "Load swaps the two parties. Save copies your active party into this preset.";
  const message = pending ? "Updating parties…" : refresh.isPending ? "Refreshing parties…" :
    refresh.isError || (catalog.isError && !needsRefresh) ? "Couldn’t refresh your parties. Try again." :
    change.isError ? errorMessage(change.error, change.variables) :
    needsRefresh ? "Refresh your parties before making another change." : notice || hint;

  return <div className="party-presets ui-controls">
    <button type="button" className="party-presets-back" onClick={onBack}>← Pokémon</button>
    <h1 tabIndex={-1}>Party presets</h1>
    {catalog.data && active && selected ? <>
      <div className="party-preset-picker" role="group" aria-label="Presets">
        {catalog.data.presets.map(preset => {
          const lead = preset.slots.find(Boolean);
          return <button key={preset.number} type="button" aria-label={`Preset ${preset.number}`}
            aria-description={preset.empty ? "Empty" : `${partySize(preset)} of ${preset.capacity} Pokémon`}
            aria-pressed={number === preset.number} disabled={blocked} onClick={() => {
              setNotice(null); change.reset(); refresh.reset(); onSelect(preset.number);
            }}>
            <strong>{preset.number}</strong><small>{preset.empty ? "Empty" : `${partySize(preset)}/${preset.capacity}`}</small>
            {lead && <CollectionArtwork src={lead.spriteUrl} />}
          </button>;
        })}
      </div>
      <div className="party-preset-boards">
        <FormationPanel party={active} title="Active party" compact />
        <FormationPanel party={selected} title={`Preset ${number}`} />
      </div>
      <div className="ui-panel party-preset-actions">
        <span role="status">{message}</span>
        {needsRefresh || catalog.isError ? <button type="button" className="primary-button" disabled={busy}
          onClick={() => refresh.mutate()}>Refresh parties</button> : <div className="party-preset-buttons">
          <button type="button" className={selected.empty ? "primary-button" : undefined} disabled={blocked || same || !active.canSave}
            onClick={() => choose("save")}>Save active party</button>
          <button type="button" className={selected.empty ? undefined : "primary-button"} disabled={blocked || same}
            data-tutorial-anchor={partySize(selected) >= 6 ? "load-preset" : undefined} onClick={() => choose("swap")}>{selected.empty ? "Load empty" : "Load & swap"}</button>
        </div>}
      </div>
    </> : <div className="ui-panel party-preset-actions">
      <span role="status">{catalog.isError || needsRefresh ? message : "Loading parties…"}</span>
      {(catalog.isError || needsRefresh) && <button type="button" className="primary-button" disabled={busy}
        onClick={() => refresh.mutate()}>Refresh parties</button>}
    </div>}
    {confirmation && <OverlayDialog className="ui-panel ui-controls party-preset-dialog" label={confirmation.kind === "save" ?
      `Replace preset ${confirmation.number}?` : "Load an empty party?"} onDismiss={() => setConfirmation(null)}>
      <h2>{confirmation.kind === "save" ? `Replace preset ${confirmation.number}?` : "Load an empty party?"}</h2>
      <p>{confirmation.kind === "save" ? `Your current party will override the saved formation in Preset ${confirmation.number}.` :
        `Your active party will move to Preset ${confirmation.number}. You’ll need to add Pokémon or load a party before battling.`}</p>
      <div className="party-preset-buttons">
        <button type="button" autoFocus onClick={() => setConfirmation(null)}>Cancel</button>
        <button type="button" className="primary-button" disabled={blocked} onClick={() => submit(confirmation)}>
          {confirmation.kind === "save" ? "Replace preset" : "Load empty"}</button>
      </div>
    </OverlayDialog>}
  </div>;
}
