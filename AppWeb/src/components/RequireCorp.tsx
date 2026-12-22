import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getToken, hasSession } from "../lib/auth";
import { loginUrlFor } from "../lib/returnUrl";
import { getBackendUrl } from "../services/backendUrl";

// Painéis de empresa (emissora e anunciante). Quem decide é o servidor (/api/account/me),
// não o localStorage: conta sem CNPJ validado volta para o cadastro de empresa.
type Estado = "verificando" | "corp" | "pessoa" | "sem-sessao" | "erro" | "outro-painel";
type Area = "emissora" | "anunciante";

// Emissora = painel de rádio ou TV. Anunciante = painel de anunciante. Cada área tem o seu próprio painel no servidor.
const PAINEL_DA_AREA: Record<Area, string[]> = { emissora: ["radio", "tv"], anunciante: ["anunciante"] };
const ROTA_DA_AREA: Record<Area, string> = { emissora: "/broadcaster", anunciante: "/advertiser" };

export default function RequireCorp({ area, children }: { area: Area; children: ReactNode }) {
  const location = useLocation();
  const aqui = location.pathname + location.search;
  const [estado, setEstado] = useState<Estado>("verificando");
  const [painel, setPainel] = useState<string | null>(null);

  useEffect(() => {
    if (!hasSession()) { setEstado("sem-sessao"); return; }
    let cancelado = false;
    setEstado("verificando");
    fetch(`${getBackendUrl()}/api/account/me`, { headers: { Authorization: `Bearer ${getToken() || ""}` } })
      .then(async (r) => {
        if (cancelado) return;
        if (r.status === 401) { setEstado("sem-sessao"); return; }
        if (!r.ok) { setEstado("erro"); return; }
        const d = await r.json().catch(() => ({}));
        const p: string | undefined = d?.user?.corp?.panel;
        if (!d?.user?.corp) { setEstado("pessoa"); return; }
        setPainel(p || null);
        setEstado(p && PAINEL_DA_AREA[area].includes(p) ? "corp" : "outro-painel");
      })
      .catch(() => { if (!cancelado) setEstado("erro"); });
    return () => { cancelado = true; };
  }, [location.pathname, location.search, area]);

  if (estado === "sem-sessao") return <Navigate to={loginUrlFor(aqui)} replace />;
  if (estado === "pessoa") return <Navigate to="/entrar?mode=corp" replace />;
  if (estado === "outro-painel") {
    if (!painel) return <Navigate to="/entrar?mode=corp" replace />;
    const minha = painel === "anunciante" ? ROTA_DA_AREA.anunciante : ROTA_DA_AREA.emissora;
    return <Navigate to={minha} replace />;
  }
  if (estado === "erro") {
    return (
      <div className="min-h-screen bg-[#07090E] flex items-center justify-center px-6 text-center text-sm text-white/60 font-sans">
        Não foi possível confirmar sua conta de empresa agora. Tente de novo em instantes.
      </div>
    );
  }
  if (estado === "verificando") {
    return <div className="min-h-screen bg-[#07090E] flex items-center justify-center text-white/50 text-sm font-sans">Verificando conta...</div>;
  }
  return <>{children}</>;
}
