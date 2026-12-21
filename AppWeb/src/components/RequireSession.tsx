import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { hasSession } from "../lib/auth";
import { loginUrlFor } from "../lib/returnUrl";

// Protege uma rota que exige sessão. Sem token, manda para /entrar guardando o destino atual.
export default function RequireSession({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!hasSession()) {
    return <Navigate to={loginUrlFor(location.pathname + location.search)} replace />;
  }
  return <>{children}</>;
}
