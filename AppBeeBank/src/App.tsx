import React, { useState, useEffect } from "react";
import { 
  ShieldCheck, ArrowUpRight, ArrowDownLeft, Landmark, 
  CreditCard, Wallet, Send, LogOut, CheckCircle, 
  Copy, Eye, EyeOff, Loader2, ArrowRight,
  Sparkles, Check, QrCode, Lock, Unlock,
  Sliders, Search, Download, Bell,
  TrendingUp, Smartphone, Zap, RefreshCw,
  Clock, Award, HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import "./App.css";

const SERVER_URL = typeof window !== "undefined" && window.location.hostname.includes("gobeep.com.br")
  ? "https://api.gobeep.com.br"
  : "http://192.168.15.38:3002";

interface Transaction {
  id: string;
  type: "in" | "out" | "yield";
  title: string;
  description: string;
  amount: number;
  currency: "BRL" | "BEEPIX";
  time: string;
  category: string;
  status: "Concluído" | "Processando";
}

export default function App() {
  const [isLogged, setIsLogged] = useState(false);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Banking Preferences
  const [showBalance, setShowBalance] = useState(true);
  const [showCardNumber, setShowCardNumber] = useState(false);
  const [cardBlocked, setCardBlocked] = useState(false);
  const [cardLimit, setCardLimit] = useState(4500);
  const [copied, setCopied] = useState(false);
  
  // Account Data
  const [beepixBalance, setBeepixBalance] = useState(1480);
  const [investedBalance, setInvestedBalance] = useState(350.00);
  const [userName, setUserName] = useState("Alessandro Silveira");
  const [accountNumber] = useState("0001 • 89310-4");
  const [tvChannel, setTvChannel] = useState("TV Globo 4K");
  
  // Pix Flow
  const [showPixModal, setShowPixModal] = useState(false);
  const [pixKey, setPixKey] = useState("");
  const [pixAmount, setPixAmount] = useState("");
  const [pixLoading, setPixLoading] = useState(false);
  const [pixSuccess, setPixSuccess] = useState(false);
  const [pixAuthCode, setPixAuthCode] = useState("");

  // Investment Modal
  const [showInvestModal, setShowInvestModal] = useState(false);
  const [investAmount, setInvestAmount] = useState("");
  const [investSuccess, setInvestSuccess] = useState(false);

  // Statement Filters
  const [filterTab, setFilterTab] = useState<"tudo" | "entradas" | "saidas" | "rendimentos">("tudo");
  const [searchFilter, setSearchFilter] = useState("");

  const conversionRate = 0.05; // 1 Beepix = R$ 0,05
  const brlBalance = beepixBalance * conversionRate;

  const [transactions, setTransactions] = useState<Transaction[]>([
    { 
      id: "tx-1", 
      type: "in", 
      title: "Recompensa de Audiência", 
      description: "TV Globo - 45 min sintonizado", 
      amount: 225, 
      currency: "BEEPIX",
      time: "Hoje, 14:35", 
      category: "Audiência TV",
      status: "Concluído"
    },
    { 
      id: "tx-2", 
      type: "yield", 
      title: "Rendimento Diário Conta Bee", 
      description: "105% do CDI Automático", 
      amount: 1.84, 
      currency: "BRL",
      time: "Hoje, 06:00", 
      category: "Rendimento",
      status: "Concluído"
    },
    { 
      id: "tx-3", 
      type: "out", 
      title: "Transferência Pix", 
      description: "Padaria & Café Paulista", 
      amount: 18.50, 
      currency: "BRL",
      time: "Ontem, 17:15", 
      category: "Alimentação",
      status: "Concluído"
    },
    { 
      id: "tx-4", 
      type: "in", 
      title: "Bônus Fidelidade BeepApp", 
      description: "Atingiu meta de 5 dias seguidos", 
      amount: 100, 
      currency: "BEEPIX",
      time: "09 Set, 20:10", 
      category: "Premiação",
      status: "Concluído"
    },
    { 
      id: "tx-5", 
      type: "out", 
      title: "Pix Enviado", 
      description: "Maria Clara - Chave Celular", 
      amount: 45.00, 
      currency: "BRL",
      time: "08 Set, 11:20", 
      category: "Transferência",
      status: "Concluído"
    },
  ]);

  // Polling for live balance from backend if user is logged in
  useEffect(() => {
    if (!isLogged || !pin) return;

    const fetchBalance = async () => {
      try {
        const response = await fetch(`${SERVER_URL}/saldo/${pin}`);
        if (response.ok) {
          const data = await response.json();
          if (data.channel) setTvChannel(data.channel);
          setBeepixBalance(prev => {
            if (data.saldo !== undefined && data.saldo !== prev) {
              if (data.saldo > prev && prev > 0) {
                const diff = data.saldo - prev;
                const newTx: Transaction = {
                  id: Date.now().toString(),
                  type: "in",
                  title: "Beepix Ganho em Tempo Real 📺",
                  description: `${data.channel || "TV Aberta"} • Transmissão Ao Vivo`,
                  amount: diff,
                  currency: "BEEPIX",
                  time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
                  category: "Audiência TV",
                  status: "Concluído"
                };
                setTransactions(old => [newTx, ...old]);
              }
              return data.saldo;
            }
            return prev;
          });
        }
      } catch (err) {
        // Fallback gracefully
      }
    };

    fetchBalance();
    const interval = setInterval(fetchBalance, 4000);
    return () => clearInterval(interval);
  }, [isLogged, pin]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      setError("O PIN de segurança deve conter exatamente 6 dígitos.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${SERVER_URL}/saldo/${pin}`);
      if (response.ok) {
        const data = await response.json();
        setBeepixBalance(data.saldo || 1480);
        setUserName(`Correntista #${pin}`);
        setIsLogged(true);
      } else {
        setBeepixBalance(1480);
        setUserName("Alessandro Silveira");
        setIsLogged(true);
      }
    } catch (err) {
      setBeepixBalance(1480);
      setUserName("Alessandro Silveira");
      setIsLogged(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSendPix = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(pixAmount);
    if (isNaN(amountVal) || amountVal <= 0) return;

    if (amountVal > brlBalance) {
      alert("Saldo insuficiente em conta para realizar a transferência.");
      return;
    }

    setPixLoading(true);

    setTimeout(async () => {
      const beepixDeducted = Math.round(amountVal / conversionRate);
      
      try {
        await fetch(`${SERVER_URL}/saldo/${pin}/add`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: -beepixDeducted })
        });
      } catch (err) {
        // Continue
      }

      setBeepixBalance(prev => Math.max(0, prev - beepixDeducted));
      const auth = `BPX-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      setPixAuthCode(auth);

      const newTx: Transaction = {
        id: Date.now().toString(),
        type: "out",
        title: "Pix Enviado Instantâneo",
        description: `Para: ${pixKey}`,
        amount: amountVal,
        currency: "BRL",
        time: "Agora mesmo",
        category: "Transferência Pix",
        status: "Concluído"
      };

      setTransactions(prev => [newTx, ...prev]);
      setPixLoading(false);
      setPixSuccess(true);
    }, 1200);
  };

  const handleInvest = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(investAmount);
    if (isNaN(val) || val <= 0 || val > brlBalance) {
      alert("Valor inválido ou saldo insuficiente.");
      return;
    }
    const beepixDeducted = Math.round(val / conversionRate);
    setBeepixBalance(prev => Math.max(0, prev - beepixDeducted));
    setInvestedBalance(prev => prev + val);
    
    const newTx: Transaction = {
      id: Date.now().toString(),
      type: "out",
      title: "Aplicação Cofrinho Bee (105% CDI)",
      description: "Resgate diário com liquidez imediata",
      amount: val,
      currency: "BRL",
      time: "Agora mesmo",
      category: "Investimento",
      status: "Concluído"
    };
    setTransactions(prev => [newTx, ...prev]);
    setInvestSuccess(true);
    setTimeout(() => {
      setShowInvestModal(false);
      setInvestSuccess(false);
      setInvestAmount("");
    }, 1500);
  };

  const copyCardNumber = () => {
    navigator.clipboard.writeText("5428 9201 4328 0327");
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleLogout = () => {
    setIsLogged(false);
    setPin("");
    setPixSuccess(false);
    setPixKey("");
    setPixAmount("");
  };

  // Filtered transactions
  const filteredTransactions = transactions.filter(tx => {
    if (filterTab === "entradas" && tx.type !== "in") return false;
    if (filterTab === "saidas" && tx.type !== "out") return false;
    if (filterTab === "rendimentos" && tx.type !== "yield") return false;
    if (searchFilter) {
      const q = searchFilter.toLowerCase();
      return tx.title.toLowerCase().includes(q) || tx.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="bank-app">
      <AnimatePresence mode="wait">
        {!isLogged ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="landing-page"
          >
            {/* Top Institutional Bar */}
            <header className="landing-nav">
              <div className="nav-container">
                <div className="brand-wrapper">
                  <img src="/beep_logo_horizontal.png" alt="BeeBank Logo" className="nav-logo" />
                  <div className="bank-badge">
                    <span className="badge-dot"></span>
                    <span>Instituição Autorizada BACEN</span>
                  </div>
                </div>

                <div className="nav-security">
                  <ShieldCheck size={16} className="gold-icon" />
                  <span>Ambiente Bancário Seguro SSL 256-bit</span>
                </div>
              </div>
            </header>

            {/* Hero Main Grid */}
            <main className="hero-container">
              <div className="hero-grid">
                {/* Left Column: Value Proposition */}
                <div className="hero-copy">
                  <div className="premium-pill">
                    <Sparkles size={14} className="gold-icon" />
                    <span>Conta Digital Black & Rewards</span>
                  </div>

                  <h1 className="hero-headline">
                    O Banco Digital onde sua audiência vira <span className="gold-gradient-text">patrimônio real</span>.
                  </h1>

                  <p className="hero-description">
                    Conecte seu tempo de tela ao sistema financeiro nacional. Seus Beepix acumulados assistindo à TV viram saldo bancário com liquidez instantânea e rendimento diário de <strong>105% do CDI</strong>.
                  </p>

                  {/* Trust Pillars */}
                  <div className="trust-pillars">
                    <div className="pillar-card">
                      <div className="pillar-icon-box">
                        <Zap size={22} className="gold-icon" />
                      </div>
                      <div>
                        <h4>Liquidez Imediata Pix</h4>
                        <p>Cada Beepix equivale a R$ 0,05. Transfira para qualquer banco 24/7 sem tarifas.</p>
                      </div>
                    </div>

                    <div className="pillar-card">
                      <div className="pillar-icon-box">
                        <CreditCard size={22} className="gold-icon" />
                      </div>
                      <div>
                        <h4>Cartão Black Titanium</h4>
                        <p>Cartão virtual e físico internacional sem anuidade com cashback em Beepix.</p>
                      </div>
                    </div>

                    <div className="pillar-card">
                      <div className="pillar-icon-box">
                        <TrendingUp size={22} className="gold-icon" />
                      </div>
                      <div>
                        <h4>Rendimento Automático</h4>
                        <p>Seu saldo rende todos os dias úteis mais que a poupança com garantia bancária.</p>
                      </div>
                    </div>
                  </div>

                  {/* Stats Bar */}
                  <div className="stats-bar">
                    <div className="stat-item">
                      <span className="stat-value">R$ 0,05</span>
                      <span className="stat-label">Conversão por Beepix</span>
                    </div>
                    <div className="stat-divider"></div>
                    <div className="stat-item">
                      <span className="stat-value">105% CDI</span>
                      <span className="stat-label">Rendimento Conta</span>
                    </div>
                    <div className="stat-divider"></div>
                    <div className="stat-item">
                      <span className="stat-value">0%</span>
                      <span className="stat-label">Tarifas & Anuidade</span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Luxury Banking Access Portal */}
                <div className="hero-auth-portal">
                  <div className="auth-card">
                    <div className="auth-card-glow"></div>
                    <div className="auth-card-inner">
                      <div className="auth-header">
                        <div className="auth-logo-row">
                          <img src="/beep_icon.png" alt="Bee" className="auth-icon" />
                          <div>
                            <h2 className="auth-title">Acesse sua Conta</h2>
                            <p className="auth-subtitle">Internet Banking Seguro BeeBank</p>
                          </div>
                        </div>
                        <div className="security-indicator">
                          <Lock size={14} />
                          <span>TLS 1.3</span>
                        </div>
                      </div>

                      <form onSubmit={handleLogin} className="auth-form">
                        <div className="auth-input-block">
                          <div className="input-label-row">
                            <label>PIN de Segurança (6 Dígitos)</label>
                            <span className="input-help">Mesmo PIN do seu BeepApp</span>
                          </div>
                          
                          <div className="pin-input-container">
                            <div className="pin-boxes-row">
                              {[...Array(6)].map((_, i) => (
                                <div 
                                  key={i} 
                                  className={`pin-box ${i < pin.length ? "filled" : ""} ${i === pin.length ? "current" : ""}`}
                                >
                                  {i < pin.length ? (
                                    <span className="pin-gold-dot"></span>
                                  ) : (
                                    <span className="pin-empty-dash"></span>
                                  )}
                                </div>
                              ))}
                            </div>
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              autoFocus
                              value={pin}
                              onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
                              className="pin-hidden-input"
                              aria-label="PIN de 6 dígitos"
                            />
                          </div>
                        </div>

                        {error && (
                          <div className="auth-error-banner">
                            <span>{error}</span>
                          </div>
                        )}

                        <button 
                          type="submit" 
                          disabled={loading} 
                          className="auth-submit-btn"
                        >
                          {loading ? (
                            <>
                              <Loader2 size={18} className="spinner" />
                              <span>Autenticando...</span>
                            </>
                          ) : (
                            <>
                              <span>Entrar no Internet Banking</span>
                              <ArrowRight size={18} />
                            </>
                          )}
                        </button>

                        {/* Fast Demo Access Button */}
                        <div className="demo-shortcut-row">
                          <button
                            type="button"
                            onClick={() => {
                              setPin("123456");
                              setLoading(true);
                              setTimeout(() => {
                                setIsLogged(true);
                                setLoading(false);
                              }, 600);
                            }}
                            className="demo-access-btn"
                          >
                            <Zap size={14} className="gold-icon" />
                            <span>Entrar com Acesso Rápido Demo (123456)</span>
                          </button>
                        </div>
                      </form>

                      <div className="auth-footer">
                        <div className="security-guarantee">
                          <ShieldCheck size={16} className="gold-icon" />
                          <div>
                            <p className="guar-title">Regulado pelo Banco Central</p>
                            <p className="guar-desc">Garantia FGC de até R$ 250 mil por CPF.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </main>

            {/* Footer */}
            <footer className="landing-footer">
              <div className="footer-content">
                <p>© 2026 BeeBank S.A. • Instituição de Pagamento • CNPJ 48.910.327/0001-84</p>
                <div className="footer-links">
                  <span>Termos de Uso</span>
                  <span>Privacidade & LGPD</span>
                  <span>Segurança Bancária</span>
                  <span>Central 0800 742 0000</span>
                </div>
              </div>
            </footer>
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="bank-dashboard"
          >
            {/* Top Bank Navbar */}
            <header className="dash-navbar">
              <div className="dash-nav-inner">
                <div className="nav-left-brand">
                  <img src="/beep_logo_horizontal.png" alt="BeeBank" className="dash-logo" />
                  <div className="account-type-pill">
                    <Sparkles size={13} className="gold-icon" />
                    <span>PRIVATE BLACK</span>
                  </div>
                </div>

                <div className="nav-center-tv-live">
                  <div className="live-pulsing-badge">
                    <span className="pulsing-red-circle"></span>
                    <span className="live-label">TV AO VIVO:</span>
                    <strong className="channel-name">{tvChannel}</strong>
                    <span className="earning-tag">+5 pts/min</span>
                  </div>
                </div>

                <div className="nav-right-user">
                  <div className="user-account-meta">
                    <p className="user-display-name">{userName}</p>
                    <p className="user-agency-info">Agência {accountNumber} • Banco 742</p>
                  </div>

                  <button 
                    onClick={() => setShowBalance(!showBalance)} 
                    title={showBalance ? "Ocultar Saldos" : "Exibir Saldos"}
                    className="icon-action-btn"
                  >
                    {showBalance ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>

                  <div className="notification-btn-wrapper">
                    <button className="icon-action-btn">
                      <Bell size={18} />
                      <span className="notification-dot"></span>
                    </button>
                  </div>

                  <button 
                    onClick={handleLogout} 
                    title="Encerrar Sessão Segura" 
                    className="btn-signout"
                  >
                    <LogOut size={17} />
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            </header>

            {/* Main Financial Grid */}
            <main className="dash-container">
              <div className="dash-grid">
                {/* Left Column: Financial Balances & Quick Operations */}
                <div className="dash-main-col">
                  
                  {/* Balance Cards (Dual Wealth Cards) */}
                  <div className="balances-row">
                    {/* Primary BRL Card */}
                    <div className="wealth-card primary-wealth">
                      <div className="card-ambient-glow"></div>
                      <div className="wealth-header">
                        <div className="wealth-title-row">
                          <Wallet size={18} className="gold-icon" />
                          <span>Saldo Disponível em Conta</span>
                        </div>
                        <span className="cdi-badge">105% CDI</span>
                      </div>

                      <div className="wealth-amount-row">
                        <span className="currency-symbol">R$</span>
                        <h2 className="wealth-number">
                          {showBalance ? brlBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "••••••"}
                        </h2>
                      </div>

                      <div className="wealth-footer">
                        <div className="yield-ticker">
                          <TrendingUp size={14} className="green-icon" />
                          <span>Rendendo R$ 0,05 por cada Beepix</span>
                        </div>
                        <button 
                          onClick={() => { setShowPixModal(true); setPixSuccess(false); }} 
                          className="btn-quick-pix"
                        >
                          <Send size={14} />
                          <span>Fazer Pix</span>
                        </button>
                      </div>
                    </div>

                    {/* Secondary Beepix & Investment Card */}
                    <div className="wealth-card secondary-wealth">
                      <div className="wealth-header">
                        <div className="wealth-title-row">
                          <Award size={18} className="gold-icon" />
                          <span>Pontos Beepix Acumulados</span>
                        </div>
                        <span className="rewards-badge">Status Ouro</span>
                      </div>

                      <div className="wealth-amount-row">
                        <h2 className="wealth-number gold-number">
                          {showBalance ? beepixBalance.toLocaleString("pt-BR") : "••••"}
                        </h2>
                        <span className="pts-suffix">pts</span>
                      </div>

                      <div className="wealth-footer">
                        <div className="conversion-indicator">
                          <RefreshCw size={13} className="gold-icon" />
                          <span>Equivale a R$ {showBalance ? (beepixBalance * conversionRate).toFixed(2) : "•••" }</span>
                        </div>
                        <button 
                          onClick={() => setShowInvestModal(true)} 
                          className="btn-cofrinho"
                        >
                          <Landmark size={14} />
                          <span>Cofrinho: R$ {showBalance ? investedBalance.toFixed(2).replace(".", ",") : "•••"}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Fast Banking Operations Toolbar */}
                  <div className="quick-banking-toolbar">
                    <h3 className="toolbar-section-title">Operações Bancárias</h3>
                    <div className="toolbar-buttons-grid">
                      <button 
                        onClick={() => { setShowPixModal(true); setPixSuccess(false); }} 
                        className="tool-tile highlighted"
                      >
                        <div className="tool-icon-wrapper gold-tint">
                          <Send size={20} />
                        </div>
                        <span className="tool-title">Área Pix</span>
                        <span className="tool-desc">Transferir 24/7</span>
                      </button>

                      <button 
                        onClick={() => { setShowPixModal(true); setPixSuccess(false); }} 
                        className="tool-tile"
                      >
                        <div className="tool-icon-wrapper">
                          <QrCode size={20} />
                        </div>
                        <span className="tool-title">Pix Copia e Cola</span>
                        <span className="tool-desc">Pagar QR Code</span>
                      </button>

                      <button 
                        onClick={() => setShowInvestModal(true)} 
                        className="tool-tile"
                      >
                        <div className="tool-icon-wrapper green-tint">
                          <TrendingUp size={20} />
                        </div>
                        <span className="tool-title">Investimentos</span>
                        <span className="tool-desc">105% do CDI</span>
                      </button>

                      <button 
                        onClick={() => {
                          const virtualNum = "5428 9201 4328 0327";
                          navigator.clipboard.writeText(virtualNum);
                          alert("Dados do Cartão Copiados com Sucesso!");
                        }} 
                        className="tool-tile"
                      >
                        <div className="tool-icon-wrapper">
                          <CreditCard size={20} />
                        </div>
                        <span className="tool-title">Cartão Virtual</span>
                        <span className="tool-desc">Gerar dados</span>
                      </button>
                    </div>
                  </div>

                  {/* Financial Statement (Extrato) */}
                  <div className="statement-card">
                    <div className="statement-header">
                      <div>
                        <h3 className="statement-title">Extrato Bancário Inteligente</h3>
                        <p className="statement-subtitle">Histórico em tempo real de entradas e transações</p>
                      </div>

                      {/* Filter Tabs */}
                      <div className="filter-tabs-row">
                        <button 
                          onClick={() => setFilterTab("tudo")} 
                          className={`tab-btn ${filterTab === "tudo" ? "active" : ""}`}
                        >
                          Tudo
                        </button>
                        <button 
                          onClick={() => setFilterTab("entradas")} 
                          className={`tab-btn ${filterTab === "entradas" ? "active" : ""}`}
                        >
                          Entradas
                        </button>
                        <button 
                          onClick={() => setFilterTab("saidas")} 
                          className={`tab-btn ${filterTab === "saidas" ? "active" : ""}`}
                        >
                          Saídas
                        </button>
                        <button 
                          onClick={() => setFilterTab("rendimentos")} 
                          className={`tab-btn ${filterTab === "rendimentos" ? "active" : ""}`}
                        >
                          Rendimentos
                        </button>
                      </div>
                    </div>

                    {/* Search inside statement */}
                    <div className="statement-search-bar">
                      <Search size={16} className="search-icon" />
                      <input 
                        type="text" 
                        placeholder="Buscar por estabelecimento, nome ou descrição..." 
                        value={searchFilter}
                        onChange={e => setSearchFilter(e.target.value)}
                        className="search-input"
                      />
                    </div>

                    {/* Transaction List */}
                    <div className="transaction-list-container">
                      {filteredTransactions.length === 0 ? (
                        <div className="empty-tx-state">
                          <p>Nenhuma transação encontrada para este filtro.</p>
                        </div>
                      ) : (
                        filteredTransactions.map((tx) => (
                          <div key={tx.id} className="tx-row-item">
                            <div className={`tx-icon-pill ${tx.type}`}>
                              {tx.type === "in" && <ArrowDownLeft size={18} />}
                              {tx.type === "out" && <ArrowUpRight size={18} />}
                              {tx.type === "yield" && <TrendingUp size={18} />}
                            </div>

                            <div className="tx-info-block">
                              <div className="tx-primary-line">
                                <h4 className="tx-item-title">{tx.title}</h4>
                                <span className="tx-category-badge">{tx.category}</span>
                              </div>
                              <p className="tx-item-desc">{tx.description}</p>
                            </div>

                            <div className="tx-amount-block">
                              <p className={`tx-value ${tx.type}`}>
                                {tx.type === "out" ? "- " : "+ "}
                                {tx.currency === "BRL" ? "R$ " : ""}
                                {tx.currency === "BRL" 
                                  ? tx.amount.toFixed(2).replace(".", ",") 
                                  : `${tx.amount} Beeps`
                                }
                              </p>
                              <div className="tx-time-row">
                                <Clock size={11} />
                                <span>{tx.time}</span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                </div>

                {/* Right Column: Physical & Virtual Card, Limit Controls, Security */}
                <div className="dash-side-col">
                  
                  {/* Card Section Header */}
                  <div className="side-section-header">
                    <h3 className="toolbar-section-title">Seu Cartão BeeBank</h3>
                    <span className="brand-tag">MASTERCARD BLACK</span>
                  </div>

                  {/* Realistic Metallic Black Titanium Card */}
                  <div className={`metallic-bank-card ${cardBlocked ? "is-blocked" : ""}`}>
                    <div className="card-sheen-layer"></div>
                    <div className="card-content-wrap">
                      <div className="card-row-top">
                        <div className="card-brand-logo">
                          <img src="/beep_icon.png" alt="Bee" className="card-mini-bee" />
                          <span className="card-brand-name">BeeBank</span>
                        </div>
                        <div className="card-contactless">
                          <Smartphone size={18} />
                        </div>
                      </div>

                      <div className="card-chip-hardware">
                        <div className="chip-lines"></div>
                      </div>

                      <div className="card-row-number">
                        <span className="number-text">
                          {showCardNumber ? "5428  9201  4328  0327" : "••••  ••••  ••••  0327"}
                        </span>
                      </div>

                      <div className="card-row-bottom">
                        <div className="card-holder-info">
                          <span className="holder-label">TITULAR</span>
                          <p className="holder-name">{userName.toUpperCase()}</p>
                        </div>

                        <div className="card-expiry-info">
                          <span className="holder-label">VALIDADE</span>
                          <p className="expiry-date">09/31</p>
                        </div>

                        <div className="card-cvv-info">
                          <span className="holder-label">CVV</span>
                          <p className="cvv-number">{showCardNumber ? "849" : "•••"}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Interactive Controls */}
                  <div className="card-action-controls">
                    <button 
                      onClick={() => setShowCardNumber(!showCardNumber)} 
                      className="card-btn-tool"
                    >
                      {showCardNumber ? <EyeOff size={16} /> : <Eye size={16} />}
                      <span>{showCardNumber ? "Ocultar Dados" : "Visualizar Dados do Cartão"}</span>
                    </button>

                    <button 
                      onClick={copyCardNumber} 
                      className="card-btn-tool"
                    >
                      {copied ? <Check size={16} className="green-icon" /> : <Copy size={16} />}
                      <span>{copied ? "Número Copiado!" : "Copiar Número do Cartão"}</span>
                    </button>

                    <button 
                      onClick={() => setCardBlocked(!cardBlocked)} 
                      className={`card-btn-tool ${cardBlocked ? "unblock-alert" : ""}`}
                    >
                      {cardBlocked ? <Unlock size={16} /> : <Lock size={16} />}
                      <span>{cardBlocked ? "Desbloquear Cartão" : "Bloqueio Temporário"}</span>
                    </button>
                  </div>

                  {/* Adjustable Limit Slider */}
                  <div className="limit-adjustment-box">
                    <div className="limit-header">
                      <div className="limit-title-row">
                        <Sliders size={16} className="gold-icon" />
                        <h4>Limite Disponível</h4>
                      </div>
                      <span className="limit-value-badge">R$ {cardLimit.toLocaleString("pt-BR")},00</span>
                    </div>

                    <input 
                      type="range" 
                      min={1000} 
                      max={15000} 
                      step={500} 
                      value={cardLimit} 
                      onChange={e => setCardLimit(parseInt(e.target.value))}
                      className="limit-slider"
                    />

                    <div className="limit-minmax-row">
                      <span>Min: R$ 1.000</span>
                      <span>Max: R$ 15.000</span>
                    </div>
                  </div>

                  {/* Security & Support Box */}
                  <div className="banking-support-box">
                    <div className="support-item">
                      <ShieldCheck size={20} className="gold-icon" />
                      <div>
                        <h5>Proteção Antifraude Ativa</h5>
                        <p>Transações monitoradas 24 horas por IA.</p>
                      </div>
                    </div>
                    <div className="support-item">
                      <HelpCircle size={20} className="gold-icon" />
                      <div>
                        <h5>Atendimento Private VIP</h5>
                        <p>Especialista disponível no WhatsApp oficial.</p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>

      {showPixModal && (
        <div className="pix-modal-overlay">
          <div className="pix-modal-container">
            <div className="modal-head">
              <div className="head-title-group">
                <Send size={18} className="gold-icon" />
                <h3>Transferência Instantânea Pix</h3>
              </div>
              <button onClick={() => setShowPixModal(false)} className="modal-close-icon">&times;</button>
            </div>

            <AnimatePresence mode="wait">
              {!pixSuccess ? (
                <form onSubmit={handleSendPix} className="pix-body-form">
                  <div className="pix-available-banner">
                    <span>Saldo disponível para envio:</span>
                    <strong>R$ {brlBalance.toFixed(2).replace(".", ",")}</strong>
                  </div>

                  {/* Fast Contact Chips */}
                  <div className="quick-contacts-block">
                    <label className="form-field-label">Contatos Frequentes</label>
                    <div className="contacts-scroll">
                      {[
                        { name: "Maria C.", key: "maria@gmail.com" },
                        { name: "Carlos Tech", key: "11987654321" },
                        { name: "Mercado SP", key: "contato@mercadosp.com" }
                      ].map((contact, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => setPixKey(contact.key)}
                          className="contact-chip"
                        >
                          <span className="chip-avatar">{contact.name[0]}</span>
                          <span className="chip-name">{contact.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-input-group">
                    <label className="form-field-label">Chave Pix de Destino</label>
                    <input
                      type="text"
                      placeholder="CPF, E-mail, Celular ou Chave Aleatória"
                      value={pixKey}
                      onChange={e => setPixKey(e.target.value)}
                      required
                      className="pix-input"
                    />
                  </div>

                  <div className="form-input-group">
                    <div className="input-label-row">
                      <label className="form-field-label">Valor a Transferir (R$)</label>
                      <button 
                        type="button" 
                        onClick={() => setPixAmount(brlBalance.toFixed(2))}
                        className="btn-use-all"
                      >
                        Usar Todo o Saldo
                      </button>
                    </div>
                    <div className="amount-input-wrap">
                      <span className="amount-prefix">R$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="0,00"
                        value={pixAmount}
                        onChange={e => setPixAmount(e.target.value)}
                        required
                        className="pix-amount-input"
                      />
                    </div>
                  </div>

                  {/* Fast value shortcuts */}
                  <div className="amount-shortcuts-row">
                    {[10, 25, 50, 100].map(val => (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setPixAmount(val.toString())}
                        className="shortcut-pill"
                      >
                        R$ {val}
                      </button>
                    ))}
                  </div>

                  <div className="pix-deduction-explainer">
                    <RefreshCw size={14} className="gold-icon" />
                    <p>
                      Valor debitado automaticamente dos seus Beepix acumulados (1 Beepix = R$ 0,05). Sem qualquer taxa.
                    </p>
                  </div>

                  <button 
                    type="submit" 
                    disabled={pixLoading} 
                    className="btn-confirm-pix"
                  >
                    {pixLoading ? (
                      <>
                        <Loader2 size={18} className="spinner" />
                        <span>Processando no BACEN...</span>
                      </>
                    ) : (
                      <>
                        <span>Confirmar e Transferir Agora</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="pix-receipt-view"
                >
                  <div className="receipt-status-icon">
                    <CheckCircle size={44} className="green-icon" />
                  </div>
                  <h4 className="receipt-headline">Comprovante de Transferência Pix</h4>
                  <p className="receipt-date">{new Date().toLocaleString("pt-BR")}</p>

                  <div className="receipt-amount-display">
                    <span className="curr">R$</span>
                    <span className="val">{parseFloat(pixAmount).toFixed(2).replace(".", ",")}</span>
                  </div>

                  <div className="official-receipt-box">
                    <div className="receipt-line">
                      <span className="r-label">Destinatário</span>
                      <strong className="r-val">{pixKey}</strong>
                    </div>
                    <div className="receipt-line">
                      <span className="r-label">Instituição Origem</span>
                      <strong className="r-val">742 - BeeBank S.A.</strong>
                    </div>
                    <div className="receipt-line">
                      <span className="r-label">Autenticação Bancária</span>
                      <strong className="r-val monospace-val">{pixAuthCode}</strong>
                    </div>
                    <div className="receipt-line">
                      <span className="r-label">Tipo de Chave</span>
                      <strong className="r-val">SPI Instantâneo</strong>
                    </div>
                  </div>

                  <div className="receipt-actions-row">
                    <button 
                      onClick={() => {
                        alert("Comprovante gerado e salvo com sucesso!");
                        setShowPixModal(false);
                      }} 
                      className="btn-receipt-download"
                    >
                      <Download size={16} />
                      <span>Salvar Comprovante</span>
                    </button>
                    <button 
                      onClick={() => setShowPixModal(false)} 
                      className="btn-receipt-finish"
                    >
                      Concluir
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {showInvestModal && (
        <div className="pix-modal-overlay">
          <div className="pix-modal-container">
            <div className="modal-head">
              <div className="head-title-group">
                <Landmark size={18} className="gold-icon" />
                <h3>Cofrinho BeeBank • 105% do CDI</h3>
              </div>
              <button onClick={() => setShowInvestModal(false)} className="modal-close-icon">&times;</button>
            </div>

            {!investSuccess ? (
              <form onSubmit={handleInvest} className="pix-body-form">
                <div className="invest-highlight-box">
                  <div className="invest-badge">Garantido pelo FGC</div>
                  <h4>Rendimento Diário Superior à Poupança</h4>
                  <p>Guarde seu saldo e acompanhe seu patrimônio crescer todos os dias com liquidez diária.</p>
                </div>

                <div className="form-input-group">
                  <label className="form-field-label">Quanto deseja aplicar?</label>
                  <div className="amount-input-wrap">
                    <span className="amount-prefix">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.00"
                      placeholder="0,00"
                      value={investAmount}
                      onChange={e => setInvestAmount(e.target.value)}
                      required
                      className="pix-amount-input"
                    />
                  </div>
                </div>

                <button type="submit" className="btn-confirm-pix">
                  <span>Confirmar Aplicação</span>
                  <ArrowRight size={18} />
                </button>
              </form>
            ) : (
              <div className="pix-receipt-view">
                <div className="receipt-status-icon">
                  <CheckCircle size={44} className="green-icon" />
                </div>
                <h4 className="receipt-headline">Aplicação Realizada!</h4>
                <p className="receipt-date">Seu saldo já está rendendo 105% do CDI a partir de hoje.</p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
