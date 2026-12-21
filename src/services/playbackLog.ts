import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getServerUrl } from '../config/server';

/**
 * Registro anônimo de reprodução de TV para medição de audiência.
 * Só envia se o usuário aceitou (LGPD). Sem identificador pessoal, sem microfone.
 */
const CONSENT_KEY = 'beep.playbackConsent.v1';
type Consent = 'granted' | 'denied';

export async function getPlaybackConsent(): Promise<Consent | null> {
  const v = await AsyncStorage.getItem(CONSENT_KEY).catch(() => null);
  return v === 'granted' || v === 'denied' ? v : null;
}

export async function setPlaybackConsent(v: Consent): Promise<void> {
  await AsyncStorage.setItem(CONSENT_KEY, v).catch(() => {});
}

function askConsent(): Promise<Consent> {
  return new Promise((resolve) => {
    Alert.alert(
      'Medição de audiência',
      'Podemos registrar, de forma anônima, o canal que você assiste no app para medir audiência? Você pode recusar.',
      [
        { text: 'Não', style: 'cancel', onPress: () => resolve('denied') },
        { text: 'Aceitar', onPress: () => resolve('granted') },
      ],
      { cancelable: false },
    );
  });
}

/** Chamado quando um canal de TV começa a tocar dentro do app. */
export async function recordTvPlayback(channel: string, category: string): Promise<void> {
  try {
    let consent = await getPlaybackConsent();
    if (consent === null) {
      consent = await askConsent();
      await setPlaybackConsent(consent);
    }
    if (consent !== 'granted') return;
    await fetch(`${getServerUrl()}/api/events/playback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'tv',
        channel: channel.slice(0, 120),
        category: category.slice(0, 60),
        ts: Date.now(),
      }),
    });
  } catch {
    // falha de rede não deve interromper a reprodução
  }
}
