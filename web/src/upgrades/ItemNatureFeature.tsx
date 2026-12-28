import { useState } from "react";
import { usePlayer } from "../player/PlayerProvider";
import { ItemNaturePanel } from "./ItemNaturePanel";
import { usePokemonBuild } from "./usePokemonBuild";

function ItemNatureSession({ pokemonId }: { pokemonId: string }) {
  const build = usePokemonBuild(pokemonId);
  const [selection, setSelection] = useState("");
  return <ItemNaturePanel {...build} natureId={selection} onNatureChange={setSelection}
    onChangeNature={() => { void build.changeNature(selection); }}
    onHeldItemChange={id => { void build.changeHeldItem(id); }} onRefresh={() => { void build.refresh(); }} />;
}
export function ItemNatureFeature({ pokemonId }: { pokemonId: string }) {
  const data = usePlayer();
  return <ItemNatureSession key={`${data.userId}:${pokemonId}`} pokemonId={pokemonId} />;
}
