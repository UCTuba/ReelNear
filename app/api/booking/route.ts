import { NextRequest, NextResponse } from "next/server";
import { isMovieGluConfigured, movieGluRequest } from "@/lib/movieglu";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const cinemaId = Number(params.get("cinemaId"));
  const filmId = Number(params.get("filmId"));
  const date = params.get("date") ?? "";
  const time = params.get("time") ?? "";
  const latitude = Number(params.get("latitude"));
  const longitude = Number(params.get("longitude"));

  if (
    !isMovieGluConfigured() ||
    !Number.isFinite(cinemaId) ||
    !Number.isFinite(filmId) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{2}:\d{2}$/.test(time)
  ) {
    return NextResponse.json({ message: "A live booking link is unavailable." }, { status: 400 });
  }

  try {
    const result = await movieGluRequest<{ url?: string }>(
      `purchaseConfirmation/?cinema_id=${cinemaId}&film_id=${filmId}&date=${date}&time=${encodeURIComponent(time)}`,
      latitude,
      longitude,
    );
    if (!result.url) throw new Error("No booking link returned");
    return NextResponse.json({ url: result.url });
  } catch {
    return NextResponse.json({ message: "The cinema did not return a deep booking link." }, { status: 502 });
  }
}
