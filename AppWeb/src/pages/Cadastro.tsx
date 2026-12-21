import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getBackendUrl } from "../services/backendUrl";
import { renderGoogleButton, GOOGLE_CLIENT_ID } from "../lib/googleSignIn";
import { TOKEN_KEY, REF_KEY, GOOGLE_PENDING_KEY } from "../lib/session";
import { safeInternalPath } from "../lib/returnUrl";
import { AuthAlert, AuthShell, PasswordInput, field, linkBtn, primaryBtn } from "../components/AuthShell";

// Cadastro publico de usuarios do Beep (rota /cadastro).
// Dois caminhos: e-mail + senha, ou "Continuar com Google".
// Quem entra com Google e ainda nao tem conta aceita os termos e informa a localizacao, sem senha.
// Se o navegador der a posicao GPS, ela vai junto com a precisao em metros.

const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
// Chaves de sessão vêm de lib/session.ts (re-exportadas para os demais arquivos da web).
export { TOKEN_KEY, REF_KEY, GOOGLE_PENDING_KEY };

type Gps = { lat: number; lon: number; accuracyM: number };
type Pending = { credential: string; email: string; name: string };

function readPending(): Pending | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(GOOGLE_PENDING_KEY) || "null");
    return p && p.credential && p.email ? p : null;
  } catch { return null; }
}

export default function Cadastro() {
  // convite: guarda o codigo do link ate a conta ser criada
  const [params] = useSearchParams();
  const ref = params.get("ref");
  if (ref) localStorage.setItem(REF_KEY, ref);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [consent, setConsent] = useState(false);
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsMsg, setGpsMsg] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(() => readPending());
  const googleEl = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  // conta criada: empresa segue para o CNPJ; os demais vão direto ao destino
  const query = params.toString();
  const entrarUrl = query ? `/entrar?${query}` : "/entrar";
  const destino = params.get("mode") === "corp" ? "/entrar?mode=corp" : safeInternalPath(params.get("returnUrl"));

  const askGps = () => {
    setGpsMsg("");
    if (!navigator.geolocation) { setGpsMsg("Este navegador não informa a localização. Escolha a cidade abaixo."); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy) });
        setGpsMsg(`Localização recebida (precisão de ${Math.round(p.coords.accuracy)} m).`);
      },
      () => setGpsMsg("Permissão negada ou localização indisponível. Escolha a cidade abaixo."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  const locationPayload = () => (gps
    ? { mode: "gps", city: city.trim(), uf, lat: gps.lat, lon: gps.lon, accuracyM: gps.accuracyM }
    : { mode: "manual", city: city.trim(), uf });

  // Login com Google: entra se a conta existe; senao pede o passo de aceite e localizacao.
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
        localStorage.setItem(TOKEN_KEY, d.token);
        sessionStorage.removeItem(GOOGLE_PENDING_KEY);
        navigate(destino, { replace: true });
        return;
      }
      if (r.status === 409 && d.needsSignup) {
        const p = { credential, email: d.email, name: d.name || "" };
        sessionStorage.setItem(GOOGLE_PENDING_KEY, JSON.stringify(p));
        setPending(p);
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
    if (pending || !GOOGLE_CLIENT_ID || !googleEl.current) return;
    renderGoogleButton(googleEl.current, (c) => handlerRef.current(c)).catch(() => setMsg("Não foi possível carregar o botão do Google. Use e-mail e senha."));
  }, [pending]);

  // Cadastro com e-mail e senha
  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (password.length < 8) return setMsg("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== password2) return setMsg("A confirmação da senha não confere.");
    if (!consent) return setMsg("Aceite os termos para continuar.");
    if (!city.trim() || !uf) return setMsg("Informe a cidade e a UF.");
    setBusy(true);
    try {
      const r = await fetch(`${getBackendUrl()}/api/account/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, consent, location: locationPayload() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(d.error || "Não foi possível fazer o cadastro."); return; }
      localStorage.setItem(TOKEN_KEY, d.token);
      navigate(destino, { replace: true });
    } catch {
      setMsg("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  // Conta nova pelo Google: so aceite e localizacao
  const submitGoogleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (!pending) return;
    if (!consent) return setMsg("Aceite os termos para continuar.");
    if (!city.trim() || !uf) return setMsg("Informe a cidade e a UF.");
    setBusy(true);
    try {
      const r = await fetch(`${getBackendUrl()}/api/account/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: pending.credential, consent, location: locationPayload() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(d.error || "Não foi possível criar a conta."); return; }
      localStorage.setItem(TOKEN_KEY, d.token);
      sessionStorage.removeItem(GOOGLE_PENDING_KEY);
      navigate(destino, { replace: true });
    } catch {
      setMsg("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const cancelPending = () => {
    sessionStorage.removeItem(GOOGLE_PENDING_KEY);
    setPending(null);
    setMsg("");
  };

  const locationBlock = (
    <>
      <div className="rounded-xl border border-[#2a2c35] p-4 space-y-3">
        <div className="text-xs text-white/60">Localização inicial</div>
        <button type="button" onClick={askGps} className="w-full rounded-xl border border-[#2a2c35] bg-[#15161c] px-4 py-3 text-sm hover:border-[#FFB300]">
          {gps ? "Localização obtida: trocar" : "Usar minha localização (GPS)"}
        </button>
        {gpsMsg && <div className="text-xs text-white/60">{gpsMsg}</div>}
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-2 block text-xs font-medium text-white/70">Cidade
            <input className={`${field} mt-2`} required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex.: Valinhos" />
          </label>
          <label className="block text-xs font-medium text-white/70">UF
            <select className={`${field} mt-2`} required value={uf} onChange={(e) => setUf(e.target.value)}>
              <option value="">--</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
        </div>
      </div>
      <label className="flex items-start gap-2 text-xs text-white/70">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>Li e aceito os <Link to="/termos" className="underline text-[#FFE14D]">termos de uso</Link> e o <Link to="/privacidade" className="underline text-[#FFE14D]">aviso de privacidade</Link> do Beep.</span>
      </label>
    </>
  );

  if (pending) {
    return (
      <AuthShell>
        <form onSubmit={submitGoogleSignup} className="space-y-5">
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight">Quase pronto</h1>
            <p className="mt-2 text-sm text-white/60">Conta Google: <span className="text-white">{pending.email}</span>. Falta só aceitar os termos e informar sua cidade.</p>
          </div>
          {locationBlock}
          <AuthAlert msg={msg} />
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? "Criando conta..." : "Criar conta"}
          </button>
          <button type="button" onClick={cancelPending} className={`${linkBtn} w-full`}>Usar outra conta</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form onSubmit={submitPassword} className="space-y-5">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Criar conta no Beep</h1>
          <p className="mt-2 text-sm text-white/60">Precisamos da sua cidade para mostrar as emissoras e os eventos da sua região.</p>
        </div>

        {GOOGLE_CLIENT_ID && (
          <>
            <div ref={googleEl} className="flex justify-center" />
            <div className="flex items-center gap-3 text-[11px] text-white/40"><span className="h-px flex-1 bg-white/10" />ou com e-mail<span className="h-px flex-1 bg-white/10" /></div>
          </>
        )}

        <label className="block text-xs font-medium text-white/70">E-mail
          <input className={`${field} mt-2`} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-xs font-medium text-white/70">Senha (mínimo 8 caracteres)
          <PasswordInput aria-label="Senha (mínimo 8 caracteres)" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="block text-xs font-medium text-white/70">Repita a senha
          <PasswordInput aria-label="Repita a senha" autoComplete="new-password" required value={password2} onChange={(e) => setPassword2(e.target.value)} />
        </label>

        {locationBlock}

        <AuthAlert msg={msg} />

        <p className="text-sm text-white/60 text-center">Já tem conta? <Link to={entrarUrl} className="font-semibold text-[#FFE14D]">Entrar</Link></p>

        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? "Criando conta..." : "Criar conta"}
        </button>
      </form>
    </AuthShell>
  );
}
