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
  height: number | null;
  weight: number | null;
  base_experience: number | null;
  types: {
    slot: number;
    type: NamedApiResource;
  }[];
  stats: {
    base_stat: number;
    stat: NamedApiResource;
  }[];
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
  /** First non-hidden ability, or null when the API lists none. */
  ability: string | null;
}

/** Full data for the details window; every field is either set or absent. */
export interface PokemonFullData {
  id: number;
  name: string;
  image: string | null;
  types: string[];
  /** Height in metres. */
  heightM: number | null;
  /** Weight in kilograms. */
  weightKg: number | null;
  baseExperience: number | null;
  /** Base HP stat. */
  hp: number | null;
  abilities: { name: string; hidden: boolean }[];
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

function pickAbility(abilities: PokemonDetails["abilities"]): string | null {
  const sorted = [...abilities].sort((a, b) => a.slot - b.slot);
  const chosen = sorted.find((item) => !item.is_hidden) ?? sorted[0];
  return chosen?.ability?.name || null;
}

function pickImage(sprites: PokemonDetails["sprites"]): string | null {
  return (
    sprites.other?.["official-artwork"]?.front_default ??
    sprites.front_default ??
    null
  );
}

function toCardData(details: PokemonDetails): PokemonCardData {
  return {
    id: details.id,
    name: details.name,
    image: pickImage(details.sprites),
    ability: pickAbility(details.abilities),
  };
}

/** Returns a finite, non-negative number divided by `divisor`, or null. */
function toMeasure(value: unknown, divisor = 1): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value / divisor
    : null;
}

function toFullData(details: PokemonDetails): PokemonFullData {
  const types = [...(details.types ?? [])]
    .sort((a, b) => a.slot - b.slot)
    .map((item) => item.type?.name)
    .filter((name): name is string => Boolean(name));
  const abilities = [...(details.abilities ?? [])]
    .sort((a, b) => a.slot - b.slot)
    .filter((item) => Boolean(item.ability?.name))
    .map((item) => ({ name: item.ability.name, hidden: item.is_hidden }));
  return {
    id: details.id,
    name: details.name,
    image: pickImage(details.sprites),
    types,
    heightM: toMeasure(details.height, 10), // API: decimetres.
    weightKg: toMeasure(details.weight, 10), // API: hectograms.
    baseExperience: toMeasure(details.base_experience),
    hp: toMeasure(
      details.stats?.find((item) => item.stat?.name === "hp")?.base_stat,
    ),
    abilities,
  };
}

/** Loads the full data of one Pokémon for the details window. */
export async function fetchPokemonFullData(
  id: number,
  signal?: AbortSignal,
): Promise<PokemonFullData> {
  const details = await getJson<PokemonDetails>(
    `${API_BASE_URL}/pokemon/${id}`,
    signal,
  );
  return toFullData(details);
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
