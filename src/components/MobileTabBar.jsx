import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Search, Heart, Bell, ShoppingBag, User } from "lucide-react";
import { NotificationsPanel, useDismiss, useNotifications } from "./NotificationsMenu.jsx";
import { useFavorites } from "./FavoritesSystem";
import { useShopifyCart } from "../contexts/Shopifycartcontext";
import { useLanguage } from "./LanguageContext.jsx";

// Pages where a shopping tab bar would only be in the way
const HIDDEN_ON = ["/login", "/signup", "/forgot-password"];

const matches = (pathname, to) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`));

// Bottom tab bar, phones only: Home / Search / Favorites / Notifications / Cart / Profile.
// One highlight pill glides from tab to tab with a springy overshoot (like iOS tab bars) instead of
// each tab switching its own background. While the bar is on screen <html> gets "has-tabbar", which
// reserves room for it (see --tabbar-h in index.css) so page content and the album page's price bar
// sit above it.
export const MobileTabBar = () => {
  const { pathname } = useLocation();
  const { favoritesCount } = useFavorites();
  const { cartCount } = useShopifyCart();
  const { t } = useLanguage();

  const visible = !HIDDEN_ON.includes(pathname);
  useEffect(() => {
    document.documentElement.classList.toggle("has-tabbar", visible);
    return () => document.documentElement.classList.remove("has-tabbar");
  }, [visible]);

  // The bell is not a page: it opens the notifications as a sheet above the dock
  const notifications = useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);
  const sheetRef = useRef(null);
  const bellRef = useRef(null);
  const insideNotifications = useMemo(
    () => ({ current: { contains: (node) => sheetRef.current?.contains(node) || bellRef.current?.contains(node) } }),
    []
  );
  useDismiss(notifOpen, () => setNotifOpen(false), insideNotifications);
  useEffect(() => setNotifOpen(false), [pathname]);

  const tabs = [
    { id: "home", to: "/", icon: Home, label: t.tabHome },
    { id: "search", to: "/search", icon: Search, label: t.tabSearch },
    { id: "favorites", to: "/favorites", icon: Heart, label: t.tabFavorites, count: favoritesCount },
    { id: "notifications", icon: Bell, label: t.notifications, count: notifications.unread, onPress: () => setNotifOpen((o) => !o) },
    { id: "cart", to: "/cart", icon: ShoppingBag, label: t.tabCart, count: cartCount },
    { id: "account", to: "/account", icon: User, label: t.tabProfile },
  ];
  const activeIndex = tabs.findIndex((tab) => tab.to && matches(pathname, tab.to));

  const listRef = useRef(null);
  const itemRefs = useRef([]);
  const [pill, setPill] = useState(null); // { left, width }
  const [settled, setSettled] = useState(false); // false until the first position is placed (no slide-in from 0)

  // Like Instagram: scrolling down shrinks the bar into a small floating pill (icons only),
  // scrolling up (or being at the top) brings the full bar back.
  const [compact, setCompact] = useState(false);
  const [pressed, setPressed] = useState(false); // finger down on the bar: the glass swells slightly, like iOS 26
  const [morphing, setMorphing] = useState(false); // the pill snaps instead of gliding while the bar resizes
  useEffect(() => {
    if (!visible) return undefined;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - last;
      if (y < 48) setCompact(false);
      else if (dy > 10) setCompact(true);
      else if (dy < -10) setCompact(false);
      if (Math.abs(dy) > 10 || y < 48) last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [visible]);
  useEffect(() => {
    document.documentElement.classList.toggle("tabbar-compact", visible && compact);
    return () => document.documentElement.classList.remove("tabbar-compact");
  }, [visible, compact]);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return undefined;
    }
    setMorphing(true);
    const id = setTimeout(() => setMorphing(false), 600);
    return () => clearTimeout(id);
  }, [compact]);

  const measure = () => {
    const el = itemRefs.current[activeIndex];
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
  };
  // keep the pill under the active tab while the bar changes width
  useEffect(() => {
    if (!visible || !listRef.current || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(listRef.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, activeIndex]);
  useLayoutEffect(() => {
    if (!visible) return undefined;
    measure();
    const id = requestAnimationFrame(() => setSettled(true));
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, visible, t.tabHome]);

  if (!visible) return null;

  return (
    <>
    {notifOpen && (
      <div
        ref={sheetRef}
        className="md:hidden fixed left-3 right-3 z-50"
        style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
      >
        <NotificationsPanel notifications={notifications} onClose={() => setNotifOpen(false)} className="max-h-[60svh]" />
      </div>
    )}
    <nav
      aria-label="Main"
      // An opted-in Liquid Glass lens (refraction + rim light, see liquidGlass.js). It is positioned inline
      // rather than with the "fixed" class on purpose: nav.fixed is the full-width top bar, which only gets
      // plain frosting. Without Liquid Glass the utility classes give a frosted pill instead.
      className="lg-lens tabbar-glass md:hidden left-0 right-0 mx-auto z-40 bg-background/60 px-1.5 py-1.5 backdrop-blur-xl shadow-[0_12px_32px_-10px_rgb(0_0_0/0.55)] transition-[width,bottom,transform] duration-[600ms] ease-[cubic-bezier(0.32,1.35,0.5,1)] motion-reduce:transition-none"
      style={{
        position: "fixed",
        width: compact ? "min(15.5rem, calc(100% - 4rem))" : "calc(100% - 1.5rem)",
        bottom: "calc(0.75rem + env(safe-area-inset-bottom))",
        borderRadius: "9999px",
        transform: pressed ? "scale(1.02)" : "scale(1)",
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
    >
      <ul ref={listRef} className="relative flex items-stretch justify-between">
        {/* the gliding highlight */}
        <span
          aria-hidden="true"
          className="tabbar-pill pointer-events-none absolute inset-y-0 rounded-full bg-primary/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_4px_14px_-4px_rgb(0_0_0/0.45)]"
          style={{
            width: pill?.width ?? 0,
            // while a finger is down the selection bubble stretches, then springs back (Apple's lens "lift")
            transform: `translateX(${pill?.left ?? 0}px) scale(${pressed ? "1.14,1.1" : "1,1"})`,
            opacity: pill && activeIndex >= 0 ? 1 : 0,
            transition: settled && !morphing ? undefined : "none",
          }}
        />
        {tabs.map(({ id, to, icon: Icon, label, count, onPress }, i) => {
          const active = i === activeIndex || (id === "notifications" && notifOpen);
          const Tab = onPress ? "button" : Link;
          const tabProps = onPress
            ? { type: "button", onClick: onPress, ref: bellRef, "aria-expanded": notifOpen }
            : { to, "aria-current": active ? "page" : undefined };
          return (
            <li key={id} ref={(el) => (itemRefs.current[i] = el)} className="relative flex-1 min-w-0">
              <Tab
                {...tabProps}
                aria-label={label}
                className={`w-full flex flex-col items-center justify-center rounded-full text-[11px] font-semibold leading-none transition-[color,padding] duration-300 ${
                  compact ? "py-2" : "gap-1 py-2"
                } ${active ? "text-primary" : "text-muted-foreground"}`}
              >
                <span className={`relative transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${active ? "scale-110 -translate-y-px" : ""}`}>
                  <Icon className="w-6 h-6" />
                  {count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 bg-primary text-primary-foreground text-[10px] rounded-full flex items-center justify-center">
                      {count}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden={compact}
                  className={`truncate max-w-full px-0.5 overflow-hidden transition-[max-height,opacity,margin] duration-300 ${
                    compact ? "max-h-0 opacity-0" : "max-h-4 opacity-100"
                  }`}
                >
                  {label}
                </span>
              </Tab>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
};
