"use client";

import { useState } from "react";
import Image from "next/image";
import type { PokemonCardData } from "@/lib/pokeapi";
import styles from "./PokemonCard.module.css";

interface PokemonCardProps {
  pokemon: PokemonCardData;
  /** Load the image at once (for cards above the fold) instead of lazily. */
  eager?: boolean;
}

function formatName(value: string): string {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function PokemonCard({ pokemon, eager = false }: PokemonCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageSrc = imageFailed ? null : pokemon.image;

  return (
    <article className={styles.card} data-testid="pokemon-card">
      <div className={styles.imageWrapper}>
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={formatName(pokemon.name)}
            fill
            sizes="(max-width: 480px) 45vw, 200px"
            loading={eager ? "eager" : "lazy"}
            onError={() => setImageFailed(true)}
            className={styles.image}
          />
        ) : (
          <span className={styles.placeholder}>No image</span>
        )}
      </div>
      <p className={styles.id}>#{String(pokemon.id).padStart(4, "0")}</p>
      <h2 className={styles.name}>{formatName(pokemon.name)}</h2>
      <p className={styles.ability}>
        <span className={styles.abilityLabel}>Ability:</span>{" "}
        {formatName(pokemon.ability)}
      </p>
    </article>
  );
}
