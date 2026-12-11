"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { fetchPokemonPage, PAGE_SIZE, type PokemonPage } from "@/lib/pokeapi";
import PokemonCard from "./PokemonCard";
import Pagination from "./Pagination";
import { ErrorMessage, LoadingIndicator, NotFoundMessage } from "./StatusMessage";
import styles from "./PokemonCatalog.module.css";

/** Cards in the first row on wide screens; their images load without lazy loading. */
const EAGER_IMAGE_COUNT = 6;

type LoadResult =
  | { key: string; kind: "success"; data: PokemonPage }
  | { key: string; kind: "error" };

/**
 * Returns the page number from the query, or null if it is not a positive integer
 * whose API offset is a safe integer (so the offset is never sent as "2.4e+22").
 */
function parsePage(value: string | null): number | null {
  if (value === null) return 1;
  if (!/^\d+$/.test(value)) return null;
  const page = Number(value);
  if (page < 1 || !Number.isSafeInteger((page - 1) * PAGE_SIZE)) return null;
  return page;
}

export default function PokemonCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = parsePage(searchParams.get("page"));

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [knownTotalPages, setKnownTotalPages] = useState<number | null>(null);

  const requestKey = `${page}:${attempt}`;

  useEffect(() => {
    if (page === null) return;
    const controller = new AbortController();
    fetchPokemonPage(page, controller.signal)
      .then((data) => {
        setResult({ key: requestKey, kind: "success", data });
        setKnownTotalPages(data.totalPages);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn("Failed to load Pokémon:", error);
        setResult({ key: requestKey, kind: "error" });
      });
    return () => controller.abort();
  }, [page, requestKey]);

  const goToPage = useCallback(
    (nextPage: number) => {
      router.push(`/?page=${nextPage}`);
    },
    [router],
  );

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (page === null) {
    return <NotFoundMessage />;
  }

  const isLoading = result?.key !== requestKey;
  const totalPages =
    result?.key === requestKey && result.kind === "success"
      ? result.data.totalPages
      : knownTotalPages;

  let content: React.ReactNode;
  if (isLoading) {
    content = <LoadingIndicator />;
  } else if (result.kind === "error") {
    content = <ErrorMessage onRetry={retry} />;
  } else if (page > result.data.totalPages || result.data.items.length === 0) {
    return <NotFoundMessage />;
  } else {
    const { failedCount } = result.data;
    content = (
      <>
        {failedCount > 0 && (
          <div className={styles.partialError} role="alert">
            <span>
              {failedCount} Pokémon on this page could not be loaded.
            </span>
            <button type="button" className={styles.retryButton} onClick={retry}>
              Retry
            </button>
          </div>
        )}
        <ul className={styles.grid}>
          {result.data.items.map((pokemon, index) => (
            <li key={pokemon.id}>
              <PokemonCard pokemon={pokemon} eager={index < EAGER_IMAGE_COUNT} />
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <section className={styles.catalog} aria-busy={isLoading}>
      {content}
      {totalPages !== null && page <= totalPages && (
        <Pagination
          page={page}
          totalPages={totalPages}
          disabled={isLoading}
          onPageChange={goToPage}
        />
      )}
    </section>
  );
}
