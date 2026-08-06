import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMemberAuth } from "@/context/MemberAuthContext";

export default function TeamMemberLoginPage() {
  const [, setLocation] = useLocation();
  const { login } = useMemberAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const addDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setPin((prev) => prev + digit);
  };

  const clearDigit = () => setPin((prev) => prev.slice(0, -1));

  const submit = async () => {
    if (pin.length !== 4) return;
    setLoading(true);
    setError("");
    try {
      await login(pin);
      setLocation("/team-members-dash");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <Card className="w-full max-w-sm bg-black/20 backdrop-blur-xl border-white/10 text-white">
        <CardHeader>
          <CardTitle className="text-center">Connexion membre</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center text-2xl tracking-[0.7rem]">{Array.from({ length: 4 }).map((_, i) => (i < pin.length ? "●" : "○")).join(" ")}</div>

          <div className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((digit) => (
              <Button key={digit} type="button" onClick={() => addDigit(digit)} variant="outline" className="border-white/20 text-white">
                {digit}
              </Button>
            ))}
            <Button type="button" variant="outline" onClick={clearDigit} className="col-span-2 border-white/20 text-white">
              Effacer
            </Button>
          </div>

          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button onClick={submit} disabled={pin.length !== 4 || loading} className="w-full">
            {loading ? "Connexion..." : "Se connecter"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
