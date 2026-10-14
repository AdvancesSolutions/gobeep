import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from "react-simple-maps";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Tv, Wifi, WifiOff } from "lucide-react";

const SERVER_URL = "http://192.168.15.38:3002";

interface Viewer {
  id: string;
  lat: number;
  lng: number;
  channelName: string;
  city?: string;
}

// Espectadores mock distribuídos pelo Brasil para demonstração
const MOCK_VIEWERS: Viewer[] = [
  { id: "1", lat: -23.55, lng: -46.63, channelName: "TV Globo", city: "São Paulo" },
  { id: "2", lat: -22.90, lng: -43.17, channelName: "Band", city: "Rio de Janeiro" },
  { id: "3", lat: -19.92, lng: -43.93, channelName: "SBT", city: "Belo Horizonte" },
  { id: "4", lat: -25.43, lng: -49.27, channelName: "Record", city: "Curitiba" },
  { id: "5", lat: -30.03, lng: -51.23, channelName: "TV Globo", city: "Porto Alegre" },
  { id: "6", lat: -3.72, lng: -38.54, channelName: "Band", city: "Fortaleza" },
  { id: "7", lat: -8.05, lng: -34.88, channelName: "SBT", city: "Recife" },
  { id: "8", lat: -12.97, lng: -38.51, channelName: "TV Globo", city: "Salvador" },
  { id: "9", lat: -1.45, lng: -48.50, channelName: "Record", city: "Belém" },
  { id: "10", lat: -3.10, lng: -60.02, channelName: "Band", city: "Manaus" },
  { id: "11", lat: -15.78, lng: -47.93, channelName: "TV Globo", city: "Brasília" },
  { id: "12", lat: -20.32, lng: -40.34, channelName: "SBT", city: "Vitória" },
];

const CHANNEL_COLORS: Record<string, string> = {
  "TV Globo": "#2563eb",
  "Band": "#dc2626",
  "SBT": "#d97706",
  "Record": "#7c3aed",
  "Cidade FM": "#16a34a",
};

const getColor = (channel: string) => CHANNEL_COLORS[channel] || "#ffcc00";

const geoUrl = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";

export default function MapPage() {
  const [viewers, setViewers] = useState<Viewer[]>(MOCK_VIEWERS);
  const [connected, setConnected] = useState(false);
  const [selectedViewer, setSelectedViewer] = useState<Viewer | null>(null);
  const [totalLive, setTotalLive] = useState(MOCK_VIEWERS.length);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ["websocket"] });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("viewers_update", (data: Viewer[]) => {
      setViewers([...MOCK_VIEWERS, ...data]);
      setTotalLive(MOCK_VIEWERS.length + data.length);
      setPulse(true);
      setTimeout(() => setPulse(false), 800);
    });

    // Simular pulsos periódicos de espectadores chegando e saindo
    const interval = setInterval(() => {
      setViewers(prev => {
        const shuffled = [...prev];
        // Pequena variação aleatória de posição para simular movimento
        return shuffled.map(v => ({
          ...v,
          lat: v.lat + (Math.random() - 0.5) * 0.02,
          lng: v.lng + (Math.random() - 0.5) * 0.02,
        }));
      });
      setPulse(true);
      setTimeout(() => setPulse(false), 800);
    }, 5000);

    return () => { socket.disconnect(); clearInterval(interval); };
  }, []);

  const channels = [...new Set(viewers.map(v => v.channelName))];

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#0a0a0f", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(90deg, #0f0f1a, #1a0f2e)", borderBottom: "1px solid rgba(255,204,0,0.15)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 28 }}>🐝</span>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#ffcc00" }}>BeepApp · Mapa ao Vivo</h1>
            <p style={{ margin: 0, fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Espectadores em tempo real pelo Brasil</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 14px", borderRadius: 999,
            backgroundColor: pulse ? "rgba(255,204,0,0.2)" : "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,204,0,0.2)",
            transition: "all 0.3s"
          }}>
            <Users size={14} color="#ffcc00" />
            <span style={{ fontSize: 14, fontWeight: 700, color: "#ffcc00" }}>{totalLive}</span>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>ao vivo</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: connected ? "#22c55e" : "#ef4444" }}>
            {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            {connected ? "Conectado" : "Offline"}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", height: "calc(100vh - 73px)" }}>
        {/* Sidebar */}
        <div style={{ width: 260, background: "rgba(255,255,255,0.02)", borderRight: "1px solid rgba(255,255,255,0.06)", padding: 16, overflowY: "auto", flexShrink: 0 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Canais</p>
          {channels.map(ch => {
            const count = viewers.filter(v => v.channelName === ch).length;
            const color = getColor(ch);
            return (
              <div key={ch} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,0.04)" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600 }}>{ch}</p>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)", borderRadius: 8, padding: "2px 8px" }}>{count}</span>
              </div>
            );
          })}

          {selectedViewer && (
            <div style={{ marginTop: 20, padding: 12, borderRadius: 12, background: "rgba(255,204,0,0.08)", border: "1px solid rgba(255,204,0,0.2)" }}>
              <p style={{ margin: "0 0 6px", fontSize: 11, color: "rgba(255,255,255,0.4)", fontWeight: 700, textTransform: "uppercase" }}>Espectador</p>
              <p style={{ margin: "0 0 4px", fontSize: 13, fontWeight: 700 }}>{selectedViewer.city || "Brasil"}</p>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Tv size={12} color="#ffcc00" />
                <span style={{ fontSize: 12, color: "#ffcc00" }}>{selectedViewer.channelName}</span>
              </div>
              <button onClick={() => setSelectedViewer(null)} style={{ marginTop: 8, fontSize: 11, background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer", padding: 0 }}>Fechar</button>
            </div>
          )}
        </div>

        {/* Map */}
        <div style={{ flex: 1, position: "relative" }}>
          <ComposableMap
            projection="geoMercator"
            projectionConfig={{ center: [-53, -15], scale: 850 }}
            style={{ width: "100%", height: "100%" }}
          >
            <ZoomableGroup>
              <Geographies geography={geoUrl}>
                {({ geographies }) =>
                  geographies
                    .filter((g: any) => g.properties.name === "Brazil")
                    .map((geo: any) => (
                      <Geography
                        key={geo.rsmKey}
                        geography={geo}
                        fill="#1a1a2e"
                        stroke="#ffcc0020"
                        strokeWidth={0.5}
                        style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
                      />
                    ))
                }
              </Geographies>

              {viewers.map(viewer => {
                const color = getColor(viewer.channelName);
                return (
                  <Marker key={viewer.id} coordinates={[viewer.lng, viewer.lat]} onClick={() => setSelectedViewer(viewer)}>
                    <g style={{ cursor: "pointer" }}>
                      <circle r={12} fill={`${color}20`} />
                      <circle r={6} fill={`${color}80`} />
                      <circle r={3} fill={color} />
                    </g>
                  </Marker>
                );
              })}
            </ZoomableGroup>
          </ComposableMap>

          {/* Live badge */}
          <div style={{
            position: "absolute", top: 16, right: 16,
            display: "flex", alignItems: "center", gap: 6,
            background: "rgba(0,0,0,0.6)", backdropFilter: "blur(12px)",
            padding: "8px 14px", borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.1)"
          }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: "#22c55e", animation: "pulse 2s infinite" }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#22c55e" }}>AO VIVO</span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}
