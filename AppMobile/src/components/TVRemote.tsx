import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, FlatList, Share, Dimensions, StyleSheet, ActivityIndicator } from 'react-native';
import { Tv, QrCode, Zap, RefreshCw, Radio, Check, Copy, X, Key, Share2, Sparkles, Trophy, Wifi, AlertCircle, CheckCircle2, Sliders, MessageSquare, Play, Pause, Volume2, VolumeX, Heart, Flame, Scan, Camera } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown, SlideInDown, SlideOutDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTVSocket } from '../contexts/SocketContext';
import { usePoints } from '../../contexts/PointsContext';
import { PageHeader } from '../../components/PageHeader';
import PairingContainer from './PairingContainer';
import { ShopTheLookNotification } from './ShopTheLookNotification';
import { FxEnergyBooster } from './FxEnergyBooster';

const EMOJIS = ['❤️', '🧡', '💛', '💚', '💙', '💜', '🌈', '🎨'];

export const TVRemote = () => {
  const { width } = Dimensions.get('window');
  const {
    connected,
    pairedRoom,
    pairStatus,
    pairError,
    tvOnline,
    sendReaction,
    changeChannelById,
    requestChannels,
    channels,
    sendChat,
    chatMessages,
    favorites,
    toggleFavorite,
    sendControl,
    sendPip,
    sendCameraPtz,
    votePoll,
    castVote,
    sendKey,
    nowWatching,
    setNowWatching,
    reactionFeed,
    stats,
    getStats,
    beepix,
    getBeepix,
    autoPair,
    pairedTVs,
    activePin,
    selectTV,
    resetPair,
    sendMouse,
    sendMouseClick,
    adState,
  } = useTVSocket();

  const { totalPoints } = usePoints();
  const [chatText, setChatText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'remote' | 'channels' | 'chat' | 'stats'>('remote');
  const [showTrackpad, setShowTrackpad] = useState(false);
  const trackpadTouchRef = React.useRef<{ x: number; y: number } | null>(null);
  const trackpadTsRef = React.useRef<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [camOn, setCamOn] = useState(false);
  const [camPos, setCamPos] = useState('br');
  const [camSize, setCamSize] = useState('m');
  const [camBlack, setCamBlack] = useState(false);
  const [camLens, setCamLens] = useState(0);

  // Glare Animation Effect
  const glareX = useSharedValue(-width);
  useEffect(() => {
    glareX.value = withRepeat(
      withSequence(
        withTiming(width * 1.5, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(-width, { duration: 0 }),
        withTiming(-width, { duration: 4000 })
      ),
      -1,
      false
    );
  }, []);

  const glareStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: glareX.value }, { skewX: '-12deg' }],
  }));

  // Pulsing Dot Animation
  const dotAnim = useSharedValue(0);
  useEffect(() => {
    dotAnim.value = withRepeat(
      withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + dotAnim.value * 0.4 }],
    opacity: 1 - dotAnim.value * 0.4,
  }));

  // Toast quando o status da TV muda
  const prevOnline = React.useRef(tvOnline);
  useEffect(() => {
    if (prevOnline.current !== tvOnline) {
      prevOnline.current = tvOnline;
      setToast(tvOnline ? '📺 TV Online!' : '📴 TV Offline');
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
  }, [tvOnline]);

  useEffect(() => {
    if (tvOnline) requestChannels();
  }, [tvOnline, requestChannels]);

  const shareChannel = async (ch: { id: string; name: string }) => {
    if (!ch?.id) return;
    const link = `beepapp://watch?channel=${encodeURIComponent(ch.id)}`;
    try {
      await Share.share({ message: `Assista ${ch.name} na BeepApp TV: ${link}` });
    } catch {}
  };

  const send = () => {
    if (chatText.trim()) {
      sendChat(chatText);
      setChatText('');
    }
  };

  const isPaired = pairStatus === 'paired' || (pairedTVs && pairedTVs.length > 0);

  return (
    <View className="flex-1 bg-background">
      <PageHeader title={isPaired ? "Controle Remoto" : "Conectar TV"} totalPoints={totalPoints} />

      {toast && (
        <Animated.View
          entering={FadeInDown}
          className={`mx-4 mt-2 p-3 rounded-xl items-center ${tvOnline ? 'bg-green-600' : 'bg-red-600'}`}
        >
          <Text className="text-white font-bold text-sm">{toast}</Text>
        </Animated.View>
      )}

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* Connection Balance-style Card */}
        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="rounded-2xl overflow-hidden mb-5"
          style={{ elevation: 8, shadowColor: '#ffcc00', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 32 }}
        >
          <LinearGradient
            colors={['#ffcc00', '#ffcc00', '#d97706']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 20, position: 'relative' }}
          >
            <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '50%', backgroundColor: 'rgba(255,255,255,0.15)' }, glareStyle]} />

            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-2">
                <Tv size={18} color="rgba(0,0,0,0.8)" />
                <Text className="text-xs font-semibold uppercase tracking-wider text-black/70">STATUS DA CONEXÃO</Text>
              </View>
              <View className="flex-row items-center gap-1 bg-black/10 rounded-xl px-2.5 py-1">
                <Text className="text-[10px] font-bold text-black">
                  {tvOnline ? '🟢 ONLINE' : connected ? '🟡 PRONTO' : '🔴 OFFLINE'}
                </Text>
              </View>
            </View>

            <View className="mb-3">
              <Text className="text-3xl font-black text-black tracking-wider" numberOfLines={1}>
                {activePin ? `PIN: ${activePin}` : pairedRoom ? `SALA: ${pairedRoom}` : 'Pronto p/ Parear'}
              </Text>
              <Text className="text-xs font-bold text-black/60 mt-0.5">
                {isPaired ? 'TV pareada e pronta para comandos' : 'Digite o PIN exibido na tela da sua TV'}
              </Text>
            </View>

            <View className="flex-row gap-2 flex-wrap mt-1">
              <View className="flex-row items-center gap-1.5 bg-black/10 rounded-xl px-3 py-1.5">
                <Wifi size={12} color="#000" />
                <Text className="text-xs font-bold text-black/90">
                  {connected ? 'Socket Conectado' : 'Conectando WebSocket...'}
                </Text>
              </View>

              {pairedTVs.length > 0 && (
                <View className="flex-row items-center gap-1.5 bg-black/10 rounded-xl px-3 py-1.5">
                  <Tv size={12} color="#000" />
                  <Text className="text-xs font-bold text-black/90">{pairedTVs.length} TV(s) salva(s)</Text>
                </View>
              )}
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Quick Actions Grid */}
        <Animated.View entering={FadeInDown.delay(200).springify()} className="flex-row gap-3 mb-6">
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              autoPair();
            }}
            className="flex-1 flex-row items-center gap-3 bg-card rounded-xl p-4 border border-border/50"
          >
            <View className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
              <Zap size={18} color="#ffcc00" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-foreground">Auto-Parear</Text>
              <Text className="text-[10px] text-muted-foreground">Buscar na rede</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              getBeepix();
            }}
            className="flex-1 flex-row items-center gap-3 bg-card rounded-xl p-4 border border-border/50"
          >
            <View className="w-10 h-10 rounded-xl bg-blue-500/10 items-center justify-center">
              <RefreshCw size={18} color="#3b82f6" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-foreground">Sincronizar</Text>
              <Text className="text-[10px] text-muted-foreground">Atualizar dados</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* Section title & Pareamento */}
        {!isPaired && (
          <Animated.View entering={FadeInDown.delay(250).springify()} className="mb-6">
            <View className="flex-row items-center gap-2 mb-3">
              <Animated.View
                className="w-1.5 h-1.5 rounded-full bg-primary"
                style={[dotStyle, { shadowColor: '#ffcc00', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 4 }]}
              />
              <Text className="font-bold text-sm text-foreground">Parear Nova TV</Text>
            </View>

            <View className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm">
              <PairingContainer
                onPairSuccess={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }}
              />
            </View>
          </Animated.View>
        )}

        {/* TVs Pareadas / Dispositivos Conectados */}
        {pairedTVs.length > 0 && (
          <Animated.View entering={FadeInDown.delay(300).springify()} className="mb-6">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <Tv size={18} color="#ffcc00" />
                <Text className="font-bold text-sm text-foreground">TVs Salvas ({pairedTVs.length})</Text>
              </View>
              {isPaired && (
                <TouchableOpacity onPress={resetPair} className="bg-muted px-2.5 py-1 rounded-lg border border-border/50">
                  <Text className="text-[10px] font-bold text-foreground">+ Parear Outra</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {pairedTVs.map((t) => {
                const isActive = activePin === t.pin;
                return (
                  <TouchableOpacity
                    key={t.pin}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      selectTV(t.pin);
                    }}
                    className={`bg-card border rounded-2xl p-4 w-44 relative overflow-hidden ${
                      isActive ? 'border-primary bg-primary/10' : 'border-border/50'
                    }`}
                  >
                    {isActive && (
                      <View className="absolute top-0 right-0 bg-primary px-2 py-0.5 rounded-bl-lg">
                        <Text className="text-[9px] font-bold text-black uppercase">Ativa</Text>
                      </View>
                    )}
                    <Tv size={20} color={isActive ? '#ffcc00' : '#888'} className="mb-2" />
                    <Text className="font-bold text-foreground text-sm" numberOfLines={1}>{t.name}</Text>
                    <Text className="text-muted-foreground text-xs mt-1 font-mono">PIN: {t.pin}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}

        {/* Informações da TV & Controles (quando pareado) */}
        {isPaired && (
          <Animated.View entering={FadeInDown.delay(350).springify()} className="space-y-5">
            <View className="flex-row items-center gap-2 mb-2">
              <Sliders size={18} color="#ffcc00" />
              <Text className="font-bold text-sm text-foreground">Controle da TV</Text>
            </View>

            {/* Now Watching Card */}
            {nowWatching && (
              <View className="bg-card border border-primary/40 rounded-2xl p-4 mb-4">
                <Text className="text-xs font-bold text-primary uppercase">Assistindo Agora</Text>
                <Text className="text-lg font-black text-foreground mt-1">{nowWatching.name}</Text>
                <View className="flex-row gap-2 mt-3">
                  <TouchableOpacity
                    onPress={() => changeChannelById(nowWatching.channelId || '')}
                    className="flex-1 bg-primary py-2.5 rounded-xl items-center"
                  >
                    <Text className="text-black font-bold text-xs">▶ Ir para TV</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Canais Disponíveis na TV */}
            <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center gap-2">
                  <Radio size={16} color="#ffcc00" />
                  <Text className="text-xs font-bold text-foreground uppercase tracking-wider">Canais Disponíveis na TV</Text>
                </View>
                <TouchableOpacity onPress={requestChannels} className="bg-muted px-2.5 py-1 rounded-lg">
                  <Text className="text-[10px] font-bold text-primary">Atualizar 🔄</Text>
                </TouchableOpacity>
              </View>
              <View className="mb-3 bg-muted rounded-xl px-3 py-2 flex-row items-center border border-border/50">
                <TextInput
                  placeholder="Buscar canal..."
                  placeholderTextColor="#888"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  className="flex-1 text-sm text-foreground"
                />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {(channels.length > 0 ? channels : [
                  { id: 'cidade', name: 'Rádio Cidade FM' },
                  { id: 'globo', name: 'TV Globo' },
                  { id: 'band', name: 'Band FM' },
                  { id: 'sbt', name: 'SBT' },
                  { id: 'record', name: 'Record TV' },
                ])
                .filter(ch => ch.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .map((ch) => {
                  const isFav = favorites.some(f => f.id === ch.id);
                  return (
                    <TouchableOpacity
                      key={ch.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        changeChannelById(ch.id);
                      }}
                      className="bg-muted/60 border border-border/50 rounded-xl p-3 w-40 flex-col justify-between active:scale-95"
                    >
                      <View className="flex-row items-center justify-between mb-2">
                        <Tv size={18} color="#ffcc00" />
                        <TouchableOpacity
                          onPress={() => toggleFavorite(ch)}
                          className="w-8 h-8 rounded-full items-center justify-center bg-black/20"
                        >
                          <Heart size={14} color={isFav ? "#ef4444" : "#888"} fill={isFav ? "#ef4444" : "transparent"} />
                        </TouchableOpacity>
                      </View>
                      <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{ch.name}</Text>
                      <Text className="text-[10px] text-primary font-semibold mt-1">▶ Trocar na TV</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Atalho Inteligente: Leitor de Tela da TV por Câmera (OCR) */}
            <TouchableOpacity
              onPress={() => {
                try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
                router.push('/snap-scanner');
              }}
              className="bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border border-amber-400/40 rounded-2xl p-4 flex-row items-center justify-between mb-4 shadow-lg active:scale-[0.98]"
            >
              <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                <View className="w-12 h-12 rounded-xl bg-amber-400 items-center justify-center shadow-md">
                  <Scan size={24} color="#000000" strokeWidth={2.5} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-amber-400 font-black text-xs uppercase tracking-wider">Novo • OCR Inteligente</Text>
                    <Sparkles size={12} color="#ffcc00" />
                  </View>
                  <Text className="text-foreground font-black text-base mt-0.5">Escanear Tela da TV</Text>
                  <Text className="text-muted-foreground text-xs font-semibold mt-0.5">Detecta placares, enquetes e produtos instantaneamente</Text>
                </View>
              </View>
              <View className="w-8 h-8 rounded-full bg-amber-400/20 items-center justify-center">
                <Camera size={16} color="#ffcc00" />
              </View>
            </TouchableOpacity>

            {/* D-Pad Virtual */}
            <View className="bg-card border border-border/50 rounded-2xl p-5 items-center mb-4">
              <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">D-Pad Virtual</Text>
              
              <View className="items-center gap-2">
                <TouchableOpacity
                  onPress={() => sendKey('ArrowUp')}
                  className="w-14 h-14 bg-muted rounded-2xl items-center justify-center active:bg-primary/20"
                >
                  <Text className="text-foreground text-xl font-bold">▲</Text>
                </TouchableOpacity>

                <View className="flex-row gap-4 items-center">
                  <TouchableOpacity
                    onPress={() => sendKey('ArrowLeft')}
                    className="w-14 h-14 bg-muted rounded-2xl items-center justify-center active:bg-primary/20"
                  >
                    <Text className="text-foreground text-xl font-bold">◀</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    onPress={() => sendKey('Enter')}
                    className="w-14 h-14 bg-primary rounded-2xl items-center justify-center active:scale-95"
                  >
                    <Text className="text-black text-base font-black">OK</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => sendKey('ArrowRight')}
                    className="w-14 h-14 bg-muted rounded-2xl items-center justify-center active:bg-primary/20"
                  >
                    <Text className="text-foreground text-xl font-bold">▶</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => sendKey('ArrowDown')}
                  className="w-14 h-14 bg-muted rounded-2xl items-center justify-center active:bg-primary/20"
                >
                  <Text className="text-foreground text-xl font-bold">▼</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Ad CTA Banner (Sincronizado) */}
            {adState && (
              <Animated.View entering={FadeInDown.springify()} className="bg-[#ffcc00] border-2 border-[#1c1c1e] rounded-2xl p-5 mb-4 shadow-2xl relative overflow-hidden">
                <Animated.View className="absolute top-0 bottom-0 w-[150%] bg-white/20 pointer-events-none" style={glareStyle} />
                <View className="flex-row items-center justify-between relative z-10">
                  <View className="flex-1 mr-4">
                    <View className="flex-row items-center gap-1.5 mb-1">
                      <Sparkles size={14} color="#000" />
                      <Text className="text-black font-black text-[10px] uppercase tracking-widest">Oferta na TV!</Text>
                    </View>
                    <Text className="text-black/90 font-bold text-xs leading-tight">Você viu na TV, garanta agora pelo celular.</Text>
                  </View>
                  <TouchableOpacity 
                    onPress={() => {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      setToast('Oferta resgatada com sucesso!');
                      setTimeout(() => setToast(null), 4000);
                    }}
                    className="bg-black py-3 px-5 rounded-xl shadow-lg active:scale-95"
                  >
                    <Text className="text-[#ffcc00] font-black text-xs uppercase tracking-widest">Resgatar</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            )}

            {/* Magic Mouse (Trackpad) Button */}
            <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4 items-center">
              <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Magic Mouse</Text>
              <TouchableOpacity
                onPress={() => setShowTrackpad(true)}
                className="w-full bg-primary py-3 rounded-xl items-center shadow-sm"
              >
                <Text className="text-black font-black text-sm uppercase tracking-wider">Abrir Trackpad</Text>
              </TouchableOpacity>
            </View>

            {/* Player Controls */}
            <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
              <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Mídia & Volume</Text>
              <View className="flex-row justify-around gap-2 mb-3">
                <TouchableOpacity onPress={() => sendControl('play')} className="flex-1 bg-muted p-3 rounded-xl items-center flex-row justify-center gap-2">
                  <Play size={16} color="#ffcc00" />
                  <Text className="text-foreground font-bold text-xs">Play</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => sendControl('pause')} className="flex-1 bg-muted p-3 rounded-xl items-center flex-row justify-center gap-2">
                  <Pause size={16} color="#ffcc00" />
                  <Text className="text-foreground font-bold text-xs">Pause</Text>
                </TouchableOpacity>
              </View>
              <View className="flex-row justify-around gap-2">
                <TouchableOpacity onPress={() => sendControl('volup')} className="flex-1 bg-muted p-3 rounded-xl items-center flex-row justify-center gap-1">
                  <Volume2 size={16} color="#ffcc00" />
                  <Text className="text-foreground font-bold text-xs">Vol +</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => sendControl('voldown')} className="flex-1 bg-muted p-3 rounded-xl items-center flex-row justify-center gap-1">
                  <VolumeX size={16} color="#ffcc00" />
                  <Text className="text-foreground font-bold text-xs">Vol -</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Câmera Wi-Fi na TV (PiP): ligar e posicionar */}
            <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
              <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Câmera na TV</Text>
              <TouchableOpacity
                onPress={() => { const next = !camOn; setCamOn(next); sendPip({ on: next, pos: camPos, size: camSize, black: camBlack }); }}
                className={`${camOn ? 'bg-red-500' : 'bg-primary'} p-3 rounded-xl items-center flex-row justify-center gap-2 mb-3`}
              >
                <Camera size={18} color={camOn ? '#ffffff' : '#000000'} />
                <Text className={`${camOn ? 'text-white' : 'text-black'} font-black text-xs uppercase`}>{camOn ? 'Desligar câmera' : 'Ligar câmera na TV'}</Text>
              </TouchableOpacity>
              <Text className="text-[11px] text-muted-foreground mb-2 text-center">Lente da câmera</Text>
              <View className="flex-row gap-2 mb-3">
                {[0, 1, 2].map((n) => (
                  <TouchableOpacity
                    key={n}
                    onPress={() => { setCamLens(n); sendPip({ lens: n }); }}
                    className={`${camLens === n ? 'bg-primary' : 'bg-muted'} flex-1 p-2.5 rounded-xl items-center`}
                  >
                    <Text className={`${camLens === n ? 'text-black' : 'text-foreground'} font-bold text-xs`}>Lente {n + 1}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text className="text-[11px] text-muted-foreground mb-2 text-center">Mover câmera (PTZ)</Text>
              <View style={{ width: 196, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {[
                  ['zoomin', '+', 'Zoom'], ['up', '▲', ''], ['zoomout', '−', 'Zoom'],
                  ['left', '◀', ''], ['', '', ''], ['right', '▶', ''],
                  ['', '', ''], ['down', '▼', ''], ['', '', ''],
                ].map(([dir, label], i) => (
                  dir ? (
                    <TouchableOpacity
                      key={i}
                      onPress={() => sendCameraPtz(dir as string)}
                      style={{ width: 60, height: 44, borderRadius: 10, backgroundColor: '#ffcc00', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 18, fontWeight: '900', color: '#000' }}>{label}</Text>
                    </TouchableOpacity>
                  ) : <View key={i} style={{ width: 60, height: 44 }} />
                ))}
              </View>
              <Text className="text-[11px] text-muted-foreground mb-2 text-center">Posição na tela da TV</Text>
              <View style={{ width: 168, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'].map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => { setCamPos(p); sendPip({ pos: p }); }}
                    style={{ width: 52, height: 36, borderRadius: 8, backgroundColor: camPos === p ? '#ffcc00' : '#e5e5e5', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Camera size={14} color={camPos === p ? '#000' : '#999'} />
                  </TouchableOpacity>
                ))}
              </View>
              <View className="flex-row gap-2">
                {[['s', 'Pequena'], ['m', 'Média'], ['l', 'Grande'], ['f', 'Tela cheia']].map(([k, label]) => (
                  <TouchableOpacity
                    key={k}
                    onPress={() => { setCamSize(k); sendPip({ size: k }); }}
                    className={`${camSize === k ? 'bg-primary' : 'bg-muted'} flex-1 p-2.5 rounded-xl items-center`}
                  >
                    <Text className={`${camSize === k ? 'text-black' : 'text-foreground'} font-bold text-xs`}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <TouchableOpacity
              onPress={() => { const n = !camBlack; setCamBlack(n); sendPip({ black: n }); }}
              className={`${camBlack ? 'bg-primary' : 'bg-muted'} mt-2 p-3 rounded-xl items-center`}
            >
              <Text className={`${camBlack ? 'text-black' : 'text-foreground'} font-bold text-sm`}>{camBlack ? 'Tela da TV 100% preta: ligada' : 'Deixar tela da TV 100% preta'}</Text>
            </TouchableOpacity>

            {/* Impulso de Energia FX Coletiva para Ativação na TV */}
            <FxEnergyBooster />

            {/* Emojis & Reactions */}
            <View className="bg-card border border-border/50 rounded-2xl p-4">
              <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Enviar Reação na TV</Text>
              <View className="flex-row flex-wrap justify-center gap-3">
                {EMOJIS.map((e) => (
                  <TouchableOpacity
                    key={e}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      sendReaction(e);
                    }}
                    className="w-12 h-12 bg-muted rounded-xl items-center justify-center border border-border/50"
                  >
                    <Text className="text-2xl">{e}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Modal Trackpad Fixo */}
      {showTrackpad && (
        <View className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center p-6">
          <View className="w-full max-w-sm bg-[#1a1a1c] border border-white/10 rounded-3xl p-6 relative shadow-2xl">
            <View className="flex-row items-center justify-between mb-6">
              <Text className="text-white font-black text-xl uppercase tracking-widest">Trackpad</Text>
              <TouchableOpacity onPress={() => setShowTrackpad(false)} className="w-10 h-10 bg-white/10 rounded-full items-center justify-center">
                <X size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <View 
              className="w-full h-80 bg-black/50 border border-primary/30 rounded-2xl overflow-hidden relative"
              onTouchStart={(e) => {
                const t = e.nativeEvent.touches[0];
                trackpadTouchRef.current = { x: t.pageX, y: t.pageY };
                trackpadTsRef.current = Date.now();
              }}
              onTouchMove={(e) => {
                const t = e.nativeEvent.touches[0];
                if (trackpadTouchRef.current) {
                  const dx = t.pageX - trackpadTouchRef.current.x;
                  const dy = t.pageY - trackpadTouchRef.current.y;
                  sendMouse?.(dx, dy);
                }
                trackpadTouchRef.current = { x: t.pageX, y: t.pageY };
              }}
              onTouchEnd={() => {
                const dur = Date.now() - (trackpadTsRef.current || 0);
                if (dur < 200) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  sendMouseClick?.();
                }
                trackpadTouchRef.current = null;
              }}
            >
              <View className="absolute inset-0 items-center justify-center pointer-events-none">
                <Text className="text-primary/30 font-black text-3xl uppercase tracking-widest">Deslize</Text>
                <Text className="text-primary/20 text-xs uppercase mt-2">Toque para clicar</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Notificação em tempo real de produto disparado na TV (Shop-the-Look) */}
      <ShopTheLookNotification />
    </View>
  );
};

export default TVRemote;
