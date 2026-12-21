import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useTVSocket } from '../src/contexts/SocketContext';

/**
 * Deep link beepapp://watch?channel=ID — compartilhamento de canal vindo da
 * TV ("Assista comigo") ou de fora do app. Troca o canal na TV pareada e
 * retorna ao fluxo normal.
 */
export default function WatchFromLink() {
  const params = useLocalSearchParams<{ channel?: string }>();
  const { changeChannelById, pairStatus } = useTVSocket();
  const appliedRef = useRef(false);

  useEffect(() => {
    if (appliedRef.current) return;
    appliedRef.current = true;
    const channel = params.channel ? String(params.channel) : '';
    if (channel && pairStatus === 'paired') {
      changeChannelById(channel);
    }
    const t = setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' }}>
      <ActivityIndicator size="large" color="#ffcc00" />
    </View>
  );
}
