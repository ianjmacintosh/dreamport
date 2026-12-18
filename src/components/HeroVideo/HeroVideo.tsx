import { useEffect, useRef, type ReactNode } from "react";

import { FOOTAGE, prefersReducedMotion } from "./footage";

import "./HeroVideo.css";

interface HeroVideoProps {
  /** The page's header bar, laid over the top of the footage. */
  bar: ReactNode;
  title: string;
  intro: ReactNode;
  /** What sits beside the intro, e.g. a `SignUpPanel`. */
  action: ReactNode;
}

/**
 * The landing page's hero (#300): Ian's footage fills it edge to edge,
 * muted and looping, with a Midnight scrim only where text sits. Under
 * reduced motion the footage never starts, so the poster (the still) holds.
 */
export function HeroVideo({ bar, title, intro, action }: HeroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!prefersReducedMotion()) void videoRef.current?.play().catch(() => {});
  }, []);

  return (
    <div className="hero-video">
      <video
        ref={videoRef}
        className="hero-video-footage"
        poster={FOOTAGE.still}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      >
        <source src={FOOTAGE.phone} media={FOOTAGE.phoneQuery} />
        <source src={FOOTAGE.desktop} />
      </video>
      <header className="hero-video-bar">{bar}</header>
      <section className="hero-video-content">
        <h1 className="hero-video-title">{title}</h1>
        <div className="hero-video-intro">
          <div>{intro}</div>
          <div className="hero-video-action">{action}</div>
        </div>
      </section>
    </div>
  );
}

export default HeroVideo;
