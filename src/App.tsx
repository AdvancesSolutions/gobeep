import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Home from "./pages/Home";
import Onboarding from "./pages/Onboarding";
import UserProfile from "./pages/UserProfile";
import RecognitionDetail from "./pages/RecognitionDetail";
import StationProfile from "./pages/StationProfile";
import RealTimeRecognition from "./pages/RealTimeRecognition";
import TvRecognition from "./pages/TvRecognition";
import RecognitionHistory from "./pages/RecognitionHistory";
import Wallet from "./pages/Wallet";
import Bets from "./pages/Bets";
import PlayerPage from "./pages/PlayerPage";
import DirectorDashboard from "./pages/director/DirectorDashboard";
import PresenterDashboard from "./pages/presenter/PresenterDashboard";
import AdvertiserDashboard from "./pages/advertiser/AdvertiserDashboard";
import PoliticianDashboard from "./pages/politician/PoliticianDashboard";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import LandingPage from "./pages/LandingPage";
import BottomNav from "./components/BottomNav";
import { PointsProvider } from "./contexts/PointsContext";
import { NotificationsProvider } from "./contexts/NotificationsContext";
import { Megaphone, ArrowLeft, ExternalLink } from "lucide-react";

const pageVariants = {
  initial: (direction: number) => ({
    x: direction > 0 ? "100%" : "-100%",
    opacity: 0,
  }),
  animate: {
    x: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 300, damping: 30 },
  },
  exit: (direction: number) => ({
    x: direction > 0 ? "-100%" : "100%",
    opacity: 0,
    transition: { type: "spring", stiffness: 300, damping: 30 },
  }),
};

type Page = "home" | "detail" | "stationprofile" | "recognition" | "tv-recognition" | "history" | "wallet" | "bets" | "profile" | "player";
const pageOrder: Page[] = ["home", "detail", "stationprofile", "recognition", "tv-recognition", "history", "wallet", "bets", "profile", "player"];

const pageToNav: Record<Page, string> = {
  home: "home",
  detail: "bookings",
  stationprofile: "home",
  recognition: "home",
  "tv-recognition": "home",
  history: "history",
  wallet: "wallet",
  bets: "bets",
  profile: "profile",
  player: "home",
};

const App = () => {
  const [viewMode, setViewMode] = useState<"landing" | "app">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("app") === "true" || window.location.hash === "#app") {
        return "app";
      }
    }
    return "landing";
  });

  const [currentPage, setCurrentPage] = useState<Page>("home");
  const [direction, setDirection] = useState(1);
  const [selectedStationId, setSelectedStationId] = useState<string>("cidade-fm");
  const [selectedSessionId, setSelectedSessionId] = useState<number>(1);
  const [selectedProgramTitle, setSelectedProgramTitle] = useState<string>("");
  const [showDirector, setShowDirector] = useState(false);
  const [showPresenter, setShowPresenter] = useState(false);
  const [showAdvertiser, setShowAdvertiser] = useState(false);
  const [showPolitician, setShowPolitician] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return !localStorage.getItem("beep_onboarded");
  });

  const navigateTo = (page: Page, opts?: { stationId?: string; sessionId?: number; programTitle?: string }) => {
    if (opts?.stationId) setSelectedStationId(opts.stationId);
    if (opts?.sessionId) setSelectedSessionId(opts.sessionId);
    if (opts?.programTitle) setSelectedProgramTitle(opts.programTitle);
    const currentIdx = pageOrder.indexOf(currentPage);
    const nextIdx = pageOrder.indexOf(page);
    setDirection(nextIdx >= currentIdx ? 1 : -1);
    setCurrentPage(page);
  };

  const handleNavigate = (page: string, stationId?: string, sessionId?: number, programTitle?: string) => {
    navigateTo(page as Page, { stationId, sessionId, programTitle });
  };

  const renderPage = () => {
    switch (currentPage) {
      case "home":
        return <Home onNavigate={handleNavigate} />;
      case "detail":
        return <RecognitionDetail onNavigate={handleNavigate} stationId={selectedStationId} sessionId={selectedSessionId} />;
      case "stationprofile":
        return <StationProfile onNavigate={handleNavigate} stationId={selectedStationId} />;
      case "profile":
        return <UserProfile onNavigate={handleNavigate} onShowPolitician={() => setShowPolitician(true)} />;
      case "recognition":
        return <RealTimeRecognition onNavigate={handleNavigate} />;
      case "tv-recognition":
        return <TvRecognition onNavigate={handleNavigate} />;
      case "history":
        return <RecognitionHistory onNavigate={handleNavigate} />;
      case "wallet":
        return <Wallet onNavigate={handleNavigate} />;
      case "bets":
        return <Bets onNavigate={handleNavigate} />;
      case "player":
        return <PlayerPage onNavigate={handleNavigate} stationId={selectedStationId} programTitle={selectedProgramTitle} />;
    }
  };

  return (
    <NotificationsProvider>
    <PointsProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      {viewMode === "landing" ? (
        <LandingPage onOpenApp={() => setViewMode("app")} />
      ) : (
        <div className="min-h-screen bg-[#07090E] flex flex-col items-center justify-center p-0 sm:py-6 relative">
          {/* Top Return Bar */}
          <div className="w-full max-w-md mb-3 px-3 flex items-center justify-between z-50 text-xs">
            <button
              onClick={() => setViewMode("landing")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white font-semibold transition-all border border-white/10"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
              <span>Voltar ao Portal (gobeep.com.br)</span>
            </button>

            <div className="flex items-center gap-1.5">
              <a
                href="https://bank.gobeep.com.br"
                target="_blank"
                rel="noreferrer"
                className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors flex items-center gap-1 border border-amber-500/20"
                title="BeeBank"
              >
                <span>BeeBank</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
              {typeof window !== "undefined" && localStorage.getItem("gobeep_admin_auth") === "true" && (
                <a
                  href="https://admin.gobeep.com.br"
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-colors flex items-center gap-1 border border-amber-500/30 font-medium"
                  title="Painel Gerencial"
                >
                  <span>Gerencial</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>
          </div>

          <div className="mx-auto w-full max-w-md h-screen sm:h-[840px] bg-background shadow-2xl relative overflow-hidden sm:rounded-[36px] sm:border sm:border-white/10">
            {showDirector ? (
              <DirectorDashboard onBack={() => setShowDirector(false)} />
            ) : showPresenter ? (
              <PresenterDashboard onBack={() => setShowPresenter(false)} />
            ) : showAdvertiser ? (
              <AdvertiserDashboard onBack={() => setShowAdvertiser(false)} />
            ) : showPolitician ? (
              <PoliticianDashboard onBack={() => setShowPolitician(false)} />
            ) : showOnboarding ? (
              <Onboarding onComplete={() => {
                localStorage.setItem("beep_onboarded", "true");
                setShowOnboarding(false);
              }} />
            ) : (
              <>
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={currentPage}
                    custom={direction}
                    variants={pageVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="h-full overflow-hidden"
                  >
                    {renderPage()}
                  </motion.div>
                </AnimatePresence>
                <BottomNav active={pageToNav[currentPage]} onNavigate={(p) => navigateTo(p as Page)} />
                {/* Mode FABs - Top Left so they do not overlap top-right controls */}
                <div className="absolute top-3 left-3 z-50 flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2 py-1 rounded-full border border-white/10 shadow-lg">
                  <button
                    onClick={() => setShowDirector(true)}
                    className="w-7 h-7 rounded-full bg-card-dark flex items-center justify-center shadow active:scale-95 transition-transform"
                    title="Painel do Diretor"
                  >
                    <span className="text-xs">📺</span>
                  </button>
                  <button
                    onClick={() => setShowPresenter(true)}
                    className="w-7 h-7 rounded-full bg-card-dark flex items-center justify-center shadow active:scale-95 transition-transform"
                    title="Painel do Apresentador"
                  >
                    <span className="text-xs">🎤</span>
                  </button>
                  <button
                    onClick={() => setShowAdvertiser(true)}
                    className="w-7 h-7 rounded-full bg-card-dark flex items-center justify-center shadow active:scale-95 transition-transform"
                    title="Painel do Anunciante"
                  >
                    <span className="text-xs">📣</span>
                  </button>
                  <button
                    onClick={() => setShowPolitician(true)}
                    className="w-7 h-7 rounded-full bg-card-dark flex items-center justify-center shadow active:scale-95 transition-transform ring-1 ring-primary/30"
                    title="Painel de Criação (Apostas/Pesquisas)"
                  >
                    <span className="text-xs">➕</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </TooltipProvider>
    </PointsProvider>
    </NotificationsProvider>
  );
};

export default App;
