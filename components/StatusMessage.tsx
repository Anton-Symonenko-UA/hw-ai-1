import Link from "next/link";
import styles from "./StatusMessage.module.css";

export function LoadingIndicator() {
  return (
    <div className={styles.status} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      <p>Loading…</p>
    </div>
  );
}

interface ErrorMessageProps {
  onRetry: () => void;
}

export function ErrorMessage({ onRetry }: ErrorMessageProps) {
  return (
    <div className={`${styles.status} ${styles.error}`} role="alert">
      <h2 className={styles.title}>Error</h2>
      <p>Could not load Pokémon. Check your connection and try again.</p>
      <button type="button" className={styles.button} onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

interface NotFoundMessageProps {
  /** The active search, kept by the link to page 1. */
  query?: string;
}

export function NotFoundMessage({ query = "" }: NotFoundMessageProps) {
  const firstPageHref = query ? `/?${new URLSearchParams({ q: query })}` : "/";
  return (
    <div className={styles.status} role="alert">
      <h2 className={styles.title}>Page not found</h2>
      <p>This page of the catalog does not exist.</p>
      <Link href={firstPageHref} className={styles.button}>
        Go to page 1
      </Link>
    </div>
  );
}

interface NoResultsMessageProps {
  query: string;
}

export function NoResultsMessage({ query }: NoResultsMessageProps) {
  return (
    <div className={styles.status} role="status">
      <h2 className={styles.title}>No Pokémon found</h2>
      <p>No Pokémon name starts with “{query}”.</p>
    </div>
  );
}
