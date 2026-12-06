import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { applyThemeOverride, useAuthStore } from "@/store/useAuthStore";

function resolveCurrentDark(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.classList.contains("dark");
}

const BASE_CORD_PX = 34;

export function HangingLampToggle() {
  const user = useAuthStore((s) => s.user);
  const prefTheme = useAuthStore((s) => s.preferences?.theme);
  const reducedMotion = useAuthStore((s) => s.preferences?.reduced_motion ?? false);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);

  const [isDark, setIsDark] = useState<boolean>(resolveCurrentDark);
  const [pullHint, setPullHint] = useState(false);

  const pullY = useMotionValue(0);
  const cordScaleY = useTransform(pullY, (y) => 1 + y / BASE_CORD_PX);

  const cleanupDragRef = useRef<(() => void) | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    const sync = () => setIsDark(resolveCurrentDark());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, [prefTheme]);

  useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
    };
  }, []);

  const toggleThemeRef = useRef<() => void>(() => {});
  toggleThemeRef.current = () => {
    const currentlyDark = resolveCurrentDark();
    const nextTheme = currentlyDark ? "light" : "dark";
    applyThemeOverride(nextTheme);
    setIsDark(!currentlyDark);

    if (user) {
      updatePreferences({ theme: nextTheme }).catch(() => {});
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    cleanupDragRef.current?.();

    const startY = e.clientY;
    let moved = false;
    let toggled = false;
    suppressNextClickRef.current = false;

    const onMove = (moveEvt: PointerEvent) => {
      const dy = Math.max(0, Math.min(40, moveEvt.clientY - startY));
      if (dy > 6) {
        moved = true;
      }
      if (!reducedMotion) {
        pullY.set(dy);
      }
      if (dy >= 18 && !toggled) {
        toggled = true;
        suppressNextClickRef.current = true;
        toggleThemeRef.current();
      }
    };

    const onUp = (upEvt: PointerEvent) => {
      cleanup();
      if (!reducedMotion) {
        animate(pullY, 0, { type: "spring", stiffness: 360, damping: 22 });
      }
      if (moved && !toggled) {
        suppressNextClickRef.current = true;
        if (upEvt.clientY - startY >= 12) {
          toggleThemeRef.current();
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      cleanupDragRef.current = null;
    };

    cleanupDragRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (!reducedMotion) {
      animate(pullY, [0, 20, 0], {
        duration: 0.42,
        ease: [0.22, 1, 0.36, 1],
      });
    }
    toggleThemeRef.current();
  };

  return (
    <div
      className="pointer-events-none fixed right-3 top-0 z-50 flex flex-col items-center select-none sm:right-6"
      aria-label="Hanging lamp theme switch"
    >
      {/* Silver Chrome Ceiling Mount */}
      <div
        className="h-1.5 w-8 rounded-b-full border-x border-b border-[#DCE0E3]/60 shadow-md"
        style={{
          background: "linear-gradient(135deg, #FFFFFF, #8E959B 55%, #3A3E42)",
        }}
      />

      {/* Continuous Gently Swaying Pendulum */}
      <div className="wm-lamp-pendulum flex flex-col items-center">
        {/* Upper Silver/Orchid Wire */}
        <div
          className="h-3 w-[2px]"
          style={{
            background: "linear-gradient(to bottom, #DCE0E3, #E082FF)",
          }}
        />

        {/* Metallic Silver & Purple Chrome Dome */}
        <svg
          width="42"
          height="22"
          viewBox="0 0 42 22"
          aria-hidden="true"
          className="drop-shadow-[0_4px_14px_rgba(184,41,255,0.45)]"
        >
          <defs>
            <linearGradient id="lamp-chrome-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FCEEFF" />
              <stop offset="22%" stopColor="#E082FF" />
              <stop offset="50%" stopColor="#6A0DAD" />
              <stop offset="56%" stopColor="#1A002B" />
              <stop offset="100%" stopColor="#8A2BE2" />
            </linearGradient>
            <linearGradient id="lamp-silver-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="40%" stopColor="#DCE0E3" />
              <stop offset="75%" stopColor="#8E959B" />
              <stop offset="100%" stopColor="#3A3E42" />
            </linearGradient>
          </defs>
          <path
            d="M15 2 C15 0.8 27 0.8 27 2 L39 19 C39.6 20 38.8 21 37.5 21 L4.5 21 C3.2 21 2.4 20 3 19 Z"
            fill="url(#lamp-chrome-shade)"
            stroke="url(#lamp-silver-rim)"
            strokeWidth="1.4"
          />
        </svg>

        {/* Glowing Filament & Light Cone */}
        <div aria-hidden="true" className="relative -mt-1 flex flex-col items-center">
          <div
            className={`h-2.5 w-4 rounded-b-full transition-all duration-300 ${
              isDark
                ? "bg-[#E082FF]/75 shadow-[0_0_14px_3px_rgba(184,41,255,0.65)]"
                : "bg-amber-200 shadow-[0_0_20px_6px_rgba(251,191,36,0.9)]"
            }`}
          />
          <div
            className="pointer-events-none absolute top-1 h-24 w-32 opacity-30 transition-opacity duration-300"
            style={{
              background: isDark
                ? "radial-gradient(ellipse at top, rgba(184, 41, 255, 0.45) 0%, rgba(184, 41, 255, 0) 70%)"
                : "radial-gradient(ellipse at top, rgba(251, 191, 36, 0.55) 0%, rgba(251, 191, 36, 0) 72%)",
            }}
          />
        </div>

        {/* GPU-Composited Stretchable Silver Wire + Chrome Pull Finial */}
        <div className="pointer-events-auto relative flex flex-col items-center">
          <motion.div
            style={{
              height: BASE_CORD_PX,
              scaleY: reducedMotion ? 1 : cordScaleY,
              transformOrigin: "top center",
              background: "linear-gradient(to bottom, #DCE0E3, #8E959B, #E082FF)",
            }}
            className="w-[2px] rounded-full"
          />

          <motion.button
            type="button"
            data-testid="hanging-lamp-cord"
            role="switch"
            aria-checked={!isDark}
            aria-label={
              isDark
                ? "Pull hanging lamp cord to turn light mode on"
                : "Pull hanging lamp cord to switch to dark purple chrome mode"
            }
            onMouseEnter={() => setPullHint(true)}
            onMouseLeave={() => setPullHint(false)}
            onFocus={() => setPullHint(true)}
            onBlur={() => setPullHint(false)}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
            style={{ y: reducedMotion ? 0 : pullY, touchAction: "none" }}
            className={`relative -mt-0.5 flex h-7 w-4 cursor-grab items-center justify-center rounded-full border-2 transition-shadow active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B829FF] ${
              isDark
                ? "border-[#DCE0E3] bg-gradient-to-b from-[#FCEEFF] via-[#A31AFF] to-[#1A002B] text-white shadow-[0_0_16px_rgba(184,41,255,0.7)]"
                : "border-[#DCE0E3] bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 text-[#1A002B] shadow-[0_0_16px_rgba(245,158,11,0.75)]"
            }`}
          >
            <span className="pointer-events-none h-2.5 w-1 rounded-full bg-current opacity-90" />
          </motion.button>

          {pullHint && (
            <span className="wm-glass-modal pointer-events-none absolute right-0 top-full mt-2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-medium shadow-lg">
              Pull cord ({isDark ? "Light Mode" : "Purple Chrome"})
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
