import styles from "./Pagination.module.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  disabled?: boolean;
  onPageChange: (page: number) => void;
}

type PageItem = number | "ellipsis";

/** Up to this many pages, every page number is shown. */
const MAX_PAGES_WITHOUT_ELLIPSIS = 7;

/**
 * Returns the page numbers to show: the first, the last, the current page and
 * its neighbours. A gap of one page shows that page; a longer gap is "ellipsis".
 */
export function getPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= MAX_PAGES_WITHOUT_ELLIPSIS) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const shown = [1, page - 1, page, page + 1, totalPages]
    .filter((value) => value >= 1 && value <= totalPages)
    .filter((value, index, all) => all.indexOf(value) === index)
    .sort((a, b) => a - b);

  const items: PageItem[] = [];
  let previous = 0;
  for (const value of shown) {
    if (value - previous === 2) items.push(previous + 1);
    else if (value - previous > 2) items.push("ellipsis");
    items.push(value);
    previous = value;
  }
  return items;
}

export default function Pagination({
  page,
  totalPages,
  disabled = false,
  onPageChange,
}: PaginationProps) {
  return (
    <nav className={styles.pagination} aria-label="Pagination">
      <ol className={styles.pages}>
        {getPageItems(page, totalPages).map((item, index) =>
          item === "ellipsis" ? (
            <li key={`ellipsis-${index}`} className={styles.ellipsis} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                className={
                  item === page
                    ? `${styles.pageButton} ${styles.current}`
                    : styles.pageButton
                }
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
                disabled={disabled || item === page}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
