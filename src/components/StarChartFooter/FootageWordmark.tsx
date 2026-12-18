import { useEffect, useRef, useState } from "react";

import { FOOTAGE, prefersReducedMotion } from "../HeroVideo/footage";

/** White laid over the footage inside the letters ("Lifted"), so its dark
 * scenes still read against Midnight. */
const WASH = 0.4;

/** Fill w×h with the source, cropped from the centre like `object-fit: cover`. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  w: number,
  h: number,
) {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source.naturalWidth;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source.naturalHeight;
  const scale = Math.max(w / sw, h / sh);
  const cw = w / scale;
  const ch = h / scale;
  ctx.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, w, h);
}

/**
 * A word cut out of Ian's footage: each frame is drawn into a canvas the
 * size of the word, washed, then kept only where the word's own glyphs are.
 * Plays only while on screen. Under reduced motion it paints the still
 * once. Until a frame is painted, the word shows as plain white type.
 */
export function FootageWordmark({ word }: { word: string }) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const span = spanRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!span || !canvas || !ctx) return;

    const still = new Image();
    still.src = FOOTAGE.still;
    const reducedMotion = prefersReducedMotion();
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;

    let didPaint = false;
    function paint() {
      if (!span || !canvas || !ctx) return;
      const source =
        video.readyState >= 2
          ? video
          : still.complete && still.naturalWidth > 0
            ? still
            : null;
      if (!source) return;
      const style = getComputedStyle(span);
      const pad = parseFloat(style.fontSize) * 0.2;
      const w = span.offsetWidth + pad * 2;
      const h = span.offsetHeight + pad * 2;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Assigning a canvas's size reallocates it, even to the same value.
      if (canvas.width !== Math.round(w * dpr))
        canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr))
        canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.style.left = canvas.style.top = `${-pad}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      drawCover(ctx, source, w, h);
      ctx.fillStyle = `rgb(255 255 255 / ${WASH * 100}%)`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "destination-in";
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ctx.letterSpacing = style.letterSpacing;
      ctx.textBaseline = "alphabetic";
      const m = ctx.measureText(word);
      const ascent = m.fontBoundingBoxAscent;
      const descent = m.fontBoundingBoxDescent;
      ctx.fillText(
        word,
        pad,
        pad + (span.offsetHeight - (ascent + descent)) / 2 + ascent,
      );
      if (!didPaint) {
        didPaint = true;
        setPainted(true);
      }
    }

    let raf = 0;
    function loop() {
      paint();
      raf = requestAnimationFrame(loop);
    }

    let cancelled = false;
    const onScreen = new IntersectionObserver(
      ([entry]) => {
        if (reducedMotion) return;
        cancelAnimationFrame(raf);
        if (entry.isIntersecting) {
          // Fetched only once the footer comes near, not with the page.
          if (!video.src)
            video.src = window.matchMedia(FOOTAGE.phoneQuery).matches
              ? FOOTAGE.phone
              : FOOTAGE.desktop;
          void video.play().catch(() => {});
          raf = requestAnimationFrame(loop);
        } else {
          video.pause();
        }
      },
      { rootMargin: "200px" },
    );
    const resized = new ResizeObserver(() => paint());

    void document.fonts.ready.then(() => {
      if (cancelled) return;
      still.decode().then(paint, () => {});
      onScreen.observe(span);
      resized.observe(span);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      onScreen.disconnect();
      resized.disconnect();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [word]);

  return (
    <span
      ref={spanRef}
      className="footage-wordmark"
      data-painted={painted || undefined}
    >
      <span className="footage-wordmark-text">{word}</span>
      <canvas
        ref={canvasRef}
        className="footage-wordmark-footage"
        aria-hidden="true"
      />
    </span>
  );
}
