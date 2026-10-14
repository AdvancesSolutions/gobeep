import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Building2, Users, Map, Tv, Megaphone, 
  Vote, PlusCircle, LayoutDashboard, ArrowRight,
  Lock, User, ShieldAlert, Eye, EyeOff, HelpCircle
} from "lucide-react";

type Role = "gabinete" | "anunciante" | "agencia" | "apresentador" | "diretor" | "emissora";

interface AccountType {
  role: Role;
  title: string;
  desc: string;
  icon: React.ComponentType<any>;
  color: string;
  tag: string;
}

export default function PortalHome() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<Role>("agencia");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const accountTypes: AccountType[] = [
    {
      role: "agencia",
      title: "Agência de Propaganda",
      desc: "Campanhas de mídia em massa, KPIs, inserção de anúncios na TV e controle de faturamento corporativo.",
      icon: Megaphone,
      color: "from-blue-500 to-indigo-600 shadow-blue-500/10",
      tag: "Agências"
    },
    {
      role: "anunciante",
      title: "Anunciante / PMEs",
      desc: "Anuncie rapidamente na TV local. Insira QR Codes dinâmicos de produtos ou links de conversão no feed.",
      icon: PlusCircle,
      color: "from-emerald-500 to-teal-600 shadow-emerald-500/10",
      tag: "PMEs"
    },
    {
      role: "gabinete",
      title: "Gabinete Político",
      desc: "Gestão de enquetes de segunda tela na TV, consultas populares e acompanhamento de probabilidades políticas.",
      icon: Vote,
      color: "from-purple-500 to-pink-600 shadow-purple-500/10",
      tag: "Gabinetes"
    },
    {
      role: "apresentador",
      title: "Apresentador / Emissora",
      desc: "Sintonia de segunda tela. Lance enquetes ao vivo no player dos telespectadores e modere o chat.",
      icon: Tv,
      color: "from-amber-500 to-orange-600 shadow-amber-500/10",
      tag: "Ao Vivo"
    },
    {
      role: "diretor",
      title: "Diretoria Técnica",
      desc: "Gestão técnica dos canais ativos, supervisão do player de TV e monitoramento de logs de exibição.",
      icon: LayoutDashboard,
      color: "from-red-500 to-rose-600 shadow-red-500/10",
      tag: "Técnico"
    },
    {
      role: "emissora",
      title: "Emissora Parceira",
      desc: "Grade de programação, gerenciamento de inventário e comercialização de espaços publicitários.",
      icon: Tv,
      color: "from-indigo-500 to-violet-600 shadow-indigo-500/10",
      tag: "Rede"
    }
  ];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    // Mock validation credentials
    const credentials: Record<Role, { user: string; pass: string; route: string }> = {
      gabinete: { user: "gabinete", pass: "beepgabinete", route: "/politician" },
      anunciante: { user: "anunciante", pass: "beepanunciante", route: "/advertiser?mode=pme" },
      agencia: { user: "agencia", pass: "beepagencia", route: "/advertiser" },
      apresentador: { user: "apresentador", pass: "beepapresentador", route: "/presenter" },
      diretor: { user: "diretor", pass: "beepdiretor", route: "/director" },
      emissora: { user: "emissora", pass: "beepemissora", route: "/broadcaster" }
    };

    setTimeout(() => {
      const cred = credentials[selectedRole];
      if (username.trim().toLowerCase() === cred.user && password === cred.pass) {
        sessionStorage.setItem("@beepdash_user_type", selectedRole);
        
        // Redireciona de acordo com o perfil
        if (selectedRole === "anunciante") {
          navigate("/advertiser?mode=pme");
        } else {
          navigate(cred.route);
        }
      } else {
        setError(`Usuário ou Senha incorretos para o perfil de ${accountTypes.find(a => a.role === selectedRole)?.title}.`);
      }
      setIsLoading(false);
    }, 800);
  };

  const handleAutoFill = (role: Role) => {
    setSelectedRole(role);
    setError("");
    const defaultCreds: Record<Role, { user: string; pass: string }> = {
      gabinete: { user: "gabinete", pass: "beepgabinete" },
      anunciante: { user: "anunciante", pass: "beepanunciante" },
      agencia: { user: "agencia", pass: "beepagencia" },
      apresentador: { user: "apresentador", pass: "beepapresentador" },
      diretor: { user: "diretor", pass: "beepdiretor" },
      emissora: { user: "emissora", pass: "beepemissora" }
    };
    setUsername(defaultCreds[role].user);
    setPassword(defaultCreds[role].pass);
  };

  return (
    <div className="min-h-screen bg-[#07070c] text-white flex flex-col font-sans relative selection:bg-yellow-500 selection:text-black">
      {/* Background glow effects */}
      <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-100px] right-[-100px] w-[500px] h-[500px] bg-yellow-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-white/5 bg-[#07070c]/85 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🐝</span>
          <div>
            <h1 className="text-lg font-black tracking-tight text-yellow-500">BeepApp Dash</h1>
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Media & Ads Portal</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowTips(!showTips)}
            className="flex items-center gap-1.5 text-xs text-white/60 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full border border-white/10 transition-colors"
          >
            <HelpCircle size={14} className="text-yellow-500" />
            <span>Credenciais de Teste</span>
          </button>
          
          <button 
            onClick={() => navigate("/map")}
            className="flex items-center gap-1.5 text-xs text-black font-bold bg-yellow-500 hover:bg-yellow-400 px-3.5 py-1.5 rounded-full transition-all"
          >
            <Map size={14} />
            <span>Mapa de Audiência</span>
          </button>
        </div>
      </header>

      {/* Main container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-12 flex flex-col lg:flex-row items-center justify-center gap-12 z-10">
        
        {/* Left Side: Brand presentation */}
        <div className="flex-1 text-center lg:text-left max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-bold mb-6"
          >
            <span>Central de Mídia Unificada v2.0</span>
          </motion.div>
          
          <motion.h2 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight mb-6 bg-gradient-to-r from-white via-white to-white/60 bg-clip-text text-transparent leading-tight"
          >
            Onde a TV se conecta com a publicidade inteligente.
          </motion.h2>
          
          <p className="text-white/55 text-sm md:text-base leading-relaxed mb-8">
            Selecione o tipo de conta correspondente ao seu perfil de acesso e insira suas credenciais corporativas para gerenciar anúncios, enquetes de segunda tela e supervisionar audiência.
          </p>

          {/* Quick instructions indicator */}
          <div className="grid grid-cols-2 gap-4 text-left border-t border-white/5 pt-6">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <span className="text-[10px] text-white/40 uppercase tracking-widest font-black block mb-1">Para Anunciantes</span>
              <p className="text-xs text-white/70">Gestão de leads, QR Codes e verbas publicitárias direto no feed.</p>
            </div>
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <span className="text-[10px] text-white/40 uppercase tracking-widest font-black block mb-1">Para Emissoras</span>
              <p className="text-xs text-white/70">Chat ao vivo, reações e enquetes integradas com a TV.</p>
            </div>
          </div>
        </div>

        {/* Right Side: Login & Selection Panel */}
        <div className="w-full lg:w-[500px] flex flex-col gap-6">
          
          {/* Demo Credentials Tips Banner */}
          <AnimatePresence>
            {showTips && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}
                className="bg-[#0f1910] border border-emerald-500/20 p-5 rounded-3xl"
              >
                <div className="flex items-center gap-2 mb-3">
                  <ShieldAlert size={16} className="text-emerald-500" />
                  <h4 className="text-sm font-bold text-emerald-400">Dica: Clique para Autopreencher</h4>
                </div>
                <div className="flex flex-col gap-2">
                  {accountTypes.map(a => (
                    <button
                      key={a.role}
                      type="button"
                      onClick={() => handleAutoFill(a.role)}
                      className="text-left bg-white/5 hover:bg-white/10 p-2.5 rounded-xl border border-white/5 flex items-center justify-between text-xs transition-colors"
                    >
                      <span className="font-semibold text-white/80">{a.title}</span>
                      <span className="font-mono text-emerald-400">{a.role} / beep{a.role}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Card Box */}
          <div className="bg-[#0d0d15] border border-white/5 rounded-3xl p-8 shadow-2xl flex flex-col relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600" />
            
            <h3 className="text-2xl font-black mb-1">Selecione seu Perfil</h3>
            <p className="text-xs text-white/50 mb-6">Escolha o tipo de acesso corporativo antes de logar:</p>

            {/* Profile Selection list */}
            <div className="flex flex-col gap-2 mb-6">
              {accountTypes.map((type) => {
                const Icon = type.icon;
                const isSelected = selectedRole === type.role;
                return (
                  <div
                    key={type.role}
                    onClick={() => { handleAutoFill(type.role); }}
                    className={`flex items-center gap-4 p-3.5 rounded-2xl cursor-pointer border transition-all duration-200 ${
                      isSelected 
                        ? "bg-[#161622] border-yellow-500/40 shadow-lg" 
                        : "bg-white/[0.02] border-white/5 hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${type.color} text-white`}>
                      <Icon size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className={`text-sm font-bold transition-colors ${isSelected ? "text-yellow-400" : "text-white"}`}>
                          {type.title}
                        </h4>
                        <span className="text-[9px] uppercase tracking-wider font-bold text-white/30 bg-white/5 px-1.5 py-0.5 rounded">
                          {type.tag}
                        </span>
                      </div>
                      <p className="text-[10px] text-white/40 leading-snug mt-0.5">{type.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Form Fields */}
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3.5 rounded-xl">
                  {error}
                </div>
              )}

              {/* Username Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase tracking-widest font-black text-white/40">Usuário Corporativo</label>
                <div className="relative flex items-center">
                  <User size={16} className="absolute left-4 text-white/30" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nome de usuário..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm text-white focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase tracking-widest font-black text-white/40">Senha de Acesso</label>
                <div className="relative flex items-center">
                  <Lock size={16} className="absolute left-4 text-white/30" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Sua senha corporativa..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-12 text-sm text-white focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 text-white/30 hover:text-white/60 transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 w-full bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Autenticando...</span>
                ) : (
                  <>
                    <span>Acessar Dashboard</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 text-center text-xs text-white/30 z-10 mt-auto">
        <p>© 2026 BeepApp Technologies. Todos os direitos reservados corporativos.</p>
      </footer>
    </div>
  );
}
