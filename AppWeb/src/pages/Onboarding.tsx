import { Link } from "react-router-dom";
import { hasSession } from "../lib/auth";

// Onboarding publico: /bem-vindo (entrada a partir do site) -> /cadastro -> /pronto.

const wrap = "min-h-screen bg-[#07090E] flex items-center justify-center p-6 font-sans text-white";
const card = "w-full max-w-lg space-y-6 rounded-2xl border border-white/10 bg-[#0c0f17] p-6";
const btn = "block w-full text-center rounded-lg py-2.5 font-semibold";

export function Bemvindo() {
  const steps = [
    { n: "1", t: "Crie sua conta", d: "E-mail e senha. Sua cidade ajuda a mostrar as emissoras da sua região." },
    { n: "2", t: "Use o GPS ou escolha a cidade", d: "Se o celular ou o navegador der a localização, usamos ela para confirmar sua cidade." },
    { n: "3", t: "Conecte a sua TV", d: "Abra o Beep na TV e use o código de pareamento no app." },
  ];
  return (
    <div className={wrap}>
      <div className={card}>
        <div>
          <h1 className="text-3xl font-bold text-amber-400">Bem-vindo ao Beep</h1>
          <p className="mt-2 text-sm text-white/60">Leve a sua TV e o seu celular para o mesmo lugar. Leva dois minutos para começar.</p>
        </div>
        <ol className="space-y-4">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-black">{s.n}</span>
              <div>
                <div className="font-semibold">{s.t}</div>
                <div className="text-xs text-white/60">{s.d}</div>
              </div>
            </li>
          ))}
        </ol>
        <Link to="/cadastro" className={`${btn} bg-amber-400 text-black`}>Criar conta</Link>
        <Link to="/entrar" className={`${btn} border border-white/10 text-white/80`}>Já tenho conta</Link>
        <p className="text-[11px] text-white/40 text-center">Ao continuar, você concorda com os <Link to="/termos" className="underline">termos</Link> e o <Link to="/privacidade" className="underline">aviso de privacidade</Link>.</p>
      </div>
    </div>
  );
}

export function Pronto() {
  const logado = hasSession();
  return (
    <div className={wrap}>
      <div className={card}>
        <div>
          <h1 className="text-3xl font-bold text-amber-400">Tudo pronto</h1>
          <p className="mt-2 text-sm text-white/60">
            {logado ? "Sua conta está criada e conectada neste navegador." : "Sua conta foi criada. Entre para continuar."}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 p-4 space-y-2 text-sm">
          <div className="font-semibold">Próximo passo: conectar a TV</div>
          <p className="text-white/60 text-xs">Na TV, abra o Beep e veja o código de pareamento. No aplicativo do celular, informe esse código. A ligação entre a conta e a TV ainda está em construção.</p>
        </div>
        {logado
          ? <Link to="/entrar" className={`${btn} border border-white/10 text-white/80`}>Trocar de conta</Link>
          : <Link to="/entrar" className={`${btn} bg-amber-400 text-black`}>Entrar</Link>}
      </div>
    </div>
  );
}
