import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Eye, EyeOff, Gift, Loader2, LogOut, RefreshCw, Search, Tv, Wallet } from "lucide-react";
import { ApiError, fetchAccount, login, readToken, saveToken, type Account } from "./api";
import "./App.css";

const APP_URL = "https://gobeep.com.br/app/#";
const REFRESH_MS = 30000;
const num = (n: number) => n.toLocaleString("pt-BR");
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
const textOf = (e: unknown) => (e instanceof ApiError ? e.message : "Algo deu errado. Tente de novo.");

type Filter = "tudo" | "entradas" | "saidas";

export default function App() {
  const [token, setToken] = useState(readToken);
  const [notice, setNotice] = useState("");

  const enter = (t: string) => { saveToken(t); setNotice(""); setToken(t); };
  const leave = useCallback((message = "") => { saveToken(""); setNotice(message); setToken(""); }, []);

  return (
    <div className="bank-app">
      {token ? <Dashboard token={token} onLeave={leave} /> : <Landing notice={notice} onEnter={enter} />}
    </div>
  );
}

function Landing({ notice, onEnter }: { notice: string; onEnter: (token: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onEnter(await login(email.trim(), password));
    } catch (err) {
      setError(textOf(err));
      setBusy(false);
    }
  };

  const message = error || notice;

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="nav-container">
          <img src="/beep_logo_horizontal.png" alt="Beep" className="nav-logo" />
        </div>
      </header>

      <main className="hero-container">
        <div className="hero-grid">
          <div className="hero-copy">
            <h1 className="hero-headline">
              A carteira dos <span className="gold-gradient-text">Bips que você ganha</span> assistindo.
            </h1>
            <p className="hero-description">
              Veja quanto você juntou na sua conta Beep, de onde veio cada ganho e o que já trocou por prêmios.
            </p>
            <div className="trust-pillars">
              <div className="pillar-card">
                <div className="pillar-icon-box"><Tv size={22} className="gold-icon" /></div>
                <div><h2>Ganhe assistindo</h2><p>TV e rádio ao vivo no Beep somam Bips, até o limite do dia.</p></div>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon-box"><Wallet size={22} className="gold-icon" /></div>
                <div><h2>Acompanhe o extrato</h2><p>O saldo é o mesmo do seu painel no Beep.</p></div>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon-box"><Gift size={22} className="gold-icon" /></div>
                <div><h2>Troque por prêmios</h2><p>Quando houver itens no catálogo do painel, os códigos aparecem aqui.</p></div>
              </div>
            </div>
          </div>

          <div className="hero-auth-portal">
            <div className="auth-card">
              <div className="auth-card-inner">
                <div className="auth-logo-row">
                  <img src="/beep_icon.png" alt="" className="auth-icon" />
                  <div>
                    <h2 className="auth-title">Entre na sua conta</h2>
                    <p className="auth-subtitle">Use o mesmo e-mail e senha do Beep</p>
                  </div>
                </div>

                <form onSubmit={submit} className="auth-form">
                  {message && <div className="auth-error-banner" role="alert">{message}</div>}
                  <div className="auth-input-block">
                    <div className="input-label-row"><label htmlFor="email">E-mail</label></div>
                    <input id="email" className="account-input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="auth-input-block">
                    <div className="input-label-row">
                      <label htmlFor="password">Senha</label>
                      <a className="input-help" href={`${APP_URL}/recuperar`}>Esqueci a senha</a>
                    </div>
                    <div className="account-password">
                      <input id="password" className="account-input" type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Esconder senha" : "Mostrar senha"}>
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="auth-submit-btn" disabled={busy}>
                    {busy ? <><Loader2 size={18} className="spinner" /> Entrando...</> : <>Entrar <ArrowRight size={18} /></>}
                  </button>
                  <p className="account-note">Entra com Google? Crie uma senha em "Esqueci a senha". Não tem conta? <a href={`${APP_URL}/cadastro`}>Cadastre-se</a></p>
                </form>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Dashboard({ token, onLeave }: { token: string; onLeave: (message?: string) => void }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [visible, setVisible] = useState(true);
  const [filter, setFilter] = useState<Filter>("tudo");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setAccount(await fetchAccount(token));
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.expired) onLeave(e.message);
      else setError(textOf(e));
    } finally {
      setBusy(false);
    }
  }, [token, onLeave]);

  useEffect(() => {
    void load();
    const id = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const q = search.trim().toLowerCase();
  const rows = (account?.ledger ?? []).filter((r) =>
    (filter === "tudo" || (filter === "entradas" ? r.amount > 0 : r.amount < 0)) && (!q || r.label.toLowerCase().includes(q)));

  return (
    <div className="bank-dashboard">
      <header className="dash-navbar">
        <div className="dash-nav-inner">
          <img src="/beep_logo_horizontal.png" alt="Beep" className="dash-logo" />
          <div className="nav-right-user">
            {account && <span className="account-email">{account.user.name || account.user.email}</span>}
            <button className="btn-signout" onClick={() => onLeave()}><LogOut size={16} /> Sair</button>
          </div>
        </div>
      </header>

      <main className="dash-container">
        {error && (
          <div className="auth-error-banner account-alert" role="alert">
            <span>{error}{account ? " O saldo abaixo é o da última atualização." : ""}</span>
            <button onClick={() => void load()} disabled={busy}>Tentar de novo</button>
          </div>
        )}

        {!account && !error && <p className="account-loading"><Loader2 size={18} className="spinner" /> Buscando seu saldo...</p>}

        {account && (
          <>
            <div className="balances-row">
              <section className="wealth-card primary-wealth">
                <div className="wealth-header">
                  <h1 className="wealth-title-row">Saldo em Bips</h1>
                  <div className="account-tools">
                    <button className="icon-action-btn" onClick={() => setVisible(!visible)} aria-label={visible ? "Esconder saldo" : "Mostrar saldo"}>{visible ? <Eye size={18} /> : <EyeOff size={18} />}</button>
                    <button className="icon-action-btn" onClick={() => void load()} disabled={busy} aria-label="Atualizar saldo"><RefreshCw size={18} className={busy ? "spinner" : ""} /></button>
                  </div>
                </div>
                <p className="wealth-number gold-number">{visible ? num(account.balance) : "••••"}</p>
                <p className="account-note">Bips são pontos para trocar por prêmios. Não são dinheiro nem rendem juros.</p>
              </section>
              <section className="wealth-card">
                <h2 className="wealth-title-row">Ganhos de hoje assistindo</h2>
                <p className="wealth-number">{num(account.watch.todayBips)}<span className="pts-suffix">&nbsp;de {num(account.watch.dailyCap)}</span></p>
                <p className="account-note">Tempo total no Beep: {num(Math.floor(account.watch.seconds / 60))} min</p>
              </section>
            </div>

            <div className="dash-grid">
              <section className="statement-card">
                <div className="statement-header">
                  <h2 className="statement-title">Extrato</h2>
                  <div className="filter-tabs-row">
                    {(["tudo", "entradas", "saidas"] as const).map((f) => (
                      <button key={f} className={`tab-btn ${filter === f ? "active" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                        {{ tudo: "Tudo", entradas: "Entradas", saidas: "Saídas" }[f]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="statement-search-bar">
                  <Search size={16} className="search-icon" />
                  <input className="search-input" aria-label="Buscar no extrato" placeholder="Buscar no extrato" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="transaction-list-container">
                  {rows.map((r, i) => (
                    <div className="tx-row-item" key={`${r.at}-${i}`}>
                      <div className={`tx-icon-pill ${r.amount < 0 ? "out" : "in"}`}>{r.amount < 0 ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}</div>
                      <div className="tx-info-block">
                        <span className="tx-item-title">{r.label}</span>
                        <p className="tx-item-desc">{when(r.at)}</p>
                      </div>
                      <div className="tx-amount-block"><span className={`tx-value ${r.amount < 0 ? "out" : "in"}`}>{r.amount > 0 ? "+" : "−"}{num(Math.abs(r.amount))}</span></div>
                    </div>
                  ))}
                  {rows.length === 0 && (
                    <div className="empty-tx-state">
                      {account.ledger.length === 0 ? "Você ainda não tem ganhos. Assista ou ouça ao vivo no Beep para começar." : "Nenhum lançamento com esse filtro."}
                    </div>
                  )}
                </div>
                {account.ledger.length >= 30 && <p className="account-note">Mostrando os 30 lançamentos mais recentes.</p>}
              </section>

              <aside className="statement-card">
                <h2 className="statement-title">Prêmios resgatados</h2>
                {account.redemptions.length === 0 && <div className="empty-tx-state">Nenhum resgate até agora.</div>}
                {account.redemptions.map((r) => (
                  <div className="account-prize" key={r.code}>
                    <strong>{r.title}</strong>
                    <span>{num(r.cost)} Bips · {r.status}</span>
                    <code>{r.code}</code>
                  </div>
                ))}
                <a className="btn-cofrinho account-link" href={`${APP_URL}/painel`}>Abrir meu painel <ArrowRight size={16} /></a>
              </aside>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="landing-footer">
      <div className="footer-content">
        <span>Programa de pontos do Beep. Não é banco, conta de pagamento nem investimento.</span>
        <a href="https://gobeep.com.br">gobeep.com.br</a>
      </div>
    </footer>
  );
}
