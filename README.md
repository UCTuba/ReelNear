# ReelNear

ReelNear is a privacy-conscious UK cinema discovery experience. It helps people set an approximate location, browse nearby films, compare cinema showtimes and availability signals, and continue to the cinema's official website to complete a booking.

## What is included

- Browser geolocation with a town/postcode fallback
- Nearby cinema data for London, Manchester, Birmingham, Edinburgh and Bristol
- Movie search, genre filters and date switching
- Clear available, filling-fast, last-seats and sold-out states
- Official outbound links for the final booking step
- Responsive layouts for mobile and desktop
- Accessible controls and reduced-motion support
- Site-specific Open Graph and X sharing metadata

## Important data note

This published version is a product demonstrator. Film listings, showtimes and occupancy levels are representative sample data, not live cinema inventory. A public live service should connect a licensed UK cinema showtimes and availability feed, and should continue to confirm prices and remaining seats on the cinema's official website.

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
