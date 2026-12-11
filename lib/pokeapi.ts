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

export async function fetchPokemonPage(
  page: number,
  signal?: AbortSignal,
): Promise<PokemonPage> {
  const offset = (page - 1) * PAGE_SIZE;
  const list = await getJson<PokemonListResponse>(
    `${API_BASE_URL}/pokemon?limit=${PAGE_SIZE}&offset=${offset}`,
    signal,
  );
  const settled = await Promise.allSettled(
    list.results.map((item) => getJson<PokemonDetails>(item.url, signal)),
  );
  signal?.throwIfAborted();
  const details = settled.flatMap((item) =>
    item.status === "fulfilled" ? [item.value] : [],
  );
  const failedCount = settled.length - details.length;
  // Show what loaded; fail only when no Pokémon of a non-empty page loaded.
  if (settled.length > 0 && details.length === 0) {
    const firstError = settled.find((item) => item.status === "rejected");
    throw firstError?.reason ?? new Error("Failed to load Pokémon details");
  }
  return {
    items: details.map(toCardData),
    totalPages: Math.ceil(list.count / PAGE_SIZE),
    failedCount,
  };
}
