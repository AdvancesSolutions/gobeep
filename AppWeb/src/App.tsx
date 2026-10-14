import { lazy, Suspense } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import TVClient from './pages/tv/TVClient';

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
  // Detect if running on LG webOS TV
  const isWebOS = typeof window !== 'undefined' && !!(window as any).PalmSystem;

  if (isWebOS) {
    return (
      <HashRouter>
        <Routes>
          <Route path="/*" element={<TVClient />} />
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

          {/* Dashboard Layout */}
          <Route path="/" element={<DashboardLayout />}>
            <Route index element={<Overview />} />

            {/* Emissora */}
            <Route path="broadcaster" element={<BroadcasterDashboard />} />
            <Route path="map" element={<BroadcasterDashboard />} />
            <Route path="broadcaster/schedule" element={<ProgramSchedule />} />
            <Route path="broadcaster/revenue" element={<Revenue />} />

            {/* Anunciante */}
            <Route path="advertiser" element={<CampaignPlanner />} />
            <Route path="advertiser/rewards" element={<RewardManager />} />
            <Route path="advertiser/reports" element={<PerformanceReport />} />
            <Route path="advertiser/inventory" element={<MediaInventory />} />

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
