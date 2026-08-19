"use client";

import { FormEvent, useMemo, useState } from "react";

type Availability = "available" | "filling" | "last" | "sold";

type Showtime = {
  time: string;
  status: Availability;
  seats?: number;
};

type Movie = {
  id: string;
  title: string;
  certification: string;
  runtime: string;
  genres: string[];
  language: string;
  score: string;
  votes: string;
  tagline: string;
  accent: string;
  posterClass: string;
};

type Cinema = {
  name: string;
  chain: string;
  address: string;
  distance: string;
  amenities: string[];
  bookingUrl: string;
};

type City = "London" | "Manchester" | "Birmingham" | "Edinburgh" | "Bristol";

const MOVIES: Movie[] = [
  {
    id: "the-last-horizon",
    title: "The Last Horizon",
    certification: "12A",
    runtime: "2h 18m",
    genres: ["Sci-Fi", "Adventure"],
    language: "English",
    score: "8.7",
    votes: "24.8K",
    tagline: "The signal was never meant for us.",
    accent: "#ef5a43",
    posterClass: "poster-horizon",
  },
  {
    id: "midnight-on-the-thames",
    title: "Midnight on the Thames",
    certification: "15",
    runtime: "1h 54m",
    genres: ["Thriller", "Mystery"],
    language: "English",
    score: "8.3",
    votes: "18.2K",
    tagline: "Every city keeps a secret after dark.",
    accent: "#6d6df2",
    posterClass: "poster-thames",
  },
  {
    id: "a-little-bit-of-magic",
    title: "A Little Bit of Magic",
    certification: "PG",
    runtime: "1h 42m",
    genres: ["Family", "Fantasy"],
    language: "English",
    score: "9.1",
    votes: "31.4K",
    tagline: "The smallest wishes make the biggest journeys.",
    accent: "#c04cb8",
    posterClass: "poster-magic",
  },
  {
    id: "the-final-over",
    title: "The Final Over",
    certification: "12A",
    runtime: "2h 06m",
    genres: ["Drama", "Sport"],
    language: "English / Hindi",
    score: "8.9",
    votes: "42.1K",
    tagline: "One match. A lifetime to remember.",
    accent: "#e9a728",
    posterClass: "poster-over",
  },
  {
    id: "summer-in-soho",
    title: "Summer in Soho",
    certification: "12A",
    runtime: "1h 48m",
    genres: ["Romance", "Comedy"],
    language: "English",
    score: "7.9",
    votes: "12.6K",
    tagline: "Some wrong turns lead exactly where you belong.",
    accent: "#ef7c9b",
    posterClass: "poster-soho",
  },
  {
    id: "tiny-detectives",
    title: "Tiny Detectives",
    certification: "U",
    runtime: "1h 31m",
    genres: ["Animation", "Family"],
    language: "English",
    score: "8.5",
    votes: "9.7K",
    tagline: "No clue is too small.",
    accent: "#31a987",
    posterClass: "poster-detectives",
  },
];

const CINEMAS: Record<City, Cinema[]> = {
  London: [
    { name: "ODEON Luxe Leicester Square", chain: "ODEON", address: "24–26 Leicester Square, WC2H", distance: "0.8 mi", amenities: ["Recliner", "Dolby", "Wheelchair access"], bookingUrl: "https://www.odeon.co.uk/" },
    { name: "Vue West End", chain: "Vue", address: "3 Cranbourn Street, WC2H", distance: "0.9 mi", amenities: ["Laser", "Recliner", "Audio description"], bookingUrl: "https://www.myvue.com/" },
    { name: "Picturehouse Central", chain: "Picturehouse", address: "Shaftesbury Avenue, W1D", distance: "1.1 mi", amenities: ["Bar", "Step-free", "Subtitled shows"], bookingUrl: "https://www.picturehouses.com/" },
  ],
  Manchester: [
    { name: "ODEON Manchester Great Northern", chain: "ODEON", address: "235 Deansgate, M3", distance: "0.6 mi", amenities: ["Recliner", "iSense", "Wheelchair access"], bookingUrl: "https://www.odeon.co.uk/" },
    { name: "Vue Manchester Printworks", chain: "Vue", address: "The Printworks, M4", distance: "0.9 mi", amenities: ["IMAX", "Recliner", "Audio description"], bookingUrl: "https://www.myvue.com/" },
    { name: "HOME Manchester", chain: "HOME", address: "2 Tony Wilson Place, M15", distance: "1.0 mi", amenities: ["Independent", "Bar", "Step-free"], bookingUrl: "https://homemcr.org/cinema/" },
  ],
  Birmingham: [
    { name: "ODEON Birmingham New Street", chain: "ODEON", address: "139 New Street, B2", distance: "0.3 mi", amenities: ["Luxe", "iSense", "Wheelchair access"], bookingUrl: "https://www.odeon.co.uk/" },
    { name: "Vue Birmingham", chain: "Vue", address: "StarCity, B7", distance: "2.4 mi", amenities: ["Recliner", "3D", "Audio description"], bookingUrl: "https://www.myvue.com/" },
    { name: "Everyman Birmingham", chain: "Everyman", address: "The Mailbox, B1", distance: "0.7 mi", amenities: ["Sofa seating", "Food service", "Step-free"], bookingUrl: "https://www.everymancinema.com/" },
  ],
  Edinburgh: [
    { name: "ODEON Luxe Edinburgh West", chain: "ODEON", address: "Westside Plaza, EH14", distance: "1.8 mi", amenities: ["Recliner", "iSense", "Wheelchair access"], bookingUrl: "https://www.odeon.co.uk/" },
    { name: "Vue Edinburgh Omni Centre", chain: "Vue", address: "Omni Centre, EH1", distance: "0.7 mi", amenities: ["Recliner", "3D", "Audio description"], bookingUrl: "https://www.myvue.com/" },
    { name: "Cameo Picturehouse", chain: "Picturehouse", address: "38 Home Street, EH3", distance: "0.9 mi", amenities: ["Historic venue", "Bar", "Subtitled shows"], bookingUrl: "https://www.picturehouses.com/" },
  ],
  Bristol: [
    { name: "ODEON Bristol", chain: "ODEON", address: "Union Street, BS1", distance: "0.4 mi", amenities: ["Premier seats", "3D", "Wheelchair access"], bookingUrl: "https://www.odeon.co.uk/" },
    { name: "Vue Bristol Cribbs Causeway", chain: "Vue", address: "The Venue, BS10", distance: "4.8 mi", amenities: ["Recliner", "3D", "Audio description"], bookingUrl: "https://www.myvue.com/" },
    { name: "Watershed", chain: "Independent", address: "1 Canon's Road, BS1", distance: "0.6 mi", amenities: ["Independent", "Cafe bar", "Step-free"], bookingUrl: "https://www.watershed.co.uk/whatson/cinema" },
  ],
};

const SHOWTIME_PATTERNS: Showtime[][] = [
  [
    { time: "10:40", status: "available" },
    { time: "13:25", status: "filling" },
    { time: "16:15", status: "last", seats: 2 },
    { time: "19:30", status: "sold" },
    { time: "21:45", status: "available" },
  ],
  [
    { time: "11:20", status: "available" },
    { time: "14:10", status: "available" },
    { time: "17:35", status: "filling" },
    { time: "20:20", status: "last", seats: 1 },
  ],
  [
    { time: "12:05", status: "filling" },
    { time: "15:00", status: "sold" },
    { time: "18:10", status: "available" },
    { time: "20:55", status: "filling" },
  ],
];

const CITY_POINTS: Record<City, [number, number]> = {
  London: [51.5072, -0.1276],
  Manchester: [53.4808, -2.2426],
  Birmingham: [52.4862, -1.8904],
  Edinburgh: [55.9533, -3.1883],
  Bristol: [51.4545, -2.5879],
};

const AVAILABILITY: Record<Availability, { label: string; className: string }> = {
  available: { label: "Available", className: "available" },
  filling: { label: "Filling fast", className: "filling" },
  last: { label: "Last seats", className: "last" },
  sold: { label: "Sold out", className: "sold" },
};

function nearestCity(latitude: number, longitude: number): City {
  let result: City = "London";
  let shortest = Number.POSITIVE_INFINITY;
  (Object.entries(CITY_POINTS) as [City, [number, number]][]).forEach(([city, [lat, lon]]) => {
    const distance = (latitude - lat) ** 2 + (longitude - lon) ** 2;
    if (distance < shortest) {
      result = city;
      shortest = distance;
    }
  });
  return result;
}

function cityFromText(value: string): City {
  const text = value.trim().toLowerCase();
  if (text.includes("manchester") || /^m\d/.test(text)) return "Manchester";
  if (text.includes("birmingham") || /^b\d/.test(text)) return "Birmingham";
  if (text.includes("edinburgh") || /^eh\d/.test(text)) return "Edinburgh";
  if (text.includes("bristol") || /^bs\d/.test(text)) return "Bristol";
  return "London";
}

function Poster({ movie, compact = false }: { movie: Movie; compact?: boolean }) {
  return (
    <div className={`poster ${movie.posterClass} ${compact ? "poster-compact" : ""}`} aria-hidden="true">
      <div className="poster-grain" />
      <div className="poster-kicker">A REELNEAR PICK</div>
      <div className="poster-title">{movie.title}</div>
      <div className="poster-credit">IN CINEMAS NOW</div>
    </div>
  );
}

export default function Home() {
  const [city, setCity] = useState<City>("London");
  const [locationOpen, setLocationOpen] = useState(true);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [townInput, setTownInput] = useState("");
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("All");
  const [day, setDay] = useState("Today");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [booking, setBooking] = useState<{ cinema: Cinema; showtime: Showtime } | null>(null);

  const visibleMovies = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return MOVIES.filter((movie) => {
      const matchesQuery = !normalizedQuery || `${movie.title} ${movie.genres.join(" ")} ${movie.language}`.toLowerCase().includes(normalizedQuery);
      const matchesGenre = genre === "All" || movie.genres.includes(genre);
      return matchesQuery && matchesGenre;
    });
  }, [query, genre]);

  function chooseCity(nextCity: City) {
    setCity(nextCity);
    setLocationOpen(false);
    setLocationMessage("");
    setSelectedMovie(null);
  }

  function useLocation() {
    setLocationMessage("");
    if (!("geolocation" in navigator)) {
      setLocationMessage("Location is unavailable in this browser. Choose a city instead.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        chooseCity(nearestCity(coords.latitude, coords.longitude));
        setLocationLoading(false);
      },
      () => {
        setLocationLoading(false);
        setLocationMessage("We couldn’t use your location. Enter a town or postcode instead.");
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 },
    );
  }

  function submitTown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!townInput.trim()) return;
    chooseCity(cityFromText(townInput));
  }

  const cinemas = CINEMAS[city];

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
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search films, genres or languages"
              aria-label="Search films, genres or languages"
            />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </label>

          <button className="location-button" onClick={() => setLocationOpen(true)}>
            <span className="pin-dot" />
            <span><small>NEAR</small>{city}</span>
            <span className="chevron">⌄</span>
          </button>
        </div>
        <div className="nav-row">
          <nav aria-label="Primary navigation">
            <button className="nav-active" onClick={() => setSelectedMovie(null)}>Movies</button>
            <button onClick={() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })}>How it works</button>
            <span className="demo-pill">Live-feed preview</span>
          </nav>
          <span>No fees · Book with the cinema</span>
        </div>
      </header>

      {!selectedMovie ? (
        <>
          <section className="hero">
            <div className="hero-content">
              <div>
                <p className="eyebrow"><span /> WHAT’S ON AROUND {city.toUpperCase()}</p>
                <h1>Great films.<br /><em>Close to home.</em></h1>
                <p className="hero-copy">Compare nearby cinemas, showtimes and seat availability in one calm, useful place. When you’re ready, book directly with the cinema.</p>
                <div className="hero-actions">
                  <button className="primary-button" onClick={() => document.getElementById("movies")?.scrollIntoView({ behavior: "smooth" })}>Explore showtimes <span>→</span></button>
                  <button className="text-button" onClick={() => setLocationOpen(true)}><span className="target-icon">◎</span> Update location</button>
                </div>
              </div>
              <div className="hero-ticket" aria-label="Today’s cinema overview">
                <div className="ticket-main">
                  <p>TONIGHT NEAR YOU</p>
                  <strong>42</strong>
                  <span>showtimes across 3 cinemas</span>
                  <div className="mini-status-row">
                    <i className="status-dot available" /> 28 available
                    <i className="status-dot filling" /> 9 filling
                  </div>
                </div>
                <div className="ticket-stub">
                  <span>{city.slice(0, 3).toUpperCase()}</span>
                  <b>{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase()}</b>
                  <small>ADMIT ONE<br />GREAT NIGHT</small>
                </div>
              </div>
            </div>
          </section>

          <section className="trust-strip" aria-label="Service benefits">
            <div><span>◉</span><p><strong>Local by default</strong><small>See the closest cinemas first</small></p></div>
            <div><span>◷</span><p><strong>Timings at a glance</strong><small>Compare the whole evening</small></p></div>
            <div><span>↗</span><p><strong>Official booking</strong><small>Finish securely with the cinema</small></p></div>
          </section>

          <section className="movie-section" id="movies">
            <div className="section-heading">
              <div>
                <p className="eyebrow"><span /> IN CINEMAS</p>
                <h2>Now showing near {city}</h2>
                <p>{visibleMovies.length} films · Sample listings for this preview</p>
              </div>
              <div className="day-switcher" aria-label="Choose date">
                {["Today", "Tomorrow", "Weekend"].map((item) => (
                  <button key={item} className={day === item ? "active" : ""} onClick={() => setDay(item)} aria-pressed={day === item}>
                    <small>{item === "Today" ? "WED 19" : item === "Tomorrow" ? "THU 20" : "FRI–SUN"}</small>{item}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-row" aria-label="Filter by genre">
              {["All", "Drama", "Thriller", "Comedy", "Family", "Sci-Fi", "Animation"].map((item) => (
                <button key={item} className={genre === item ? "active" : ""} onClick={() => setGenre(item)} aria-pressed={genre === item}>{item}</button>
              ))}
            </div>

            {visibleMovies.length ? (
              <div className="movie-grid">
                {visibleMovies.map((movie, index) => (
                  <article className="movie-card" key={movie.id}>
                    <button className="poster-button" onClick={() => setSelectedMovie(movie)} aria-label={`View showtimes for ${movie.title}`}>
                      <Poster movie={movie} />
                      {index < 2 && <span className="popular-ribbon">POPULAR</span>}
                      <span className="rating-pill">★ {movie.score}</span>
                    </button>
                    <button className="movie-title-button" onClick={() => setSelectedMovie(movie)}>{movie.title}</button>
                    <p>{movie.genres.join(" · ")}</p>
                    <div className="movie-meta"><span>{movie.certification}</span><span>{movie.runtime}</span><span>{movie.language}</span></div>
                    <button className="showtimes-link" onClick={() => setSelectedMovie(movie)}>{day} from 10:40 <span>→</span></button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state"><span>⌕</span><h3>No films found</h3><p>Try another title or clear the genre filter.</p><button onClick={() => { setQuery(""); setGenre("All"); }}>Clear filters</button></div>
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
                <p className="eyebrow"><span /> NOW SHOWING NEAR {city.toUpperCase()}</p>
                <h1>{selectedMovie.title}</h1>
                <p className="movie-tagline">{selectedMovie.tagline}</p>
                <div className="detail-rating"><b>★ {selectedMovie.score}</b><span>{selectedMovie.votes} ratings</span></div>
                <div className="detail-chips">
                  <span>{selectedMovie.certification}</span><span>{selectedMovie.runtime}</span><span>{selectedMovie.genres.join(" · ")}</span><span>{selectedMovie.language}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="showtime-panel">
            <div className="showtime-heading">
              <div><p className="eyebrow"><span /> CINEMAS NEAR YOU</p><h2>Choose a showtime</h2><p>Tap an available time to continue to the cinema’s official booking website.</p></div>
              <div className="compact-day-switcher">
                {["Today", "Tomorrow", "Weekend"].map((item) => <button key={item} className={day === item ? "active" : ""} onClick={() => setDay(item)}>{item}</button>)}
              </div>
            </div>

            <div className="legend" aria-label="Availability legend">
              {(Object.entries(AVAILABILITY) as [Availability, { label: string; className: string }][]).map(([key, item]) => <span key={key}><i className={`status-dot ${item.className}`} />{item.label}</span>)}
            </div>

            <div className="cinema-list">
              {cinemas.map((cinema, cinemaIndex) => {
                const pattern = SHOWTIME_PATTERNS[(cinemaIndex + MOVIES.indexOf(selectedMovie)) % SHOWTIME_PATTERNS.length];
                return (
                  <article className="cinema-card" key={cinema.name}>
                    <div className="cinema-info">
                      <div className="cinema-name-line"><span className="heart">♡</span><div><h3>{cinema.name}</h3><p>{cinema.address} · <strong>{cinema.distance}</strong></p></div></div>
                      <div className="amenities">{cinema.amenities.map((amenity) => <span key={amenity}>✓ {amenity}</span>)}</div>
                    </div>
                    <div className="times">
                      {pattern.map((showtime) => (
                        <button
                          key={showtime.time}
                          className={`time-button ${showtime.status}`}
                          disabled={showtime.status === "sold"}
                          onClick={() => setBooking({ cinema, showtime })}
                          aria-label={`${showtime.time}, ${AVAILABILITY[showtime.status].label}${showtime.seats ? `, ${showtime.seats} seats left` : ""}`}
                        >
                          <strong>{showtime.time}</strong>
                          <span>{showtime.seats ? `${showtime.seats} left` : AVAILABILITY[showtime.status].label}</span>
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="how-section" id="how-it-works">
        <div><p className="eyebrow"><span /> SIMPLE BY DESIGN</p><h2>From “what’s on?” to out the door.</h2></div>
        <ol>
          <li><span>01</span><strong>Set your area</strong><p>Share an approximate location or enter a UK town.</p></li>
          <li><span>02</span><strong>Compare shows</strong><p>See nearby cinemas, times and clear availability signals.</p></li>
          <li><span>03</span><strong>Book officially</strong><p>Continue to the cinema’s own secure website to pay.</p></li>
        </ol>
      </section>

      <footer>
        <div className="footer-brand"><span className="brand-mark"><span /></span><div><strong>REEL<span>NEAR</span></strong><p>Your neighbourhood cinema guide.</p></div></div>
        <p className="disclaimer"><strong>Preview notice:</strong> Film titles, showtimes and occupancy levels on this version are representative sample data, not live inventory. Live launch requires a licensed UK cinema-data partner. Availability should always be confirmed on the cinema’s official website.</p>
        <div className="footer-bottom"><span>© 2026 ReelNear</span><span>Privacy-first location · No ticket sales on ReelNear · Unaffiliated with BookMyShow</span></div>
      </footer>

      {locationOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLocationOpen(false); }}>
          <section className="location-modal" role="dialog" aria-modal="true" aria-labelledby="location-title">
            <button className="modal-close" onClick={() => setLocationOpen(false)} aria-label="Close location chooser">×</button>
            <span className="modal-pin">◎</span>
            <p className="eyebrow"><span /> FIND CINEMAS NEARBY</p>
            <h2 id="location-title">What’s showing near you?</h2>
            <p>Use your approximate location once, or choose a town. We don’t store your precise coordinates.</p>
            <button className="primary-button location-primary" onClick={useLocation} disabled={locationLoading}>{locationLoading ? "Finding nearby cinemas…" : "Use my current location"}</button>
            {locationMessage && <p className="location-message" role="status">{locationMessage}</p>}
            <div className="or-divider"><span>or enter a UK town or postcode</span></div>
            <form onSubmit={submitTown} className="town-form"><input value={townInput} onChange={(event) => setTownInput(event.target.value)} placeholder="e.g. Manchester or M1" aria-label="UK town or postcode" /><button>Find shows</button></form>
            <div className="popular-cities"><span>Popular:</span>{(["London", "Manchester", "Birmingham", "Edinburgh", "Bristol"] as City[]).map((item) => <button key={item} onClick={() => chooseCity(item)}>{item}</button>)}</div>
            <button className="browse-demo" onClick={() => chooseCity("London")}>Browse the London preview</button>
          </section>
        </div>
      )}

      {booking && selectedMovie && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBooking(null); }}>
          <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
            <button className="modal-close" onClick={() => setBooking(null)} aria-label="Close booking handoff">×</button>
            <div className="handoff-icon">↗</div>
            <p className="eyebrow"><span /> OFFICIAL BOOKING HANDOFF</p>
            <h2 id="booking-title">Continue with {booking.cinema.chain}</h2>
            <div className="booking-summary"><strong>{selectedMovie.title}</strong><span>{booking.cinema.name}</span><span>{day} · {booking.showtime.time}</span></div>
            <p>You’ll leave ReelNear and complete your booking on the cinema’s official website. Prices and live seat availability are confirmed there.</p>
            <a className="primary-button link-button" href={booking.cinema.bookingUrl} target="_blank" rel="noopener noreferrer">Continue to {booking.cinema.chain} <span>↗</span></a>
            <button className="cancel-button" onClick={() => setBooking(null)}>Choose another time</button>
          </section>
        </div>
      )}
    </main>
  );
}
