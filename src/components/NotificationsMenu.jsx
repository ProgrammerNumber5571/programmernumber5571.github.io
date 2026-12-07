import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Disc3, ShoppingBag } from "lucide-react";
import { Button } from "./ui/Button.tsx";
import { albums } from "./Albums.jsx";
import { Merch } from "./Merch.jsx";
import { useFollows } from "./FollowsSystem.jsx";
import { useLanguage } from "./LanguageContext.jsx";
import { displayTitle, groupEditions } from "../lib/editions.js";
import { localizeName } from "../lib/catalogNames.js";

const MAX_RELEASES_PER_ARTIST = 3;
const sameArtist = (list, artist) => [].concat(list).some((a) => String(a).trim().toLowerCase() === artist.toLowerCase());

const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem("seenNotifications") || "[]");
  } catch {
    return [];
  }
};

// The notifications, built from the artists the visitor follows: their new releases and their new merch from
// the catalogue. (Email / push delivery of the same events is separate: see FollowsSystem.)
export function useNotifications() {
  const { t, language } = useLanguage();
  const { followed } = useFollows();
  const [seen, setSeen] = useState(readSeen);

  const items = useMemo(
    () =>
      followed.flatMap((artist) => {
        const releases = groupEditions(albums.filter((a) => a.isNew && sameArtist(a.artist, artist)))
          .map((g) => g.primary)
          .sort((a, b) => b.year - a.year)
          .slice(0, MAX_RELEASES_PER_ARTIST)
          .map((album) => ({
            id: `release:${album.id}`,
            kind: "release",
            artist,
            title: localizeName(displayTitle(album), language),
            to: `/album/${album.id}`,
          }));
        const merch = Merch.filter((m) => m.isNew && sameArtist(m.artist, artist));
        const merchItem = merch.length
          ? [{
              id: `merch:${artist}:${merch.length}`,
              kind: "merch",
              artist,
              title: `${merch.length} ${t.notifMerchItems}`,
              to: `/merch?artist=${encodeURIComponent(artist)}`,
            }]
          : [];
        return [...releases, ...merchItem];
      }),
    [followed, language, t]
  );

  const unread = items.filter((i) => !seen.includes(i.id)).length;

  const markSeen = (ids) => {
    const next = [...new Set([...seen, ...ids])];
    setSeen(next);
    try {
      localStorage.setItem("seenNotifications", JSON.stringify(next));
    } catch {
      /* storage unavailable: they just show as new again */
    }
  };

  return { items, seen, unread, markSeen };
}

// Closes on a tap outside (anything outside `ref`) or Escape
export function useDismiss(open, onClose, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, ref]);
}

// The panel itself: the list (or the empty hint), shared by the top bar's dropdown and the phone dock's sheet
export const NotificationsPanel = ({ notifications, onClose, className = "" }) => {
  const { t } = useLanguage();
  const { items, seen, unread, markSeen } = notifications;
  return (
    <div className={`glass-panel overflow-hidden rounded-md border border-border bg-background shadow-lg ${className}`}>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">{t.notifications}</p>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => markSeen(items.map((i) => i.id))}
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {t.notifMarkAll}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">{t.notifEmpty}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t.notifEmptyHint}</p>
        </div>
      ) : (
        <ul className="max-h-[22rem] overflow-y-auto">
          {items.map((item) => {
            const isNew = !seen.includes(item.id);
            return (
              <li key={item.id}>
                <Link
                  to={item.to}
                  onClick={() => {
                    markSeen([item.id]);
                    onClose();
                  }}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                    {item.kind === "release" ? <Disc3 className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">
                      {item.kind === "release" ? t.notifNewRelease : t.notifNewMerch} · {item.artist}
                    </span>
                    <span className={`block truncate text-sm ${isNew ? "font-semibold" : ""}`}>{item.title}</span>
                  </span>
                  {isNew && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-destructive" aria-hidden="true" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

// The bell in the top bar (desktop; on phones it lives in the bottom dock)
export const NotificationsMenu = () => {
  const { t } = useLanguage();
  const notifications = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  const { unread } = notifications;

  return (
    <div className="relative max-md:hidden" ref={ref}>
      <Button
        variant="ghost"
        size="icon"
        className={`relative ${open ? "text-primary bg-muted" : "text-foreground"}`}
        onClick={() => setOpen((o) => !o)}
        aria-label={t.notifications}
        aria-expanded={open}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>
      {open && <NotificationsPanel notifications={notifications} onClose={close} className="absolute right-0 z-50 mt-2 w-80" />}
    </div>
  );
};
