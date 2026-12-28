import { useEffect, useRef, useState } from "react";
import { OverlayDialog } from "../components/OverlayDialog";
import { ApiError } from "../http";
import { usePlayer } from "../player/PlayerProvider";
import type { ReleaseCommand, ReleasePreview } from "../player/types";
import { CollectionArtwork } from "./CollectionArtwork";

const money = (amount: number) => "₽" + amount.toLocaleString("en-US");

export function ReleaseReview({ ids, batch, busy, onDeselect, onConfirm, onClose, sprites }: {
  ids: string[]; batch: boolean; busy: boolean;
  sprites: ReadonlyMap<string, string | null>;
  onDeselect: (ids: string[]) => void;
  onConfirm: (command: ReleaseCommand) => Promise<"changed" | "failed" | "closed">;
  onClose: () => void;
}) {
  const player = usePlayer();
  const [preview, setPreview] = useState<ReleasePreview | null>(null);
  const [message, setMessage] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const cancel = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void player.previewRelease(ids, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.items.length !== ids.length || !result.items.every((item, index) => item.id === ids[index])) {
        throw new Error("invalid_preview");
      }
      setPreview(result);
    }).catch(error => {
      if (!controller.signal.aborted) {
        setLoadFailed(true);
        setMessage(error instanceof ApiError && error.status === 429 ?
          "Too many requests. Wait a moment and try again." : "Couldn’t check this selection. Try again.");
      }
    });
    return () => controller.abort();
  }, [player, ids, refresh]);

  const items = preview?.items ?? [];
  const blocked = items.filter(item => item.reasons.length);
  const over = Boolean(preview && items.length > preview.limit);
  const ready = Boolean(items.length && !blocked.length && !over && items.every(item => item.version));
  const canRemove = batch && items.length > 1 && !busy;
  const title = ready ? `Release ${items.length} Pokémon?` : "Review selection";
  function remove(removeIds: string[]) {
    if (!preview || busy) return;
    const remaining = items.filter(item => !removeIds.includes(item.id));
    setPreview({ ...preview, items: remaining, total: remaining.reduce((sum, item) => sum + item.worth, 0) });
    onDeselect(remaining.map(item => item.id));
    cancel.current?.focus();
  }
  async function confirm() {
    if (!ready || busy || submitting.current) return;
    submitting.current = true;
    setMessage("");
    const result = await onConfirm({ requestId: crypto.randomUUID(), items: items.map(({ id, version }) => ({ id, version })) });
    submitting.current = false;
    if (result === "changed") {
      setPreview(null);
      setMessage("Your selection changed. Check the updated Pokémon before releasing.");
      setRefresh(count => count + 1);
      cancel.current?.focus();
    } else if (result === "failed") setMessage("Couldn’t release these Pokémon. Try again.");
  }
  return <OverlayDialog className="ui-panel ui-controls release-review" label={title} onDismiss={() => {
    if (!busy) onClose();
  }}>
    <header className="ui-panel-heading"><h2>{title}</h2>
      <button type="button" aria-label="Close review" disabled={busy} onClick={onClose}>×</button>
    </header>
    <div className="release-summary">
      {message && <p role="alert">{message}</p>}
      {!preview && !loadFailed && <p role="status">Checking your selection…</p>}
      {loadFailed && <button type="button" onClick={() => {
        setLoadFailed(false);
        setMessage("");
        setRefresh(count => count + 1);
      }}>Retry</button>}
      {preview && over && <p>Release up to {preview.limit} at a time. Remove at least {items.length - preview.limit}.</p>}
      {blocked.length > 0 && <div className="release-blocked">
        <span>{blocked.length} of {items.length} can’t be released.</span>
        {canRemove && blocked.length < items.length && <button type="button"
          onClick={() => remove(blocked.map(item => item.id))}>Deselect blocked ({blocked.length})</button>}
      </div>}
      {ready && <p>This can’t be undone.</p>}
    </div>
    <ul className="release-list">
      {items.map(item => <li key={item.id}>
        <CollectionArtwork src={item.level ? sprites.get(item.id) ?? null : null} />
        <div>
          <strong>{item.name}</strong>
          {item.level > 0 && <small>Lv. {item.level}{item.shiny ? " · ✦ Shiny" : ""}</small>}
          <code>{item.id}</code>
          {item.reasons.map(reason => <p key={reason}>{reason}</p>)}
        </div>
        <span>{item.reasons.length ? "—" : money(item.worth)}</span>
        {canRemove && <button type="button" aria-label={`Deselect ${item.name} ${item.id}`}
          onClick={() => remove([item.id])}>×</button>}
      </li>)}
    </ul>
    <footer>
      {preview && <div className="release-total"><span>{items.length} selected</span>
        {ready && <strong>You’ll receive {money(preview.total)}</strong>}</div>}
      <div className="release-buttons">
        <button ref={cancel} type="button" autoFocus disabled={busy} onClick={onClose}>Cancel</button>
        {preview && <button type="button" className="collection-release confirm" disabled={!ready || busy}
          onClick={() => void confirm()}>{busy ? "Releasing…" : `Release ${items.length}`}</button>}
      </div>
    </footer>
  </OverlayDialog>;
}
