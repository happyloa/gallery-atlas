import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { ArtworkImage } from "@/components/artwork/artwork-image";
import {
  AudioGuide,
  FurtherReading,
  LookFurther,
  MoreByArtist,
  ObjectRecord,
  OnView,
} from "@/components/artwork/detail-extras";
import { ArtworkResources } from "@/components/artwork/artwork-resources";
import { Credit, OutLink } from "@/components/library/parts";
import { Reveal } from "@/components/motion/reveal";
import { ZoomDialog } from "@/components/artwork/zoom-dialog";
import { ExhibitionPicker } from "@/components/collections/exhibition-picker";
import { FavoriteButton } from "@/components/collections/favorite-button";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { ArrowLeft, ArrowUpRight } from "@/components/ui/icons";
import { getArtworkDetail } from "@/lib/artic/artworks";
import { museumArtworkUrl } from "@/lib/artic/config";
import { UNKNOWN_ARTIST } from "@/lib/artic/mapper";
import { parseArtworkId } from "@/lib/artic/queries";
import type { ArtworkDetail } from "@/lib/artwork/types";
import { localizePath } from "@/lib/i18n/config";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { serializeJsonLd } from "@/lib/json-ld";
import { languageAlternates, localeOf } from "@/lib/page-params";
import { absoluteUrl } from "@/lib/site";
import { EXTERNAL_REL } from "@/lib/utils";

type Params = Promise<{ lang: string; id: string }>;

/** One upstream read shared by generateMetadata and the page. */
const loadArtwork = cache(async (rawId: string) => {
  const id = parseArtworkId(rawId);
  if (id === null)
    return { id: null, lookup: { status: "not_found" as const } };
  return { id, lookup: await getArtworkDetail(id) };
});

function summary(artwork: ArtworkDetail): string {
  const first = artwork.description?.[0]?.map((run) => run.text).join("") ?? "";
  const base =
    first ||
    [
      `${artwork.title} by ${artwork.artist}`,
      artwork.dateDisplay,
      artwork.medium,
    ]
      .filter(Boolean)
      .join(", ");
  return base.length > 180 ? `${base.slice(0, 177).trimEnd()}…` : base;
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { lang, id: rawId } = await params;
  const locale = localeOf(lang);
  const dict = getDictionary(locale);
  const { id, lookup } = await loadArtwork(rawId);
  if (lookup.status === "not_found")
    return { title: dict.meta.notFoundTitle, robots: { index: false } };
  if (lookup.status === "restricted")
    return { title: dict.detail.restrictedTitle, robots: { index: false } };

  const artwork = lookup.artwork;
  const title = `${artwork.title} · ${artwork.artist}`;
  const description = summary(artwork);
  return {
    title,
    description,
    alternates: languageAlternates(locale, `/artworks/${id}`),
    openGraph: {
      title,
      description,
      type: "article",
      images: [
        {
          url: artwork.image.src,
          width: 843,
          height: Math.round(843 / artwork.image.aspectRatio),
          alt: artwork.image.alt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [artwork.image.src],
    },
  };
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 border-t border-line py-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-muted">{label}</dt>
      <dd lang="en" className="min-w-0 break-words text-ink">
        {value}
      </dd>
    </div>
  );
}

function Restricted({
  id,
  locale,
  dict,
}: {
  id: number | null;
  locale: Locale;
  dict: Dictionary;
}) {
  return (
    <EmptyState
      headingLevel="h1"
      eyebrow={dict.detail.restrictedEyebrow}
      title={dict.detail.restrictedTitle}
      action={
        <>
          <Link href={localizePath(locale, "/")} className={buttonStyles()}>
            {dict.detail.back}
          </Link>
          {id !== null ? (
            <a
              href={museumArtworkUrl(id)}
              target="_blank"
              rel={EXTERNAL_REL}
              className={buttonStyles({ variant: "secondary" })}
            >
              {dict.detail.viewAtMuseum}
              <ArrowUpRight className="size-4" />
              <span className="sr-only">{dict.site.opensInNewTab}</span>
            </a>
          ) : null}
        </>
      }
    >
      <p>{dict.detail.restrictedBody}</p>
    </EmptyState>
  );
}

/** schema.org VisualArtwork, for search engines. Built from our own mapped fields only. */
function JsonLd({
  artwork,
  locale,
}: {
  artwork: ArtworkDetail;
  locale: Locale;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: artwork.title,
    url: absoluteUrl(localizePath(locale, `/artworks/${artwork.id}`)),
    image: artwork.image.src,
    ...(artwork.artist !== UNKNOWN_ARTIST
      ? { creator: { "@type": "Person", name: artwork.artist } }
      : {}),
    ...(artwork.dateDisplay ? { dateCreated: artwork.dateDisplay } : {}),
    ...(artwork.medium ? { artMedium: artwork.medium } : {}),
    ...(artwork.type ? { artform: artwork.type } : {}),
    ...(artwork.origin
      ? { locationCreated: { "@type": "Place", name: artwork.origin } }
      : {}),
    sameAs: artwork.sourceUrl,
  };
  // JSON-LD must be inline script text; serializeJsonLd escapes anything that could close the tag.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}

export default async function ArtworkPage({ params }: { params: Params }) {
  const { lang, id: rawId } = await params;
  const locale = localeOf(lang);
  const dict = getDictionary(locale);
  const t = dict.detail;
  const { id, lookup } = await loadArtwork(rawId);

  if (lookup.status === "not_found") notFound();
  if (lookup.status === "restricted")
    return <Restricted id={id} locale={locale} dict={dict} />;

  const artwork = lookup.artwork;

  return (
    <article className="pb-24 sm:pb-32">
      <JsonLd artwork={artwork} locale={locale} />
      <Container className="pt-8 sm:pt-10">
        <Link
          href={`${localizePath(locale, "/")}#explore`}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          <ArrowLeft className="size-4" />
          {t.back}
        </Link>
      </Container>

      <Container className="mt-6 grid gap-12 lg:mt-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
        {/* The work on its own wall. */}
        <div>
          <div className="flex min-h-[50svh] items-center justify-center bg-paper-deep px-6 py-10 sm:px-12 sm:py-16 lg:min-h-[70svh]">
            <ArtworkImage
              image={artwork.image}
              sizes="(min-width: 1024px) 55vw, 92vw"
              priority
              className={`${artwork.image.aspectRatio >= 1 ? "h-auto max-h-[70svh] w-full" : "h-[min(60svh,640px)] w-auto max-w-full"} object-contain shadow-[0_30px_50px_-28px_rgb(34_33_31/0.6)] motion-safe:animate-curtain-up motion-safe:[animation-delay:calc(var(--intro-delay)*0.9)]`}
              fallbackClassName="w-full max-w-xl"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">{t.imageCredit}</p>
            {artwork.zoomSrc ? (
              <ZoomDialog
                tileSource={artwork.tileSource}
                src={artwork.zoomSrc}
                alt={artwork.image.alt}
                title={artwork.title}
                aspectRatio={artwork.image.aspectRatio}
              />
            ) : null}
          </div>
        </div>

        <div className="animate-rise [animation-delay:calc(var(--intro-delay)+250ms)] lg:pt-6">
          <h1
            lang="en"
            className="font-serif text-4xl leading-[1.08] text-balance italic sm:text-5xl"
          >
            {artwork.title}
          </h1>
          <p lang="en" className="mt-4 text-lg whitespace-pre-line text-ink/90">
            {artwork.artistId !== null ? (
              <Link
                href={localizePath(locale, `/artists/${artwork.artistId}`)}
                prefetch={false}
                className="underline decoration-ink/25 underline-offset-[6px] transition-colors duration-200 ease-gallery hover:decoration-ink"
              >
                {artwork.artistDisplay ?? artwork.artist}
              </Link>
            ) : (
              (artwork.artistDisplay ?? artwork.artist)
            )}
          </p>
          {artwork.dateDisplay ? (
            <p lang="en" className="mt-1 text-muted">
              {artwork.dateDisplay}
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap items-start gap-3">
            <FavoriteButton
              artworkId={artwork.id}
              title={artwork.title}
              variant="full"
            />
            <ExhibitionPicker
              artworkId={artwork.id}
              title={artwork.title}
              variant="full"
            />
            <a
              href={artwork.sourceUrl}
              target="_blank"
              rel={EXTERNAL_REL}
              className={buttonStyles({
                variant: "quiet",
                size: "md",
                className: "px-0",
              })}
            >
              {t.viewAtMuseum}
              <ArrowUpRight className="size-4" />
              <span className="sr-only">{dict.site.opensInNewTab}</span>
            </a>
          </div>

          <dl className="mt-10 border-b border-line">
            <Fact label={t.artist} value={artwork.artist} />
            <Fact
              label={t.date}
              value={
                artwork.dateDisplay && artwork.dateQualifier
                  ? `${artwork.dateDisplay} (${artwork.dateQualifier})`
                  : artwork.dateDisplay
              }
            />
            <Fact label={t.type} value={artwork.type} />
            <Fact label={t.medium} value={artwork.medium} />
            <Fact label={t.dimensions} value={artwork.dimensions} />
            <Fact label={t.origin} value={artwork.origin} />
            <Fact label={t.creditLine} value={artwork.creditLine} />
            <Fact
              label={dict.workExtras.altTitles}
              value={artwork.altTitles.join("; ") || null}
            />
            <Fact label={dict.workExtras.edition} value={artwork.edition} />
            <Fact
              label={dict.workExtras.reference}
              value={artwork.referenceNumber}
            />
            {artwork.department ? (
              <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 border-t border-line py-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
                <dt className="text-muted">{dict.workExtras.department}</dt>
                <dd lang="en" className="min-w-0 break-words">
                  <Link
                    href={localizePath(
                      locale,
                      `/browse/departments/${artwork.department.id}`,
                    )}
                    prefetch={false}
                    className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                  >
                    {artwork.department.title}
                  </Link>
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-4 text-sm">
            <OutLink href={artwork.manifestUrl} dict={dict}>
              {dict.workExtras.manifest}
            </OutLink>
          </p>
          <OnView artwork={artwork} locale={locale} dict={dict} />
          <LookFurther artwork={artwork} locale={locale} dict={dict} />
          <Suspense fallback={null}>
            <AudioGuide artwork={artwork} locale={locale} dict={dict} />
          </Suspense>
        </div>
      </Container>

      {artwork.description ? (
        <Container className="mt-16 sm:mt-24">
          <Reveal
            as="section"
            aria-labelledby="about-work"
            className="grid gap-6 border-t border-line pt-10 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] md:gap-12"
          >
            <h2
              id="about-work"
              className="text-xs font-medium tracking-[0.18em] text-accent uppercase md:pt-2"
            >
              {t.aboutWork}
            </h2>
            <div className="max-w-2xl">
              <div
                lang="en"
                className="space-y-4 font-serif text-lg leading-8 text-ink/90 sm:text-xl sm:leading-9"
              >
                {artwork.description.map((paragraph, index) => (
                  <p key={index}>
                    {paragraph.map((run, runIndex) =>
                      run.italic ? (
                        <em key={runIndex}>{run.text}</em>
                      ) : (
                        run.text
                      ),
                    )}
                  </p>
                ))}
              </div>
              <Credit
                text={t.descriptionCredit}
                dict={dict}
                className="mt-6 text-xs text-muted"
              />
            </div>
          </Reveal>
        </Container>
      ) : null}

      <Container className="mt-16 sm:mt-24">
        <Suspense fallback={null}>
          <ArtworkResources artwork={artwork} locale={locale} dict={dict} />
        </Suspense>
      </Container>

      <Container className="mt-16 sm:mt-24">
        <ObjectRecord artwork={artwork} dict={dict} />
      </Container>

      <Container className="mt-16 sm:mt-24">
        <Suspense fallback={null}>
          <FurtherReading topic={artwork.artist} dict={dict} />
        </Suspense>
      </Container>

      <Container className="mt-16 sm:mt-24">
        <Suspense fallback={null}>
          <MoreByArtist artwork={artwork} locale={locale} dict={dict} />
        </Suspense>
      </Container>
    </article>
  );
}
