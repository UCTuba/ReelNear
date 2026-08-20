import { NextRequest, NextResponse } from "next/server";
import {
  isMovieGluConfigured,
  isMovieGluSandbox,
  movieGluRequest,
  officialCinemaFallback,
  type MovieGluCinema,
} from "@/lib/movieglu";
import {
  getExternalRatings,
  isMdbListConfigured,
  type ExternalRatings,
} from "@/lib/mdblist";

export const dynamic = "force-dynamic";

type PostcodeResult = {
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  admin_district?: string | null;
  region?: string | null;
  country?: string | null;
};

type ProviderTime = {
  start_time: string;
  end_time?: string;
};

type ProviderShowing = {
  film_id?: number;
  film_name?: string;
  times?: ProviderTime[];
};

type ProviderFilm = {
  film_id: number;
  film_name: string;
  imdb_title_id?: string;
  version_type?: string;
  age_rating?: Array<{ rating?: string; age_advisory?: string }>;
  film_image?: string;
  synopsis_long?: string;
  showings?: Record<string, ProviderShowing>;
};

type ProviderImageSize = {
  film_image?: string;
};

type ProviderImageEntry = {
  image_orientation?: string;
  small?: ProviderImageSize;
  medium?: ProviderImageSize;
  large?: ProviderImageSize;
  xlarge?: ProviderImageSize;
  xxlarge?: ProviderImageSize;
};

type ProviderImages = {
  poster?: Record<string, ProviderImageEntry>;
  still?: Record<string, ProviderImageEntry>;
};

type NowShowingFilm = {
  film_id: number;
  imdb_title_id?: string;
  images?: ProviderImages;
};

type NowShowingResponse = {
  films?: NowShowingFilm[];
};

type CinemaShowtimesResponse = {
  films?: ProviderFilm[];
};

type LiveShowtime = {
  time: string;
  endTime?: string;
  format: string;
  providerFilmId: number;
  availability: "unknown";
};

type LiveCinema = {
  id: number;
  name: string;
  address: string;
  postcode: string;
  distanceMiles: number;
  fallbackUrl: string;
  showtimes: LiveShowtime[];
};

type LiveMovie = {
  id: string;
  providerFilmId: number;
  imdbId: string | null;
  title: string;
  certification: string;
  advisory: string;
  image: string | null;
  formats: string[];
  cinemas: LiveCinema[];
  totalShowtimes: number;
  ratings: ExternalRatings;
};

const POSTER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let posterCache: {
  expiresAt: number;
  catalog: Map<string, string>;
} | null = null;

function imageUrl(entry: ProviderImageEntry) {
  for (const size of ["medium", "large", "xlarge", "xxlarge", "small"] as const) {
    const candidate = entry[size]?.film_image?.trim();
    if (candidate && candidate.startsWith("https://")) return candidate;
  }
  return null;
}

function bestProviderImage(images?: ProviderImages) {
  const posters = Object.values(images?.poster ?? {});
  const portraitPosters = posters.filter(
    (entry) => entry.image_orientation?.toLowerCase() === "portrait",
  );
  const stills = Object.values(images?.still ?? {});

  for (const entry of [...portraitPosters, ...posters, ...stills]) {
    const candidate = imageUrl(entry);
    if (candidate) return candidate;
  }
  return null;
}

async function getPosterCatalog(latitude: number, longitude: number) {
  if (posterCache && posterCache.expiresAt > Date.now()) {
    return posterCache.catalog;
  }

  try {
    const response = await movieGluRequest<NowShowingResponse>(
      "filmsNowShowing/?n=25",
      latitude,
      longitude,
    );
    const catalog = new Map<string, string>();
    for (const film of response.films ?? []) {
      const image = bestProviderImage(film.images);
      if (!image) continue;
      catalog.set(String(film.film_id), image);
      if (film.imdb_title_id) catalog.set(film.imdb_title_id, image);
    }
    posterCache = {
      expiresAt: Date.now() + POSTER_CACHE_TTL_MS,
      catalog,
    };
    return catalog;
  } catch {
    return new Map<string, string>();
  }
}

function validCoordinate(value: string | null, min: number, max: number) {
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

async function lookupPostcode(postcode: string): Promise<PostcodeResult> {
  const compact = postcode.replace(/\s+/g, "").toUpperCase();
  const response = await fetch(
    `https://api.postcodes.io/postcodes/${encodeURIComponent(compact)}`,
    { cache: "no-store" },
  );

  if (!response.ok) throw new Error("Enter a valid full UK postcode.");
  const payload = (await response.json()) as { result: PostcodeResult | null };
  if (!payload.result?.latitude || !payload.result?.longitude) {
    throw new Error("We could not locate that postcode.");
  }
  return payload.result;
}

async function reversePostcode(latitude: number, longitude: number) {
  const url = new URL("https://api.postcodes.io/postcodes");
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));
  url.searchParams.set("limit", "1");
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) return null;
  const payload = (await response.json()) as { result: PostcodeResult[] };
  return payload.result?.[0] ?? null;
}

function normalizeDate(value: string | null) {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function mergeProviderResults(
  cinemas: MovieGluCinema[],
  schedules: Array<{ cinema: MovieGluCinema; data: CinemaShowtimesResponse }>,
) {
  const movies = new Map<string, LiveMovie>();
  const cinemaById = new Map(cinemas.map((cinema) => [cinema.cinema_id, cinema]));

  for (const { cinema: scheduleCinema, data } of schedules) {
    const cinema = cinemaById.get(scheduleCinema.cinema_id) ?? scheduleCinema;
    for (const film of data.films ?? []) {
      const movieKey = String(film.film_id);
      const rating = film.age_rating?.[0];
      const existing = movies.get(movieKey) ?? {
        id: movieKey,
        providerFilmId: film.film_id,
        imdbId: film.imdb_title_id ?? null,
        title: film.film_name,
        certification: rating?.rating?.trim() || "NR",
        advisory: rating?.age_advisory?.trim() || "",
        image: film.film_image || null,
        formats: [],
        cinemas: [],
        totalShowtimes: 0,
        ratings: {
          letterboxd: null,
          rottenTomatoes: null,
          source: null,
        },
      };

      if (!existing.imdbId && film.imdb_title_id) {
        existing.imdbId = film.imdb_title_id;
      }

      const showtimes: LiveShowtime[] = [];
      for (const [formatName, showing] of Object.entries(film.showings ?? {})) {
        if (!existing.formats.includes(formatName)) existing.formats.push(formatName);
        for (const time of showing.times ?? []) {
          showtimes.push({
            time: time.start_time,
            endTime: time.end_time,
            format: formatName,
            providerFilmId: showing.film_id ?? film.film_id,
            availability: "unknown",
          });
        }
      }

      if (!showtimes.length) continue;
      showtimes.sort((a, b) => a.time.localeCompare(b.time));
      existing.cinemas.push({
        id: cinema.cinema_id,
        name: cinema.cinema_name,
        address: [cinema.address, cinema.address2, cinema.city].filter(Boolean).join(", "),
        postcode: cinema.postcode ?? "",
        distanceMiles: Number(cinema.distance ?? 0),
        fallbackUrl: officialCinemaFallback(cinema.cinema_name),
        showtimes,
      });
      existing.totalShowtimes += showtimes.length;
      movies.set(movieKey, existing);
    }
  }

  return [...movies.values()]
    .map((movie) => ({
      ...movie,
      cinemas: movie.cinemas.sort((a, b) => a.distanceMiles - b.distanceMiles),
    }))
    .sort((a, b) => b.totalShowtimes - a.totalShowtimes);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const postcodeInput = params.get("postcode")?.trim() ?? "";
  const requestedDate = normalizeDate(params.get("date"));

  try {
    let postcode: PostcodeResult | null = null;
    let latitude = validCoordinate(params.get("latitude"), -90, 90);
    let longitude = validCoordinate(params.get("longitude"), -180, 180);

    if (postcodeInput) {
      postcode = await lookupPostcode(postcodeInput);
      latitude = postcode.latitude;
      longitude = postcode.longitude;
    } else if (latitude !== null && longitude !== null) {
      postcode = await reversePostcode(latitude, longitude);
    }

    if (latitude === null || longitude === null) {
      return NextResponse.json(
        { message: "Enter a valid full UK postcode or allow location access." },
        { status: 400 },
      );
    }

    const location = {
      postcode: postcode?.postcode ?? null,
      area: postcode?.admin_district ?? postcode?.region ?? "Current location",
      country: postcode?.country ?? "United Kingdom",
      latitude,
      longitude,
      precision: postcodeInput ? "postcode" : "device",
    };
    const sandboxMode = isMovieGluSandbox();

    if (!isMovieGluConfigured()) {
      return NextResponse.json(
        {
          source: "unconfigured",
          location,
          date: requestedDate,
          movies: [],
          message:
            "Your exact area was found, but the licensed live cinema feed is not connected yet.",
        },
        { status: 503 },
      );
    }

    const nearby = await movieGluRequest<{ cinemas?: MovieGluCinema[] }>(
      "cinemasNearby/?n=6",
      latitude,
      longitude,
    );
    const cinemas = nearby.cinemas ?? [];

    const settled = await Promise.allSettled(
      cinemas.map(async (cinema) => ({
        cinema,
        data: await movieGluRequest<CinemaShowtimesResponse>(
          `cinemaShowTimes/?cinema_id=${cinema.cinema_id}&date=${requestedDate}&sort=popularity`,
          latitude,
          longitude,
        ),
      })),
    );
    const schedules = settled
      .filter(
        (result): result is PromiseFulfilledResult<{
          cinema: MovieGluCinema;
          data: CinemaShowtimesResponse;
        }> => result.status === "fulfilled",
      )
      .map((result) => result.value);

    const movies = mergeProviderResults(cinemas, schedules);
    const imdbIds = movies.flatMap((movie) =>
      movie.imdbId ? [movie.imdbId] : [],
    );
    const [posterCatalog, ratings] = await Promise.all([
      getPosterCatalog(latitude, longitude),
      getExternalRatings(imdbIds),
    ]);
    for (const movie of movies) {
      if (!movie.image) {
        movie.image =
          posterCatalog.get(String(movie.providerFilmId)) ??
          (movie.imdbId ? posterCatalog.get(movie.imdbId) : undefined) ??
          null;
      }
      if (movie.imdbId) {
        movie.ratings = ratings.get(movie.imdbId) ?? movie.ratings;
      }
    }
    return NextResponse.json({
      source: "movieglu",
      dataMode: sandboxMode ? "sandbox" : "live",
      location,
      date: requestedDate,
      movies,
      cinemaCount: cinemas.length,
      ratingsConfigured: isMdbListConfigured(),
      message: movies.length
        ? sandboxMode
          ? "MovieGlu sandbox demonstration data is active. These are test listings and are not tied to your UK postcode."
          : null
        : sandboxMode
          ? "The MovieGlu sandbox did not return test showtimes for this date."
          : "No published showtimes were returned for this area and date.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load nearby cinema listings.";
    const status = message.includes("valid full UK postcode") || message.includes("locate that postcode") ? 400 : 502;
    return NextResponse.json({ message }, { status });
  }
}
