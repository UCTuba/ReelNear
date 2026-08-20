# ReelNear

ReelNear is a privacy-conscious UK cinema discovery experience. A visitor can enter a full UK postcode or share device location, load nearby films and published showtimes from a licensed cinema provider, and continue to the cinema's official website to confirm seats and book.

## What is included

- Exact full-postcode geocoding through Postcodes.io
- High-accuracy browser geolocation with postcode reverse lookup
- A server-side MovieGlu adapter for nearby cinemas, live films, licensed artwork and published showtimes
- Search, cinema-format filters and real date switching
- Closest-first cinema results and official booking-link handoff
- Optional Letterboxd and Rotten Tomatoes ratings through the documented MDBList API
- Honest seat-status handling: availability is confirmed by the cinema, never fabricated
- Responsive layouts, accessible controls and reduced-motion support
- Site-specific Open Graph and X sharing metadata

## Live cinema credentials

Live listings require licensed MovieGlu production access. Copy `.env.example` to `.env.local` and fill in:

```text
MOVIEGLU_CLIENT=
MOVIEGLU_API_KEY=
MOVIEGLU_AUTHORIZATION=
MOVIEGLU_API_VERSION=v201
MOVIEGLU_TERRITORY=UK
```

Request access from [MovieGlu](https://developer.movieglu.com/). Evaluation data must not be published publicly under MovieGlu's evaluation terms; use licensed production credentials for a public deployment.

If credentials are absent, ReelNear still resolves the exact postcode but shows a truthful provider-setup message instead of fictional films or showtimes.

### MovieGlu sandbox mode

For a non-commercial demonstration, configure MovieGlu's `XX` sandbox credentials and set:

```text
MOVIEGLU_TERRITORY=XX
MOVIEGLU_SANDBOX_GEOLOCATION=-22.0;14.0
```

ReelNear keeps the UK postcode flow for product demonstration, but sends the
documented fixed test geolocation to MovieGlu. The interface prominently marks
sandbox films, cinemas and showtimes as test data rather than local UK results.

## External ratings

ReelNear does not scrape Letterboxd or Rotten Tomatoes. To show those values, create an MDBList API key and add it to `.env.local`:

```text
MDBLIST_API_KEY=
```

MDBList documents a free allowance of 1,000 requests per day. ReelNear uses IMDb IDs from the cinema feed, requests ratings in batches, caches results for six hours, and shows a clear setup state when the key is absent. Once connected, a dash means that the source has no score for that film.

## Run locally

Requires Node.js `>=22.13.0`.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Validate a release

```bash
npm test
```

The application uses vinext and produces a Cloudflare Worker-compatible build for Sites hosting.

## Deploy to Vercel

Import the repository as a Next.js project. The checked-in `vercel.json` uses
the standard Next.js production build while preserving the existing vinext
build for Sites hosting. Add the MovieGlu and MDBList values from `.env.example`
as sensitive Production and Preview environment variables before deploying.
