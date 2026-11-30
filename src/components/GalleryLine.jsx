import { useEffect, useRef, useState } from "react";
import { isVideoUrl, posterFor } from "../lib/imageUrls.js";

const WIDTH = 288; // matches the w-72 box below

// A random wavy line across a 288x16 box: it alternates up and down, every peak and dip at its own height.
// Each curve leaves and arrives horizontally, so the line stays smooth whatever the heights are.
function randomSquiggle(turns = 27) {
  const step = (WIDTH - 4) / (turns + 1);
  const points = [[2, 8]];
  for (let i = 1; i <= turns; i++) {
    const height = 1 + Math.random() * 6.5; // 1 to 7.5 away from the middle
    points.push([2 + i * step, 8 + (i % 2 ? -height : height)]);
  }
  points.push([WIDTH - 2, 8]);
  return points.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x} ${y}`;
    const [px, py] = points[i - 1];
    const mid = ((px + x) / 2).toFixed(2);
    return `${d} C${mid} ${py.toFixed(2)} ${mid} ${y.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }, "");
}

const SIZE = 128; // the picture is sampled at 128x128
const cache = new Map();

// Where the line sits on the cover, as fractions of its width and height
function areaOf(line) {
  const cover = line.parentElement;
  const half = line.offsetWidth / cover.clientWidth / 2;
  return {
    x0: Math.max(0, 0.5 - half),
    x1: Math.min(1, 0.5 + half),
    y0: Math.max(0, line.offsetTop / cover.clientHeight),
    y1: Math.min(1, (line.offsetTop + line.offsetHeight) / cover.clientHeight),
  };
}

// Would a white line get lost on what is behind it? Draws the picture the way the cover shows it
// (cropped to fill, or fitted inside) and counts, under the line, the pixels too light for white and
// those too dark for black. An average isn't enough: a red record on a white background averages out
// dark, yet the ends of a white line vanish on it. Transparent pixels and the empty bands around a
// fitted picture count as the page's own background.
function needsBlackLine(url, fit, area, pageIsLight) {
  const key = [url, fit, ...Object.values(area).map((v) => v.toFixed(2)), pageIsLight].join("|");
  if (!cache.has(key)) {
    cache.set(
      key,
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = SIZE;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.fillStyle = pageIsLight ? "#fff" : "#000";
            ctx.fillRect(0, 0, SIZE, SIZE);
            const pick = fit === "cover" ? Math.max : Math.min;
            const scale = pick(SIZE / img.naturalWidth, SIZE / img.naturalHeight);
            const w = img.naturalWidth * scale;
            const h = img.naturalHeight * scale;
            ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
            const x = Math.floor(area.x0 * SIZE);
            const y = Math.floor(area.y0 * SIZE);
            const data = ctx.getImageData(x, y, Math.ceil((area.x1 - area.x0) * SIZE), Math.ceil((area.y1 - area.y0) * SIZE)).data;
            const linear = (v) => (v / 255) ** 2.2;
            let light = 0;
            let dark = 0;
            for (let i = 0; i < data.length; i += 4) {
              const l = 0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]);
              if (l > 0.33) light++;
              else if (l < 0.05) dark++;
            }
            // black once a noticeable part would swallow white, unless even more of it would swallow black
            resolve(light / (data.length / 4) > 0.15 && light > dark);
          } catch {
            resolve(false); // unreadable picture: keep the white line
          }
        };
        img.onerror = () => resolve(false);
        // a small copy is enough; the different address also avoids reusing a cached copy loaded without CORS
        img.src = url.includes("w_1400") ? url.replace("w_1400", `w_${SIZE}`) : `${url}${url.includes("?") ? "&" : "?"}tone=1`;
      })
    );
  }
  return cache.get(key);
}

// Position in the album gallery, drawn level across the cover. With every next picture the fill grows;
// going back shrinks it. It is white, or black where white would be hard to see on the picture. On phones
// it sits higher, clear of the title block that fades up over the cover.
export const GalleryLine = ({ url, index, count, label }) => {
  const lineRef = useRef(null);
  const [onLight, setOnLight] = useState(false);
  // drawn once per visit to the album, so it doesn't jump about while flipping through pictures
  const [path] = useState(randomSquiggle);

  useEffect(() => {
    let cancelled = false;
    const still = url && isVideoUrl(url) ? posterFor(url) : url;
    if (!still) {
      setOnLight(false);
      return undefined;
    }
    const query = window.matchMedia("(max-width: 767px)");
    const check = () => {
      const line = lineRef.current;
      if (!line?.parentElement.clientHeight) return;
      const fit = query.matches && !isVideoUrl(url) ? "cover" : "contain";
      const pageIsLight = document.documentElement.classList.contains("light");
      needsBlackLine(still, fit, areaOf(line), pageIsLight).then((black) => {
        if (!cancelled) setOnLight(black);
      });
    };
    // checked again whenever the cover changes size, since that moves what is behind the line
    const observer = new ResizeObserver(check);
    if (lineRef.current) observer.observe(lineRef.current.parentElement);
    check();
    query.addEventListener("change", check);
    return () => {
      cancelled = true;
      observer.disconnect();
      query.removeEventListener("change", check);
    };
  }, [url]);

  if (count < 2) return null;

  const ink = onLight ? "0 0 0" : "255 255 255";
  const halo = onLight ? "rgb(255 255 255 / 0.7)" : "rgb(0 0 0 / 0.7)";
  const svg = "absolute inset-0 h-full w-full overflow-visible fill-none";

  return (
    <div
      ref={lineRef}
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={index + 1}
      className="pointer-events-none absolute bottom-[6.4rem] md:bottom-3.5 left-1/2 -translate-x-1/2 z-20 w-72 h-4"
    >
      {/* a faint line for the whole gallery, with a solid one filling it up to this picture */}
      <svg viewBox={`0 0 ${WIDTH} 16`} aria-hidden="true" className={svg} style={{ filter: `drop-shadow(0 0 3px ${halo})` }}>
        <path d={path} strokeWidth="3" strokeLinecap="round" className="transition-[stroke] duration-300" style={{ stroke: `rgb(${ink} / 0.35)` }} />
      </svg>
      <svg
        viewBox={`0 0 ${WIDTH} 16`}
        aria-hidden="true"
        className={`${svg} transition-[clip-path] duration-500 ease-[cubic-bezier(0.32,1.25,0.5,1)] motion-reduce:transition-none`}
        style={{ clipPath: `inset(-4px ${100 - ((index + 1) / count) * 100}% -4px -4px)` }}
      >
        <path d={path} strokeWidth="3" strokeLinecap="round" className="transition-[stroke] duration-300" style={{ stroke: `rgb(${ink})` }} />
      </svg>
    </div>
  );
};
