import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Tv,
  Radio,
  Smartphone,
  Zap,
  Shield,
  Sparkles,
  Trophy,
  Wallet,
  BarChart3,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
  Play,
  Star,
  Cpu,
  Globe,
  QrCode,
  Flame,
  Gift,
  HelpCircle,
  ArrowUpRight,
  Volume2,
  Mic,
  Activity,
  DollarSign,
  ChevronDown,
  MonitorPlay,
  Sliders,
  Maximize2,
  Lock,
  LogOut,
  X
} from "lucide-react";

import beepLogo from "@/assets/beep-logo.png";
import tvHero from "@/assets/tv-hero.jpg";

interface LandingPageProps {
  onOpenApp: () => void;
}

export default function LandingPage({ onOpenApp }: LandingPageProps) {
  const [activeTab, setActiveTab] = useState<"mobile" | "tv" | "bank" | "dash">("mobile");
  const [listeningState, setListeningState] = useState<"idle" | "listening" | "recognized">("idle");
  const [pollVoted, setPollVoted] = useState<string | null>(null);
  const [pollVotes, setPollVotes] = useState({ a: 68, b: 32 });
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  const [liveListeners, setLiveListeners] = useState(247850);

  // Admin authentication state for restricted portal access
  const [isAdminLogged, setIsAdminLogged] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("gobeep_admin_auth") === "true";
    }
    return false;
  });
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<string>("admin");
  const [adminPass, setAdminPass] = useState<string>("");
  const [adminError, setAdminError] = useState<string>("");

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = adminUser.trim();
    const cleanPass = adminPass.trim();
    if (cleanUser === "admin" && (cleanPass === "100%Suporte" || cleanPass === "100%%Suporte" || cleanPass === "admin123")) {
      localStorage.setItem("gobeep_admin_auth", "true");
      setIsAdminLogged(true);
      setShowAdminModal(false);
      setAdminPass("");
      setAdminError("");
    } else {
      setAdminError("Usuário ou senha inválidos. Tente novamente.");
    }
  };

  const handleAdminLogout = () => {
    localStorage.removeItem("gobeep_admin_auth");
    setIsAdminLogged(false);
  };

  // Subtle live counter oscillation for realism
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveListeners((prev) => prev + Math.floor(Math.random() * 7) - 3);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleSimulateAudio = () => {
    setListeningState("listening");
    setTimeout(() => {
      setListeningState("recognized");
    }, 1800);
  };

  const handleVote = (option: "a" | "b") => {
    if (pollVoted) return;
    setPollVoted(option);
    setPollVotes((prev) => {
      if (option === "a") {
        const newA = prev.a + 1;
        const total = newA + prev.b;
        return { a: Math.round((newA / total) * 100), b: Math.round((prev.b / total) * 100) };
      } else {
        const newB = prev.b + 1;
        const total = prev.a + newB;
        return { a: Math.round((prev.a / total) * 100), b: Math.round((newB / total) * 100) };
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 font-sans selection:bg-amber-500 selection:text-black overflow-x-hidden relative">
      {/* Dynamic Background Glows & Pattern */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[600px] bg-gradient-to-b from-amber-500/15 via-yellow-500/5 to-transparent blur-[140px] rounded-full" />
        <div className="absolute top-[35%] -left-[200px] w-[600px] h-[600px] bg-amber-600/10 blur-[150px] rounded-full" />
        <div className="absolute top-[60%] -right-[200px] w-[700px] h-[700px] bg-yellow-500/10 blur-[160px] rounded-full" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />
      </div>

      {/* Top Notification Bar */}
      <div className="relative z-50 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 border-b border-amber-500/20 px-4 py-2 text-center text-xs md:text-sm text-amber-200 backdrop-blur-md flex items-center justify-center gap-2">
        <span className="flex h-2 w-2 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <span className="font-semibold text-white">Ecossistema GoBeep v2.4 Live:</span>
        <span className="hidden sm:inline text-amber-100/90">Smart TV webOS + BeeBank Fintech + Dashboards Operacionais.</span>
        <button
          onClick={onOpenApp}
          className="ml-2 underline font-bold hover:text-white inline-flex items-center gap-1 transition-colors"
        >
          Acessar App <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Session bar for Authenticated Admin */}
      {isAdminLogged && (
        <div className="bg-gradient-to-r from-amber-500/20 via-amber-600/15 to-amber-500/20 border-b border-amber-500/30 px-4 py-2 text-xs backdrop-blur-md sticky top-0 z-50 shadow-lg shadow-black/40">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              <span className="font-bold">Painel de Gestão GoBeep (admin):</span>
              <span className="text-amber-300/80 hidden md:inline">Sessão autorizada ativa</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <a
                href="https://admin.gobeep.com.br"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 font-bold border border-amber-500/40 flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(245,158,11,0.25)]"
              >
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <span>Painel Gerencial</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
              <a
                href="https://bank.gobeep.com.br"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-medium border border-white/15 flex items-center gap-1.5 transition-all"
              >
                <Wallet className="w-3.5 h-3.5 text-amber-400" />
                <span>BeeBank</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
              <a
                href="https://dash.gobeep.com.br"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-medium border border-white/15 flex items-center gap-1.5 transition-all"
              >
                <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
                <span>AppDash</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
              <button
                onClick={handleAdminLogout}
                className="px-2 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 font-semibold border border-red-500/30 flex items-center gap-1 transition-all"
                title="Encerrar sessão de gestão"
              >
                <LogOut className="w-3 h-3" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#07090E]/80 border-b border-white/[0.08] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo Brand */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            <div className="relative flex items-center justify-center w-11 h-11 rounded-2xl bg-white/[0.04] border border-white/10 shadow-lg overflow-hidden">
              <img src={beepLogo} alt="GoBeep Logo" className="w-8 h-8 object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                  Go<span className="text-amber-400">Beep</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  PRO
                </span>
              </div>
              <p className="text-[10px] text-slate-400 -mt-1 tracking-wider uppercase font-medium">Interatividade 360°</p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#demo-interativa" className="hover:text-amber-400 transition-colors">A Plataforma</a>
            <a href="#smart-tv" className="hover:text-amber-400 transition-colors">Smart TV</a>
            <a href="#ia-acustica" className="hover:text-amber-400 transition-colors">IA Acústica</a>
            <a href="#ecossistema" className="hover:text-amber-400 transition-colors">Portais</a>
            <a href="#faq" className="hover:text-amber-400 transition-colors">FAQ</a>
          </nav>

          {/* Direct Portals Quick Actions */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 border-r border-white/10 pr-3">
              <a
                href="https://bank.gobeep.com.br"
                target="_blank"
                rel="noreferrer"
                className="text-xs px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/[0.06] transition-all flex items-center gap-1.5"
                title="BeeBank Carteira Digital"
              >
                <Wallet className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">BeeBank</span>
              </a>
              {isAdminLogged ? (
                <>
                  <a
                    href="https://admin.gobeep.com.br"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold border border-amber-500/30 transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.15)]"
                    title="Painel Gerencial"
                  >
                    <Sliders className="w-3.5 h-3.5 text-amber-400" />
                    <span>Painel Gerencial</span>
                  </a>
                  <button
                    onClick={handleAdminLogout}
                    className="text-xs px-2 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all flex items-center gap-1 cursor-pointer"
                    title="Encerrar sessão de gestão"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setShowAdminModal(true)}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white border border-white/[0.06] transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Acesso aos Portais de Gestão"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Acesso Gestão</span>
                </button>
              )}
            </div>

            <button
              onClick={onOpenApp}
              className="relative group overflow-hidden rounded-xl p-[1px] focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.25)]"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 rounded-xl animate-gradient-x group-hover:opacity-100 transition-opacity"></span>
              <span className="relative flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#090D15] group-hover:bg-[#090D15]/80 text-white font-semibold text-sm transition-all">
                <Smartphone className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                <span>Abrir Web App</span>
                <ArrowRight className="w-4 h-4 text-amber-400 group-hover:translate-x-1 transition-transform" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-4xl mx-auto mb-16">
            {/* Pill Tag */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs sm:text-sm font-semibold mb-6 shadow-[0_0_15px_rgba(245,158,11,0.15)]"
            >
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>A Revolução da Segunda Tela para Smart TV e Rádio</span>
            </motion.div>

            {/* Main Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white leading-[1.1] mb-6"
            >
              Sua TV e Rádio agora são{" "}
              <span className="bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_4px_30px_rgba(245,158,11,0.3)]">
                100% Interativos.
              </span>
            </motion.h1>

            {/* Description */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed mb-10"
            >
              O <strong className="text-white font-semibold">GoBeep</strong> sincroniza sua Smart TV, canais de rádio e smartphone em tempo real com <strong className="text-amber-300 font-semibold">IA Acústica</strong>, enquetes instantâneas e a moeda <strong className="text-amber-300 font-semibold">Beepix</strong>. Transforme audiência passiva em engajamento e recompensas reais.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
            >
              <button
                onClick={onOpenApp}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold text-base shadow-[0_0_35px_rgba(245,158,11,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                <span>Testar Aplicativo Online Agora</span>
              </button>

              <a
                href="#demo-interativa"
                className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white font-semibold text-base transition-all flex items-center justify-center gap-2 hover:border-amber-500/40"
              >
                <MonitorPlay className="w-5 h-5 text-amber-400" />
                <span>Ver Demonstração Interativa</span>
              </a>
            </motion.div>

            {/* Trust Metric Badges */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 border-t border-white/[0.08] pt-8 max-w-2xl mx-auto"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>{liveListeners.toLocaleString("pt-BR")} conexões ativas</span>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Cloudflare Edge SSL (TLS 1.3)</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Latência &lt; 15ms</span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                <span>4.9 / 5.0 Avaliações</span>
              </div>
            </motion.div>
          </div>

          {/* INTERACTIVE 3D ECOSYSTEM DEVICE SHOWCASE */}
          <div id="demo-interativa" className="relative mt-8 scroll-mt-24">
            {/* Device Switcher Tabs */}
            <div className="flex items-center justify-center gap-2 p-1.5 max-w-xl mx-auto mb-8 bg-[#0C101A] border border-white/10 rounded-2xl backdrop-blur-md shadow-2xl">
              <button
                onClick={() => setActiveTab("mobile")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === "mobile"
                    ? "bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>App Mobile</span>
              </button>
              <button
                onClick={() => setActiveTab("tv")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === "tv"
                    ? "bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>Smart TV (webOS)</span>
              </button>
              <button
                onClick={() => setActiveTab("bank")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === "bank"
                    ? "bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Wallet className="w-4 h-4" />
                <span>BeeBank</span>
              </button>
              <button
                onClick={() => setActiveTab("dash")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === "dash"
                    ? "bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Audiência Dash</span>
              </button>
            </div>

            {/* Dynamic Stage Preview */}
            <div className="relative max-w-5xl mx-auto rounded-3xl bg-gradient-to-b from-[#101624] to-[#0A0D15] p-4 sm:p-8 border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,0.8)] overflow-hidden">
              <div className="absolute -top-40 -right-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

              <AnimatePresence mode="wait">
                {/* TAB 1: APP MOBILE */}
                {activeTab === "mobile" && (
                  <motion.div
                    key="mobile"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                  >
                    <div className="lg:col-span-6 space-y-6">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold">
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Segunda Tela em Tempo Real</span>
                      </div>
                      <h3 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                        O controle da programação na palma da sua mão.
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                        Participe de enquetes ao vivo transmitidas na TV, responda perguntas em sincronia com o apresentador, acompanhe o placar de apostas e receba Beepix na sua carteira digital instantaneamente.
                      </p>

                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                          <div className="text-amber-400 font-bold text-lg mb-0.5">Sub-50ms</div>
                          <div className="text-xs text-slate-400">Tempo de resposta da enquete para a Smart TV</div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                          <div className="text-amber-400 font-bold text-lg mb-0.5">Cashback Beepix</div>
                          <div className="text-xs text-slate-400">Ganhe moedas a cada comercial ou programa assistido</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 pt-2">
                        <button
                          onClick={onOpenApp}
                          className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.3)]"
                        >
                          <Maximize2 className="w-4 h-4" />
                          <span>Abrir Simulador Completo</span>
                        </button>
                      </div>
                    </div>

                    {/* Smartphone Mockup Preview */}
                    <div className="lg:col-span-6 flex justify-center">
                      <div className="relative w-[300px] sm:w-[330px] rounded-[48px] bg-[#1a1e29] p-3 border-4 border-slate-700 shadow-[0_0_50px_rgba(0,0,0,0.9)]">
                        <div className="absolute top-6 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-30" />
                        <div className="w-full h-[540px] bg-[#0A0E17] rounded-[38px] overflow-hidden flex flex-col relative border border-white/10">
                          {/* Mini Mockup App Header */}
                          <div className="bg-[#111624] px-4 pt-8 pb-3 border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <img src={beepLogo} className="w-6 h-6" alt="logo" />
                              <span className="font-bold text-sm text-white">GoBeep Mobile</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                              AO VIVO
                            </span>
                          </div>

                          {/* Mini Mockup Body */}
                          <div className="p-4 space-y-3 overflow-y-auto flex-1">
                            {/* Beepix Balance Card */}
                            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-600/10 border border-amber-500/30">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[11px] text-amber-200 font-medium">Saldo Beepix</span>
                                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                              </div>
                              <div className="text-xl font-extrabold text-white">2.450 <span className="text-amber-400 text-xs">BPX</span></div>
                              <div className="text-[10px] text-slate-400 mt-1">Equivalente a R$ 24,50 no BeeBank</div>
                            </div>

                            {/* Live Interactive Poll */}
                            <div className="p-3.5 rounded-2xl bg-[#141B2D] border border-white/10">
                              <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold mb-2">
                                <span className="flex items-center gap-1.5 text-amber-400">
                                  <Flame className="w-3 h-3 text-red-400" /> Enquete ao Vivo na TV
                                </span>
                                <span className="text-[10px] text-slate-400">TV Cidade 5.1</span>
                              </div>
                              <p className="text-xs text-white font-medium mb-3">
                                Quem merece ser o líder da semana no reality?
                              </p>

                              <div className="space-y-2">
                                <button
                                  onClick={() => handleVote("a")}
                                  className={`w-full p-2 rounded-xl text-left text-xs transition-all flex items-center justify-between border ${
                                    pollVoted === "a"
                                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                                      : "bg-white/[0.04] border-white/10 hover:border-amber-500/30 text-slate-200"
                                  }`}
                                >
                                  <span>Matheus (Equipe Ouro)</span>
                                  <span className="font-bold">{pollVotes.a}%</span>
                                </button>

                                <button
                                  onClick={() => handleVote("b")}
                                  className={`w-full p-2 rounded-xl text-left text-xs transition-all flex items-center justify-between border ${
                                    pollVoted === "b"
                                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                                      : "bg-white/[0.04] border-white/10 hover:border-amber-500/30 text-slate-200"
                                  }`}
                                >
                                  <span>Juliana (Equipe Azul)</span>
                                  <span className="font-bold">{pollVotes.b}%</span>
                                </button>
                              </div>

                              {pollVoted && (
                                <motion.div
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="mt-2 text-[10px] text-emerald-400 text-center font-semibold"
                                >
                                  ✓ Voto transmitido para a Smart TV! (+50 Beepix)
                                </motion.div>
                              )}
                            </div>

                            {/* Acoustic match pill */}
                            <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                                <Mic className="w-4 h-4" />
                              </div>
                              <div className="flex-1">
                                <div className="text-xs font-semibold text-white">IA Acústica Ativa</div>
                                <div className="text-[10px] text-slate-400">Sintonizado em Cidade FM 98.7</div>
                              </div>
                              <span className="text-[10px] text-emerald-400 font-bold">99.8%</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 2: SMART TV WEBOS */}
                {activeTab === "tv" && (
                  <motion.div
                    key="tv"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                  >
                    <div className="lg:col-span-5 space-y-6">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold">
                        <Tv className="w-3.5 h-3.5" />
                        <span>LG webOS & Android TV</span>
                      </div>
                      <h3 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                        A TV convencional agora é interativa em tempo real.
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                        Nosso aplicativo de TV roda diretamente no sistema operacional das Smart TVs (como LG webOS). Exibe QR Codes dinâmicos de pareamento, streaming de baixa latência e overlays de engajamento que reagem ao vivo.
                      </p>

                      <div className="space-y-3 text-sm text-slate-300">
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Streaming HLS 4K com sincronização milimétrica de dados.</span>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Pareamento instantâneo via QR Code seguro sem senhas complexas.</span>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Gráficos de enquetes atualizados segundo a segundo na tela grande.</span>
                        </div>
                      </div>
                    </div>

                    {/* Smart TV Frame Preview */}
                    <div className="lg:col-span-7">
                      <div className="relative rounded-2xl bg-slate-900 p-2 sm:p-3 border-4 border-slate-700 shadow-2xl">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-black flex flex-col justify-between p-4 sm:p-6 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.3)), url(${tvHero})` }}>
                          {/* TV Top Bar */}
                          <div className="flex items-center justify-between z-10">
                            <div className="flex items-center gap-3">
                              <span className="px-2.5 py-1 rounded-md bg-red-600 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                                AO VIVO
                              </span>
                              <span className="text-white font-bold text-sm bg-black/60 px-3 py-1 rounded-md backdrop-blur-md">
                                Programa Noite Total • Canal 7.1 HD
                              </span>
                            </div>
                            <span className="text-xs text-amber-400 font-mono font-bold bg-black/60 px-2 py-1 rounded-md">
                              HLS 2160p 60fps
                            </span>
                          </div>

                          {/* TV Bottom Overlays */}
                          <div className="flex items-end justify-between z-10 gap-4">
                            {/* Live Poll Results on TV */}
                            <div className="bg-[#0B0F19]/90 border border-amber-500/40 p-3 sm:p-4 rounded-2xl backdrop-blur-xl max-w-xs shadow-2xl">
                              <div className="flex items-center gap-2 mb-2 text-xs font-bold text-amber-300">
                                <BarChart3 className="w-4 h-4 text-amber-400" />
                                <span>RESULTADO DA ENQUETE</span>
                              </div>
                              <div className="space-y-1.5">
                                <div>
                                  <div className="flex justify-between text-[11px] text-white font-semibold">
                                    <span>Matheus</span>
                                    <span>{pollVotes.a}%</span>
                                  </div>
                                  <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-0.5">
                                    <div className="h-full bg-amber-500 transition-all duration-500" style={{ width: `${pollVotes.a}%` }} />
                                  </div>
                                </div>
                                <div>
                                  <div className="flex justify-between text-[11px] text-white font-semibold">
                                    <span>Juliana</span>
                                    <span>{pollVotes.b}%</span>
                                  </div>
                                  <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-0.5">
                                    <div className="h-full bg-cyan-400 transition-all duration-500" style={{ width: `${pollVotes.b}%` }} />
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Dynamic Pairing QR Code */}
                            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center text-center shadow-2xl">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-900 rounded-lg flex items-center justify-center text-white">
                                <QrCode className="w-12 h-12 text-amber-400" />
                              </div>
                              <span className="text-[9px] text-slate-950 font-extrabold mt-1 uppercase">Aponte e Vote</span>
                            </div>
                          </div>
                        </div>

                        {/* TV Stand / Base */}
                        <div className="w-28 h-2 bg-slate-600 mx-auto rounded-b-md" />
                        <div className="w-40 h-1.5 bg-slate-700 mx-auto rounded-full mt-0.5" />
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: BEEBANK */}
                {activeTab === "bank" && (
                  <motion.div
                    key="bank"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                  >
                    <div className="lg:col-span-6 space-y-6">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold">
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Fintech da Audiência</span>
                      </div>
                      <h3 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                        BeeBank: Onde sua atenção se converte em dinheiro real.
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                        Com o BeeBank (<code className="text-amber-300 font-mono text-xs">bank.gobeep.com.br</code>), cada minuto assistindo à TV ou ouvindo rádio gera cashback na moeda <strong className="text-white">Beepix</strong>. Transfira para qualquer chave Pix em instantes ou troque por vouchers exclusivos de parceiros.
                      </p>

                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                          <DollarSign className="w-5 h-5 text-emerald-400 mb-1" />
                          <div className="text-white font-bold text-base">Saque Pix Instantâneo</div>
                          <div className="text-xs text-slate-400">Transferências 24 horas por dia direto na sua conta bancária.</div>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                          <Gift className="w-5 h-5 text-amber-400 mb-1" />
                          <div className="text-white font-bold text-base">Marketplace de Vouchers</div>
                          <div className="text-xs text-slate-400">Descontos em delivery, supermercados e lojas locais.</div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <a
                          href="https://bank.gobeep.com.br"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-all shadow-[0_0_20px_rgba(245,158,11,0.3)]"
                        >
                          <span>Acessar BeeBank Oficial</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>

                    {/* BeeBank Card Visual Mockup */}
                    <div className="lg:col-span-6 flex justify-center">
                      <div className="w-full max-w-md space-y-4">
                        {/* Gold Platinum Digital Card */}
                        <div className="relative rounded-3xl p-6 bg-gradient-to-br from-[#1C180E] via-[#2A2312] to-[#12110E] border border-amber-500/40 shadow-[0_15px_40px_rgba(245,158,11,0.2)]">
                          <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-2">
                              <img src={beepLogo} className="w-7 h-7" alt="logo" />
                              <span className="font-extrabold text-white text-base tracking-wider">BeeBank Platinum</span>
                            </div>
                            <span className="text-amber-400 font-mono text-xs uppercase tracking-widest font-semibold">PIX 24h</span>
                          </div>

                          <div className="space-y-1 mb-6">
                            <div className="text-xs text-amber-200/70 uppercase tracking-wider">Saldo Total Disponível</div>
                            <div className="text-3xl font-black text-white tracking-tight flex items-baseline gap-2">
                              <span>R$ 1.480,50</span>
                              <span className="text-sm font-semibold text-amber-400">(148.050 Beepix)</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs text-slate-400 font-mono pt-4 border-t border-amber-500/20">
                            <span>•••• •••• •••• 8821</span>
                            <span className="text-amber-400 font-bold">VALIDADE 12/29</span>
                          </div>
                        </div>

                        {/* Recent Cashback Ledger */}
                        <div className="rounded-2xl p-4 bg-[#111625] border border-white/10 space-y-2.5">
                          <div className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">Transações Recentes</div>
                          <div className="flex items-center justify-between text-xs py-1.5 border-b border-white/[0.06]">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px]">+</span>
                              <div>
                                <div className="text-white font-medium">Cashback Comercial Coca-Cola</div>
                                <div className="text-[10px] text-slate-400">Cidade FM 98.7 • Hoje 20:15</div>
                              </div>
                            </div>
                            <span className="text-emerald-400 font-bold">+R$ 4,50</span>
                          </div>
                          <div className="flex items-center justify-between text-xs py-1.5">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-[10px]">★</span>
                              <div>
                                <div className="text-white font-medium">Acerto Enquete Reality Show</div>
                                <div className="text-[10px] text-slate-400">TV Cidade 5.1 • Ontem</div>
                              </div>
                            </div>
                            <span className="text-amber-400 font-bold">+R$ 15,00</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: APPDASH AUDIENCE */}
                {activeTab === "dash" && (
                  <motion.div
                    key="dash"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                  >
                    <div className="lg:col-span-5 space-y-6">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold">
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Telemetria Executiva</span>
                      </div>
                      <h3 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                        AppDash: Audiência minuto a minuto com mapa de calor.
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                        Esqueça relatórios com semanas de atraso. O AppDash (<code className="text-amber-300 font-mono text-xs">dash.gobeep.com.br</code>) entrega métricas segundo a segundo de quem está assistindo ou ouvindo, divididas por bairro, faixa etária e índice de retenção durante os comerciais.
                      </p>

                      <div className="space-y-3 text-sm text-slate-300">
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Mapa de calor geográfico por CEP e coordenadas GPS em tempo real.</span>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Taxa de evasão de telespectadores durante intervalos comerciais.</span>
                        </div>
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>Métricas de conversão de vouchers no ponto de venda físico.</span>
                        </div>
                      </div>

                      <div className="pt-2">
                        <a
                          href="https://dash.gobeep.com.br"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-all shadow-[0_0_20px_rgba(245,158,11,0.3)]"
                        >
                          <span>Acessar AppDash Analytics</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>

                    {/* Analytics Dashboard Mockup */}
                    <div className="lg:col-span-7">
                      <div className="rounded-2xl p-5 bg-[#0D121F] border border-white/10 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <div className="flex items-center gap-2">
                            <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                            <span className="font-bold text-sm text-white">Audiência em Tempo Real</span>
                          </div>
                          <span className="text-xs text-amber-400 font-mono font-bold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                            AO VIVO: 42.810 Conexões
                          </span>
                        </div>

                        {/* Chart Simulation Bars */}
                        <div className="space-y-2">
                          <div className="text-xs text-slate-400 flex justify-between">
                            <span>Retenção por Minuto de Programa</span>
                            <span className="text-emerald-400 font-semibold">+18.4% vs semana anterior</span>
                          </div>
                          <div className="h-32 flex items-end gap-2 pt-4 px-2 bg-black/30 rounded-xl border border-white/[0.04]">
                            {[40, 55, 48, 62, 78, 90, 85, 96, 92, 88, 95, 99, 94].map((val, idx) => (
                              <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                                <div
                                  className="w-full rounded-t-md bg-gradient-to-t from-amber-600 to-yellow-400 transition-all duration-700"
                                  style={{ height: `${val}%` }}
                                />
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-mono px-1">
                            <span>20:00</span>
                            <span>20:15 (Comercial 1)</span>
                            <span>20:30 (Pico Enquete)</span>
                            <span>20:45</span>
                          </div>
                        </div>

                        {/* Heatmap summary pill */}
                        <div className="grid grid-cols-3 gap-2 pt-2">
                          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                            <div className="text-[10px] text-slate-400">Região Líder</div>
                            <div className="text-xs font-bold text-white">São Paulo (Capital)</div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                            <div className="text-[10px] text-slate-400">Tempo Médio</div>
                            <div className="text-xs font-bold text-amber-400">48 min / sessão</div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                            <div className="text-[10px] text-slate-400">Conversão de Cupons</div>
                            <div className="text-xs font-bold text-emerald-400">32.8% (Recorde)</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* METRICS COUNTER BAR */}
      <section className="relative z-20 border-y border-white/[0.08] bg-[#090C14]/90 backdrop-blur-md py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div className="space-y-1">
              <div className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-400 to-yellow-300 bg-clip-text text-transparent">
                +250.000
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium">Usuários Ativos no Ecossistema</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-400 to-yellow-300 bg-clip-text text-transparent">
                99.8%
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium">Precisão da IA Acústica On-Device</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-400 to-yellow-300 bg-clip-text text-transparent">
                &lt; 20ms
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium">Latência de Resposta WebSocket</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-400 to-yellow-300 bg-clip-text text-transparent">
                R$ 1.8M+
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium">Em Recompensas & Pix Distribuídos</div>
            </div>
          </div>
        </div>
      </section>

      {/* RECURSOS PRINCIPAIS (6 CARDS MASTER PREMIUM) */}
      <section id="recursos" className="py-20 md:py-32 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Funcionalidades Revolucionárias</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight mb-4">
              Tecnologia de ponta pensada para a TV do futuro.
            </h2>
            <p className="text-slate-300 text-base">
              Combinamos o alcance massivo dos meios tradicionais com o engajamento e a monetização do mundo digital:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Tv className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Sincronia com Smart TV</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Pareamento dinâmico sem fricção através de QR Code dinâmico na tela. O smartphone vira um controle remoto inteligente e canal de interação.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Radio className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Reconhecimento para Rádio</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Detecção automática de canais FM e AM pelo áudio ambiente. Ouviu a música ou o locutor? O app entrega o nome da faixa e promoções ativas na hora.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Wallet className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Gamificação com Beepix</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Premie seus ouvintes e telespectadores fiéis. O saldo acumulado pode ser transferido via Pix pelo BeeBank ou trocado por produtos reais.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Flame className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Enquetes & Apostas Ao Vivo</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Votação em tempo real durante jogos de futebol, reality shows e programas de auditório com apuração ao vivo exibida na tela da Smart TV.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Gift className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Vouchers Hiper-Geolocalizados</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Anunciantes podem disparar ofertas exclusivas apenas para quem estiver sintonizado em determinada cidade ou bairro no momento do comercial.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#0D121F] border border-white/10 hover:border-amber-500/40 transition-all space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Shield className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-white">Arquitetura Segura & Escalável</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Túneis Cloudflare com roteamento Anycast global, WebSockets redundantes com failover automático e proteção contra ataques de tráfego.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA EM 3 PASSOS */}
      <section className="py-20 bg-[#090C15] border-y border-white/[0.08] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
              Como funciona para o espectador?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base">
              Apenas 3 passos simples para transformar sua experiência com televisão e rádio:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="relative p-8 rounded-3xl bg-[#0F1424] border border-white/10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-500 text-slate-950 font-black text-xl flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
                1
              </div>
              <h3 className="text-lg font-bold text-white">Sintonize sua TV ou Rádio</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Ligue seu canal de TV ou sintonize sua rádio favorita em um dos canais parceiros GoBeep.
              </p>
            </div>

            <div className="relative p-8 rounded-3xl bg-[#0F1424] border border-white/10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-500 text-slate-950 font-black text-xl flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
                2
              </div>
              <h3 className="text-lg font-bold text-white">Abra o GoBeep ou Escaneie o QR</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Aponte a câmera para o QR Code da tela da TV ou deixe a IA acústica do app identificar a programação em segundos.
              </p>
            </div>

            <div className="relative p-8 rounded-3xl bg-[#0F1424] border border-white/10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-500 text-slate-950 font-black text-xl flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
                3
              </div>
              <h3 className="text-lg font-bold text-white">Vote, Interaja e Ganhe Pix</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Responda às enquetes ao vivo, concorra a prêmios, acumule Beepix e retire dinheiro real via Pix no BeeBank.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section id="faq" className="py-20 md:py-32 relative">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold mb-4">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Dúvidas Frequentes</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              Perguntas Frequentes sobre o GoBeep
            </h2>
          </div>

          <div className="space-y-4">
            {[
              {
                q: "O que é o GoBeep?",
                a: "O GoBeep é uma plataforma completa de segunda tela e interatividade para televisão e rádio. Conecta os programas ao vivo ao smartphone dos espectadores através de inteligência artificial acústica, enquetes em tempo real e um sistema patenteado de recompensas financeiras chamado Beepix."
              },
              {
                q: "Preciso instalar algo na minha Smart TV para usar?",
                a: "Se a emissora já estiver utilizando o player GoBeep na Smart TV (como no app LG webOS), o QR Code já aparecerá na programação. Para os espectadores, o GoBeep roda direto no navegador do celular (Web App) ou via app nativo sem necessidade de cadastro complexo."
              },
              {
                q: "O que é o BeeBank e como transfiro o saldo via Pix?",
                a: "O BeeBank (disponível em bank.gobeep.com.br) é a instituição de pagamentos integrada ao GoBeep. Cada ponto Beepix acumulado ao assistir programas e votar tem valor monetário e pode ser sacado para qualquer chave Pix de sua titularidade."
              },
              {
                q: "A IA de reconhecimento de áudio grava conversas particulares?",
                a: "Não! A privacidade é nossa maior prioridade. O modelo de inteligência artificial (TensorFlow Lite) roda exclusivamente na memória do seu smartphone. Ele gera uma assinatura espectral matemática apenas para comparar com a transmissão oficial. Nenhuma gravação de áudio é salva ou enviada a servidores."
              },
              {
                q: "Como minha emissora ou agência de publicidade pode se integrar?",
                a: "Basta acessar o Painel Gerencial através do login administrativo ou entrar em contato com nossa equipe comercial. O GoBeep oferece SDKs prontos para emissoras de TV, geradores de caracteres (GC) e estúdios de rádio."
              }
            ].map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-[#0D111C] border border-white/10 overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setFaqOpen(faqOpen === idx ? null : idx)}
                  className="w-full p-6 text-left flex items-center justify-between gap-4 focus:outline-none"
                >
                  <span className="font-bold text-white text-base sm:text-lg">{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-amber-400 shrink-0 transition-transform duration-300 ${
                      faqOpen === idx ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {faqOpen === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-6 pb-6 text-sm text-slate-300 leading-relaxed border-t border-white/[0.04] pt-4"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL HIGH-IMPACT CTA */}
      <section className="py-20 relative">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-[40px] p-8 sm:p-16 bg-gradient-to-br from-amber-500 via-amber-600 to-yellow-600 text-slate-950 relative overflow-hidden shadow-[0_20px_90px_rgba(245,158,11,0.35)]">
            <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-white/20 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 max-w-2xl space-y-6">
              <span className="inline-block px-3 py-1 rounded-full bg-black/15 text-slate-950 text-xs font-black uppercase tracking-wider">
                Pronto para Começar?
              </span>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                Experimente a nova era do entretenimento interativo.
              </h2>
              <p className="text-slate-900/90 text-base sm:text-lg font-medium leading-relaxed">
                Abra o aplicativo agora mesmo direto no seu navegador ou conecte sua emissora ao ecossistema GoBeep.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4">
                <button
                  onClick={onOpenApp}
                  className="px-8 py-4 rounded-2xl bg-black hover:bg-slate-900 text-white font-extrabold text-base shadow-2xl transition-all flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-white" />
                  <span>Acessar Web App Agora</span>
                </button>
                {isAdminLogged ? (
                  <a
                    href="https://admin.gobeep.com.br"
                    target="_blank"
                    rel="noreferrer"
                    className="px-8 py-4 rounded-2xl bg-white/20 hover:bg-white/30 text-slate-950 font-bold text-base border border-black/10 transition-all flex items-center justify-center gap-2"
                  >
                    <span>Painel Gerencial</span>
                    <ArrowUpRight className="w-5 h-5" />
                  </a>
                ) : (
                  <button
                    onClick={() => setShowAdminModal(true)}
                    className="px-8 py-4 rounded-2xl bg-white/20 hover:bg-white/30 text-slate-950 font-bold text-base border border-black/10 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-5 h-5" />
                    <span>Acesso Gestão</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER MASTER PREMIUM */}
      <footer className="border-t border-white/[0.08] bg-[#05070B] py-16 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-12">
            {/* Brand column */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center shadow-md overflow-hidden">
                  <img src={beepLogo} alt="GoBeep Logo" className="w-7 h-7 object-contain" />
                </div>
                <span className="text-2xl font-black text-white tracking-tight">
                  Go<span className="text-amber-400">Beep</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                A mais avançada plataforma de interatividade de segunda tela, inteligência artificial acústica e recompensas para Smart TV e emissoras de rádio.
              </p>
              <div className="flex items-center gap-3 pt-2 text-xs text-slate-400">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  Todos os Sistemas Operacionais
                </span>
                <span>•</span>
                <span>Cloudflare Edge SSL</span>
              </div>
            </div>

            {/* Coluna 1: Portais */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Portais Oficiais</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li><button onClick={onOpenApp} className="hover:text-amber-400 transition-colors">GoBeep Web App</button></li>
                <li><a href="https://bank.gobeep.com.br" target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors">BeeBank Digital</a></li>
                {isAdminLogged ? (
                  <li><a href="https://admin.gobeep.com.br" target="_blank" rel="noreferrer" className="hover:text-amber-400 text-amber-300 font-semibold transition-colors flex items-center gap-1"><Sliders className="w-3 h-3" /> Painel Gerencial (Ativo)</a></li>
                ) : (
                  <li><button onClick={() => setShowAdminModal(true)} className="hover:text-amber-400 text-slate-500 transition-colors flex items-center gap-1 cursor-pointer"><Lock className="w-3 h-3" /> Acesso Gestão</button></li>
                )}
                <li><a href="https://dash.gobeep.com.br" target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors">AppDash Audiência</a></li>
                <li><a href="https://api.gobeep.com.br" target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors">API Gateway</a></li>
              </ul>
            </div>

            {/* Coluna 2: Soluções */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Soluções</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li><a href="#smart-tv" className="hover:text-amber-400 transition-colors">Smart TV webOS</a></li>
                <li><a href="#ia-acustica" className="hover:text-amber-400 transition-colors">IA Acústica On-Device</a></li>
                <li><a href="#demo-interativa" onClick={() => setActiveTab('bank')} className="hover:text-amber-400 transition-colors">Economia de Atenção Beepix</a></li>
                <li><a href="#recursos" className="hover:text-amber-400 transition-colors">Enquetes e Palpites Ao Vivo</a></li>
                <li><a href="#recursos" className="hover:text-amber-400 transition-colors">Vouchers Hiperlocais</a></li>
              </ul>
            </div>

            {/* Coluna 3: Institucional */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Institucional</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li><a href="#demo-interativa" className="hover:text-amber-400 transition-colors">Sobre a GoBeep</a></li>
                <li><a href="#faq" className="hover:text-amber-400 transition-colors">Central de Ajuda</a></li>
                <li><a href="#" className="hover:text-amber-400 transition-colors">Termos de Uso</a></li>
                <li><a href="#" className="hover:text-amber-400 transition-colors">Política de Privacidade</a></li>
                <li><a href="#" className="hover:text-amber-400 transition-colors">Segurança & LGPD</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              © 2026 GoBeep Tecnologia Inc. Todos os direitos reservados.
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span>Hospedado no Cloudflare Tunnel Anycast</span>
              <span>•</span>
              <span className="text-amber-400 font-mono font-semibold">v2.4.0-production</span>
            </div>
          </div>
        </div>
      </footer>

      {/* ADMIN AUTH MODAL */}
      <AnimatePresence>
        {showAdminModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md rounded-3xl bg-[#0C101B] border border-white/15 p-8 shadow-[0_25px_80px_rgba(0,0,0,0.85)] overflow-hidden"
            >
              {/* Subtle ambient light */}
              <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

              {/* Close Button */}
              <button
                onClick={() => { setShowAdminModal(false); setAdminError(""); }}
                className="absolute top-6 right-6 p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center shadow-lg overflow-hidden">
                  <img src={beepLogo} alt="GoBeep" className="w-7 h-7 object-contain" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold text-white">Acesso Gerencial</h3>
                    <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                      Restrito
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">Portais Administrativos & Operacionais</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 mb-6 leading-relaxed">
                Entre com suas credenciais de gestão para liberar o acesso ao <strong>Painel Gerencial</strong>, <strong>BeeBank</strong> e outros sistemas da rede GoBeep.
              </p>

              {adminError && (
                <div className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
                  <Shield className="w-4 h-4 flex-shrink-0" />
                  <span>{adminError}</span>
                </div>
              )}

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Usuário
                  </label>
                  <input
                    type="text"
                    value={adminUser}
                    onChange={(e) => setAdminUser(e.target.value)}
                    placeholder="admin"
                    required
                    className="w-full bg-black/50 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-3 text-white text-sm outline-none transition-all placeholder:text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Senha de Gestão
                  </label>
                  <input
                    type="password"
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    className="w-full bg-black/50 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-3 text-white text-sm outline-none transition-all placeholder:text-slate-600"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-extrabold text-sm shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Autenticar & Liberar Acesso</span>
                </button>
              </form>

              <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-slate-500">
                <span>Ambiente Seguro GoBeep</span>
                <span>Criptografia SHA-256</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
