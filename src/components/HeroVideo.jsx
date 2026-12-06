import { useEffect, useRef } from "react";

// A silent, looping, autoplaying video for a hero banner. Apple serves its animated artist banners as HLS
// (.m3u8): Safari/iOS play that natively, other browsers go through hls.js (loaded only when needed).
// Calls onFail when the stream can't be played, so the page can fall back to the still picture.
export function HeroVideo({ src, poster, className, onFail }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;
    let hls;
    let cancelled = false;

    // hls.js wherever the browser has Media Source Extensions (also some Chromiums claim native HLS but fail
    // on it); iPhones without MSE play the stream natively
    const hasMse = typeof window.MediaSource !== "undefined" || typeof window.ManagedMediaSource !== "undefined";
    if (!hasMse && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
    } else {
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) return onFail?.();
          hls = new Hls({ capLevelToPlayerSize: true });
          hls.on(Hls.Events.ERROR, (_, data) => data.fatal && onFail?.());
          hls.loadSource(src);
          hls.attachMedia(video);
        })
        .catch(() => onFail?.());
    }
    video.play?.().catch(() => {}); // autoplay can be refused (battery saver): the poster just stays

    return () => {
      cancelled = true;
      hls?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      onError={onFail}
    />
  );
}
