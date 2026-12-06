import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/useAuthStore";

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((s) => s.register);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Operations Architect");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    try {
      await register(email, fullName, password, role);
      navigate("/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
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
            <CardTitle className="text-xl">Create your WebMorph account</CardTitle>
            <CardDescription>
              Start building intent-adaptive workspaces persisted to your profile.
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
                <label htmlFor="reg-name" className="text-xs font-medium">
                  Full Name
                </label>
                <Input
                  id="reg-name"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Nair"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-xs font-medium">
                  Work Email
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@company.com"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-role" className="text-xs font-medium">
                  Role / Workflow Focus
                </label>
                <Input
                  id="reg-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="SRE / Finance / Product Lead"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="text-xs font-medium">
                  Password
                </label>
                <span id="reg-password-hint" className="block text-[11px] text-muted-foreground">
                  Must contain at least 8 characters.
                </span>
                <Input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  aria-describedby="reg-password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Creating account..." : "Create Account"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-[#6A0DAD] hover:underline dark:text-[#E082FF]">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
