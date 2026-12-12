"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import {
  fetchPokemonFullData,
  type PokemonCardData,
  type PokemonFullData,
} from "@/lib/pokeapi";
import { formatName } from "@/lib/format";
import { LoadingIndicator } from "./StatusMessage";
import styles from "./PokemonModal.module.css";

interface PokemonModalProps {
  /** Card data, shown at once while the full data loads. */
  pokemon: PokemonCardData;
  /** The element that opened the window; focus goes back to it on close. */
  opener: HTMLElement | null;
  onClose: () => void;
}

type LoadResult =
  | { attempt: number; kind: "success"; data: PokemonFullData }
  | { attempt: number; kind: "error" };

const numberFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** True when the pointer is on the backdrop: on the dialog element, outside its box. */
function isOnBackdrop(event: React.MouseEvent<HTMLDialogElement>): boolean {
  if (event.target !== event.currentTarget) return false;
  const box = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}

export default function PokemonModal({
  pokemon,
  opener,
  onClose,
}: PokemonModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Whether the current press started on the backdrop (not a drag from inside).
  const pressedOnBackdrop = useRef(false);
  const titleId = useId();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  // Open as a modal: backdrop, focus kept inside, Esc fires "cancel".
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      // React has already removed the dialog, so the browser does not restore focus.
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPokemonFullData(pokemon.id, controller.signal)
      .then((data) => setResult({ attempt, kind: "success", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn("Failed to load Pokémon details:", error);
        setResult({ attempt, kind: "error" });
      });
    return () => controller.abort();
  }, [pokemon.id, attempt]);

  const name = formatName(pokemon.name);
  const imageSrc = imageFailed ? null : pokemon.image;
  const current = result?.attempt === attempt ? result : null;

  let details: React.ReactNode;
  if (!current) {
    details = <LoadingIndicator />;
  } else if (current.kind === "error") {
    details = (
      <div className={styles.error} role="alert">
        <p>Could not load details.</p>
        <button
          type="button"
          className={styles.retryButton}
          onClick={() => setAttempt((value) => value + 1)}
        >
          Retry
        </button>
      </div>
    );
  } else {
    const { data } = current;
    const rows: { label: string; value: string }[] = [];
    if (data.hp !== null) {
      rows.push({ label: "HP", value: numberFormat.format(data.hp) });
    }
    if (data.heightM !== null) {
      rows.push({ label: "Height", value: `${numberFormat.format(data.heightM)} m` });
    }
    if (data.weightKg !== null) {
      rows.push({ label: "Weight", value: `${numberFormat.format(data.weightKg)} kg` });
    }
    if (data.baseExperience !== null) {
      rows.push({
        label: "Base experience",
        value: numberFormat.format(data.baseExperience),
      });
    }
    if (data.abilities.length > 0) {
      rows.push({
        label: data.abilities.length > 1 ? "Abilities" : "Ability",
        value: data.abilities
          .map((item) => formatName(item.name) + (item.hidden ? " (hidden)" : ""))
          .join(", "),
      });
    }
    details = (
      <>
        {data.types.length > 0 && (
          <ul className={styles.types} aria-label="Types">
            {data.types.map((type) => (
              <li key={type} className={styles.type}>
                {formatName(type)}
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <dl className={styles.list}>
            {rows.map((row) => (
              <div key={row.label} className={styles.row}>
                <dt className={styles.label}>{row.label}</dt>
                <dd className={styles.value}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // Let React unmount the window.
        onClose();
      }}
      onClose={(event) => {
        // The browser closed the dialog itself: keep the parent state in step.
        // Skip the late event of a close() that a reopen already undid (Strict Mode).
        if (!event.currentTarget.open) onClose();
      }}
      onPointerDown={(event) => {
        pressedOnBackdrop.current = isOnBackdrop(event);
      }}
      onClick={(event) => {
        // Only a press that starts and ends on the backdrop closes the window;
        // clicks on the border or scrollbar are inside the dialog box.
        const startedOnBackdrop = pressedOnBackdrop.current;
        pressedOnBackdrop.current = false;
        if (startedOnBackdrop && isOnBackdrop(event)) onClose();
      }}
    >
      <div className={styles.content}>
        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          aria-label="Close"
        >
          <span aria-hidden="true">×</span>
        </button>
        <div className={styles.imageWrapper}>
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={name}
              fill
              sizes="240px"
              onError={() => setImageFailed(true)}
              className={styles.image}
            />
          ) : (
            <span className={styles.placeholder}>No image</span>
          )}
        </div>
        <h2 id={titleId} className={styles.name}>
          {name}
        </h2>
        {/* LoadingIndicator and the error block are live regions themselves. */}
        <div className={styles.details}>{details}</div>
      </div>
    </dialog>
  );
}
