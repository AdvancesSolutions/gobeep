import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, useColorScheme } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useTVSocket } from '../src/contexts/SocketContext';
import { QrCode, CheckCircle2, AlertCircle, Tv } from 'lucide-react-native';

/**
 * Deep link beepapp://sync?pin=XXXXXX — aberto quando o usuário escaneia o
 * QR Code da TV pela câmera do sistema (fora do scanner interno do app).
 * O pareamento acontece pelo SocketContext e, em seguida, o app segue para
 * a tela principal já vinculado à TV.
 */
export default function SyncFromQr() {
  const params = useLocalSearchParams<{ pin?: string }>();
  const { pairTV, pairStatus, pairError, connected } = useTVSocket();
  const [invalid, setInvalid] = useState(false);
  const startedRef = useRef(false);

  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const fg = isDark ? '#ffffff' : '#000000';
  const sub = isDark ? '#888888' : '#666666';

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const raw = String(params.pin || '').trim().slice(0, 6);
    if (!/^\d{6}$/.test(raw)) {
      setInvalid(true);
      return;
    }
    pairTV(raw)
      .then((ok) => {
        if (ok) setTimeout(() => router.replace('/'), 1200);
      })
      .catch(() => setInvalid(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goHome = () => router.replace('/');

  return (
    <View style={{ flex: 1, backgroundColor: isDark ? '#000' : '#fff', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      {invalid || pairStatus === 'error' ? (
        <>
          <AlertCircle size={48} color="#ef4444" />
          <Text style={{ color: fg, fontSize: 18, fontWeight: '800', marginTop: 16, textAlign: 'center' }}>
            Código de vinculação inválido
          </Text>
          <Text style={{ color: sub, fontSize: 14, marginTop: 8, textAlign: 'center' }}>
            {invalid ? 'O QR Code não contém um PIN válido de 6 dígitos.' : pairError || 'Não foi possível parear com a TV.'}
          </Text>
          <TouchableOpacity onPress={goHome} style={{ marginTop: 24, backgroundColor: '#ffcc00', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999 }}>
            <Text style={{ color: '#000', fontWeight: '800' }}>Voltar</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color="#ffcc00" />
          <Text style={{ color: fg, fontSize: 18, fontWeight: '800', marginTop: 20, textAlign: 'center' }}>
            Vinculando à TV…
          </Text>
          <Text style={{ color: sub, fontSize: 14, marginTop: 8, textAlign: 'center' }}>
            PIN: {String(params.pin || '').slice(0, 6)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 8 }}>
            {connected ? <CheckCircle2 size={16} color="#22c55e" /> : <Tv size={16} color={sub} />}
            <Text style={{ color: sub, fontSize: 12 }}>
              {connected ? 'Servidor conectado' : 'Conectando ao servidor…'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 32, opacity: 0.7, gap: 8 }}>
            <QrCode size={16} color={sub} />
            <Text style={{ color: sub, fontSize: 12 }}>BeepApp</Text>
          </View>
        </>
      )}
    </View>
  );
}
