import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/useAuthStore";

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
      navigate("/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    }
  };

  const fillDemoCredentials = async () => {
    setEmail("demo@webmorph.ai");
    setPassword("WebMorph2026!");
    setError(null);
    try {
      await login("demo@webmorph.ai", "WebMorph2026!");
      navigate("/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    }
  };

  return (
    <main className="wm-studio-bg wm-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-3 text-lg font-bold tracking-tight">
            <span
              className="h-10 w-10 rounded-full border-2 border-[#DCE0E3] shadow-[0_0_20px_rgba(184,41,255,0.65)]"
              style={{
                background:
                  "radial-gradient(circle at 30% 25%, #FCEEFF, #E082FF 22%, #A31AFF 50%, #1A002B 75%, #8A2BE2 100%)",
              }}
              aria-hidden="true"
            />
            <span>WebMorph</span>
          </Link>
        </div>

        <Card className="wm-glass-elevated p-2">
          <CardHeader>
            <CardTitle className="text-xl">Sign in to WebMorph</CardTitle>
            <CardDescription>
              Open your adaptive workspace, history, and learned layout preferences.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-xs font-medium">
                  Work Email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-xs font-medium">
                  Password
                </label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Signing in..." : "Sign in"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--wm-glass-border)]" />
              <span className="text-[11px] text-muted-foreground">OR</span>
              <div className="h-px flex-1 bg-[var(--wm-glass-border)]" />
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={fillDemoCredentials}
              disabled={isLoading}
              className="w-full"
            >
              <KeyRound className="h-4 w-4 text-[#6A0DAD] dark:text-[#E082FF]" aria-hidden="true" />
              Sign in with Demo Account (demo@webmorph.ai)
            </Button>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              New to WebMorph?{" "}
              <Link to="/register" className="font-semibold text-[#6A0DAD] hover:underline dark:text-[#E082FF]">
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
