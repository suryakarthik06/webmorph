export function AmbientGlowOrbs() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Top-Left Outer Neon Aura Orb */}
      <div
        className="absolute -left-28 -top-24 h-[36rem] w-[36rem] rounded-full blur-[130px]"
        style={{ background: "var(--wm-orb-1)" }}
      />
      {/* Top-Right Bounce Purple Mist */}
      <div
        className="absolute -right-28 top-10 h-[34rem] w-[34rem] rounded-full blur-[130px]"
        style={{ background: "var(--wm-orb-2)" }}
      />
      {/* Lower Center Deep Plum & Orchid Aura */}
      <div
        className="absolute -bottom-36 left-1/3 h-[30rem] w-[42rem] rounded-full opacity-75 blur-[130px]"
        style={{
          background:
            "radial-gradient(circle, rgba(163, 26, 255, 0.16) 0%, rgba(138, 43, 226, 0.1) 60%, transparent 100%)",
        }}
      />
    </div>
  );
}
