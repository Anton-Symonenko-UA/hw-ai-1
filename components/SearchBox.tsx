"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./SearchBox.module.css";

/** Delay after the last keystroke before the search runs. */
const SEARCH_DELAY_MS = 300;

/** The URL query string that a search for this text produces. */
function searchUrlKey(query: string): string {
  return query ? new URLSearchParams({ q: query }).toString() : "";
}

interface SearchBoxProps {
  /** The query currently in the URL. */
  query: string;
  /** The whole current URL query string, to notice navigation by other means. */
  urlKey: string;
  onSearch: (query: string) => void;
}

export default function SearchBox({ query, urlKey, onSearch }: SearchBoxProps) {
  const [value, setValue] = useState(query);
  const [prevUrlKey, setPrevUrlKey] = useState(urlKey);
  /** URL query strings of searches this field sent that have not arrived yet. */
  const [sentKeys, setSentKeys] = useState<string[]>([]);
  /** Counts navigations this field did not cause. */
  const [externalNavigations, setExternalNavigations] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlKeyRef = useRef(urlKey);

  if (urlKey !== prevUrlKey) {
    setPrevUrlKey(urlKey);
    const sentIndex = sentKeys.indexOf(urlKey);
    if (sentIndex >= 0) {
      // This field's own search arrived; keep what the user typed since then.
      setSentKeys(sentKeys.slice(sentIndex + 1));
    } else {
      // Pagination, Back or a link changed the URL: show its query.
      setValue(query);
      setSentKeys([]);
      setExternalNavigations((count) => count + 1);
    }
  }

  useEffect(() => {
    urlKeyRef.current = urlKey;
  }, [urlKey]);

  // Drop a pending search so it does not undo navigation by other means.
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [externalNavigations]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  function cancelPendingSearch() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function scheduleSearch(next: string) {
    cancelPendingSearch();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const trimmed = next.trim();
      const key = searchUrlKey(trimmed);
      if (key !== urlKeyRef.current) {
        setSentKeys((keys) => [...keys, key]);
      }
      onSearch(trimmed);
    }, SEARCH_DELAY_MS);
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setValue(next);
    // Wait for an IME to finish composing; compositionend schedules the search.
    if ((event.nativeEvent as InputEvent).isComposing) {
      cancelPendingSearch();
      return;
    }
    scheduleSearch(next);
  }

  function handleCompositionEnd(event: React.CompositionEvent<HTMLInputElement>) {
    scheduleSearch(event.currentTarget.value);
  }

  return (
    <div className={styles.search} role="search">
      <label htmlFor="pokemon-search" className={styles.label}>
        Search Pokémon by name
      </label>
      <input
        id="pokemon-search"
        type="search"
        className={styles.input}
        placeholder="Search by name…"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={handleChange}
        onCompositionEnd={handleCompositionEnd}
      />
    </div>
  );
}
