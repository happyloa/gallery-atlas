"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArtworkImage } from "@/components/artwork/artwork-image";
import { GalleryRoom } from "@/components/gallery-room/gallery-room";
import type { RoomArtwork } from "@/components/gallery-room/types";
import { buttonStyles } from "@/components/ui/button";
import { ArrowDown, ArrowLeft, ArrowRight } from "@/components/ui/icons";
import type { Artwork } from "@/lib/artwork/types";
import { localizePath } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export interface HeroGalleryProps {
  artworks: readonly Artwork[];
  /** Small caps line above the headline. */
  eyebrow: string;
  /** Small line under the lede, e.g. that the works are an offline snapshot. */
  note?: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** The room's canvas takes a second to fade in over the flat picture. */
const ROOM_FADE_MS = 1200;

export function HeroGallery({ artworks, eyebrow, note }: HeroGalleryProps) {
  const { locale, dict } = useI18n();
  const t = dict.hero;
  const [activeIndex, setActiveIndex] = useState(0);
  const active = artworks[activeIndex];
  const count = artworks.length;

  // "loading" until the WebGL room has drawn; "unavailable" keeps the static wall for good.
  const [room, setRoom] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  // Once the room has faded in, the flat picture under it is taken away: left in place it
  // would download another image, never seen, every time the visitor steps to a new work.
  const [roomSettled, setRoomSettled] = useState(false);
  useEffect(() => {
    if (room !== "ready") return;
    const timer = window.setTimeout(() => setRoomSettled(true), ROOM_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [room]);
  const showFallback = !(room === "ready" && roomSettled);
  // Titles, artists and dates are the museum's English text, whatever the page language.
  const dataLang = locale === "en" ? undefined : "en";

  const roomArtworks = useMemo<RoomArtwork[]>(
    () =>
      artworks.map((artwork) => ({
        id: artwork.id,
        title: artwork.title,
        artist: artwork.artist,
        textureUrl: artwork.image.src,
        aspectRatio: artwork.image.aspectRatio,
        dimensions: artwork.dimensions,
      })),
    [artworks],
  );

  const step = (delta: number) =>
    setActiveIndex((index) => (index + delta + count) % count);

  return (
    <section
      aria-labelledby="hero-heading"
      data-tone="dark"
      className="relative isolate flex flex-col overflow-hidden bg-gallery text-gallery-text lg:block lg:min-h-[max(100svh,760px)]"
    >
      {/* Stage: the room itself. On small screens it sits above the text; from lg it fills the hero. */}
      <div
        aria-hidden="true"
        className="relative h-[58svh] min-h-[360px] w-full lg:absolute lg:inset-0 lg:h-auto"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_38%,#4a4640_0%,#2a2825_48%,#1a1917_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[24%] bg-[linear-gradient(180deg,#1f1d1a_0%,#141311_100%)] lg:h-[30%]" />

        {/* Static fallback: one lit work on the wall, shown until (or instead of) the WebGL room. */}
        <div
          className={cn(
            "absolute inset-x-6 top-24 bottom-[30%] flex items-end justify-center transition-opacity duration-700 ease-gallery sm:inset-x-16 lg:top-[17%] lg:bottom-[36%]",
            room === "ready" && "opacity-0",
          )}
        >
          {active && showFallback ? (
            <ArtworkImage
              key={active.id}
              image={active.image}
              sizes="(min-width: 1024px) 55vw, 85vw"
              priority
              className="h-full w-auto max-w-full border-[6px] border-[#2b2016] object-contain shadow-[0_30px_60px_-20px_rgb(0_0_0/0.8)] sm:border-8"
              fallbackClassName="max-h-full w-full max-w-[min(100%,720px)] border-[6px] border-[#2b2016]"
            />
          ) : null}
        </div>

        {room !== "unavailable" && count >= 3 ? (
          <GalleryRoom
            className="absolute inset-0"
            artworks={roomArtworks}
            activeIndex={activeIndex}
            onActiveIndexChange={setActiveIndex}
            onReady={() => setRoom("ready")}
            onUnavailable={() => setRoom("unavailable")}
          />
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(0deg,#1a1917_0%,transparent_100%)] lg:h-3/5 lg:bg-[linear-gradient(0deg,rgb(20_19_17/0.94)_0%,rgb(20_19_17/0.6)_45%,transparent_100%)]" />
      </div>

      {/* From lg the text floats over the room; only the text itself takes clicks. */}
      <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-5 pt-2 pb-12 sm:px-8 sm:pb-14 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:*:pointer-events-auto">
        <div className="max-w-2xl">
          <p className="animate-rise text-xs font-medium tracking-[0.2em] text-gallery-muted uppercase [animation-delay:var(--intro-delay)]">
            {eyebrow}
          </p>
          <h1
            id="hero-heading"
            className="mt-4 -mb-[0.14em] overflow-hidden pb-[0.14em] font-serif text-[2.6rem] leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl [html:lang(zh-Hant-TW)_&]:leading-[1.2] [html:lang(zh-Hant-TW)_&]:tracking-normal"
          >
            <span className="block animate-mask-rise [animation-delay:calc(var(--intro-delay)+80ms)]">
              {t.headline}
            </span>
          </h1>
          <p className="mt-5 max-w-lg animate-rise text-base leading-7 text-gallery-text/85 [animation-delay:calc(var(--intro-delay)+260ms)] sm:text-lg">
            {t.lede}
          </p>
          <div className="mt-8 flex animate-rise flex-wrap items-center gap-4 [animation-delay:calc(var(--intro-delay)+380ms)]">
            <a
              href="#explore"
              className={cn(buttonStyles({ tone: "dark" }), "group/cta")}
            >
              {t.cta}
              <span aria-hidden="true" className="-my-1 overflow-hidden py-1">
                <ArrowDown className="size-4 animate-arrow-loop group-hover/cta:animate-[arrow-loop_1.6s_var(--ease-curtain)_infinite]" />
              </span>
            </a>
          </div>
          {note ? (
            <p className="mt-6 max-w-md animate-fade-in text-xs leading-5 text-gallery-muted [animation-delay:calc(var(--intro-delay)+600ms)]">
              {note}
            </p>
          ) : null}
        </div>

        {active ? (
          <div className="w-full max-w-sm shrink-0 animate-rise [animation-delay:calc(var(--intro-delay)+500ms)] lg:w-80">
            <div
              aria-live="polite"
              data-tone="light"
              className="border-l-2 border-accent bg-paper/95 py-4 pr-5 pl-4 text-ink shadow-xl"
            >
              <p className="text-[0.6875rem] tracking-[0.16em] text-muted uppercase">
                <span className="sr-only">
                  {format(t.position, {
                    current: activeIndex + 1,
                    total: count,
                  })}
                </span>
                <span aria-hidden="true">
                  {pad(activeIndex + 1)} / {pad(count)}
                </span>
              </p>
              <p lang={dataLang} className="mt-2 text-sm font-medium">
                {active.artist}
              </p>
              <p
                lang={dataLang}
                className="font-serif text-lg leading-snug italic"
              >
                {active.title}
              </p>
              <p lang={dataLang} className="mt-1 text-sm text-muted">
                {[active.dateDisplay, active.medium]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <Link
                href={localizePath(locale, `/artworks/${active.id}`)}
                prefetch={false}
                className="mt-3 inline-block text-sm text-accent underline underline-offset-4 hover:text-accent-deep"
              >
                {t.viewArtwork}
              </Link>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => step(-1)}
                className={cn(
                  buttonStyles({
                    variant: "secondary",
                    tone: "dark",
                    size: "sm",
                  }),
                  "size-11 px-0",
                )}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span className="sr-only">{t.previous}</span>
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                className={cn(
                  buttonStyles({
                    variant: "secondary",
                    tone: "dark",
                    size: "sm",
                  }),
                  "size-11 px-0",
                )}
              >
                <ArrowRight aria-hidden="true" className="size-4" />
                <span className="sr-only">{t.next}</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
