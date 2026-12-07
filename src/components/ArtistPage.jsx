import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Bell, BellRing, Check, ChevronRight, Disc3, Info, Share2, X } from "lucide-react";
import { albums } from "./Albums.jsx";
import { Merch } from "./Merch.jsx";
import { artistProfiles } from "./ArtistProfiles.jsx";
import { useState, useEffect } from "react";
import { Button } from "./ui/Button.tsx";
import { useLanguage, localizeText, localizeReleaseDate } from "./LanguageContext.jsx";
import { usePageTitle } from "./usePageTitle.js";
import { displayTitle, formatLabel, formatOf, groupEditions } from "../lib/editions.js";
import { localizeName } from '../lib/catalogNames.js';
import { useCoverPalette } from "../lib/coverPalette.js";
import appleArtistImages from "../data/appleArtistImages.json";
import { appleProfileImage } from "../lib/artistImages.js";
import { HeroVideo } from "./HeroVideo.jsx";
import { useFollows } from "./FollowsSystem.jsx";
import { toast } from "sonner";

const coverOf = (album) => (Array.isArray(album.image) ? album.image[0] : album.image);

// a record's cover, or a plain disc where it has none yet
const Cover = ({ album, alt }) => {
  const src = coverOf(album);
  return src ? (
    <img loading="lazy" decoding="async" src={src} alt={alt} className="w-full h-full object-cover" />
  ) : (
    <div className="w-full h-full flex items-center justify-center bg-card">
      <Disc3 className="w-1/3 h-1/3 text-muted-foreground" aria-hidden="true" />
    </div>
  );
};

// round, glassy icon button used on the photo and in the action row
const roundButton =
  "lg-btn lg-btn-lib lg-btn-clear shrink-0 rounded-full flex items-center justify-center transition-colors";

const MERCH_PREVIEW_LIMIT = 7;

const ArtistPage = () => {
  const { artistName } = useParams();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { isFollowing, follow, unfollow, guestEmail, isSignedIn } = useFollows();
  const [appleError, setAppleError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [askEmail, setAskEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState("music");
  const [copied, setCopied] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [infoClosing, setInfoClosing] = useState(false);
  // the popup animates out before it is unmounted (animation classes in index.css)
  const closeInfo = () => {
    setInfoClosing(true);
    setTimeout(() => { setShowInfo(false); setInfoClosing(false); }, 220);
  };

  useEffect(() => {
    if (!showInfo) return;
    const onKeyDown = (e) => { if (e.key === "Escape") closeInfo(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInfo]);
  const [bannerError, setBannerError] = useState(false);
  const [profileError, setProfileError] = useState(false);

  const normalizedAlbums = albums.map(album => {
    let artistArray = [];

    if (Array.isArray(album.artist)) {
      artistArray = album.artist.filter(Boolean).map(a => String(a).trim());
    } else if (typeof album.artist === 'string') {
      artistArray = album.artist.split(/[&,]/).map(a => a.trim()).filter(Boolean);
    } else {
      artistArray = [String(album.artist)];
    }

    return {
      ...album,
      artist: artistArray
    };
  });

  const artistAlbums = normalizedAlbums.filter(album => {
    const artistNames = album.artist.map(a =>
      String(a)
        .toLowerCase()
        .replace(/,/g, '')
        .replace(/\$/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^\w-]/g, '')
    );
    return artistNames.includes(artistName);
  });

  let displayArtist = "Artist";
  for (const album of artistAlbums) {
    for (const artistInAlbum of album.artist) {
      const slug = String(artistInAlbum)
        .toLowerCase()
        .replace(/,/g, '')
        .replace(/\$/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^\w-]/g, '');
      if (slug === artistName) {
        displayArtist = artistInAlbum;
        break;
      }
    }
    if (displayArtist !== "Artist") break;
  }

  const artist = displayArtist;
  usePageTitle(artist !== "Artist" ? artist : null);
  const artistProfile = artistProfiles[artist] || {};

  const urlParams = new URLSearchParams(window.location.search);
  const bannerFromUrl = urlParams.get('banner');
  const profileFromUrl = urlParams.get('profile');

  // the artist's picture from Apple Music (scripts/fetch-apple-artist-images.mjs fills the list)
  const apple = appleArtistImages[artist];
  const fill = (template, size) => template?.replace("{w}x{h}{c}.{f}", size);
  const appleImage = apple?.image && !appleError ? fill(apple.image, "1400x1400cc.jpg") : null;
  // Apple's animated banner (if the artist has one): the square cut on phones, the wide one on larger screens
  const phone = typeof window !== "undefined" && window.innerWidth < 768;
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const motionKind = apple?.video && !videoError && !reduceMotion && !bannerFromUrl && !profileFromUrl
    ? (phone ? apple.video.square && "square" : apple.video.wide && "wide") || (apple.video.square ? "square" : apple.video.wide ? "wide" : null)
    : null;
  const heroVideo = motionKind ? apple.video[motionKind] : null;
  const heroPoster = motionKind ? fill(apple.video[`${motionKind}Frame`], motionKind === "square" ? "1200x1200cc.jpg" : "1920x1080cc.jpg") : null;
  // the artist's own logo (white on transparent), shown in place of the name
  const logoUrl = apple?.logo && !logoError ? fill(apple.logo, "900x300bb.png") : null;
  const artistBanner = bannerFromUrl || artistProfile.banner;
  const artistProfileImage = profileFromUrl || artistProfile.profileImage;
  // "About": Apple Music's text in the chosen language (Apple's own Russian where it has one, otherwise a machine
  // translation from scripts/translate-apple-texts.mjs), falling back to English, then to our own text.
  const ownAbout = artistProfile.description ? localizeText(artistProfile.description, language) : "";
  const aboutText = apple?.bio?.[language] || apple?.bio?.en || ownAbout;
  // the round profile picture in the info card: Apple Music's, else our own
  const modalImage = !profileFromUrl && !appleError ? appleProfileImage(artist, 240) : null;
  // the photo at the top: Apple Music's, else the banner, else the profile picture (also when one fails to load)
  const heroImage = bannerFromUrl || profileFromUrl
    ? (artistBanner && !bannerError ? artistBanner : artistProfileImage && !profileError ? artistProfileImage : null)
    : appleImage || (artistBanner && !bannerError ? artistBanner : artistProfileImage && !profileError ? artistProfileImage : null);
  // the page takes on the photo's colours (see lib/coverPalette.js), like the album page does with its cover
  const palette = useCoverPalette(heroImage);

  if (artistAlbums.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">{t.artistNotFound}</h1>
          <Link to="/" className="text-primary hover:underline">
            ← {t.backHome}
          </Link>
        </div>
      </div>
    );
  }

  // one entry per record: its vinyl/CD/cassette editions share a single album page
  const sortedAlbums = groupEditions(artistAlbums).map((g) => g.primary).sort((a, b) => b.year - a.year);
  const latestAlbum = sortedAlbums[0];

  const artistMerch = Merch.filter((item) =>
    [].concat(item.artist).some((a) => String(a).trim().toLowerCase() === artist.toLowerCase())
  );
  const activeTab = artistMerch.length > 0 ? tab : "music";

  // back to wherever the visitor came from; straight to the home page when the page was opened directly
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/"));

  // the glass buttons take their colour from --lg-btn-tint, plain ones from the background
  const accentStyle = palette?.accent ? { backgroundColor: palette.accent, "--lg-btn-tint": palette.accent } : undefined;
  const following = isFollowing(artist);
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  const onFollow = async () => {
    if (following) {
      await unfollow(artist);
      toast(t.unfollowedToast);
    } else if (isSignedIn || guestEmail) {
      await follow(artist, guestEmail);
      toast.success(t.followedToast);
    } else {
      setAskEmail((open) => !open); // a guest says where the newsletter should go
    }
  };

  const submitEmail = async (e) => {
    e.preventDefault();
    if (!validEmail) return toast.error(t.invalidEmail);
    await follow(artist, email.trim());
    setAskEmail(false);
    toast.success(t.followedToast);
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: artist, url });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: nothing to do */
    }
  };

  const tabClass = (active) =>
    `relative pb-2 text-lg font-semibold transition-colors ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="min-h-screen bg-background text-foreground artist-page relative isolate">
      {palette && (
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none cover-backdrop" aria-hidden="true">
          <div className="absolute inset-0 [.light_&]:hidden" style={{ backgroundColor: palette.base }} />
          <div
            className="absolute inset-x-0 top-0 h-[1100px] [.light_&]:opacity-40"
            style={{
              backgroundImage: [
                `radial-gradient(55% 42% at 14% 40%, ${palette.blobs[0]}, transparent 72%)`,
                `radial-gradient(48% 38% at 84% 34%, ${palette.blobs[1]}, transparent 72%)`,
                `radial-gradient(75% 50% at 52% 62%, ${palette.blobs[2]}, transparent 78%)`,
              ].join(', '),
              WebkitMaskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* back button floats over the photo */}
      <button
        type="button"
        onClick={goBack}
        aria-label={t.back}
        className={`${roundButton} lg-btn-media fixed left-4 z-30 w-11 h-11 bg-black/40 text-white backdrop-blur-md`}
        style={{ top: "max(1rem, env(safe-area-inset-top))" }}
      >
        <ArrowLeft className="w-5 h-5" />
      </button>

      {/* the photo, dissolving into the page's colours at the bottom; the name sits on that fade */}
      <header className="relative h-[62svh] min-h-[24rem] max-h-[40rem] md:max-h-[34rem]">
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)',
          }}
        >
          {heroVideo ? (
            <HeroVideo
              src={heroVideo}
              poster={heroPoster || heroImage}
              className="w-full h-full object-cover object-[50%_20%]"
              onFail={() => setVideoError(true)}
            />
          ) : heroImage ? (
            <img
              decoding="async"
              src={heroImage}
              alt={artist}
              className="w-full h-full object-cover object-[50%_20%]"
              onError={() =>
                heroImage === appleImage ? setAppleError(true) : heroImage === artistBanner ? setBannerError(true) : setProfileError(true)
              }
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-muted via-card to-background" />
          )}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
        </div>

        <h1 className="absolute inset-x-0 bottom-3 px-5 text-center text-5xl sm:text-6xl md:text-7xl font-black tracking-tight break-words leading-[1.05] drop-shadow-[0_2px_14px_rgba(0,0,0,0.55)] [.light_&]:drop-shadow-none">
          {logoUrl ? (
            <>
              <img
                src={logoUrl}
                alt=""
                decoding="async"
                className="mx-auto max-h-24 w-auto max-w-[85%] object-contain md:max-h-32 drop-shadow-[0_2px_14px_rgba(0,0,0,0.6)]"
                onError={() => setLogoError(true)}
              />
              <span className="sr-only">{artist}</span>
            </>
          ) : (
            artist
          )}
        </h1>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-[calc(var(--tabbar-now,0px)+3rem)]">
        <p className="text-center text-sm text-muted-foreground">
          {sortedAlbums.length} {t.albumsWord}
          {artistAlbums[0]?.genre ? ` · ${artistAlbums[0].genre}` : ""}
        </p>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            className={`${roundButton} w-12 h-12 bg-secondary/70 text-foreground hover:bg-secondary`}
            aria-label={t.description}
            aria-haspopup="dialog"
          >
            <Info className="w-5 h-5" />
          </button>

          {/* coloured like the banner (palette.accent is kept dark so the white label always reads) */}
          <Button
            size="lg"
            className={`flex-1 max-w-[17rem] h-12 rounded-full gap-2 text-base font-bold text-white hover:brightness-110 ${
              following ? "ring-2 ring-white/40" : ""
            }`}
            style={accentStyle}
            onClick={onFollow}
            aria-pressed={following}
          >
            {following ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
            {following ? t.followingArtist : t.followArtist}
          </Button>

          <button
            type="button"
            onClick={share}
            className={`${roundButton} w-12 h-12 bg-secondary/70 text-foreground hover:bg-secondary`}
            aria-label={copied ? t.linkCopied : t.shareArtist}
            title={copied ? t.linkCopied : t.shareArtist}
          >
            {copied ? <Check className="w-5 h-5 text-primary" /> : <Share2 className="w-5 h-5" />}
          </button>
        </div>

        {askEmail && !following && (
          <form onSubmit={submitEmail} className="mx-auto mt-4 max-w-md rounded-2xl bg-card/80 p-4 backdrop-blur">
            <p className="font-semibold">{t.followEmailTitle}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.followEmailHint}</p>
            <div className="mt-3 flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                autoComplete="email"
                className="h-11 min-w-0 flex-1 rounded-full border bg-background px-4 focus:border-primary"
              />
              <Button
                type="submit"
                className="h-11 rounded-full px-5 font-bold text-white hover:brightness-110"
                style={accentStyle}
              >
                {t.followEmailConfirm}
              </Button>
            </div>
          </form>
        )}

        {latestAlbum && (
          <Link
            to={`/album/${latestAlbum.id}`}
            className="mt-6 flex items-center gap-4 rounded-2xl bg-card/70 p-3 backdrop-blur transition-colors hover:bg-card"
          >
            <div className="w-20 h-20 shrink-0 overflow-hidden rounded-lg shadow-lg">
              <Cover album={latestAlbum} alt={localizeName(displayTitle(latestAlbum), language)} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">{t.latestRelease}</p>
              <p className="truncate text-xl font-bold">{localizeName(displayTitle(latestAlbum), language)}</p>
              <p className="truncate text-sm text-muted-foreground">
                {formatLabel(formatOf(latestAlbum), language)} · {latestAlbum.year}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        )}

        {artistMerch.length > 0 && (
          <div role="tablist" className="mt-8 flex gap-6">
            {[["music", t.music], ["merch", t.merchTab]].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setTab(id)}
                className={tabClass(activeTab === id)}
              >
                {label}
                {activeTab === id && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        )}

        {activeTab === "music" ? (
          <section className={artistMerch.length > 0 ? "mt-6" : "mt-8"}>
            <h2 className="mb-4 text-2xl font-bold">{t.discography}</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {sortedAlbums.map((album) => (
                <Link key={album.id} to={`/album/${album.id}`} className="group relative min-w-0">
                  <div className="relative aspect-square overflow-hidden rounded-lg shadow-lg">
                    <div className="h-full w-full transition-transform duration-500 group-hover:scale-105">
                      <Cover album={album} alt={`${localizeName(displayTitle(album), language)} cover`} />
                    </div>
                    {album.isNew && (
                      <span className="absolute right-2 top-2 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
                        {t.newBadge}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-start gap-2">
                    <h3 className="min-w-0 break-words font-semibold leading-snug transition-colors group-hover:text-primary">
                      {localizeName(displayTitle(album), language)}
                    </h3>
                    {album.isExplicit && (
                      <span className="mt-0.5 shrink-0 select-none rounded bg-gray-400 px-1.5 py-0.5 text-xs font-bold text-black">E</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {album.year} · {album.price} ₼
                  </p>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="mt-6">
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {artistMerch.slice(0, MERCH_PREVIEW_LIMIT).map((item) => (
                <Link key={item.id} to={`/merch/${item.id}`} className="group min-w-0">
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-card shadow-lg">
                    {item.image ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={item.image}
                        alt={localizeName(item.title, language)}
                        className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : null}
                    {item.isNew && (
                      <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur">
                        {t.newBadge}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 break-words text-sm font-semibold uppercase leading-snug transition-colors group-hover:text-primary">
                    {localizeName(item.title, language)}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{item.price} ₼</p>
                </Link>
              ))}
            </div>
            {/* only the first few are shown here; the shop page has the artist's full catalogue */}
            <Button asChild size="lg" variant="outline" className="mx-auto mt-8 flex h-12 w-full max-w-xs gap-2 rounded-full font-bold">
              <Link to={`/merch?artist=${encodeURIComponent(artist)}`}>
                {t.allMerchOf} {artist}
                <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
          </section>
        )}
      </div>

      {showInfo && (
        <div
          className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 max-md:pt-14 max-md:pb-28 ${infoClosing ? "details-out" : "details-in"}`}
          onClick={closeInfo}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={artist}
            onClick={(e) => e.stopPropagation()}
            className={`glass-panel relative bg-background border border-border w-full max-w-md max-h-full flex flex-col rounded-2xl shadow-2xl overflow-hidden ${palette ? "[.light_&]:text-foreground text-white [&_.text-muted-foreground]:text-white/70 [.light_&_.text-muted-foreground]:!text-muted-foreground [&_.bg-secondary]:bg-white/15" : ""}`}
          >
            {palette && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none [.light_&]:opacity-40"
                style={{
                  backgroundColor: palette.base,
                  backgroundImage: `radial-gradient(90% 80% at 0% 0%, ${palette.blobs[0]}, transparent 70%), radial-gradient(80% 70% at 100% 25%, ${palette.blobs[1]}, transparent 70%), radial-gradient(90% 80% at 40% 110%, ${palette.blobs[2]}, transparent 70%)`,
                }}
              />
            )}
            <button
              type="button"
              onClick={closeInfo}
              aria-label="Close"
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white hover:bg-black/50"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="relative p-6 md:p-8 overflow-y-auto overscroll-contain">
              <div className="flex items-center gap-4 mb-6 pr-10">
                {(modalImage || (artistProfileImage && !profileError)) && (
                  <img decoding="async"
                    src={modalImage || artistProfileImage}
                    alt={artist}
                    className="w-16 h-16 rounded-full object-cover flex-shrink-0"
                    onError={() => (modalImage ? setAppleError(true) : setProfileError(true))}
                  />
                )}
                <div>
                  <h2 className="text-2xl font-bold">{artist}</h2>
                  <span className="inline-block mt-1 px-3 py-1 bg-secondary rounded-full text-xs text-muted-foreground">
                    {artistAlbums[0]?.genre || t.music}
                  </span>
                </div>
              </div>

              <div className="flex gap-10 mb-6">
                <div>
                  <p className="text-2xl font-serif font-bold">{artistAlbums.length}</p>
                  <p className="text-xs text-muted-foreground">{t.albumsWord}</p>
                </div>
                <div>
                  <p className="text-2xl font-serif font-bold">{latestAlbum?.year}</p>
                  <p className="text-xs text-muted-foreground">{t.latestRelease}</p>
                </div>
              </div>

              {(artistProfile.birthDate || artistProfile.country) && (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 mb-6 text-sm">
                  {artistProfile.birthDate && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t.bornLabel}</dt>
                      <dd className="font-medium">{localizeReleaseDate(artistProfile.birthDate, language)}</dd>
                    </div>
                  )}
                  {artistProfile.country && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t.countryLabel}</dt>
                      <dd className="font-medium">{localizeText(artistProfile.country, language)}</dd>
                    </div>
                  )}
                </dl>
              )}

              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
                {t.description}
              </h3>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                {aboutText || t.artistNoDescription}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ArtistPage;
