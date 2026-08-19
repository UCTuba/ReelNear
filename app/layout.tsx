import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = new URL(`${protocol}://${host}`);
  const imageUrl = new URL("/og.png", base).toString();

  return {
    metadataBase: base,
    title: "ReelNear — UK cinema showtimes near you",
    description: "Discover nearby UK cinemas, compare showtimes and availability, then book on the cinema’s official website.",
    applicationName: "ReelNear",
    openGraph: {
      title: "ReelNear — Great films. Close to home.",
      description: "A privacy-conscious UK cinema guide for nearby films, showtimes and official booking links.",
      type: "website",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: "ReelNear — Great films. Close to home." }],
    },
    twitter: {
      card: "summary_large_image",
      title: "ReelNear — Great films. Close to home.",
      description: "Find nearby UK cinema showtimes and continue to official booking sites.",
      images: [imageUrl],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
