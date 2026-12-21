import { useState } from "react";

/** Plain contained art for cards and identity; party feet use arena PokemonSprite. */
export function CollectionArtwork({ src, alt = "", loading = "lazy" }: { src: string | null; alt?: string; loading?: "eager" | "lazy" }) {
  const [failed, setFailed] = useState<string | null>(null);
  return src && src !== failed ? <img src={src} alt={alt} draggable={false} loading={loading} onError={() => setFailed(src)} /> : <span className="collection-art-fallback" aria-hidden="true">?</span>;
}
