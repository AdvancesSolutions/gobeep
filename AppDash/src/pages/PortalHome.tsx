import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { adminLogin } from "../lib/adminApi";

const field = "w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3.5 text-base text-white outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500";

export default function PortalHome() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>(state?.notice || "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminLogin(user.trim(), password);
      navigate("/map", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07070c] px-5 py-10 text-white">
      <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-5 rounded-3xl border border-white/10 bg-[#0d0d15] p-8">
        <div>
          <img src="/favicon-beep.ico" alt="" className="mb-4 h-12 w-12" />
          <h1 className="text-2xl font-black">Mapa de audiência</h1>
          <p className="mt-1 text-sm text-white/65">Entre com o usuário e a senha do painel gerencial do Beep.</p>
        </div>
        {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-300">{error}</div>}
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-white/75">
          Usuário
          <input className={field} required autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="senha" className="text-sm font-semibold text-white/75">Senha</label>
          <div className="relative">
            <input id="senha" className={`${field} pr-14`} type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Esconder senha" : "Mostrar senha"} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-white/60">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={busy} className="flex items-center justify-center gap-2 rounded-xl bg-yellow-500 py-4 font-black text-black hover:bg-yellow-400 disabled:opacity-50">
          {busy ? "Entrando..." : <>Entrar <ArrowRight size={16} /></>}
        </button>
      </form>
    </main>
  );
}
