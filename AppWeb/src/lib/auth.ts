// Módulo de autenticação da web: único lugar que lê, grava e limpa a sessão no localStorage.
// As chaves vêm de lib/session.ts. Os chamadores de login (Entrar, Cadastro) continuam fazendo o fetch.
import { TOKEN_KEY, REF_KEY } from "./session";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function hasSession(): boolean {
  return !!localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function getRefCode(): string | null {
  return localStorage.getItem(REF_KEY);
}

export function clearRefCode(): void {
  localStorage.removeItem(REF_KEY);
}
