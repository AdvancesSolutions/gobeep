import { useState, type InputHTMLAttributes } from "react";
import { useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

// Volta para o site público: a home, ou a página corp quando a entrada veio de /corp (?mode=corp).
const SITE_HOME = "https://gobeep.com.br";
const SITE_CORP = "https://gobeep.com.br/corp";

// Mesmo padrão visual para todas as etapas depois do login: fotos à esquerda, formulário à direita.
export const field = "w-full rounded-xl bg-[#15161c] border border-[#2a2c35] px-4 py-3 text-white text-sm outline-none focus:border-[#FFB300]";
export const primaryBtn = "w-full rounded-xl bg-gradient-to-r from-[#FFE14D] to-[#FFB300] text-black font-bold py-3.5 disabled:opacity-50";
export const linkBtn = "text-sm text-white/60 underline underline-offset-4";

// Fotos do tema da tela de login. Cada legenda fala do que a foto mostra (a foto fica ligada ao texto).
const LOGIN_PHOTOS = [
  { src: "/images/gobeep/foto-capa.jpg", caption: "Sua TV e seu rádio agora interativos" },
  { src: "/images/gobeep/foto-enquete.jpg", caption: "Vote em enquetes ao vivo" },
  { src: "/images/gobeep/foto-espectador.jpg", caption: "Participe da programação" },
  { src: "/images/gobeep/foto-ouvinte.jpg", caption: "Ouça e participe pelo celular" },
  { src: "/images/gobeep/foto-no-ar.jpg", caption: "Ao vivo, no ar" },
];

// Coluna visual (70% no computador, em cima no celular). Se a foto não carregar, fica o fundo com a legenda.
function LoginVisual() {
  const [photo] = useState(() => LOGIN_PHOTOS[Math.floor(Math.random() * LOGIN_PHOTOS.length)]);
  const [broken, setBroken] = useState(false);
  return (
    <div className="relative h-[40vh] lg:h-auto lg:min-h-screen lg:w-[70%] shrink-0 overflow-hidden bg-gradient-to-br from-[#2a1f05] via-[#15161c] to-[#0a0a0c]">
      {!broken && (
        <img src={photo.src} alt={photo.caption} onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <p className="absolute bottom-6 left-6 right-6 text-2xl lg:text-4xl font-extrabold text-white drop-shadow-lg">{photo.caption}</p>
    </div>
  );
}

// Moldura única de todas as telas de entrada (login, cadastro, CNPJ, escolha de painel).
export function AuthShell({ children }: { children: React.ReactNode }) {
  const { search } = useLocation();
  const backHref = new URLSearchParams(search).get("mode") === "corp" ? SITE_CORP : SITE_HOME;
  const backLabel = backHref === SITE_CORP ? "Voltar para a página corp" : "Voltar para a página principal";
  return (
    <div className="min-h-screen flex flex-col lg:flex-row font-sans bg-[#0a0a0c]">
      <LoginVisual />
      <div className="flex-1 lg:flex-none lg:w-[30%] flex items-center justify-center p-6 bg-gradient-to-b from-[#15161c] to-[#0a0a0c]">
        <div className="w-full max-w-md space-y-5 text-white">
          <a href={backHref} className="inline-block text-sm text-white/60 hover:text-white underline underline-offset-4">← {backLabel}</a>
          {children}
        </div>
      </div>
    </div>
  );
}

// Alerta único das telas de entrada: mesmo lugar e mesmo estilo em todas as etapas.
export function AuthAlert({ msg }: { msg: string }) {
  return msg ? <div role="alert" className="text-sm text-red-300">{msg}</div> : null;
}

// Campo de senha com o olho para mostrar ou esconder o que foi digitado.
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className">) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <span className="relative mt-2 block">
      <input {...props} type={show ? "text" : "password"} className={`${field} pr-12`} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Esconder senha" : "Mostrar senha"} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-white/50 hover:text-white">
        <Icon size={18} />
      </button>
    </span>
  );
}
