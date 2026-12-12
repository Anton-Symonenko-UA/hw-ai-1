"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  fetchPokemonPage,
  PAGE_SIZE,
  searchPokemonPage,
  type PokemonCardData,
  type PokemonPage,
} from "@/lib/pokeapi";
import PokemonCard from "./PokemonCard";
import PokemonModal from "./PokemonModal";
import Pagination from "./Pagination";
import SearchBox from "./SearchBox";
import {
  ErrorMessage,
  LoadingIndicator,
  NoResultsMessage,
  NotFoundMessage,
} from "./StatusMessage";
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
  const query = (searchParams.get("q") ?? "").trim();

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const urlKey = searchParams.toString();
  const [selected, setSelected] = useState<{
    pokemon: PokemonCardData;
    opener: HTMLElement;
    urlKey: string;
  } | null>(null);
  // Close the details when the URL changes (Back/Forward) and the cards behind it change.
  if (selected && selected.urlKey !== urlKey) setSelected(null);
  const openDetails = useCallback(
    (pokemon: PokemonCardData, opener: HTMLElement) =>
      setSelected({ pokemon, opener, urlKey }),
    [urlKey],
  );
  const closeDetails = useCallback(() => setSelected(null), []);
  // Page count of the last loaded page, kept while the next page loads.
  const [knownTotal, setKnownTotal] = useState<{
    query: string;
    totalPages: number;
  } | null>(null);

  const requestKey = `${query}:${page}:${attempt}`;

  useEffect(() => {
    if (page === null) return;
    const controller = new AbortController();
    const request = query
      ? searchPokemonPage(query, page, controller.signal)
      : fetchPokemonPage(page, controller.signal);
    request
      .then((data) => {
        setResult({ key: requestKey, kind: "success", data });
        setKnownTotal({ query, totalPages: data.totalPages });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn("Failed to load Pokémon:", error);
        setResult({ key: requestKey, kind: "error" });
      });
    return () => controller.abort();
  }, [page, query, requestKey]);

  const goToPage = useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (query) params.set("q", query);
      router.push(`/?${params}`);
    },
    [router, query],
  );

  // Replace, not push: each pause in typing must not add a history entry.
  const search = useCallback(
    (nextQuery: string) => {
      const params = new URLSearchParams({ q: nextQuery });
      router.replace(nextQuery ? `/?${params}` : "/");
    },
    [router],
  );

  const searchBox = (
    <SearchBox
      query={query}
      urlKey={searchParams.toString()}
      onSearch={search}
    />
  );

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (page === null) {
    return (
      <section className={styles.catalog}>
        {searchBox}
        <NotFoundMessage query={query} />
      </section>
    );
  }

  const isLoading = result?.key !== requestKey;
  const totalPages =
    result?.key === requestKey && result.kind === "success"
      ? result.data.totalPages
      : knownTotal?.query === query // Never show another search's page count.
        ? knownTotal.totalPages
        : null;

  let content: React.ReactNode;
  if (isLoading) {
    content = <LoadingIndicator />;
  } else if (result.kind === "error") {
    content = <ErrorMessage onRetry={retry} />;
  } else if (query && result.data.totalPages === 0) {
    content = <NoResultsMessage query={query} />;
  } else if (page > result.data.totalPages || result.data.items.length === 0) {
    content = <NotFoundMessage query={query} />;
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
              <PokemonCard
                pokemon={pokemon}
                eager={index < EAGER_IMAGE_COUNT}
                onOpen={openDetails}
              />
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <section className={styles.catalog} aria-busy={isLoading}>
      {searchBox}
      {content}
      {totalPages !== null && page <= totalPages && (
        <Pagination
          page={page}
          totalPages={totalPages}
          disabled={isLoading}
          onPageChange={goToPage}
        />
      )}
      {selected && (
        <PokemonModal
          key={selected.pokemon.id}
          pokemon={selected.pokemon}
          opener={selected.opener}
          onClose={closeDetails}
        />
      )}
    </section>
  );
}
