"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { PokemonCardData } from "@/lib/pokeapi";
import { formatName } from "@/lib/format";
import styles from "./PokemonCard.module.css";

interface PokemonCardProps {
  pokemon: PokemonCardData;
  /** Load the image at once (for cards above the fold) instead of lazily. */
  eager?: boolean;
  /** Opens the details window; `opener` gets focus back when it closes. */
  onOpen: (pokemon: PokemonCardData, opener: HTMLElement) => void;
}

export default function PokemonCard({
  pokemon,
  eager = false,
  onOpen,
}: PokemonCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const imageSrc = imageFailed ? null : pokemon.image;

  // A click anywhere on the card opens the details; the name button (the only
  // focusable part) makes it work from the keyboard too, as its click bubbles here.
  const open = () => {
    // A drag that selected card text is not a click on the card.
    if (window.getSelection()?.toString()) return;
    if (buttonRef.current) onOpen(pokemon, buttonRef.current);
  };

  return (
    <article className={styles.card} data-testid="pokemon-card" onClick={open}>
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
      <h2 className={styles.name}>
        <button
          ref={buttonRef}
          type="button"
          className={styles.openButton}
          aria-haspopup="dialog"
        >
          {formatName(pokemon.name)}
        </button>
      </h2>
      {pokemon.ability && (
        <p className={styles.ability}>
          <span className={styles.abilityLabel}>Ability:</span>{" "}
          {formatName(pokemon.ability)}
        </p>
      )}
    </article>
  );
}
