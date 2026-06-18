import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Compass, RefreshCw, WifiOff, ArrowLeft, Home, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ErrorVariant = "404" | "500" | "offline" | "chunk" | "generic";

interface ErrorScreenProps {
  variant?: ErrorVariant;
  title?: string;
  description?: string;
  error?: Error | null;
  onRetry?: () => void;
  /** Auto-retry in N seconds when onRetry is provided. */
  autoRetrySeconds?: number;
  /** Hide chrome (used inline). */
  inline?: boolean;
}

const VARIANT_ICON: Record<ErrorVariant, typeof AlertTriangle> = {
  "404": Compass,
  "500": AlertTriangle,
  offline: WifiOff,
  chunk: RefreshCw,
  generic: AlertTriangle,
};

const VARIANT_KEY: Record<ErrorVariant, string> = {
  "404": "errors.notFound",
  "500": "errors.serverError",
  offline: "errors.offline",
  chunk: "errors.chunk",
  generic: "errors.generic",
};

export function ErrorScreen({
  variant = "generic",
  title,
  description,
  error,
  onRetry,
  autoRetrySeconds,
  inline,
}: ErrorScreenProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const Icon = VARIANT_ICON[variant];
  const key = VARIANT_KEY[variant];

  const [remaining, setRemaining] = useState<number | null>(
    autoRetrySeconds && onRetry ? autoRetrySeconds : null,
  );

  useEffect(() => {
    if (remaining === null || !onRetry) return;
    if (remaining <= 0) {
      onRetry();
      return;
    }
    const id = window.setTimeout(() => setRemaining((s) => (s === null ? null : s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [remaining, onRetry]);

  const resolvedTitle = title ?? t(`${key}.title`);
  const resolvedDescription = description ?? t(`${key}.description`);

  const container = inline
    ? "flex w-full flex-col items-center justify-center gap-4 py-12 px-4 text-center"
    : "flex min-h-screen flex-col items-center justify-center gap-5 px-6 py-12 text-center bg-background";

  return (
    <div className={container} role="alert" aria-live="assertive">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-8 w-8" aria-hidden />
      </div>
      <div className="space-y-2 max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{resolvedTitle}</h1>
        <p className="text-sm text-muted-foreground">{resolvedDescription}</p>
      </div>

      {remaining !== null && remaining > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("errors.retryingIn", { seconds: remaining })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button onClick={() => { setRemaining(null); onRetry(); }} size="sm">
            <RefreshCw className="h-4 w-4 me-2" aria-hidden />
            {remaining !== null ? t("errors.retryNow") : t("errors.tryAgain")}
          </Button>
        )}
        {!inline && (
          <>
            <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 me-2" aria-hidden />
              {t("errors.goBack")}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/">
                <Home className="h-4 w-4 me-2" aria-hidden />
                {t("errors.goHome")}
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/docs">
                <BookOpen className="h-4 w-4 me-2" aria-hidden />
                {t("docs.openHelp", "Help center")}
              </Link>
            </Button>
          </>
        )}
      </div>

      {import.meta.env.DEV && error?.message && (
        <details className="mt-4 max-w-xl text-start text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">{t("errors.technicalDetails")}</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-md bg-muted p-3">
            {error.message}
            {error.stack ? `\n\n${error.stack}` : ""}
          </pre>
        </details>
      )}
    </div>
  );
}
