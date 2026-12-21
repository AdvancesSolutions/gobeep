import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Dimensions, StyleSheet } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { io } from 'socket.io-client';
import { getServerUrl } from '../../src/config/server';
import { ChevronLeft, Send, Zap, User, AlertCircle, MessageSquare, Tv, BellRing, Sparkles } from 'lucide-react-native';
import { getStation } from '../../data/stations';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import Animated, { FadeInUp, FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { usePoints } from '../../contexts/PointsContext';
import { PageHeader } from '../../components/PageHeader';

const socket = io(getServerUrl());

export default function ChatScreen() {
  const { width } = Dimensions.get('window');
  const { stationId } = useLocalSearchParams<{ stationId: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { totalPoints } = usePoints();
  const station = getStation(stationId || "");

  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState("");
  const scrollViewRef = useRef<ScrollView>(null);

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

  useEffect(() => {
    if (!stationId) return;

    // Entrar na sala do canal
    socket.emit('join_station_chat', stationId);

    // Bem-vindo local
    setMessages([
      { id: 'sys1', type: 'system', text: `Você entrou no chat da ${station?.name || 'Emissora'}.` }
    ]);

    // Ouvir mensagens (apenas as da estação; chat de TV é outro contexto)
    const onStationMessage = (msg: any) => {
      if (!msg || !msg.stationId) return;
      setMessages((prev) => [...prev, msg]);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      
      // Haptic se for menção
      if (msg.text && msg.text.includes(`@${user?.name}`)) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
    };
    socket.on('chat_message', onStationMessage);

    return () => {
      socket.emit('leave_station_chat', stationId);
      // Remove SOMENTE o listener desta tela — um off() geral mataria o
      // listener do SocketContext (chat da TV pareada).
      socket.off('chat_message', onStationMessage);
    };
  }, [stationId]);

  const handleSend = () => {
    if (!inputText.trim()) return;

    const msg = {
      id: Math.random().toString(36).substr(2, 9),
      stationId,
      text: inputText,
      user: user?.name || "Usuário BEEP",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'user'
    };

    socket.emit('chat_message', msg);
    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleBuzz = () => {
    const mentionMatch = inputText.match(/@(\w+)/);
    const targetUser = mentionMatch ? mentionMatch[1] : "Todos";
    
    socket.emit('send_buzz', {
      fromUser: user?.name || "Usuário BEEP",
      targetUser: targetUser,
      emoji: "🚨"
    });
    
    setMessages((prev) => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      type: 'system',
      text: `Você enviou um Buzz 🚨 para ${targetUser}!`
    }]);
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  };

  if (!station) return null;

  const Icon = station.icon;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title={station.name} totalPoints={totalPoints} />

      {/* Header Status Card no padrão Controle TV / Carteira */}
      <View className="px-4 pt-2 pb-2">
        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="rounded-2xl overflow-hidden mb-3"
          style={{ elevation: 6, shadowColor: '#ffcc00', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 20 }}
        >
          <LinearGradient
            colors={['#ffcc00', '#ffcc00', '#d97706']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 16, position: 'relative' }}
          >
            <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '50%', backgroundColor: 'rgba(255,255,255,0.15)' }, glareStyle]} />

            <View className="flex-row items-center justify-between mb-1">
              <View className="flex-row items-center gap-2">
                <Icon size={16} color="rgba(0,0,0,0.8)" />
                <Text className="text-xs font-semibold uppercase tracking-wider text-black/70">CHAT DA EMISSORA</Text>
              </View>
              <View className="flex-row items-center gap-1 bg-black/10 rounded-xl px-2.5 py-1">
                <Text className="text-[10px] font-bold text-black">🟢 142 BEEPERS</Text>
              </View>
            </View>

            <View className="mb-2">
              <Text className="text-2xl font-black text-black tracking-wide" numberOfLines={1}>
                {station.name} ({station.freq})
              </Text>
            </View>

            <View className="flex-row gap-2">
              <View className="flex-row items-center gap-1.5 bg-black/10 rounded-xl px-2.5 py-1">
                <Zap size={10} color="#000" />
                <Text className="text-[10px] font-bold text-black/90">Sala Criptografada</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Grid de Ações Rápidas */}
        <View className="flex-row gap-3 mb-2">
          <TouchableOpacity
            onPress={handleBuzz}
            className="flex-1 flex-row items-center justify-center gap-2 bg-card rounded-xl p-2.5 border border-border/50"
          >
            <BellRing size={16} color="#eab308" />
            <Text className="text-xs font-bold text-foreground">Enviar Buzz 🚨</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/tv-remote')}
            className="flex-1 flex-row items-center justify-center gap-2 bg-card rounded-xl p-2.5 border border-border/50"
          >
            <Tv size={16} color="#3b82f6" />
            <Text className="text-xs font-bold text-foreground">Controle TV 📺</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        style={{ flex: 1 }}
      >
        {/* Area de Mensagens */}
        <ScrollView 
          ref={scrollViewRef}
          className="flex-1 px-4"
          contentContainerStyle={{ paddingVertical: 12, gap: 10 }}
        >
          <View className="bg-primary/10 self-center px-4 py-2 rounded-xl mb-3 border border-primary/20">
            <Text className="text-primary text-xs text-center font-semibold">
              Mensagens sincronizadas em tempo real com os ouvintes.
            </Text>
          </View>

          {messages.map((msg, idx) => {
            if (msg.type === 'system') {
              return (
                <Animated.View entering={FadeInDown.springify()} key={msg.id || idx} className="self-center bg-muted/60 px-3 py-1 rounded-full">
                  <Text className="text-muted-foreground text-[10px]">{msg.text}</Text>
                </Animated.View>
              );
            }

            const isMe = msg.user === (user?.name || "Usuário BEEP");

            return (
              <Animated.View 
                entering={FadeInUp.springify()} 
                key={msg.id} 
                className={`max-w-[80%] ${isMe ? 'self-end' : 'self-start'}`}
              >
                {!isMe && <Text className="text-[10px] text-muted-foreground ml-1 mb-1 font-semibold">{msg.user}</Text>}
                <View className={`px-4 py-2.5 rounded-2xl ${isMe ? 'bg-primary rounded-tr-sm' : 'bg-card rounded-tl-sm border border-border/50'}`}>
                  <Text className={`text-sm ${isMe ? 'text-black font-semibold' : 'text-foreground'}`}>{msg.text}</Text>
                  <Text className={`text-[9px] self-end mt-1 ${isMe ? 'text-black/60 font-bold' : 'text-muted-foreground'}`}>{msg.time}</Text>
                </View>
              </Animated.View>
            );
          })}
        </ScrollView>

        {/* Input Area estilo WhatsApp/Telegram */}
        <View 
          className="flex-row items-center px-3 py-3 bg-background border-t border-border/30 gap-2"
          style={{ paddingBottom: Math.max(insets.bottom + 8, 16) }}
        >
          <View className="flex-1 bg-card rounded-full border border-border/50 flex-row items-center px-4 min-h-[48px]">
            <TextInput
              className="flex-1 text-foreground py-2 text-sm"
              placeholder="Digite uma mensagem..."
              placeholderTextColor="#666"
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={handleSend}
            />
            {inputText.includes('@') && (
              <TouchableOpacity onPress={handleBuzz} accessibilityLabel="Enviar buzz" className="ml-2 w-8 h-8 rounded-full bg-yellow-500/20 items-center justify-center">
                <Zap color="#ffcc00" size={16} />
              </TouchableOpacity>
            )}
          </View>
          
          <TouchableOpacity 
            onPress={handleSend} accessibilityLabel="Enviar mensagem"
            className={`w-12 h-12 rounded-full items-center justify-center ${inputText.trim() ? 'bg-primary' : 'bg-muted'}`}
            disabled={!inputText.trim()}
          >
            <Send color={inputText.trim() ? '#000' : '#666'} size={18} style={{ marginLeft: 2 }} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
