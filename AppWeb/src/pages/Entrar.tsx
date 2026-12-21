import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getBackendUrl } from "../services/backendUrl";
import { renderGoogleButton, GOOGLE_CLIENT_ID } from "../lib/googleSignIn";
import { GOOGLE_PENDING_KEY } from "./Cadastro";
import { hasSession, saveToken } from "../lib/auth";
import { safeInternalPath } from "../lib/returnUrl";
import { formatCnpj } from "../lib/cnpj";
import { lookupCorpCnpj } from "../lib/cnpjLookup";
import { PANEL_LABELS, type PanelId } from "../lib/cnae";
import { AuthAlert, AuthShell, PasswordInput, field, linkBtn, primaryBtn } from "../components/AuthShell";

// Painel escolhido pelo CNPJ (empresa). Mesma chave usada antes no site.
const CORP_PANEL_KEY = "beep_corp_panel";
const PANEL_CHOICES: PanelId[] = ["radio", "tv", "anunciante"];
// Rota do painel corp por segmento (rotas protegidas por sessão).
// Rádio e TV usam o painel de emissora; anunciante, o de anunciante.
const panelRoute = (p: PanelId): string => (p === "anunciante" ? "/advertiser" : "/broadcaster");

// Etapa de empresa (/app/#/entrar?mode=corp): CNPJ -> painel, sempre na mesma moldura.
function CorpCnpj() {
  const navigate = useNavigate();
  const [cnpjInput, setCnpjInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [review, setReview] = useState(false);

  const goToPainel = (p: PanelId) => {
    try { localStorage.setItem(CORP_PANEL_KEY, p); } catch { /* sem armazenamento: segue sem salvar */ }
    navigate(panelRoute(p), { replace: true });
  };

  // Empresa que já escolheu painel: vai direto para ele.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(CORP_PANEL_KEY); } catch { /* sem armazenamento */ }
    if (saved && saved in PANEL_LABELS && saved !== "revisao") navigate(panelRoute(saved as PanelId), { replace: true });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const r = await lookupCorpCnpj(cnpjInput);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    if (r.panel === "revisao") { setReview(true); return; }
    goToPainel(r.panel);
  };

  if (review) {
    return (
      <AuthShell>
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Escolha o seu segmento</h1>
          <p className="mt-2 text-sm text-white/60">Não reconhecemos a atividade da empresa automaticamente. Escolha o painel mais próximo.</p>
        </div>
        {PANEL_CHOICES.map((p) => (
          <button key={p} type="button" onClick={() => goToPainel(p)} className="w-full rounded-xl border border-[#2a2c35] bg-[#15161c] px-4 py-3 text-left text-sm hover:border-[#FFB300]">
            {PANEL_LABELS[p]}
          </button>
        ))}
        <div className="text-center">
          <button type="button" className={linkBtn} onClick={() => setReview(false)}>Usar outro CNPJ</button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form onSubmit={submit} className="space-y-5" data-testid="corp-cnpj-form">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Qual é o CNPJ da sua empresa?</h1>
          <p className="mt-2 text-sm text-white/60">Usamos o CNPJ para mostrar o painel certo para o seu tipo de canal.</p>
        </div>

        <label className="block text-xs font-medium text-white/70">CNPJ
          <input className={`${field} mt-2`} inputMode="text" autoComplete="off" maxLength={18} placeholder="00.000.000/0000-00" required value={cnpjInput} onChange={(e) => setCnpjInput(formatCnpj(e.target.value))} />
        </label>

        {busy && <p role="status" className="text-sm text-white/70">Consultando o CNPJ...</p>}
        <AuthAlert msg={msg} />

        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? "Consultando..." : "Continuar"}
        </button>
      </form>
    </AuthShell>
  );
}

// Entrada de usuarios ja cadastrados (rota /entrar): e-mail e senha, ou Google.
export default function Entrar() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(() => hasSession());
  const googleEl = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // destino depois do login: o que o usuário tentou abrir, validado (sem sair do app)
  const destino = safeInternalPath(params.get("returnUrl"));

  // empresa (?mode=corp): depois do login pede o CNPJ, em vez de ir para o destino
  const isCorp = params.get("mode") === "corp";
  // o cadastro recebe os mesmos parâmetros, para a conta nova continuar no mesmo caminho
  const query = params.toString();
  const cadastroUrl = query ? `/cadastro?${query}` : "/cadastro";

  // login concluído (ou já logado): vai direto para o destino, sem tela intermediária
  useEffect(() => { if (ok && !isCorp) navigate(destino, { replace: true }); }, [ok, isCorp, navigate, destino]);

  const handleGoogle = async (credential: string) => {
    setMsg("");
    setBusy(true);
    try {
      const r = await fetch(`${getBackendUrl()}/api/account/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        saveToken(d.token);
        setOk(true);
        return;
      }
      if (r.status === 409 && d.needsSignup) {
        // conta nova: segue para o cadastro, que pede aceite e localizacao
        sessionStorage.setItem(GOOGLE_PENDING_KEY, JSON.stringify({ credential, email: d.email, name: d.name || "" }));
        navigate(cadastroUrl);
        return;
      }
      setMsg(d.error || "Não foi possível entrar com o Google.");
    } catch {
      setMsg("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const handlerRef = useRef(handleGoogle);
  handlerRef.current = handleGoogle;

  useEffect(() => {
    if (ok || !GOOGLE_CLIENT_ID || !googleEl.current) return;
    renderGoogleButton(googleEl.current, (c) => handlerRef.current(c)).catch(() => setMsg("Não foi possível carregar o botão do Google. Use e-mail e senha."));
  }, [ok]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      const r = await fetch(`${getBackendUrl()}/api/account/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(d.error || "Não foi possível entrar."); return; }
      saveToken(d.token);
      setPassword("");
      setOk(true);
    } catch {
      setMsg("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  if (ok && isCorp) return <CorpCnpj />;

  // login concluído sem empresa: a tela já foi trocada pelo efeito acima
  if (ok) return null;

  return (
    <AuthShell>
      <form onSubmit={submit} className="space-y-5">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Bem-vindo de volta!</h1>
          <p className="mt-2 text-sm text-white/60">Entre para ver o feed da sua rede.</p>
        </div>

        <label className="block text-xs font-medium text-white/70">E-mail
          <input className={`${field} mt-2`} type="email" autoComplete="email" placeholder="exemplo@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-xs font-medium text-white/70">Senha
          <PasswordInput aria-label="Senha" autoComplete="current-password" placeholder="Sua senha" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>

        <div className="text-right">
          <Link to={query ? `/recuperar?${query}` : "/recuperar"} className="text-xs text-white/60 hover:text-white">Esqueceu a senha?</Link>
        </div>

        <AuthAlert msg={msg} />

        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? "Entrando..." : "Entrar"}
        </button>

        {GOOGLE_CLIENT_ID && (
          <>
            <div className="flex items-center gap-3 text-[11px] text-white/40"><span className="h-px flex-1 bg-white/10" />Ou<span className="h-px flex-1 bg-white/10" /></div>
            <div ref={googleEl} className="flex justify-center" />
          </>
        )}

        <p className="text-sm text-white/60 text-center">
          Não tem conta? <Link to={cadastroUrl} className="font-semibold text-[#FFE14D]">Cadastre-se</Link>
        </p>
      </form>
    </AuthShell>
  );
}
