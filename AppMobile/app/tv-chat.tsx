import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, FlatList, ScrollView, useColorScheme, Dimensions, Keyboard } from 'react-native';
import { router, Stack } from 'expo-router';
import { ChevronLeft, Send, Tv, MessageSquare, Zap, Flame, Heart, RefreshCw, Sparkles, AlertCircle } from 'lucide-react-native';
import { useTVSocket } from '../src/contexts/SocketContext';
import PairingContainer from '../src/components/PairingContainer';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { usePoints } from '../contexts/PointsContext';
import { PageHeader } from '../components/PageHeader';

function TVChatContent() {
  const { width } = Dimensions.get('window');
  const { connected, pairedRoom, pairStatus, tvOnline, sendChat, chatMessages, sendReaction } = useTVSocket();
  const { totalPoints } = usePoints();
  const insets = useSafeAreaInsets();
  const [inputText, setInputText] = useState("");
  const flatListRef = useRef<FlatList>(null);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [paired, setPaired] = useState(false);

  if (pairStatus === 'paired' && !paired) setPaired(true);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'android' ? 'keyboardDidShow' : 'keyboardWillShow',
      (e) => {
        setKeyboardVisible(true);
        if (Platform.OS === 'android') {
          setKeyboardHeight(e.endCoordinates.height);
        }
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'android' ? 'keyboardDidHide' : 'keyboardWillHide',
      () => {
        setKeyboardVisible(false);
        if (Platform.OS === 'android') {
          setKeyboardHeight(0);
        }
      }
    );
    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
    };
  }, []);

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
    if (chatMessages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatMessages]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    sendChat(inputText);
    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const textColor = isDark ? '#ffffff' : '#000000';
  const subTextColor = isDark ? '#aaa' : '#666';

  const paddingBottomVal = isKeyboardVisible 
    ? (Platform.OS === 'ios' ? 12 : (keyboardHeight > 0 ? keyboardHeight + 8 : 8)) 
    : Math.max(insets.bottom, 12);

  return (
    <View className="flex-1 bg-background">
      <PageHeader title="Chat TV" totalPoints={totalPoints} />

      {/* Header Status Card */}
      <View className="px-4 pt-2 pb-2">
        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="rounded-2xl overflow-hidden mb-3"
          style={{ elevation: 8, shadowColor: '#ffcc00', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 32 }}
        >
          <LinearGradient
            colors={['#ffcc00', '#ffcc00', '#d97706']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 18, position: 'relative' }}
          >
            <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '50%', backgroundColor: 'rgba(255,255,255,0.15)' }, glareStyle]} />

            <View className="flex-row items-center justify-between mb-1">
              <View className="flex-row items-center gap-2">
                <MessageSquare size={16} color="rgba(0,0,0,0.8)" />
                <Text className="text-xs font-semibold uppercase tracking-wider text-black/70">CHAT AO VIVO — BEEP TV</Text>
              </View>
              <View className="flex-row items-center gap-1 bg-black/10 rounded-xl px-2.5 py-1">
                <Text className="text-[10px] font-bold text-black">
                  {paired ? (tvOnline ? '🟢 TV ONLINE' : '🔴 TV OFFLINE') : '🟡 PAREAMENTO'}
                </Text>
              </View>
            </View>

            <View className="mb-2">
              <Text className="text-2xl font-black text-black tracking-wide" numberOfLines={1}>
                {pairedRoom ? `SALA: ${pairedRoom}` : 'Conectar à TV'}
              </Text>
              <Text className="text-xs font-bold text-black/60 mt-0.5">
                {paired ? 'Sincronizado com a tela principal da TV' : 'Pareie seu dispositivo para interagir em tempo real'}
              </Text>
            </View>

            <View className="flex-row gap-2 flex-wrap">
              <View className="flex-row items-center gap-1 bg-black/10 rounded-xl px-2.5 py-1">
                <Zap size={10} color="#000" />
                <Text className="text-[10px] font-bold text-black/90">
                  {connected ? 'WebSocket Ativo' : 'Conectando ao Servidor...'}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Ações Rápidas de Emoji */}
        <View className="mb-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
            {['🔥', '❤️', '😂', '😮', '👏', '🎉', '💛', '⚡', '🚀', '👀'].map((e) => (
              <TouchableOpacity
                key={e}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  sendReaction(e);
                }}
                className="w-[60px] h-[60px] bg-card rounded-2xl items-center justify-center border border-border/50 shadow-sm"
              >
                <Text style={{ fontSize: 28 }}>{e}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {!paired ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          <View className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm">
            <PairingContainer
              onPairSuccess={() => setPaired(true)}
              onClose={() => router.back()}
            />
          </View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
          keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
          style={{ flex: 1 }}
        >
          {/* Messages */}
          <FlatList
            ref={flatListRef}
            style={{ flex: 1, paddingHorizontal: 16 }}
            contentContainerStyle={{ paddingVertical: 12, gap: 10 }}
            data={chatMessages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => {
              const isMe = item.from === 'mobile';
              return (
                <Animated.View 
                  entering={FadeInUp.springify()} 
                  style={{
                    maxWidth: '80%',
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    marginBottom: 4,
                  }}
                >
                  <Text style={{ fontSize: 10, color: subTextColor, marginLeft: 4, marginBottom: 2 }}>
                    {isMe ? 'Eu' : 'TV'}
                  </Text>
                  <View 
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 16,
                      backgroundColor: isMe ? '#ffcc00' : (isDark ? '#1c1c1f' : '#ffffff'),
                      borderWidth: isMe ? 0 : 1,
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
                      borderTopRightRadius: isMe ? 2 : 16,
                      borderTopLeftRadius: isMe ? 16 : 2,
                    }}
                  >
                    <Text style={{ fontSize: 15, color: isMe ? '#000' : textColor, fontWeight: isMe ? '600' : '400' }}>
                      {item.text}
                    </Text>
                  </View>
                </Animated.View>
              );
            }}
            ListEmptyComponent={
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60 }}>
                <Tv size={48} color={isDark ? '#444' : '#ccc'} style={{ marginBottom: 12 }} />
                <Text style={{ color: subTextColor, fontSize: 14, textAlign: 'center' }}>
                  Nenhuma mensagem no chat ainda.
                </Text>
              </View>
            }
          />

          {/* Input estilo WhatsApp/Telegram */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: isDark ? '#0f1014' : 'hsl(0, 0%, 96%)', borderTopWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0', gap: 8, paddingBottom: paddingBottomVal }}>
            <View style={{ flex: 1, backgroundColor: isDark ? '#1c1c1f' : '#ffffff', borderRadius: 24, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 48 }}>
              <TextInput
                style={{ flex: 1, color: textColor, fontSize: 15, paddingVertical: 8 }}
                placeholder="Digite uma mensagem para a TV..."
                placeholderTextColor={isDark ? '#666' : '#999'}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSend}
              />
            </View>
            
            <TouchableOpacity 
              onPress={handleSend} accessibilityLabel="Enviar mensagem"
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: inputText.trim() ? '#ffcc00' : (isDark ? '#2a2a2e' : '#e2e8f0'),
                alignItems: 'center',
                justifyContent: 'center',
              }}
              disabled={!inputText.trim()}
            >
              <Send color={inputText.trim() ? '#000' : '#888'} size={20} style={{ marginLeft: 2 }} />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

export default function TVChatScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TVChatContent />
    </>
  );
}
