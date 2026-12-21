// Módulo de autenticação do app: único lugar que lê, grava e limpa a sessão no AsyncStorage.
// As chaves vêm de src/config/session.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOKEN_KEY, ACCOUNT_KEY } from '../config/session';

export async function getStoredToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveSession(token: string, user: any): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(user));
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, ACCOUNT_KEY]);
}
