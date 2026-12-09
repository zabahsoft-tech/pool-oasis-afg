import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Never exchange this code in the browser: the desktop owns its PKCE verifier.
export default function DesktopSignIn() {
  const [message, setMessage] = useState("Connect Pool Oasis Desktop with your Google account.");
  const [authorization, setAuthorization] = useState<string | null>(null);

  useEffect(() => {
    try {
      const query = new URLSearchParams(window.location.search);
      if (window.location.pathname === "/desktop-callback") {
        const state = query.get("state") || "";
        const port = query.get("port") || "";
        const code = query.get("code");
        if (
          !/^[a-f0-9]{64}$/.test(state) ||
          !/^\d{1,5}$/.test(port) ||
          Number(port) < 1024 ||
          Number(port) > 65535 ||
          !code ||
          code.length > 8192
        ) {
          throw Error("Invalid desktop callback. Restart sign-in in the desktop app.");
        }
        const local = new URL("http://127.0.0.1:" + port + "/auth/callback");
        local.searchParams.set("state", state);
        local.searchParams.set("code", code);
        const flow = query.get("sb_flow_id");
        if (flow && /^[a-zA-Z0-9_-]{8,64}$/.test(flow)) local.searchParams.set("sb_flow_id", flow);
        window.history.replaceState(null, "", "/desktop-callback");
        setMessage("Returning to Pool Oasis Desktop…");
        window.location.replace(local.href);
        return;
      }
      const url = new URL(query.get("authorize") || "");
      const callback = new URL(url.searchParams.get("redirect_to") || "");
      if (
        url.origin !== "https://grreugmamihpgfmgqkyu.supabase.co" ||
        url.pathname !== "/auth/v1/authorize" ||
        url.username ||
        url.password ||
        url.hash ||
        url.searchParams.get("provider") !== "google" ||
        url.searchParams.get("code_challenge_method")?.toLowerCase() !== "s256" ||
        !url.searchParams.get("code_challenge") ||
        callback.origin !== "https://pool.zdb.af" ||
        callback.pathname !== "/desktop-callback" ||
        !/^([a-f0-9]{64})$/.test(callback.searchParams.get("state") || "") ||
        callback.searchParams.get("port") !== "48123" ||
        [...callback.searchParams.keys()].some(
          (key) => !["state", "port", "sb_flow_id"].includes(key),
        )
      ) {
        throw Error("Invalid desktop sign-in request. Start sign-in from Pool Oasis Desktop.");
      }
      const allowed = new Set([
        "provider",
        "redirect_to",
        "code_challenge",
        "code_challenge_method",
        "skip_http_redirect",
        "scopes",
        "access_type",
        "prompt",
      ]);
      if ([...url.searchParams.keys()].some((key) => !allowed.has(key))) {
        throw Error("Unexpected authorization parameter. Start sign-in again.");
      }
      setAuthorization(url.href);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cannot start desktop sign-in.");
    }
  }, []);

  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Pool Oasis Desktop</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-6 text-sm text-muted-foreground">{message}</p>
          {authorization ? (
            <Button className="w-full" onClick={() => window.location.assign(authorization)}>
              Continue with Google
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
