// Recuperação de senha (/recuperar): pede o e-mail, depois o código de 6 números e a nova senha.
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getBackendUrl } from "../services/backendUrl";
import { saveToken } from "../lib/auth";
import { AuthAlert, AuthShell, PasswordInput, field, linkBtn, primaryBtn } from "../components/AuthShell";

async function post(path: string, body: object): Promise<{ data?: { token?: string }; error?: string }> {
  try {
    const r = await fetch(`${getBackendUrl()}/api/account/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { data: d } : { error: d.error || "Não foi possível completar o pedido." };
  } catch {
    return { error: "Sem conexão com o servidor. Tente de novo." };
  }
}

export function Recuperar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const query = params.toString();
  const entrarUrl = query ? `/entrar?${query}` : "/entrar";

  const askCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const r = await post("forgot", { email });
    setBusy(false);
    if (r.error) setMsg(r.error);
    else setSent(true);
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setMsg("Digite os 6 números do código.");
    if (password.length < 8) return setMsg("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== password2) return setMsg("A confirmação da senha não confere.");
    setMsg("");
    setBusy(true);
    const r = await post("reset", { email, code, password });
    setBusy(false);
    if (!r.data?.token) return setMsg(r.error || "Não foi possível completar o pedido.");
    saveToken(r.data.token);
    // já com sessão, /entrar leva direto ao destino (ou ao CNPJ, se for empresa)
    navigate(entrarUrl, { replace: true });
  };

  const askAgain = () => {
    setSent(false);
    setCode("");
    setMsg("");
  };

  if (sent) {
    return (
      <AuthShell>
        <form onSubmit={changePassword} className="space-y-5">
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight">Crie uma nova senha</h1>
            <p role="status" className="mt-2 text-sm text-white/60">Se houver uma conta com {email}, o código chega em instantes e vale por 15 minutos. Olhe também o spam.</p>
          </div>
          <label className="block text-xs font-medium text-white/70">Código de 6 números
            <input className={`${field} mt-2 text-center text-xl tracking-[0.4em]`} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </label>
          <label className="block text-xs font-medium text-white/70">Nova senha (mínimo 8 caracteres)
            <PasswordInput aria-label="Nova senha (mínimo 8 caracteres)" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="block text-xs font-medium text-white/70">Repita a nova senha
            <PasswordInput aria-label="Repita a nova senha" autoComplete="new-password" required value={password2} onChange={(e) => setPassword2(e.target.value)} />
          </label>
          <AuthAlert msg={msg} />
          <button type="submit" disabled={busy} className={primaryBtn}>{busy ? "Salvando..." : "Salvar e entrar"}</button>
          <p className="text-center"><button type="button" className={linkBtn} onClick={askAgain}>Pedir outro código</button></p>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form onSubmit={askCode} className="space-y-5">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Esqueceu a senha?</h1>
          <p className="mt-2 text-sm text-white/60">Digite seu e-mail e enviaremos um código para criar outra.</p>
        </div>
        <label className="block text-xs font-medium text-white/70">E-mail
          <input className={`${field} mt-2`} type="email" autoComplete="email" placeholder="exemplo@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <AuthAlert msg={msg} />
        <button type="submit" disabled={busy} className={primaryBtn}>{busy ? "Enviando..." : "Enviar código"}</button>
        <p className="text-center"><Link to={entrarUrl} className={linkBtn}>Voltar para o login</Link></p>
      </form>
    </AuthShell>
  );
}
