import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AmbientGlowOrbs } from "@/components/shared/AmbientGlowOrbs";
import { HangingLampToggle } from "@/components/shared/HangingLampToggle";
import { ThemeSync } from "@/components/shared/ThemeSync";
import { ToastViewport } from "@/components/shared/ToastViewport";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { WorkspacePage } from "@/pages/WorkspacePage";
import { useAuthStore } from "@/store/useAuthStore";

const AnalyticsPage = lazy(() =>
  import("@/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage }))
);
const RecordsPage = lazy(() =>
  import("@/pages/RecordsPage").then((m) => ({ default: m.RecordsPage }))
);
const ActionsPage = lazy(() =>
  import("@/pages/ActionsPage").then((m) => ({ default: m.ActionsPage }))
);
const CopilotPage = lazy(() =>
  import("@/pages/CopilotPage").then((m) => ({ default: m.CopilotPage }))
);
const HistoryPage = lazy(() =>
  import("@/pages/HistoryPage").then((m) => ({ default: m.HistoryPage }))
);
const EvaluationPage = lazy(() =>
  import("@/pages/EvaluationPage").then((m) => ({ default: m.EvaluationPage }))
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const PopoutPage = lazy(() =>
  import("@/pages/PopoutPage").then((m) => ({ default: m.PopoutPage }))
);

function RouteLoader() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center text-xs text-muted-foreground">
      Loading adaptive window...
    </div>
  );
}

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  if (!isInitialized) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
        Restoring session...
      </div>
    );
  }
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function DocumentTitleSync() {
  const location = useLocation();
  useEffect(() => {
    const map: Record<string, string> = {
      "/": "WebMorph — Intent-Adaptive Enterprise Workspace",
      "/login": "Sign In | WebMorph",
      "/register": "Create Account | WebMorph",
      "/workspace": "Command & Overview | WebMorph",
      "/analytics": "Charts & Insights | WebMorph",
      "/records": "Records & CSV Studio | WebMorph",
      "/actions": "Actions & Context | WebMorph",
      "/copilot": "Gemini AI Co-Pilot | WebMorph",
      "/history": "Workspace History | WebMorph",
      "/evaluation": "Evaluation & Telemetry | WebMorph",
      "/settings": "Settings & Accessibility | WebMorph",
    };
    document.title = location.pathname.startsWith("/popout")
      ? "Pop-Out Window | WebMorph"
      : map[location.pathname] || "WebMorph";
  }, [location.pathname]);
  return null;
}

export function App() {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <BrowserRouter>
      <DocumentTitleSync />
      <ThemeSync />
      <AmbientGlowOrbs />
      <HangingLampToggle />
      <Suspense fallback={<RouteLoader />}>
        <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="/actions" element={<ActionsPage />} />
          <Route path="/copilot" element={<CopilotPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/evaluation" element={<EvaluationPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route
          path="/popout/:windowKey"
          element={
            <ProtectedRoute>
              <PopoutPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <ToastViewport />
    </BrowserRouter>
  );
}

export default App;
