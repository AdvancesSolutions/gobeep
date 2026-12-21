// Destino pós-login. Só aceita caminho interno do próprio app (ex.: "/painel?x=1"), para não abrir redirecionamento para outro site.
const DEFAULT_AFTER_LOGIN = "/painel";
const NEVER_RETURN_TO = ["/entrar", "/cadastro", "/recuperar", "/redefinir"];

export function safeInternalPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_AFTER_LOGIN;
  let decoded = raw;
  try { decoded = decodeURIComponent(raw); } catch { return DEFAULT_AFTER_LOGIN; }
  // precisa começar com uma barra só, sem barra invertida nem esquema
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("\\") || /^\/+[a-z]+:/i.test(decoded)) {
    return DEFAULT_AFTER_LOGIN;
  }
  const path = decoded.split("?")[0].toLowerCase();
  if (NEVER_RETURN_TO.some((p) => path === p || path.startsWith(p + "/"))) return DEFAULT_AFTER_LOGIN;
  return decoded;
}

export function loginUrlFor(path: string): string {
  return `/entrar?returnUrl=${encodeURIComponent(safeInternalPath(path))}`;
}
