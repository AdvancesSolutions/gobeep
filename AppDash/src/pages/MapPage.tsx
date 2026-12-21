import { useCallback, useEffect, useState } from "react";
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from "react-simple-maps";
import { Navigate, useNavigate } from "react-router-dom";
import { LogOut, Users, Wifi, WifiOff } from "lucide-react";
import { ApiError, clearToken, fetchAudience, readToken, type Audience, type City } from "../lib/adminApi";

// Contorno do Brasil (Natural Earth, domínio público), servido pelo próprio site.
const GEO_URL = "/brasil.json";
const REFRESH_MS = 15000;
const place = (c: City) => [c.city, c.region].filter(Boolean).join(" - ");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function MapPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Audience | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const logged = !!readToken();

  const leave = useCallback((notice = "") => {
    clearToken();
    navigate("/", { replace: true, state: { notice } });
  }, [navigate]);

  useEffect(() => {
    if (!logged) return;
    let alive = true;
    const load = async () => {
      try {
        const d = await fetchAudience();
        if (alive) { setData(d); setError(""); }
      } catch (e) {
        if (!alive) return;
        if (e instanceof ApiError && e.expired) leave(e.message);
        else setError(e instanceof Error ? e.message : "Falha ao buscar a audiência.");
      }
    };
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [logged, leave]);

  if (!logged) return <Navigate to="/" replace />;

  const cities = data?.cities ?? [];
  const onMap = cities.filter((c) => c.lat !== null && c.lon !== null);
  const picked = cities.find((c) => place(c) === selected);

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0f] text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-3">
          <img src="/favicon-beep.ico" alt="" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-black text-yellow-400">Mapa de audiência</h1>
            <p className="text-sm text-white/60">Aparelhos com o Beep aberto agora. Cidade aproximada.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm">
          {data && <span className="flex items-center gap-2 font-bold text-yellow-400"><Users size={16} /> {data.sample.watching} assistindo de {plural(data.sample.active, "aparelho", "aparelhos")}</span>}
          <span className={`flex items-center gap-1.5 ${error ? "text-red-300" : "text-emerald-400"}`}>
            {error ? <WifiOff size={16} /> : <Wifi size={16} />}{error ? "Sem atualização" : data ? "Atualizado" : "Conectando"}
          </span>
          <button onClick={() => leave()} className="flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 hover:bg-white/10"><LogOut size={14} /> Sair</button>
        </div>
      </header>

      {error && <div role="alert" className="border-b border-red-500/30 bg-red-500/10 px-6 py-3 text-sm text-red-300">{error}{data ? ` Os números abaixo são das ${new Date(data.at).toLocaleTimeString("pt-BR")}.` : ""} Tentamos de novo a cada 15 segundos.</div>}

      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full shrink-0 border-white/10 p-5 md:w-72 md:border-r">
          <h2 className="mb-3 text-sm font-bold text-white/70">Canais</h2>
          {data && data.channels.length === 0 && <p className="text-sm text-white/60">Ninguém assistindo agora.</p>}
          <ul className="flex flex-col gap-2">
            {data?.channels.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2 text-sm"><span>{c.name}</span><b>{c.viewers}</b></li>
            ))}
          </ul>
          <h2 className="mb-3 mt-6 text-sm font-bold text-white/70">Cidades</h2>
          {data && cities.length === 0 && <p className="text-sm text-white/60">Nenhum aparelho conectado agora.</p>}
          <ul className="flex flex-col gap-2">
            {cities.map((c) => (
              <li key={place(c)}>
                <button onClick={() => setSelected(place(c))} aria-pressed={selected === place(c)} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${selected === place(c) ? "bg-yellow-500/20" : "bg-white/5 hover:bg-white/10"}`}>
                  <span>{place(c)}</span><b>{c.devices}</b>
                </button>
              </li>
            ))}
          </ul>
          {picked && (
            <div className="mt-5 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm">
              <b>{place(picked)}</b>
              <p className="mt-1 text-white/75">{plural(picked.devices, "aparelho", "aparelhos")}, {picked.watching} assistindo</p>
              {picked.topChannel && <p className="mt-1 text-white/75">Mais visto: {picked.topChannel}</p>}
            </div>
          )}
        </aside>

        <main className="relative min-h-[420px] flex-1">
          <ComposableMap projection="geoMercator" projectionConfig={{ center: [-53, -15], scale: 780 }} style={{ width: "100%", height: "100%", maxHeight: "calc(100vh - 80px)" }}>
            <ZoomableGroup center={[-53, -15]}>
              <Geographies geography={GEO_URL}>
                {({ geographies }: { geographies: { rsmKey: string }[] }) => geographies.map((geo) => (
                  <Geography key={geo.rsmKey} geography={geo} fill="#1c1c33" stroke="#ffcc0066" strokeWidth={0.6} style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }} />
                ))}
              </Geographies>
              {onMap.map((c) => {
                const r = Math.min(22, 5 + Math.sqrt(c.devices) * 2);
                return (
                  <Marker key={place(c)} coordinates={[c.lon as number, c.lat as number]} onClick={() => setSelected(place(c))}>
                    <title>{`${place(c)}: ${plural(c.devices, "aparelho", "aparelhos")}`}</title>
                    <circle r={r + 5} fill="#ffcc0030" style={{ cursor: "pointer" }} />
                    <circle r={r} fill="#ffcc00" style={{ cursor: "pointer" }} />
                  </Marker>
                );
              })}
            </ZoomableGroup>
          </ComposableMap>
        </main>
      </div>
    </div>
  );
}
