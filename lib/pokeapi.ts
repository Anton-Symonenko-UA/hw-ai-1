export const API_BASE_URL = "https://pokeapi.co/api/v2";
export const PAGE_SIZE = 24;

interface NamedApiResource {
  name: string;
  url: string;
}

export interface PokemonListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: NamedApiResource[];
}

export interface PokemonDetails {
  id: number;
  name: string;
  abilities: {
    ability: NamedApiResource;
    is_hidden: boolean;
    slot: number;
  }[];
  sprites: {
    front_default: string | null;
    other?: {
      "official-artwork"?: {
        front_default: string | null;
      };
    };
  };
}

export interface PokemonCardData {
  id: number;
  name: string;
  image: string | null;
  ability: string;
}

export interface PokemonPage {
  items: PokemonCardData[];
  totalPages: number;
  /** Number of Pokémon on this page whose details could not be loaded. */
  failedCount: number;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

function pickAbility(abilities: PokemonDetails["abilities"]): string {
  const sorted = [...abilities].sort((a, b) => a.slot - b.slot);
  const chosen = sorted.find((item) => !item.is_hidden) ?? sorted[0];
  return chosen ? chosen.ability.name : "—";
}

function toCardData(details: PokemonDetails): PokemonCardData {
  return {
    id: details.id,
    name: details.name,
    image:
      details.sprites.other?.["official-artwork"]?.front_default ??
      details.sprites.front_default ??
      null,
    ability: pickAbility(details.abilities),
  };
}

/**
 * Loads details for the given Pokémon and maps them to card data.
 * Shows what loaded; fails only when no Pokémon of a non-empty list loaded.
 */
async function fetchCardsFor(
  resources: NamedApiResource[],
  signal?: AbortSignal,
): Promise<Pick<PokemonPage, "items" | "failedCount">> {
  const settled = await Promise.allSettled(
    resources.map((item) => getJson<PokemonDetails>(item.url, signal)),
  );
  signal?.throwIfAborted();
  const details = settled.flatMap((item) =>
    item.status === "fulfilled" ? [item.value] : [],
  );
  if (settled.length > 0 && details.length === 0) {
    const firstError = settled.find((item) => item.status === "rejected");
    throw firstError?.reason ?? new Error("Failed to load Pokémon details");
  }
  return {
    items: details.map(toCardData),
    failedCount: settled.length - details.length,
  };
}

export async function fetchPokemonPage(
  page: number,
  signal?: AbortSignal,
): Promise<PokemonPage> {
  const offset = (page - 1) * PAGE_SIZE;
  const list = await getJson<PokemonListResponse>(
    `${API_BASE_URL}/pokemon?limit=${PAGE_SIZE}&offset=${offset}`,
    signal,
  );
  const cards = await fetchCardsFor(list.results, signal);
  return { ...cards, totalPages: Math.ceil(list.count / PAGE_SIZE) };
}

/** Cached list of all Pokémon names; loaded once per session. */
let allNamesPromise: Promise<NamedApiResource[]> | null = null;

/** Loads the names and URLs of all Pokémon (one request, cached). */
function fetchAllPokemonNames(): Promise<NamedApiResource[]> {
  if (!allNamesPromise) {
    // No abort signal: the shared request must not be cancelled by one caller.
    allNamesPromise = getJson<PokemonListResponse>(
      `${API_BASE_URL}/pokemon?limit=100000&offset=0`,
    ).then(
      (list) => list.results,
      (error: unknown) => {
        allNamesPromise = null; // Let Retry send the request again.
        throw error;
      },
    );
  }
  return allNamesPromise;
}

/** Returns one page of Pokémon whose name starts with the query (case-insensitive). */
export async function searchPokemonPage(
  query: string,
  page: number,
  signal?: AbortSignal,
): Promise<PokemonPage> {
  // API names use "-" where cards show a space ("mr-mime" → "Mr Mime").
  const prefix = query.trim().toLowerCase().replace(/\s+/g, "-");
  const allNames = await fetchAllPokemonNames();
  signal?.throwIfAborted();
  const matches = allNames.filter((item) => item.name.startsWith(prefix));
  const offset = (page - 1) * PAGE_SIZE;
  const cards = await fetchCardsFor(
    matches.slice(offset, offset + PAGE_SIZE),
    signal,
  );
  return { ...cards, totalPages: Math.ceil(matches.length / PAGE_SIZE) };
}
