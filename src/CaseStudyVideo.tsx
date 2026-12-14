import React, { useCallback, useEffect, useRef, useState } from "react";
import "./case-study-video.css";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M8 5.5v13a.5.5 0 0 0 .77.42l10-6.5a.5.5 0 0 0 0-.84l-10-6.5A.5.5 0 0 0 8 5.5Z" />
  </svg>
);

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="7" y="5" width="3.5" height="14" rx="1" />
    <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
  </svg>
);

const FullscreenIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      d="M5 9V6a1 1 0 0 1 1-1h3M19 9V6a1 1 0 0 0-1-1h-3M5 15v3a1 1 0 0 0 1 1h3M19 15v3a1 1 0 0 1-1 1h-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ExitFullscreenIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      d="M9 5v3a1 1 0 0 1-1 1H5M15 5v3a1 1 0 0 0 1 1h3M9 19v-3a1 1 0 0 0-1-1H5M15 19v-3a1 1 0 0 1 1-1h3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type Props = {
  src: string;
  label?: string;
  poster?: string;
  width?: number;
  height?: number;
  hasAudio?: boolean;
};

export default function CaseStudyVideo({ src, label, poster, width, height, hasAudio }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pausedByUser = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const ghost = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Keep hidden dialog clips and offscreen gallery pieces idle.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (!visible || reduced.matches) video.pause();
      else if (!pausedByUser.current && video.muted) void video.play().catch(() => {});
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .15;
      sync();
    }, { threshold: .15 });
    observer.observe(video);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      video.pause();
    };
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    pausedByUser.current = !video.paused;
    if (video.paused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const onScrub = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const time = Number(e.target.value);
    video.currentTime = time;
    setCurrent(time);
  }, []);

  // Track the pointer directly, independent of React renders and playback updates.
  function moveMarker(event: React.PointerEvent<HTMLInputElement>) {
    if (!ghost.current) return;
    const x = Math.max(0, Math.min(event.currentTarget.clientWidth, event.nativeEvent.offsetX));
    ghost.current.style.transform = `translate3d(${x}px, 0, 0)`;
  }

  const seekBy = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    const next = Math.min(
      Math.max(0, video.currentTime + delta),
      video.duration || video.currentTime,
    );
    video.currentTime = next;
    setCurrent(next);
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const onChange = () => setFullscreen(document.fullscreenElement === wrap);
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === "closed") {
        wrap.removeAttribute("popover");
        setFullscreen(false);
      }
    };
    wrap.addEventListener("toggle", onToggle);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      wrap.removeEventListener("toggle", onToggle);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (wrap.popover) {
      wrap.hidePopover();
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    if (document.fullscreenEnabled && wrap.requestFullscreen) {
      try {
        await wrap.requestFullscreen();
        if (document.fullscreenElement === wrap) return;
      } catch {
        // Embedded browsers can deny native fullscreen.
      }
    }
    if (!wrap.isConnected) return;
    if (wrap.showPopover) {
      // Keep the same player and playback position in the browser's top layer.
      wrap.popover = "auto";
      wrap.showPopover();
      setFullscreen(true);
      wrap.focus({ preventScroll: true });
      return;
    }
    const video = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    video?.webkitEnterFullscreen?.();
  }, []);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && e.target instanceof HTMLButtonElement) return;
      const onScrubber = e.target instanceof HTMLInputElement;
      switch (e.key) {
        case " ":
        case "k":
        case "K":
          e.preventDefault();
          togglePlay();
          break;
        case "j":
        case "J":
          e.preventDefault();
          seekBy(-10);
          break;
        case "l":
        case "L":
          e.preventDefault();
          seekBy(10);
          break;
        case "f":
        case "F":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "ArrowLeft":
          if (onScrubber) break; // let the range input handle it
          e.preventDefault();
          seekBy(-5);
          break;
        case "ArrowRight":
          if (onScrubber) break;
          e.preventDefault();
          seekBy(5);
          break;
      }
    },
    [togglePlay, seekBy, toggleFullscreen],
  );

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div
      className={`cs-video${fullscreen ? " cs-video--fullscreen" : ""}`}
      ref={wrapRef}
      role="group"
      aria-label={label || "Video player"}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {fullscreen && label && (
        <div className="cs-video__label">{label}</div>
      )}
      <video
        ref={videoRef}
        src={src}
        width={width}
        height={height}
        poster={poster}
        preload={poster ? "none" : "metadata"}
        loop
        muted={muted}
        playsInline
        aria-label={label}
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={event => setCurrent(event.currentTarget.currentTime)}
        onDurationChange={event => setDuration(event.currentTarget.duration)}
        onVolumeChange={event => setMuted(event.currentTarget.muted)}
      />
      <div className="cs-video__controls">
        <button
          type="button"
          className="cs-video__play"
          onClick={togglePlay}
          aria-label={playing ? "Pause video" : "Play video"}
          aria-pressed={playing}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>

        <span className="cs-video__time cs-video__time--current" aria-hidden="true">
          {formatTime(current)}
        </span>

        <div className="cs-video__scrub">
          <input
            type="range"
            className="cs-video__scrubber"
            min={0}
            max={duration || 0}
            step="any"
            value={current}
            onChange={onScrub}
            onPointerEnter={moveMarker}
            onPointerDown={moveMarker}
            onPointerMove={moveMarker}
            aria-label="Seek video"
            aria-valuetext={`${formatTime(current)} of ${formatTime(duration)}`}
            style={
              {
                "--cs-video-progress": `${progress}%`,
                touchAction: "none",
              } as React.CSSProperties
            }
          />

          <span ref={ghost} className="cs-video__ghost" aria-hidden="true" />
        </div>

        <span className="cs-video__time cs-video__time--duration" aria-hidden="true">
          {formatTime(duration)}
        </span>

        {hasAudio && (
          <button type="button" className="cs-video__play" onClick={() => setMuted(!muted)}
            aria-label={muted ? "Unmute video" : "Mute video"}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 9h4l6-5v16l-6-5H3Z" />
              <path d={muted ? "M16 10l5 5m0-5-5 5" : "M16 9q3 3 0 6m3-9q5 6 0 12"}
                fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}

        <button
          type="button"
          className="cs-video__play cs-video__fullscreen"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          aria-pressed={fullscreen}
        >
          {fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
        </button>
      </div>
    </div>
  );
}
