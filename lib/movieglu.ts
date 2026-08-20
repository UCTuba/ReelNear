const MOVIEGLU_BASE_URL =
  process.env.MOVIEGLU_BASE_URL ?? "https://api-gate2.movieglu.com/";
const MOVIEGLU_API_VERSION = process.env.MOVIEGLU_API_VERSION ?? "v201";
const MOVIEGLU_TERRITORY = (
  process.env.MOVIEGLU_TERRITORY ?? "UK"
).toUpperCase();
const DEFAULT_SANDBOX_GEOLOCATION = "-22.0;14.0";

export type MovieGluCinema = {
  cinema_id: number;
  cinema_name: string;
  address?: string;
  address2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  distance?: number;
};

export function isMovieGluConfigured() {
  return Boolean(
    process.env.MOVIEGLU_CLIENT &&
      process.env.MOVIEGLU_API_KEY &&
      process.env.MOVIEGLU_AUTHORIZATION,
  );
}

export function isMovieGluSandbox() {
  return MOVIEGLU_TERRITORY === "XX";
}

function requestGeolocation(latitude: number, longitude: number) {
  if (!isMovieGluSandbox()) return { latitude, longitude };

  const configured =
    process.env.MOVIEGLU_SANDBOX_GEOLOCATION ??
    DEFAULT_SANDBOX_GEOLOCATION;
  const [sandboxLatitude, sandboxLongitude] = configured
    .split(";")
    .map(Number);

  if (
    Number.isFinite(sandboxLatitude) &&
    sandboxLatitude >= -90 &&
    sandboxLatitude <= 90 &&
    Number.isFinite(sandboxLongitude) &&
    sandboxLongitude >= -180 &&
    sandboxLongitude <= 180
  ) {
    return { latitude: sandboxLatitude, longitude: sandboxLongitude };
  }

  return { latitude: -22, longitude: 14 };
}

function movieGluHeaders(latitude: number, longitude: number) {
  const requestLocation = requestGeolocation(latitude, longitude);
  return {
    accept: "application/json",
    "api-version": MOVIEGLU_API_VERSION,
    authorization: process.env.MOVIEGLU_AUTHORIZATION ?? "",
    client: process.env.MOVIEGLU_CLIENT ?? "",
    "x-api-key": process.env.MOVIEGLU_API_KEY ?? "",
    territory: MOVIEGLU_TERRITORY,
    geolocation: `${requestLocation.latitude.toFixed(6)};${requestLocation.longitude.toFixed(6)}`,
    "device-datetime": new Date().toISOString(),
  };
}

export async function movieGluRequest<T>(
  resource: string,
  latitude: number,
  longitude: number,
): Promise<T> {
  if (!isMovieGluConfigured()) {
    throw new Error("MovieGlu is not configured");
  }

  const url = new URL(resource, MOVIEGLU_BASE_URL);
  const response = await fetch(url, {
    headers: movieGluHeaders(latitude, longitude),
    cache: "no-store",
  });

  if (!response.ok) {
    const providerMessage = response.headers.get("mg-message");
    throw new Error(
      providerMessage || `Cinema provider returned ${response.status}`,
    );
  }

  return (await response.json()) as T;
}

export function officialCinemaFallback(name: string) {
  const normalized = name.toLowerCase();
  if (normalized.includes("odeon")) return "https://www.odeon.co.uk/";
  if (normalized.includes("vue")) return "https://www.myvue.com/";
  if (normalized.includes("cineworld")) return "https://www.cineworld.co.uk/";
  if (normalized.includes("everyman")) return "https://www.everymancinema.com/";
  if (normalized.includes("picturehouse")) return "https://www.picturehouses.com/";
  if (normalized.includes("showcase")) return "https://www.showcasecinemas.co.uk/";
  if (normalized.includes("curzon")) return "https://www.curzon.com/";
  return "https://www.google.com/search?q=" + encodeURIComponent(`${name} cinema official`);
}
