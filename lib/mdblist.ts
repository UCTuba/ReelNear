const MDBLIST_BASE_URL =
  process.env.MDBLIST_BASE_URL ?? "https://api.mdblist.com/";

export type ExternalRatings = {
  letterboxd: number | null;
  rottenTomatoes: number | null;
  source: "mdblist" | null;
};

type RatingSource = "letterboxd" | "tomatoes";

type RatingRow = {
  id?: string | number;
  rating?: string | number | null;
  provider_id?: string | number;
  provider_rating?: string | number | null;
  imdb_id?: string;
};

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ratingCache = new Map<
  string,
  { expiresAt: number; value: ExternalRatings }
>();

export function isMdbListConfigured() {
  return Boolean(process.env.MDBLIST_API_KEY);
}

function emptyRatings(): ExternalRatings {
  return { letterboxd: null, rottenTomatoes: null, source: null };
}

function asRatingRows(payload: unknown): RatingRow[] {
  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is RatingRow => Boolean(item) && typeof item === "object",
    );
  }
  if (!payload || typeof payload !== "object") return [];

  const object = payload as RatingRow & {
    results?: unknown;
    items?: unknown;
    ratings?: unknown;
  };
  // MDBList's current batch response stores the requested ratings here:
  // { provider_id: "imdb", provider_rating: "letterboxd", ratings: [{ id, rating }] }
  // Check the nested collections before the outer provider metadata.
  if (Array.isArray(object.ratings)) return asRatingRows(object.ratings);
  if (Array.isArray(object.results)) return asRatingRows(object.results);
  if (Array.isArray(object.items)) return asRatingRows(object.items);
  if (
    object.id !== undefined ||
    object.provider_id !== undefined ||
    object.imdb_id
  ) {
    return [object];
  }
  return [];
}

function toFiniteNumber(
  value: RatingRow["rating"] | RatingRow["provider_rating"],
) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function requestRatings(ids: string[], source: RatingSource) {
  const url = new URL(`rating/movie/${source}`, MDBLIST_BASE_URL);
  url.searchParams.set("apikey", process.env.MDBLIST_API_KEY ?? "");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify({ provider: "imdb", ids }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Ratings provider returned ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const ratings = new Map<string, number>();
  for (const row of asRatingRows(payload)) {
    const id = String(row.id ?? row.provider_id ?? row.imdb_id ?? "").trim();
    const rating = toFiniteNumber(row.rating ?? row.provider_rating);
    if (id && rating !== null) ratings.set(id, rating);
  }
  return ratings;
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export async function getExternalRatings(imdbIds: string[]) {
  const uniqueIds = [...new Set(imdbIds.filter((id) => /^tt\d+$/i.test(id)))];
  const resolved = new Map<string, ExternalRatings>();
  const missing: string[] = [];
  const now = Date.now();

  for (const id of uniqueIds) {
    const cached = ratingCache.get(id);
    if (cached && cached.expiresAt > now) resolved.set(id, cached.value);
    else missing.push(id);
  }

  if (!isMdbListConfigured()) {
    for (const id of missing) resolved.set(id, emptyRatings());
    return resolved;
  }

  for (const batch of chunks(missing, 10)) {
    const [letterboxdResult, tomatoesResult] = await Promise.allSettled([
      requestRatings(batch, "letterboxd"),
      requestRatings(batch, "tomatoes"),
    ]);
    const letterboxd =
      letterboxdResult.status === "fulfilled"
        ? letterboxdResult.value
        : new Map<string, number>();
    const tomatoes =
      tomatoesResult.status === "fulfilled"
        ? tomatoesResult.value
        : new Map<string, number>();

    for (const id of batch) {
      const value: ExternalRatings = {
        letterboxd: letterboxd.get(id) ?? null,
        rottenTomatoes: tomatoes.get(id) ?? null,
        source:
          letterboxd.has(id) || tomatoes.has(id) ? "mdblist" : null,
      };
      resolved.set(id, value);
      ratingCache.set(id, { expiresAt: now + CACHE_TTL_MS, value });
    }
  }

  return resolved;
}
