import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Cpu, Layers, Sparkles } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/store/useAuthStore";
import { cn } from "@/utils/cn";

const PREVIEW_SCENARIOS = [
  {
    id: "financial",
    label: "Financial Analysis",
    prompt: "Investigate today's failed transactions and identify the most common failure reasons.",
    layout: "Split Focus",
    urgency: "High Priority",
    chartTitle: "Failure Breakdown",
    chartData: [
      { name: "3DS", val: 58 },
      { name: "Funds", val: 34 },
      { name: "504", val: 26 },
      { name: "Token", val: 15 },
    ],
    nav: ["1. Failure Overview", "2. Root Causes", "3. Transaction Log", "4. Recovery Actions"],
    blocks: [
      { title: "142 Failed Txns • $184.9k At Risk", span: "col-span-12" },
      { title: "3DS Timeout Diagnostics (40.8%)", span: "col-span-6" },
      { title: "One-Click Batch Retry (+$112.4k)", span: "col-span-6" },
    ],
    copilotAnswer:
      "Gemini Co-Pilot: 40.8% of today's failures stem from Adyen EU 3DS latency spikes; batch retry recovers $112.4k.",
  },
  {
    id: "sales",
    label: "Sales Analysis",
    prompt: "Compare this quarter's sales across different regions.",
    layout: "Executive Grid",
    urgency: "Standard",
    chartTitle: "Regional Revenue ($k)",
    chartData: [
      { name: "NA", val: 1940 },
      { name: "EMEA", val: 1310 },
      { name: "APAC", val: 1060 },
      { name: "LATAM", val: 510 },
    ],
    nav: ["1. Revenue Overview", "2. Regional Matrix", "3. Product Mix", "4. Performance Ledger"],
    blocks: [
      { title: "$4.82M Gross Revenue • 118.4% NRR", span: "col-span-12" },
      { title: "Territory Quota Attainment", span: "col-span-6" },
      { title: "Top 5 Product Contribution", span: "col-span-6" },
    ],
    copilotAnswer:
      "Gemini Co-Pilot: APAC leads QoQ velocity at +31.4%; clicking any regional bar filters the live revenue table.",
  },
  {
    id: "project",
    label: "Project Management",
    prompt: "Show overdue tasks and prioritize what needs immediate attention.",
    layout: "Split Focus",
    urgency: "High Priority",
    chartTitle: "Squad Load (%)",
    chartData: [
      { name: "Core", val: 114 },
      { name: "AI", val: 104 },
      { name: "Auth", val: 106 },
      { name: "Design", val: 78 },
    ],
    nav: ["1. Overdue Summary", "2. Priority Matrix", "3. Team Workload", "4. Rebalance Actions"],
    blocks: [
      { title: "14 Overdue Deliverables • 4 P0 Blockers", span: "col-span-12" },
      { title: "Urgency × Impact Priority Matrix", span: "col-span-6" },
      { title: "Reassign Squad Overflow", span: "col-span-6" },
    ],
    copilotAnswer:
      "Gemini Co-Pilot: Platform Core sits at 114% sprint capacity—rebalancing TASK-418 restores balanced velocity.",
  },
  {
    id: "incident",
    label: "Critical Incidents",
    prompt: "Show critical system alerts that require immediate attention.",
    layout: "Triage Command",
    urgency: "SEV-1 Critical",
    chartTitle: "Alert Severity",
    chartData: [
      { name: "SEV1", val: 4 },
      { name: "SEV2", val: 9 },
      { name: "SEV3", val: 17 },
      { name: "SEV4", val: 24 },
    ],
    nav: ["1. Critical Banner", "2. Remediation Runbooks", "3. Cluster Health", "4. Alert Stream"],
    blocks: [
      { title: "4 SEV-1 Alerts Firing • Error Budget 4.8x", span: "col-span-12" },
      { title: "Immediate Standby Failover", span: "col-span-7" },
      { title: "Service Health Rings", span: "col-span-5" },
    ],
    copilotAnswer:
      "Gemini Co-Pilot: Promote us-east-1b Redis quorum immediately to mitigate INC-801 and INC-803.",
  },
];

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Intent-Driven Restructuring",
    desc: "Interprets natural-language objectives into verified layout topologies, density settings, and task navigation.",
  },
  {
    icon: Layers,
    title: "Context & Accessibility Aware",
    desc: "Adapts automatically to desktop, tablet, mobile, screen-reader linearization, and reduced-motion preferences.",
  },
  {
    icon: Cpu,
    title: "Gemini Co-Pilot & CSV Profiling",
    desc: "Chat directly with your live telemetry, import custom CSV/JSON files, export briefs, and switch between Gemini tiers or offline fallback.",
  },
];

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [selectedId, setSelectedId] = useState("financial");
  const [sphereTilt, setSphereTilt] = useState({ x: 0, y: 0 });
  const activePreview = PREVIEW_SCENARIOS.find((s) => s.id === selectedId) || PREVIEW_SCENARIOS[0];

  return (
    <div className="wm-studio-bg min-h-dvh text-foreground">
      {/* Minimal Floating Top Navigation */}
      <div className="sticky top-4 z-30 mx-auto max-w-6xl px-4 sm:px-6">
        <header className="wm-glass-elevated flex h-16 items-center justify-between rounded-full px-5 pr-20 sm:px-7 sm:pr-24">
          <Link to="/" className="flex items-center gap-3">
            <span
              className="h-8 w-8 rounded-full border-2 border-[#DCE0E3] shadow-[0_0_16px_rgba(184,41,255,0.65)]"
              style={{
                background:
                  "radial-gradient(circle at 30% 25%, #FCEEFF, #E082FF 22%, #A31AFF 50%, #1A002B 75%, #8A2BE2 100%)",
              }}
              aria-hidden="true"
            />
            <span className="text-base font-bold tracking-tight">WebMorph</span>
          </Link>

          <nav aria-label="Landing" className="flex items-center gap-3">
            {user ? (
              <Link to="/workspace">
                <Button>
                  Open Workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Get Started <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </header>
      </div>

      <main className="mx-auto max-w-6xl space-y-24 px-4 pb-20 pt-10 sm:px-6 md:pt-14">
        {/* Hero: Huge 3D Glossy Purple Chrome Sphere with Back Shadow */}
        <section className="flex min-h-[70dvh] flex-col items-center justify-center text-center">
          <div className="relative flex flex-col items-center">
            {/* Deep Rear Shadow & Outer Neon Aura Behind Sphere */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-10 rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(184, 41, 255, 0.55) 0%, rgba(106, 13, 173, 0.32) 48%, rgba(26, 0, 43, 0) 75%)",
              }}
            />

            {/* Huge Glossy Purple Chrome Sphere (outer float, inner interactive tilt) */}
            <div className="wm-sphere-float">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  setSphereTilt({ x: nx * 12, y: -ny * 12 });
                }}
                onMouseLeave={() => setSphereTilt({ x: 0, y: 0 })}
                style={{
                  transform: `perspective(900px) rotateX(${sphereTilt.y}deg) rotateY(${sphereTilt.x}deg)`,
                }}
                className="wm-chrome-sphere relative flex h-72 w-72 flex-col items-center justify-center px-6 text-center transition-transform duration-200 sm:h-[24rem] sm:w-[24rem]"
              >
                {/* Glossy Top Specular Crescent Reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-4 h-24 w-4/5 -translate-x-1/2 rounded-full opacity-55 blur-[2px]"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(252, 238, 255, 0.85) 0%, rgba(224, 130, 255, 0.25) 55%, transparent 100%)",
                  }}
                />

                <h1
                  className="relative z-10 text-4xl font-bold tracking-tight text-white sm:text-6xl"
                  style={{ textShadow: "0 4px 18px #1A002B, 0 1px 2px #1A002B" }}
                >
                  WebMorph
                </h1>

                <h2
                  className="relative z-10 mt-3 max-w-[16rem] text-xs font-medium leading-relaxed text-[#FCEEFF] sm:max-w-[19rem] sm:text-sm"
                  style={{ textShadow: "0 2px 10px #1A002B" }}
                >
                  Interfaces that reconfigure around user intent
                </h2>
              </motion.div>
            </div>

            {/* Cast Shadow Beneath Floating Sphere */}
            <div
              aria-hidden="true"
              className="mt-4 h-7 w-56 rounded-full blur-xl sm:w-72"
              style={{
                background:
                  "radial-gradient(ellipse at center, #1A002B 0%, rgba(26, 0, 43, 0.55) 55%, transparent 80%)",
              }}
            />
          </div>

          {/* Spacious Primary Actions Below Sphere */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link to={user ? "/workspace" : "/register"}>
              <Button size="lg">
                Launch Workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="outline">
                Sign In / Demo Account
              </Button>
            </Link>
          </div>
        </section>

        {/* Clean, Well-Spaced Interactive Preview */}
        <section aria-label="Interactive Transformation Preview" className="space-y-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Live Morph Preview</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Select an intent tab to watch navigation, layout, and telemetry reconfigure cleanly.
              </p>
            </div>
            {/* Spaced Glossy Floating Tabs */}
            <div className="flex flex-wrap gap-2.5">
              {PREVIEW_SCENARIOS.map((sc) => {
                const active = selectedId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedId(sc.id)}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200",
                      active ? "wm-glossy-tab-active" : "wm-glossy-pill text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Card className="wm-glass-elevated overflow-hidden rounded-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--wm-glass-border)] px-6 py-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-[#6A0DAD] dark:text-[#E082FF]">Objective:</span>
                <span className="font-medium">&ldquo;{activePreview.prompt}&rdquo;</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{activePreview.layout}</Badge>
                <Badge variant={activePreview.id === "incident" ? "critical" : "default"}>
                  {activePreview.urgency}
                </Badge>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activePreview.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 md:grid-cols-12"
              >
                <div className="border-b border-[var(--wm-glass-border)] p-5 md:col-span-3 md:border-b-0 md:border-r">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Adaptive Navigation
                  </p>
                  <ol className="space-y-2.5">
                    {activePreview.nav.map((step) => (
                      <li
                        key={step}
                        className="wm-glass-base rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid grid-cols-12 gap-4 p-5 md:col-span-9">
                  {activePreview.blocks.map((blk) => (
                    <div
                      key={blk.title}
                      className={cn(
                        "wm-glass-base rounded-2xl p-4 text-xs font-medium",
                        blk.span
                      )}
                    >
                      {blk.title}
                    </div>
                  ))}

                  <div className="col-span-12 flex items-center gap-2.5 rounded-2xl border border-[#E082FF]/40 bg-[#A31AFF]/15 px-4 py-2.5 text-xs">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#6A0DAD] dark:text-[#E082FF]" aria-hidden="true" />
                    <span className="text-foreground/95">{activePreview.copilotAnswer}</span>
                  </div>

                  <div className="wm-glass-base col-span-12 rounded-2xl p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold">{activePreview.chartTitle}</span>
                      <Badge variant="default" className="text-[10px]">
                        Purple Chrome Telemetry
                      </Badge>
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={activePreview.chartData}>
                          <defs>
                            <linearGradient id="landing-purple-bar" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#E082FF" />
                              <stop offset="50%" stopColor="#A31AFF" />
                              <stop offset="100%" stopColor="#6A0DAD" />
                            </linearGradient>
                          </defs>
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11, fill: "var(--wm-text-secondary)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--wm-glass-modal)",
                              borderColor: "var(--wm-glass-border)",
                              borderRadius: "12px",
                              color: "var(--wm-text-primary)",
                              fontSize: "12px",
                            }}
                          />
                          <Bar dataKey="val" fill="url(#landing-purple-bar)" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </Card>
        </section>

        {/* Clean 3-Card Core Highlights */}
        <section aria-label="Core Capabilities" className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="wm-glass-elevated p-1">
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl border border-[#DCE0E3]/40 bg-gradient-to-br from-[#E082FF]/25 to-[#6A0DAD]/40 text-[#6A0DAD] shadow-[0_0_16px_rgba(184,41,255,0.3)] dark:text-[#E082FF]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
