import { lazy, Suspense } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import TVClient from './pages/tv/TVClient';
import Cadastro from './pages/Cadastro';
import Entrar from './pages/Entrar';
import { Recuperar } from './pages/NovaSenha';
import RequireSession from './components/RequireSession';
import RequireCorp from './components/RequireCorp';
const Portal = lazy(() => import("./pages/portal/Portal"));
import { Bemvindo, Pronto } from './pages/Onboarding';
import { Termos, Privacidade } from './pages/Legal';

// Lazy loading dos dashboards pesados (Recharts, Leaflet, tabelas)
// para que o bundle do TV Client carregue instantaneamente na Smart TV
const DashboardLayout = lazy(() => import("./layouts/DashboardLayout"));
const Overview = lazy(() => import("./pages/Overview"));
const BroadcasterDashboard = lazy(() => import("./pages/broadcaster/BroadcasterDashboard"));
const ProgramSchedule = lazy(() => import("./pages/broadcaster/ProgramSchedule"));
const Revenue = lazy(() => import("./pages/broadcaster/Revenue"));
const CampaignPlanner = lazy(() => import("./pages/advertiser/CampaignPlanner"));
const RewardManager = lazy(() => import("./pages/advertiser/RewardManager"));
const PerformanceReport = lazy(() => import("./pages/advertiser/PerformanceReport"));
const MediaInventory = lazy(() => import("./pages/advertiser/MediaInventory"));
const PollManager = lazy(() => import("./pages/politician/PollManager"));
const PublicAgenda = lazy(() => import("./pages/politician/PublicAgenda"));
const SentimentAnalysis = lazy(() => import("./pages/politician/SentimentAnalysis"));
const Transparency = lazy(() => import("./pages/politician/Transparency"));

function App() {
  // Detecção de Smart TV — sem isso o app cai no dashboard SaaS:
  //  - LG webOS      expõe window.PalmSystem
  //  - Samsung Tizen expõe window.tizen
  //  - Android TV    expõe window.BeepTVPlatform (ver MainActivity.kt)
  const isTV =
    typeof window !== 'undefined' &&
    (!!(window as any).PalmSystem ||
      !!(window as any).tizen ||
      !!(window as any).BeepTVPlatform);

  if (isTV) {
    return (
      <HashRouter>
        <Routes>
          <Route path="/*" element={<TVClient />} />
        </Routes>
      </HashRouter>
    );
  }

  // Build publico (VITE_ACCOUNT_ONLY=1): so as telas de conta. Os dashboards nao sao publicados.
  if (import.meta.env.VITE_ACCOUNT_ONLY === "1") {
    return (
      <HashRouter>
        <Routes>
          <Route path="/bem-vindo" element={<Bemvindo />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/redefinir" element={<Navigate to="/recuperar" replace />} />
          <Route path="/termos" element={<Termos />} />
          <Route path="/privacidade" element={<Privacidade />} />
          <Route path="/pronto" element={<Pronto />} />
          <Route path="/painel" element={<RequireSession><Suspense fallback={null}><Portal /></Suspense></RequireSession>} />
          <Route path="*" element={<Navigate to="/bem-vindo" replace />} />
        </Routes>
      </HashRouter>
    );
  }

  return (
    <HashRouter>
      <Suspense fallback={<div className="min-h-screen bg-[#07090E] flex items-center justify-center text-white/50 text-sm font-sans">Carregando painel...</div>}>
        <Routes>
          {/* WebOS TV Client */}
          <Route path="/tv" element={<TVClient />} />

          {/* Cadastro publico de usuarios (fora do painel) */}
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/bem-vindo" element={<Bemvindo />} />
          <Route path="/pronto" element={<Pronto />} />
          <Route path="/painel" element={<RequireSession><Suspense fallback={null}><Portal /></Suspense></RequireSession>} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/redefinir" element={<Navigate to="/recuperar" replace />} />
          <Route path="/termos" element={<Termos />} />
          <Route path="/privacidade" element={<Privacidade />} />

          {/* Dashboard Layout */}
          <Route path="/" element={<RequireSession><DashboardLayout /></RequireSession>}>
            <Route index element={<Overview />} />

            {/* Emissora (conta de empresa, checada no servidor) */}
            <Route path="broadcaster" element={<RequireCorp area="emissora"><BroadcasterDashboard /></RequireCorp>} />
            <Route path="map" element={<RequireCorp area="emissora"><BroadcasterDashboard /></RequireCorp>} />
            <Route path="broadcaster/schedule" element={<RequireCorp area="emissora"><ProgramSchedule /></RequireCorp>} />
            <Route path="broadcaster/revenue" element={<RequireCorp area="emissora"><Revenue /></RequireCorp>} />

            {/* Anunciante (conta de empresa, checada no servidor) */}
            <Route path="advertiser" element={<RequireCorp area="anunciante"><CampaignPlanner /></RequireCorp>} />
            <Route path="advertiser/rewards" element={<RequireCorp area="anunciante"><RewardManager /></RequireCorp>} />
            <Route path="advertiser/reports" element={<RequireCorp area="anunciante"><PerformanceReport /></RequireCorp>} />
            <Route path="advertiser/inventory" element={<RequireCorp area="anunciante"><MediaInventory /></RequireCorp>} />

            {/* Político */}
            <Route path="politician/polls" element={<PollManager />} />
            <Route path="politician/agenda" element={<PublicAgenda />} />
            <Route path="politician/sentiment" element={<SentimentAnalysis />} />
            <Route path="politician/transparency" element={<Transparency />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  );
}

export default App;
