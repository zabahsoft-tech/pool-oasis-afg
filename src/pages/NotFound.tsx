import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ErrorScreen } from "@/components/errors/ErrorScreen";

export default function NotFound() {
  const location = useLocation();
  useEffect(() => {
    console.warn("[404] No route matched:", location.pathname);
  }, [location.pathname]);
  return <ErrorScreen variant="404" />;
}
