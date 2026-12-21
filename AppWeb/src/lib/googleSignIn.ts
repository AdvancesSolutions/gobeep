// Botao "Continuar com Google" (Google Identity Services).
// Usa so o ID do cliente publico (VITE_GOOGLE_CLIENT_ID). Nunca a chave secreta.
// O token recebido vai ao servidor, que confere no Google antes de criar ou entrar na conta.

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || "";

let gisLoading: Promise<void> | null = null;

export function loadGis(): Promise<void> {
  const g = (window as any).google;
  if (g && g.accounts && g.accounts.id) return Promise.resolve();
  if (!gisLoading) {
    gisLoading = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { gisLoading = null; reject(new Error("gsi")); };
      document.head.appendChild(s);
    });
  }
  return gisLoading;
}

export async function renderGoogleButton(el: HTMLElement, onCredential: (credential: string) => void, width = 320): Promise<void> {
  await loadGis();
  const id = (window as any).google.accounts.id;
  id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (r: { credential: string }) => onCredential(r.credential),
    auto_select: true, // quem ja autorizou entra sem ver a tela de permissoes de novo
    cancel_on_tap_outside: true,
  });
  el.innerHTML = "";
  id.prompt();
  id.renderButton(el, { theme: "filled_black", size: "large", text: "continue_with", shape: "pill", width, locale: "pt-BR" });
}
