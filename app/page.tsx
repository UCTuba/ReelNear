"use client";

import { FormEvent, useMemo, useState } from "react";

type Availability = "unknown" | "available" | "filling" | "last" | "sold";

type Showtime = {
  time: string;
  endTime?: string;
  format: string;
  providerFilmId: number;
  availability: Availability;
};

type Cinema = {
  id: number;
  name: string;
  address: string;
  postcode: string;
  distanceMiles: number;
  fallbackUrl: string;
  showtimes: Showtime[];
};

type Movie = {
  id: string;
  providerFilmId: number;
  imdbId: string | null;
  title: string;
  certification: string;
  advisory: string;
  image: string | null;
  formats: string[];
  cinemas: Cinema[];
  totalShowtimes: number;
  ratings: {
    letterboxd: number | null;
    rottenTomatoes: number | null;
    source: "mdblist" | null;
  };
};

type LocationInfo = {
  postcode: string | null;
  area: string;
  country: string;
  latitude: number;
  longitude: number;
  precision: "postcode" | "device";
};

type NearbyResponse = {
  source?: "movieglu" | "unconfigured";
  dataMode?: "live" | "sandbox";
  location?: LocationInfo;
  date?: string;
  movies?: Movie[];
  cinemaCount?: number;
  ratingsConfigured?: boolean;
  message?: string | null;
};

type LoadState = "idle" | "loading" | "ready" | "unconfigured" | "error";

type BookingState = {
  cinema: Cinema;
  showtime: Showtime;
  url: string | null;
  status: "loading" | "ready" | "fallback";
};

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dateOptions() {
  const now = new Date();
  const day = now.getDay();
  const saturdayOffset = day === 6 ? 0 : (6 - day + 7) % 7;
  return [
    { label: "Today", short: "TODAY", value: localDate(0) },
    { label: "Tomorrow", short: "TOMORROW", value: localDate(1) },
    {
      label: "Weekend",
      short: new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "2-digit" })
        .format(new Date(now.getFullYear(), now.getMonth(), now.getDate() + saturdayOffset))
        .toUpperCase(),
      value: localDate(saturdayOffset),
    },
  ];
}

function Poster({ movie, compact = false }: { movie: Movie; compact?: boolean }) {
  return (
    <div className={`poster poster-live ${compact ? "poster-compact" : ""}`}>
      {movie.image ? (
        <img
          src={movie.image}
          alt={`Poster for ${movie.title}`}
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <div className="poster-grain" />
      )}
      <div className="poster-shade" />
      <div className="poster-kicker">LIVE CINEMA LISTING</div>
      <div className="poster-title">{movie.title}</div>
      <div className="poster-credit">SHOWTIMES NEAR YOU</div>
    </div>
  );
}

function MovieRatings({
  movie,
  configured,
  dark = false,
}: {
  movie: Movie;
  configured: boolean;
  dark?: boolean;
}) {
  const letterboxd = movie.ratings?.letterboxd;
  const rottenTomatoes = movie.ratings?.rottenTomatoes;
  const available = letterboxd !== null || rottenTomatoes !== null;

  if (!configured) {
    return (
      <div className={`ratings-setup ${dark ? "dark" : ""}`}>
        <span>LETTERBOXD + ROTTEN TOMATOES</span>
        <strong>Ratings source not connected</strong>
      </div>
    );
  }

  return (
    <div
      className={`source-ratings ${dark ? "dark" : ""} ${available ? "" : "ratings-unavailable"}`}
      aria-label={available ? "External film ratings" : "External ratings unavailable"}
      title={available ? "Ratings supplied through MDBList" : "Connect an MDBList API key to load external ratings"}
    >
      <span className="letterboxd-score">
        <small>LETTERBOXD</small>
        <strong>{letterboxd !== null ? letterboxd.toFixed(1) : "—"}</strong>
        <i>/5</i>
      </span>
      <span className="tomato-score">
        <small>ROTTEN TOMATOES</small>
        <strong>{rottenTomatoes !== null ? Math.round(rottenTomatoes) : "—"}</strong>
        <i>%</i>
      </span>
    </div>
  );
}

export default function Home() {
  const dates = useMemo(() => dateOptions(), []);
  const [selectedDate, setSelectedDate] = useState(dates[0].value);
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [locationOpen, setLocationOpen] = useState(true);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [postcodeInput, setPostcodeInput] = useState("");
  const [query, setQuery] = useState("");
  const [formatFilter, setFormatFilter] = useState("All");
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [loadMessage, setLoadMessage] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [cinemaCount, setCinemaCount] = useState(0);
  const [ratingsConfigured, setRatingsConfigured] = useState(false);
  const [sandboxMode, setSandboxMode] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [booking, setBooking] = useState<BookingState | null>(null);

  const visibleMovies = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return movies.filter((movie) => {
      const matchesQuery = !normalizedQuery || movie.title.toLowerCase().includes(normalizedQuery);
      const matchesFormat = formatFilter === "All" || movie.formats.some((format) => format.toLowerCase().includes(formatFilter.toLowerCase()));
      return matchesQuery && matchesFormat;
    });
  }, [movies, query, formatFilter]);

  const totalShowtimes = movies.reduce((sum, movie) => sum + movie.totalShowtimes, 0);
  const locationLabel = location?.postcode ?? location?.area ?? "Choose location";

  async function loadNearby(
    input: { postcode: string } | { latitude: number; longitude: number },
    date = selectedDate,
  ) {
    setLoadState("loading");
    setLocationLoading(true);
    setLocationMessage("");
    setLoadMessage("");
    setRatingsConfigured(false);
    setSandboxMode(false);
    setSelectedMovie(null);

    const params = new URLSearchParams({ date });
    if ("postcode" in input) params.set("postcode", input.postcode);
    else {
      params.set("latitude", String(input.latitude));
      params.set("longitude", String(input.longitude));
    }

    try {
      const response = await fetch(`/api/nearby?${params.toString()}`, { cache: "no-store" });
      const payload = (await response.json()) as NearbyResponse;
      if (payload.location) {
        setLocation(payload.location);
        setPostcodeInput(payload.location.postcode ?? "");
        setLocationOpen(false);
      }
      setMovies(payload.movies ?? []);
      setCinemaCount(payload.cinemaCount ?? 0);
      setRatingsConfigured(Boolean(payload.ratingsConfigured));
      setSandboxMode(payload.dataMode === "sandbox");
      setLoadMessage(payload.message ?? "");

      if (response.status === 503 && payload.source === "unconfigured") {
        setLoadState("unconfigured");
      } else if (!response.ok) {
        setLoadState("error");
        if (!payload.location) setLocationMessage(payload.message ?? "We could not locate that postcode.");
      } else {
        setLoadState("ready");
      }
    } catch {
      setLoadState("error");
      setLoadMessage("We could not reach the cinema service. Please try again.");
    } finally {
      setLocationLoading(false);
    }
  }

  function useLocation() {
    setLocationMessage("");
    if (!("geolocation" in navigator)) {
      setLocationMessage("Location is unavailable in this browser. Enter a full postcode instead.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => void loadNearby({ latitude: coords.latitude, longitude: coords.longitude }),
      () => {
        setLocationLoading(false);
        setLocationMessage("We couldn’t use your device location. Enter a full postcode instead.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  function submitPostcode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const postcode = postcodeInput.trim();
    if (!postcode) {
      setLocationMessage("Enter a full UK postcode, for example SW1A 1AA.");
      return;
    }
    void loadNearby({ postcode });
  }

  function chooseDate(date: string) {
    setSelectedDate(date);
    if (!location) return;
    if (location.precision === "postcode" && location.postcode) {
      void loadNearby({ postcode: location.postcode }, date);
    } else {
      void loadNearby({ latitude: location.latitude, longitude: location.longitude }, date);
    }
  }

  async function chooseShowtime(cinema: Cinema, showtime: Showtime) {
    setBooking({ cinema, showtime, url: null, status: "loading" });
    if (!location) return;
    const params = new URLSearchParams({
      cinemaId: String(cinema.id),
      filmId: String(showtime.providerFilmId),
      date: selectedDate,
      time: showtime.time,
      latitude: String(location.latitude),
      longitude: String(location.longitude),
    });
    try {
      const response = await fetch(`/api/booking?${params.toString()}`, { cache: "no-store" });
      const payload = (await response.json()) as { url?: string };
      if (!response.ok || !payload.url) throw new Error("No deep link");
      setBooking({ cinema, showtime, url: payload.url, status: "ready" });
    } catch {
      setBooking({ cinema, showtime, url: cinema.fallbackUrl, status: "fallback" });
    }
  }

  const selectedDateLabel = dates.find((date) => date.value === selectedDate)?.label ?? "Selected date";

  return (
    <main>
      <header className="site-header">
        <div className="header-inner">
          <button className="brand" aria-label="ReelNear home" onClick={() => setSelectedMovie(null)}>
            <span className="brand-mark"><span /></span>
            <span>REEL<span>NEAR</span></span>
          </button>
          <label className="search-box">
            <span className="search-icon">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search films" aria-label="Search films" disabled={!movies.length} />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </label>
          <button className="location-button" onClick={() => setLocationOpen(true)}>
            <span className="pin-dot" />
            <span><small>NEAR</small>{locationLabel}</span>
            <span className="chevron">⌄</span>
          </button>
        </div>
        <div className="nav-row">
          <nav aria-label="Primary navigation">
            <button className="nav-active" onClick={() => setSelectedMovie(null)}>Movies</button>
            <button onClick={() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })}>How it works</button>
            <span className={`demo-pill ${sandboxMode ? "sandbox" : loadState === "ready" ? "live" : ""}`}>{sandboxMode ? "Sandbox demo" : loadState === "ready" ? "Live listings" : "Live feed setup"}</span>
          </nav>
          <span>No fees · Book with the cinema</span>
        </div>
      </header>

      {sandboxMode && (
        <aside className="sandbox-banner" role="status">
          <strong>MovieGlu sandbox demonstration</strong>
          <span>The films, cinemas and showtimes below are test data from MovieGlu’s XX territory—not real listings near {locationLabel}. Your UK postcode is used only to demonstrate the location experience.</span>
        </aside>
      )}

      {!selectedMovie ? (
        <>
          <section className="hero">
            <div className="hero-content">
              <div>
                <p className="eyebrow"><span /> {sandboxMode ? "MOVIEGLU SANDBOX TEST DATA" : location ? `POSTCODE-LEVEL RESULTS · ${locationLabel}` : "LIVE UK CINEMA DISCOVERY"}</p>
                <h1>Great films.<br /><em>Close to home.</em></h1>
                <p className="hero-copy">{sandboxMode ? "Explore MovieGlu’s test catalogue while ReelNear demonstrates its postcode, film, cinema and showtime experience. Sandbox results are not local UK listings." : "Use a full postcode or your device location to find the closest cinemas and their published showtimes. Complete seat selection and payment on the cinema’s official website."}</p>
                <div className="hero-actions">
                  <button className="primary-button" onClick={() => setLocationOpen(true)}>{location ? "Change location" : "Find films near me"} <span>→</span></button>
                  {location && <button className="text-button" onClick={() => document.getElementById("movies")?.scrollIntoView({ behavior: "smooth" })}><span className="target-icon">◎</span> View results</button>}
                </div>
              </div>
              <div className="hero-ticket" aria-label="Nearby cinema overview">
                <div className="ticket-main">
                  <p>{sandboxMode ? "SANDBOX SHOWTIMES" : loadState === "ready" ? "PUBLISHED SHOWTIMES" : "YOUR LOCAL CINEMA GUIDE"}</p>
                  <strong>{loadState === "loading" ? "…" : loadState === "ready" ? totalShowtimes : "LIVE"}</strong>
                  <span>{loadState === "ready" ? `showtimes across ${cinemaCount} ${sandboxMode ? "test" : "nearby"} cinemas` : "exact area · official links · no booking fees"}</span>
                  <div className="mini-status-row"><i className={`status-dot ${loadState === "ready" ? "available" : "unknown"}`} /> {sandboxMode ? "MovieGlu test feed connected" : loadState === "ready" ? "Listings loaded from the cinema feed" : "Waiting for a licensed data connection"}</div>
                </div>
                <div className="ticket-stub">
                  <span>{location?.postcode?.replace(" ", "").slice(0, 4) ?? "NEAR"}</span>
                  <b>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase()}</b>
                  <small>FIND LOCAL<br />BOOK OFFICIAL</small>
                </div>
              </div>
            </div>
          </section>

          <section className="trust-strip" aria-label="Service benefits">
            <div><span>◎</span><p><strong>Exact postcode area</strong><small>{sandboxMode ? "Location flow demonstrated" : "No more city-level guessing"}</small></p></div>
            <div><span>◷</span><p><strong>{sandboxMode ? "Test showtimes" : "Published showtimes"}</strong><small>{sandboxMode ? "From MovieGlu’s sandbox feed" : "From a licensed cinema feed"}</small></p></div>
            <div><span>↗</span><p><strong>{sandboxMode ? "Booking handoff demo" : "Official booking"}</strong><small>{sandboxMode ? "No real booking is completed here" : "Live seats confirmed at checkout"}</small></p></div>
          </section>

          <section className="movie-section" id="movies">
            <div className="section-heading">
              <div>
                <p className="eyebrow"><span /> {sandboxMode ? "MOVIEGLU XX TEST FEED" : loadState === "ready" ? "LIVE CINEMA DATA" : "NEARBY LISTINGS"}</p>
                <h2>{sandboxMode ? "MovieGlu sandbox listings" : location ? `Now showing near ${locationLabel}` : "Find what’s showing near you"}</h2>
                <p>{loadState === "ready" ? `${movies.length} films · ${totalShowtimes} ${sandboxMode ? "test" : "published"} showtimes` : "Enter a full postcode to begin"}</p>
              </div>
              <div className="day-switcher" aria-label="Choose date">
                {dates.map((item) => (
                  <button key={item.value} className={selectedDate === item.value ? "active" : ""} onClick={() => chooseDate(item.value)} aria-pressed={selectedDate === item.value}>
                    <small>{item.short}</small>{item.label}
                  </button>
                ))}
              </div>
            </div>

            {loadState === "ready" && movies.length > 0 && (
              <div className="filter-row" aria-label="Filter by format">
                {["All", "Standard", "IMAX", "3D", "Subtitled"].map((item) => (
                  <button key={item} className={formatFilter === item ? "active" : ""} onClick={() => setFormatFilter(item)} aria-pressed={formatFilter === item}>{item}</button>
                ))}
              </div>
            )}

            {loadState === "loading" && (
              <div className="loading-grid" role="status" aria-label="Loading nearby films">{[1, 2, 3].map((item) => <div className="loading-card" key={item}><span /><i /><i /></div>)}</div>
            )}

            {loadState === "idle" && (
              <div className="empty-state truthful-state"><span>◎</span><h3>Start with your location</h3><p>Enter a full UK postcode for postcode-level coordinates, or share your device location once.</p><button onClick={() => setLocationOpen(true)}>Choose location</button></div>
            )}

            {loadState === "unconfigured" && (
              <div className="provider-state">
                <div className="provider-icon">!</div>
                <div><p className="eyebrow"><span /> LOCATION FIXED</p><h3>Your area is precise. The live film feed still needs a licence.</h3><p>{loadMessage} ReelNear is ready for MovieGlu production credentials; until those are connected, it will not invent local films or showtimes.</p><a href="https://developer.movieglu.com/" target="_blank" rel="noopener noreferrer">Request licensed cinema access <span>↗</span></a></div>
              </div>
            )}

            {loadState === "error" && (
              <div className="empty-state error-state"><span>!</span><h3>We couldn’t load these listings</h3><p>{loadMessage || locationMessage || "Check the postcode and try again."}</p><button onClick={() => setLocationOpen(true)}>Try another postcode</button></div>
            )}

            {loadState === "ready" && visibleMovies.length > 0 && (
              <div className="movie-grid">
                {visibleMovies.map((movie, index) => (
                  <article className="movie-card" key={movie.id}>
                    <button className="poster-button" onClick={() => setSelectedMovie(movie)} aria-label={`View showtimes for ${movie.title}`}>
                      <Poster movie={movie} />
                      {index < 2 && <span className="popular-ribbon">MOST SHOWTIMES</span>}
                      <span className="rating-pill">{movie.certification}</span>
                    </button>
                    <button className="movie-title-button" onClick={() => setSelectedMovie(movie)}>{movie.title}</button>
                    <p>{movie.formats.join(" · ") || "Standard"}</p>
                    <MovieRatings movie={movie} configured={ratingsConfigured} />
                    <div className="movie-meta"><span>{movie.certification}</span><span>{movie.cinemas.length} cinemas</span><span>{movie.totalShowtimes} times</span></div>
                    <button className="showtimes-link" onClick={() => setSelectedMovie(movie)}>View {selectedDateLabel.toLowerCase()} <span>→</span></button>
                  </article>
                ))}
              </div>
            )}

            {loadState === "ready" && visibleMovies.length === 0 && (
              <div className="empty-state"><span>⌕</span><h3>No matching films</h3><p>{loadMessage || "Try another date, format or search term."}</p><button onClick={() => { setQuery(""); setFormatFilter("All"); }}>Clear filters</button></div>
            )}
          </section>
        </>
      ) : (
        <section className="details-page">
          <div className="details-hero">
            <button className="back-button" onClick={() => setSelectedMovie(null)}>← All movies</button>
            <div className="details-movie">
              <Poster movie={selectedMovie} compact />
              <div>
                <p className="eyebrow"><span /> {sandboxMode ? "SANDBOX TEST SHOWTIMES" : `PUBLISHED SHOWTIMES NEAR ${locationLabel.toUpperCase()}`}</p>
                <h1>{selectedMovie.title}</h1>
                <p className="movie-tagline">{selectedMovie.advisory || "Choose a cinema and time, then confirm live seats on the official booking site."}</p>
                <MovieRatings movie={selectedMovie} configured={ratingsConfigured} dark />
                <div className="detail-rating"><b>{selectedMovie.certification}</b><span>{selectedMovie.totalShowtimes} showtimes at {selectedMovie.cinemas.length} nearby cinemas</span></div>
                <div className="detail-chips"><span>{selectedMovie.formats.join(" · ") || "Standard"}</span><span>{selectedDateLabel}</span><span>{locationLabel}</span></div>
              </div>
            </div>
          </div>

          <div className="showtime-panel">
            <div className="showtime-heading">
              <div><p className="eyebrow"><span /> CLOSEST FIRST</p><h2>Choose a showtime</h2><p>Times are published by the cinema feed. Live seat counts are confirmed only after handoff.</p></div>
              <div className="compact-day-switcher">{dates.map((item) => <button key={item.value} className={selectedDate === item.value ? "active" : ""} onClick={() => chooseDate(item.value)}>{item.label}</button>)}</div>
            </div>
            <div className="legend honest-legend" aria-label="Seat availability information"><span><i className="status-dot unknown" /> Seat availability is checked on the cinema’s official website</span></div>
            <div className="cinema-list">
              {selectedMovie.cinemas.map((cinema) => (
                <article className="cinema-card" key={cinema.id}>
                  <div className="cinema-info">
                    <div className="cinema-name-line"><span className="heart">◎</span><div><h3>{cinema.name}</h3><p>{cinema.address}{cinema.postcode ? ` · ${cinema.postcode}` : ""} · <strong>{sandboxMode ? "Test cinema" : `${cinema.distanceMiles.toFixed(1)} mi`}</strong></p></div></div>
                    <div className="amenities"><span>✓ {sandboxMode ? "Sandbox showtimes" : "Published showtimes"}</span><span>↗ {sandboxMode ? "Handoff demonstration" : "Official booking"}</span></div>
                  </div>
                  <div className="times">
                    {cinema.showtimes.map((showtime, index) => (
                      <button key={`${showtime.time}-${showtime.format}-${index}`} className={`time-button ${showtime.availability}`} onClick={() => void chooseShowtime(cinema, showtime)} aria-label={`${showtime.time}, ${showtime.format}, check live seats on cinema website`}>
                        <strong>{showtime.time}</strong><span>{showtime.format}</span>
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="how-section" id="how-it-works">
        <div><p className="eyebrow"><span /> ACCURATE BY DESIGN</p><h2>From postcode to the cinema’s checkout.</h2></div>
        <ol>
          <li><span>01</span><strong>Set your exact area</strong><p>A full postcode is resolved to postcode-level coordinates.</p></li>
          <li><span>02</span><strong>{sandboxMode ? "Load test listings" : "Load real listings"}</strong><p>{sandboxMode ? "MovieGlu’s sandbox returns demonstration films, cinemas and times." : "A licensed provider returns nearby cinemas and their published times."}</p></li>
          <li><span>03</span><strong>Confirm live seats</strong><p>The cinema’s own secure checkout confirms availability and payment.</p></li>
        </ol>
      </section>

      <footer>
        <div className="footer-brand"><span className="brand-mark"><span /></span><div><strong>REEL<span>NEAR</span></strong><p>Your neighbourhood cinema guide.</p></div></div>
        <p className="disclaimer"><strong>Data promise:</strong> ReelNear does not invent films, showtimes, ratings or seat counts. Postcodes are resolved through Postcodes.io and are not stored by ReelNear. {sandboxMode ? "This deployment is connected to MovieGlu’s XX sandbox, so displayed films, cinemas and showtimes are demonstration data and are not local UK listings." : "Cinema listings require a licensed live provider."} Letterboxd and Rotten Tomatoes values, when available, are supplied through the MDBList API and may change. Final prices, seat availability and booking terms are always confirmed on the cinema’s official website.</p>
        <div className="footer-bottom"><span>© 2026 ReelNear</span><span>Postcode-level discovery · No ticket sales on ReelNear · Unaffiliated with BookMyShow</span></div>
      </footer>

      {locationOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLocationOpen(false); }}>
          <section className="location-modal" role="dialog" aria-modal="true" aria-labelledby="location-title">
            <button className="modal-close" onClick={() => setLocationOpen(false)} aria-label="Close location chooser">×</button>
            <span className="modal-pin">◎</span>
            <p className="eyebrow"><span /> EXACT UK AREA</p>
            <h2 id="location-title">What’s showing near you?</h2>
            <p>Enter a full postcode for postcode-level coordinates, or allow one-time device location. ReelNear does not store the result.</p>
            <button className="primary-button location-primary" onClick={useLocation} disabled={locationLoading}>{locationLoading ? "Finding your area…" : "Use my current location"}</button>
            <div className="or-divider"><span>or enter a full UK postcode</span></div>
            <form onSubmit={submitPostcode} className="town-form"><input value={postcodeInput} onChange={(event) => setPostcodeInput(event.target.value.toUpperCase())} placeholder="e.g. SW1A 1AA" aria-label="Full UK postcode" autoComplete="postal-code" /><button disabled={locationLoading}>{locationLoading ? "Finding…" : "Find shows"}</button></form>
            {locationMessage && <p className="location-message" role="status">{locationMessage}</p>}
            <p className="privacy-note">Your postcode is sent securely to Postcodes.io for coordinates and is not saved by this site.</p>
          </section>
        </div>
      )}

      {booking && selectedMovie && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBooking(null); }}>
          <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
            <button className="modal-close" onClick={() => setBooking(null)} aria-label="Close booking handoff">×</button>
            <div className="handoff-icon">↗</div>
            <p className="eyebrow"><span /> {sandboxMode ? "SANDBOX HANDOFF DEMO" : "OFFICIAL BOOKING HANDOFF"}</p>
            <h2 id="booking-title">Continue to {booking.cinema.name}</h2>
            <div className="booking-summary"><strong>{selectedMovie.title}</strong><span>{booking.cinema.name}</span><span>{selectedDateLabel} · {booking.showtime.time} · {booking.showtime.format}</span></div>
            <p>{booking.status === "loading" ? "Preparing the cinema’s official booking link…" : booking.status === "ready" ? "The cinema will confirm live seats, price and accessibility options before payment." : "A show-specific deep link was unavailable, so this opens the cinema’s official site or an official-site search instead."}</p>
            {booking.url && <a className="primary-button link-button" href={booking.url} target="_blank" rel="noopener noreferrer">Check live seats & book <span>↗</span></a>}
            {booking.status === "loading" && <div className="booking-loading" role="status">Connecting securely…</div>}
            <button className="cancel-button" onClick={() => setBooking(null)}>Choose another time</button>
          </section>
        </div>
      )}
    </main>
  );
}
