"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { WrappedPoster, wrappedFontClassName } from "@/app/[slug]/wrapped-studio";
import { EDITORIAL_EASE } from "@/app/[slug]/wrapped-motion";
import { CARD_DURATION_MS } from "@/lib/wrapped-timeline";
import { DEFAULT_WRAPPED_THEME, WRAPPED_THEMES } from "@/lib/wrapped-themes";
import { WRAPPED_CARD_IDS, type WrappedSummary, type WrappedThemeId } from "@/lib/wrapped-types";

export default function WrappedPublicViewer({
  summary,
  initialTheme = DEFAULT_WRAPPED_THEME,
}: {
  summary: WrappedSummary;
  initialTheme?: WrappedThemeId;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const [theme, setTheme] = useState<WrappedThemeId>(initialTheme);
  const [{ index: activeIndex, direction }, setSlide] = useState<{ index: number; direction: 1 | -1 }>({
    index: 0,
    direction: 1,
  });
  const [playing, setPlaying] = useState(false);
  const [holding, setHolding] = useState(false);

  const activeBarFillRef = useRef<HTMLSpanElement | null>(null);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const accumulatedMsRef = useRef(0);
  const segmentStartRef = useRef(0);

  const dragX = useMotionValue(0);
  const holdTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    dragged: boolean;
    held: boolean;
  } | null>(null);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const scheduleClearSuppressClick = useCallback(() => {
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressClickTimerRef.current = null;
      suppressClickRef.current = false;
    }, 0);
  }, []);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, [clearHoldTimer]);

  useEffect(() => {
    if (!holding) return;
    const resetGesture = () => {
      clearHoldTimer();
      const wasActive = Boolean(gestureRef.current?.held || gestureRef.current?.dragged);
      gestureRef.current = null;
      setHolding(false);
      animate(dragX, 0, { duration: 0.2, ease: EDITORIAL_EASE });
      if (wasActive) scheduleClearSuppressClick();
    };
    window.addEventListener("pointerup", resetGesture);
    window.addEventListener("pointercancel", resetGesture);
    window.addEventListener("blur", resetGesture);
    return () => {
      window.removeEventListener("pointerup", resetGesture);
      window.removeEventListener("pointercancel", resetGesture);
      window.removeEventListener("blur", resetGesture);
    };
  }, [holding, clearHoldTimer, dragX, scheduleClearSuppressClick]);

  useEffect(() => {
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!playing || holding || reducedMotion) return;
    const effectIndex = activeIndex;
    let raf = 0;
    segmentStartRef.current = performance.now();

    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = `scaleX(${Math.max(
        0,
        Math.min(1, accumulatedMsRef.current / CARD_DURATION_MS),
      )})`;
    }

    const tick = (now: number) => {
      const elapsed = accumulatedMsRef.current + (now - segmentStartRef.current);
      if (elapsed >= CARD_DURATION_MS) {
        accumulatedMsRef.current = 0;
        if (activeBarFillRef.current) {
          activeBarFillRef.current.style.transform = "scaleX(0)";
        }
        setSlide((prev) => ({
          index: (prev.index + 1) % WRAPPED_CARD_IDS.length,
          direction: 1,
        }));
        return;
      }
      if (activeBarFillRef.current) {
        activeBarFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, elapsed / CARD_DURATION_MS))})`;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (activeIndexRef.current === effectIndex) {
        accumulatedMsRef.current = Math.min(
          CARD_DURATION_MS,
          accumulatedMsRef.current + (performance.now() - segmentStartRef.current),
        );
      } else {
        accumulatedMsRef.current = 0;
      }
    };
  }, [playing, holding, reducedMotion, activeIndex]);

  const stepCard = useCallback((delta: number) => {
    setPlaying(false);
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
    setSlide((prev) => ({
      index: (prev.index + delta + WRAPPED_CARD_IDS.length) % WRAPPED_CARD_IDS.length,
      direction: delta >= 0 ? 1 : -1,
    }));
  }, []);

  const jumpCard = useCallback((targetIndex: number) => {
    setPlaying(false);
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
    setSlide((prev) => {
      if (prev.index === targetIndex) return prev;
      return {
        index: targetIndex,
        direction: targetIndex > prev.index ? 1 : -1,
      };
    });
  }, []);

  const handlePosterPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (reducedMotion) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(".wrapped-story-bars")) return;

      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      suppressClickRef.current = false;
      clearHoldTimer();
      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTime: performance.now(),
        dragged: false,
        held: false,
      };

      holdTimerRef.current = window.setTimeout(() => {
        const gesture = gestureRef.current;
        if (gesture && !gesture.dragged) {
          gesture.held = true;
          suppressClickRef.current = true;
          setHolding(true);
        }
      }, 180);
    },
    [reducedMotion, clearHoldTimer],
  );

  const handlePosterPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      if (Math.hypot(dx, dy) > 8) clearHoldTimer();
      if (!gesture.held && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        if (!gesture.dragged) {
          gesture.dragged = true;
          suppressClickRef.current = true;
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } catch {
            // Ignore synthetic pointer capture issues
          }
        }
        dragX.set(Math.max(-140, Math.min(140, dx * 0.65)));
      }
    },
    [clearHoldTimer, dragX],
  );

  const finishGesture = useCallback(
    (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      clearHoldTimer();
      gestureRef.current = null;

      if (gesture.held) {
        scheduleClearSuppressClick();
        setHolding(false);
        return;
      }

      if (gesture.dragged) {
        scheduleClearSuppressClick();
        const dx = event.clientX - gesture.startX;
        const dt = Math.max(1, performance.now() - gesture.startTime);
        const velocity = Math.abs(dx) / dt;
        animate(dragX, 0, { duration: 0.24, ease: EDITORIAL_EASE });
        if (!cancelled && (Math.abs(dx) > 56 || velocity > 0.35)) {
          stepCard(dx < 0 ? 1 : -1);
        }
      }
    },
    [clearHoldTimer, dragX, stepCard, scheduleClearSuppressClick],
  );

  const shouldSuppressClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") stepCard(1);
      if (event.key === "ArrowLeft") stepCard(-1);
      if (event.key === " ") {
        event.preventDefault();
        if (!reducedMotion) setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepCard, reducedMotion]);

  const activeCardId = WRAPPED_CARD_IDS[activeIndex] ?? "cover";

  return (
    <main className={`wrapped-public-page ${wrappedFontClassName}`}>
      <header className="wrapped-public-header">
        <Link href="/" className="wrapped-public-brand">
          <strong>{summary.year} Wrapped</strong>
          <span>{summary.profile.handle}</span>
        </Link>
        <Link href="/" className="wrapped-btn wrapped-btn-compact">
          Back to portfolio
        </Link>
      </header>

      <div className="wrapped-public-stage">
        <WrappedPoster
          summary={summary}
          cardId={activeCardId}
          themeId={theme}
          interactive={true}
          activeIndex={activeIndex}
          deck={WRAPPED_CARD_IDS}
          direction={direction}
          reducedMotion={reducedMotion}
          holding={holding}
          dragX={dragX}
          activeBarFillRef={activeBarFillRef}
          onStep={stepCard}
          onJump={jumpCard}
          onPointerDown={handlePosterPointerDown}
          onPointerMove={handlePosterPointerMove}
          onPointerUp={(e) => finishGesture(e, false)}
          onPointerCancel={(e) => finishGesture(e, true)}
          onLostPointerCapture={(e) => finishGesture(e, true)}
          shouldSuppressClick={shouldSuppressClick}
        />

        <div className="wrapped-player-controls">
          <button type="button" className="wrapped-btn" onClick={() => stepCard(-1)}>
            <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Previous
          </button>
          <button
            type="button"
            className="wrapped-btn"
            disabled={reducedMotion}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? (
              <>
                <Pause size={16} strokeWidth={1.5} aria-hidden="true" /> Pause
              </>
            ) : (
              <>
                <Play size={16} strokeWidth={1.5} aria-hidden="true" /> Play
              </>
            )}
          </button>
          <button type="button" className="wrapped-btn" onClick={() => stepCard(1)}>
            Next <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="wrapped-public-themes" role="group" aria-label="Poster theme">
          {Object.values(WRAPPED_THEMES).map((item) => (
            <button
              key={item.id}
              type="button"
              className="wrapped-seg-pill"
              aria-pressed={theme === item.id}
              onClick={() => setTheme(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
