import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet, Dimensions, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, withSpring } from 'react-native-reanimated';
import { Bell, TrendingUp, Zap, BarChart3, Send, Radio, User, Tv, Music, ChevronDown, Trophy, Gamepad2, Podcast, Star, Activity, MessageCircle, Gift, CheckCircle, Share2, Heart, Scan, Camera, Landmark, Target } from 'lucide-react-native';
import { beepLogoBase64 } from '../../constants/logos';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePoints } from '../../contexts/PointsContext';
import * as Haptics from 'expo-haptics';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTVSocket } from '../../src/contexts/SocketContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { fabScrollProps } from '../../components/fabVisibility';

const { width } = Dimensions.get('window');

const saudacao = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
};

const BlurredOrb = ({ size, color, opacity }: { size: number, color: string, opacity: number }) => (
  <View style={{ width: size, height: size }}>
    <Svg height="100%" width="100%">
      <Defs>
        <RadialGradient id="grad" cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
          <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
          <Stop offset="50%" stopColor={color} stopOpacity={opacity * 0.5} />
          <Stop offset="100%" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#grad)" />
    </Svg>
  </View>
);

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

const quickActions = [
  { label: "Scan TV", icon: Scan, action: "/snap-scanner" },
  { label: "Controle TV", icon: Tv, action: "/tv-remote" },
  { label: "Beep Cam", icon: Camera, action: "/cameras" },
  { label: "Reconhecer", icon: Zap, action: "/recognition" },
  { label: "Ranking", icon: Trophy, action: "/ranking" },
  { label: "Cartola", icon: Star, action: "/cartola" },
];

const stations = [
  { id: "cidade", name: "Radio Cidade FM", freq: "98.5 FM", icon: Radio },
  { id: "globo", name: "TV Globo", freq: "Canal 5", icon: Tv },
  { id: "band", name: "Band FM", freq: "96.1 FM", icon: Radio },
];

const sessions = [
  { id: 1, stationId: "cidade", station: "Radio Cidade FM", type: "radio", freq: "98.5 FM", tracks: 12, timeAgo: "20 min atrás" },
  { id: 2, stationId: "globo", station: "TV Globo", type: "tv", freq: "Canal 5", tracks: 18, timeAgo: "1 h atrás" },
  { id: 3, stationId: "band", station: "Band FM", type: "radio", freq: "96.1 FM", tracks: 15, timeAgo: "1 dia atrás" },
];

type TagTone = "red" | "yellow" | "orange" | "purple" | "blue";
const tagToneClass: Record<TagTone, string> = {
  red: "bg-red-500/15 text-red-500",
  yellow: "bg-primary/20 text-primary",
  orange: "bg-orange-500/15 text-orange-500",
  purple: "bg-purple-500/15 text-purple-500",
  blue: "bg-blue-500/15 text-blue-500",
};

const paraVoceHighlights = [
  { id: "h1", icon: Landmark, title: "Debate da Semana", description: "Acompanhe os principais debates políticos ao vivo", tag: "AO VIVO", tone: "red" as TagTone, points: 50, duration: "1h" },
  { id: "h2", icon: Trophy, title: "Arena Esportiva", description: "Transmissão dos melhores jogos com narração exclusiva", tag: "POPULAR", tone: "yellow" as TagTone, points: 40, duration: "2h" },
];

const paraVoceSuggestions = [
  { id: "s1", icon: Target, title: "Desafio: Palpiteiro", description: "Dê seus palpites e ganhe pontos extras", tag: "NOVO", tone: "red" as TagTone, points: 120, type: "desafio" },
  { id: "s2", icon: Music, title: "Top Hits da Semana", description: "As músicas mais tocadas nas rádios do Brasil", tag: "HOT", tone: "orange" as TagTone, points: 25, type: "playlist" },
  { id: "s3", icon: Tv, title: "Tech News Flash", description: "As novidades mais quentes do mundo tech", tag: "DIÁRIO", tone: "yellow" as TagTone, points: 40, type: "programa" },
  { id: "s4", icon: Gamepad2, title: "Desafio: Meme Quiz", description: "Identifique o meme e ganhe pontos", tag: "VIRAL", tone: "purple" as TagTone, points: 70, type: "quiz" },
  { id: "s5", icon: Tv, title: "Plantão BEEP", description: "Alertas de notícias em tempo real personalizados", tag: "24H", tone: "blue" as TagTone, points: 45, type: "programa" },
  { id: "s6", icon: Zap, title: "Desafio Diário BEEP", description: "Complete tarefas diárias e acumule pontos", tag: "DIÁRIO", tone: "yellow" as TagTone, points: 50, type: "desafio" },
];

type SocialPost = {
  id: string;
  author: string;
  avatar: string;
  timeAgo: string;
  content: string;
  imageUrl?: string;
  likes: number;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { totalPoints, addPoints } = usePoints();
  const { socket } = useTVSocket();
  const scrollY = useSharedValue(0);

  const [quests, setQuests] = useState([
    { id: 1, title: 'Identificar uma TV ao vivo', icon: Tv, completed: false },
    { id: 2, title: 'Transferir Beepix para amigo', icon: Send, completed: false },
    { id: 3, title: 'Enviar um Buzz na radio', icon: Zap, completed: false },
  ]);
  const [chestOpened, setChestOpened] = useState(false);
  const completedQuests = quests.filter(q => q.completed).length;
  const chestUnlocked = completedQuests === quests.length && !chestOpened;

  const handleQuestClick = (id: number) => {
    setQuests(prev => prev.map(q => q.id === id ? { ...q, completed: true } : q));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleOpenChest = () => {
    if (chestUnlocked) {
      setChestOpened(true);
      addPoints(500, "Baú Diário de Missões");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const stickyHeaderStyle = useAnimatedStyle(() => {
    const isCollapsed = scrollY.value > 60;
    return {
      transform: [{ translateY: withSpring(isCollapsed ? 0 : -100, { damping: 20 }) }],
      opacity: withTiming(isCollapsed ? 1 : 0),
      marginBottom: isCollapsed ? 0 : -48,
    };
  });

  const [userName, setUserName] = useState("Usuário");
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [activePoll, setActivePoll] = useState<any>(null);
  const [votedOption, setVotedOption] = useState<string | null>(null);
  const [activePromo, setActivePromo] = useState<any>(null);
  const [notifications, setNotifications] = useState<{ id: string, type: 'text' | 'image', title: string, content: string, url?: string, time: string }[]>([]);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [feedPosts, setFeedPosts] = useState<SocialPost[]>([
    {
      id: "mock1", author: "BeepBot", avatar: "https://api.dicebear.com/7.x/bottts/png?seed=BeepBot",
      timeAgo: "2 h atrás", content: "Bem-vindo ao Feed Social do BeepApp! Capture momentos na sua TV e compartilhe aqui.", likes: 42
    }
  ]);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishMoment, setPublishMoment] = useState<any>(null);
  const [publishComment, setPublishComment] = useState("");
  const gradientAnim = useSharedValue(0);

  React.useEffect(() => {
    if (!socket) return;
    const handleNewPoll = (pollData: any) => { setActivePoll(pollData); setVotedOption(null); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };
    const handleNewPromo = (promoData: any) => { setActivePromo(promoData); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };
    const handleTriggerShareText = async (data: any) => {
      const newItem = { id: Date.now().toString(), type: 'text' as const, title: data.title, content: data.url, time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) };
      setNotifications(prev => [newItem, ...prev]);
      setShowNotifModal(true);
    };
    const handleTriggerShareImage = async (data: any) => {
      const fallbackMsg = `Olha esse momento incrivel no canal ${data.channelName} via BeepApp!`;
      const newItem = { id: Date.now().toString(), type: 'image' as const, title: `Momento - ${data.channelName}`, content: fallbackMsg, url: data.imageBase64 || data.fallbackLogo, time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) };
      setNotifications(prev => [newItem, ...prev]);
      setShowNotifModal(true);
    };
    socket.on('new_poll', handleNewPoll);
    socket.on('new_promo', handleNewPromo);
    socket.on('tv_trigger_share_text', handleTriggerShareText);
    socket.on('tv_trigger_share_image', handleTriggerShareImage);
    return () => {
      socket.off('new_poll', handleNewPoll);
      socket.off('new_promo', handleNewPromo);
      socket.off('tv_trigger_share_text', handleTriggerShareText);
      socket.off('tv_trigger_share_image', handleTriggerShareImage);
    };
  }, [socket]);

  React.useEffect(() => {
    gradientAnim.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }), -1, true);
    const loadUserDataAndFeed = async () => {
      const name = await AsyncStorage.getItem('beep_user_name');
      if (name) setUserName(name);
      let avatar = await AsyncStorage.getItem('beep_avatar');
      if (avatar) {
        if (avatar.includes('/svg?')) { avatar = avatar.replace('/svg?', '/png?'); await AsyncStorage.setItem('beep_avatar', avatar); }
        setAvatarUri(avatar);
      }
      
      // Carrega Feed Social salvo
      const savedFeed = await AsyncStorage.getItem('beep_feed_posts');
      if (savedFeed) {
        try {
          setFeedPosts(JSON.parse(savedFeed));
        } catch (e) {
          console.error("Falha ao ler feed posts do AsyncStorage", e);
        }
      }
    };
    loadUserDataAndFeed();
  }, [gradientAnim]);

  // Efeito para persistência do Feed Social no AsyncStorage
  React.useEffect(() => {
    const saveFeed = async () => {
      await AsyncStorage.setItem('beep_feed_posts', JSON.stringify(feedPosts));
    };
    saveFeed();
  }, [feedPosts]);

  const scrollViewRef = useRef<any>(null);
  const scrollToTop = () => { scrollViewRef.current?.scrollTo({ y: 0, animated: true }); };
  const handleBellPress = () => {
    if (notifications.length > 0) { setShowNotifModal(true); }
    else { Alert.alert("Notificações", "Nenhuma nova notificação no momento."); }
  };
  const handleReShare = async (n: any) => {
    setShowNotifModal(false);
    setPublishMoment(n);
    setPublishComment("");
    setTimeout(() => setShowPublishModal(true), 300);
  };

  const shareExternally = async (n: any) => {
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("Erro", "O compartilhamento nativo não está disponível neste dispositivo.");
        return;
      }

      if (n.type === 'image' && n.url) {
        if (n.url.startsWith('data:image')) {
          const base64Data = n.url.split(';base64,').pop();
          const filename = `${FileSystem.documentDirectory}moment_${n.id}.jpg`;
          await FileSystem.writeAsStringAsync(filename, base64Data!, {
            encoding: 'base64',
          });
          await Sharing.shareAsync(filename, { mimeType: 'image/jpeg', dialogTitle: n.title });
        } else {
          const filename = `${FileSystem.documentDirectory}moment_${n.id}.jpg`;
          const { uri } = await FileSystem.downloadAsync(n.url, filename);
          await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: n.title });
        }
      } else {
        Alert.alert("Compartilhar", n.content || "");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível compartilhar.");
    }
  };

  const handleShareOptions = (n: any) => {
    Alert.alert(
      "Compartilhar Momento 📸",
      "Onde você deseja compartilhar este momento?",
      [
        {
          text: "No Feed do BeepApp 🐝",
          onPress: () => handleReShare(n),
        },
        {
          text: "Outros Apps (WhatsApp, etc) 🔗",
          onPress: () => shareExternally(n),
        },
        {
          text: "Cancelar",
          style: "cancel"
        }
      ]
    );
  };

  const handlePublishFeed = () => {
    if (publishMoment) {
      const newPost: SocialPost = {
        id: Date.now().toString(),
        author: userName,
        avatar: avatarUri || "https://api.dicebear.com/7.x/notionists/png?seed=User",
        timeAgo: "Agora mesmo",
        content: publishComment.trim() ? publishComment : publishMoment.content,
        imageUrl: publishMoment.url,
        likes: 0
      };
      setFeedPosts(prev => [newPost, ...prev]);
      addPoints(10, "Postou no Feed Social");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setShowPublishModal(false);
    setPublishMoment(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'hsl(0, 0%, 96%)' }} className="dark:bg-[#0a0a0a]">
      <Animated.ScrollView
        ref={scrollViewRef}
        onScroll={scrollHandler}
        scrollEventThrottle={16} {...fabScrollProps}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 170 }}
      >
        <View className="bg-card-dark pb-6 px-5 overflow-hidden" style={{ paddingTop: insets.top + 20, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
          <View className="flex-row items-start justify-between mb-8">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center gap-3">
                <Image source={{ uri: beepLogoBase64 }} style={{ width: 44, height: 44 }} resizeMode="contain" />
                <View className="bg-[#ffcc00]/15 px-2.5 py-1 rounded-full border border-[#ffcc00]/10">
                  <Text className="text-[10px] font-bold text-[#ffcc00] tracking-wider">REDE BEEP</Text>
                </View>
              </View>
              <Text className="text-[15px] font-bold text-card-dark-foreground/80 mt-2" numberOfLines={1}>{saudacao()}, {userName} 👋</Text>
              <View className="flex-row items-center gap-1.5 bg-[#ffcc00]/15 self-start px-3 py-1.5 rounded-full border border-[#ffcc00]/10 mt-2">
                <Trophy size={14} color="#ffcc00" />
                <Text className="text-xs font-black text-[#ffcc00]">{totalPoints} <Text className="text-[10px] font-normal opacity-70">Bips</Text></Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2 flex-shrink-0">
              <TouchableOpacity onPress={handleBellPress} accessibilityLabel="Notificações" className="w-10 h-10 rounded-full bg-card-dark-foreground/10 items-center justify-center">
                {notifications.length > 0 && (
                  <View className="absolute -top-1 -right-1 bg-[#ffcc00] rounded-full min-w-[18px] h-[18px] items-center justify-center z-10 px-1 border-2 border-[#1c1c1e]">
                    <Text className="text-[10px] font-bold text-black">{notifications.length}</Text>
                  </View>
                )}
                <Bell size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/tv-chat')} accessibilityLabel="Chat da TV" className="w-10 h-10 rounded-full bg-card-dark-foreground/10 items-center justify-center">
                <MessageCircle size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/profile')} accessibilityLabel="Meu perfil" className="w-10 h-10 rounded-full bg-card-dark-foreground/10 items-center justify-center overflow-hidden">
                {avatarUri ? <Image source={{ uri: avatarUri }} className="w-full h-full" /> : <User size={18} color="#fff" />}
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity onPress={() => router.push('/tv-player' as never)} activeOpacity={0.85} style={{ marginBottom: 12, borderRadius: 18, overflow: 'hidden' }}>
            <LinearGradient colors={['#ffcc00', '#ff9d00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Tv size={28} color="#0a0a0c" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#0a0a0c', fontWeight: '800', fontSize: 17 }}>Assistir TV ao vivo</Text>
                <Text style={{ color: '#0a0a0c', opacity: 0.7, fontSize: 12, marginTop: 2 }}>910 canais · ganhe Beepix assistindo</Text>
              </View>
              <Text style={{ color: '#0a0a0c', fontWeight: '800', fontSize: 22 }}>{'›'}</Text>
            </LinearGradient>
          </TouchableOpacity>

          <View className="flex-row flex-wrap justify-between mt-5" style={{ rowGap: 10 }}>
            {quickActions.map((action, i) => (
              <Animated.View key={action.label} entering={FadeInDown.delay(400 + i * 60).springify()} style={{ width: '31.5%', marginLeft: quickActions.length % 3 === 1 && i === quickActions.length - 1 ? '34.25%' : undefined }}>
                <TouchableOpacity onPress={() => router.push(action.action as never)} className="items-center justify-center gap-2 rounded-2xl bg-card-dark-foreground/10 border border-card-dark-foreground/10 py-3.5">
                  <action.icon size={22} color="#ffcc00" />
                  <Text className="text-[12px] font-semibold text-card-dark-foreground/80" numberOfLines={1}>{action.label}</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>

                    {/* Carteira Bips (saldo real) */}
          <TouchableOpacity onPress={() => router.push('/wallet' as never)} activeOpacity={0.85} className="mt-5 bg-card-dark-foreground/5 border border-card-dark-foreground/10 rounded-2xl p-4 flex-row items-center justify-between">
            <View>
              <Text className="text-[10px] font-medium text-card-dark-foreground/60 uppercase tracking-wider">Carteira</Text>
              <Text className="text-xl font-extrabold text-card-dark-foreground tracking-tight">{totalPoints} Bips</Text>
            </View>
            <Text className="text-sm font-bold text-[#ffcc00]">Ver carteira ›</Text>
          </TouchableOpacity>
        </View>

        {/* Para Você — Destaques */}
        <Animated.View entering={FadeInDown.delay(650)} className="px-5 mt-6">
          <View className="flex-row items-center gap-2 mb-4">
            <View className="w-1.5 h-1.5 rounded-full bg-primary" />
            <Text className="font-black text-lg text-foreground">Para Você</Text>
            <View className="flex-row items-center gap-1 bg-primary/15 px-2 py-0.5 rounded-full border border-primary/20">
              <Zap size={10} color="#ffcc00" fill="#ffcc00" />
              <Text className="text-[10px] font-bold text-primary">Personalizado</Text>
            </View>
          </View>

          <View className="flex-row gap-3 mb-4">
            {paraVoceHighlights.map((item) => (
              <TouchableOpacity key={item.id} activeOpacity={0.85} className="flex-1 bg-card border border-border rounded-2xl p-4 shadow-sm">
                <View className="flex-row items-center justify-between mb-3">
                  <View className="w-11 h-11 rounded-xl bg-muted items-center justify-center">
                    <item.icon size={22} color="#ffcc00" />
                  </View>
                  <View className={`px-2 py-0.5 rounded-full ${tagToneClass[item.tone]}`}>
                    <Text className="text-[9px] font-black uppercase">{item.tag}</Text>
                  </View>
                </View>
                <Text className="font-black text-[15px] text-foreground mb-1">{item.title}</Text>
                <Text className="text-[11px] text-muted-foreground leading-tight mb-3">{item.description}</Text>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1">
                    <Trophy size={12} color="#ffcc00" />
                    <Text className="text-xs font-black text-primary">+{item.points} Bips</Text>
                  </View>
                  <Text className="text-[11px] text-muted-foreground font-semibold">{item.duration}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Para Você — Lista */}
          <View className="gap-3">
            {paraVoceSuggestions.map((item) => (
              <TouchableOpacity key={item.id} activeOpacity={0.8} className="bg-card border border-border rounded-2xl p-3.5 flex-row items-center gap-3 shadow-sm">
                <View className="w-12 h-12 rounded-xl bg-muted items-center justify-center">
                  <item.icon size={22} color="#ffcc00" />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-1.5 flex-wrap">
                    <Text className="font-black text-[15px] text-foreground">{item.title}</Text>
                    <View className={`px-1.5 py-0.5 rounded-full ${tagToneClass[item.tone]}`}>
                      <Text className="text-[9px] font-black uppercase">{item.tag}</Text>
                    </View>
                  </View>
                  <Text className="text-[11px] text-muted-foreground mt-0.5" numberOfLines={2}>{item.description}</Text>
                </View>
                <View className="items-end">
                  <View className="flex-row items-center gap-1">
                    <Trophy size={12} color="#ffcc00" />
                    <Text className="text-xs font-black text-primary">+{item.points}</Text>
                  </View>
                  <Text className="text-[10px] text-muted-foreground mt-0.5 font-semibold">{item.type}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {(activePoll || activePromo) && (
          <Animated.View entering={FadeInDown.delay(200)} className="px-5 mt-6 mb-2">
            {activePoll && (
              <View className="bg-green-600 rounded-3xl p-5 shadow-lg border border-green-400/30">
                <View className="flex-row items-center justify-between mb-3">
                  <View className="flex-row items-center gap-2">
                    <Activity size={20} color="#fff" />
                    <Text className="font-bold text-white text-base">Enquete ao Vivo</Text>
                  </View>
                </View>
                <Text className="text-xl font-bold text-white mb-4 leading-tight">{activePoll.question}</Text>
                <View className="gap-2">
                  {activePoll.options.map((option: string, idx: number) => {
                    const isSelected = votedOption === option;
                    return (
                      <TouchableOpacity key={idx} disabled={!!votedOption}
                        onPress={() => { setVotedOption(option); socket?.emit('poll_vote', { pollId: activePoll.id, option }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
                        className={`py-3 px-4 rounded-xl flex-row items-center justify-between border ${isSelected ? 'bg-white border-white' : 'bg-black/10 border-white/20'}`}
                      >
                        <Text className={`font-bold ${isSelected ? 'text-green-600' : 'text-white'}`}>{option}</Text>
                        {isSelected && <Trophy size={16} color="#16a34a" />}
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>
            )}
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(600)} className="px-5 mt-4">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center gap-2">
              <View className="w-1.5 h-1.5 rounded-full bg-primary" />
              <Text className="font-bold text-sm text-foreground">Radio e TV Favoritos</Text>
            </View>
          </View>
          <View className="flex-row flex-wrap gap-3">
            {stations.map((station, i) => (
              <Animated.View key={station.id} entering={FadeInDown.delay(500 + i * 100)} className="w-[31%]">
                <TouchableOpacity onPress={() => router.push({ pathname: '/stationprofile', params: { stationId: station.id } })} className="w-full flex-col items-center gap-2 p-3 bg-card rounded-2xl border border-border">
                  <View className="w-10 h-10 rounded-xl bg-primary/15 items-center justify-center">
                    <station.icon size={20} color="#ffcc00" />
                  </View>
                  <View className="items-center w-full">
                    <Text className="text-[11px] font-semibold text-foreground text-center" numberOfLines={1}>{station.name}</Text>
                    <Text className="text-[9px] text-muted-foreground text-center">{station.freq}</Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(700)} className="px-5 mt-6">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-row items-center gap-2">
              <View className="w-1.5 h-1.5 rounded-full bg-primary" />
              <Text className="font-bold text-sm text-foreground">Sessões Recentes</Text>
            </View>
          </View>
          <View className="gap-3">
            {sessions.map((session) => {
              const stationData = stations.find(s => s.id === session.stationId);
              const Icon = stationData?.icon || Radio;
              return (
                <View key={session.id} className="flex-row items-center gap-2 p-3 bg-card rounded-2xl border border-border">
                  <TouchableOpacity onPress={() => router.push({ pathname: '/detail', params: { sessionId: session.id } })} className="flex-1 flex-row items-center gap-3">
                    <View className="w-11 h-11 rounded-xl bg-muted items-center justify-center">
                      <Icon size={20} color="#ffcc00" />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text className="font-semibold text-sm text-foreground">{session.station}</Text>
                        <View className={`px-1.5 py-0.5 rounded-full ${session.type === 'tv' ? 'bg-accent/15' : 'bg-primary/15'}`}>
                          <Text className={`text-[9px] font-bold uppercase ${session.type === 'tv' ? 'text-accent' : 'text-primary'}`}>{session.type === 'tv' ? 'TV' : 'Radio'}</Text>
                        </View>
                      </View>
                      <Text className="text-xs text-muted-foreground mt-0.5">{session.freq}</Text>
                    </View>
                    <View className="items-end mr-2">
                      <Text className="text-sm font-bold text-foreground">{session.tracks} pts</Text>
                      <Text className="text-[11px] text-muted-foreground mt-0.5">{session.timeAgo}</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => router.push({ pathname: '/chat/[stationId]', params: { stationId: session.stationId } })} className="w-10 h-10 rounded-full bg-primary/20 items-center justify-center ml-auto border border-primary/30">
                    <MessageCircle size={18} color="#ffcc00" />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(800)} className="px-5 mt-6">
          <View className="flex-row items-center justify-between mb-4 mt-2">
            <View className="flex-row items-center gap-2">
              <Star fill="#ffcc00" color="#ffcc00" size={18} />
              <Text className="font-black text-lg text-foreground">Missões Diárias</Text>
            </View>
            <Text className="text-sm font-bold text-muted-foreground">{completedQuests}/{quests.length}</Text>
          </View>
          <TouchableOpacity onPress={handleOpenChest} disabled={!chestUnlocked} className={`w-full h-32 rounded-3xl items-center justify-center mb-6 overflow-hidden border ${chestOpened ? 'bg-primary/20 border-primary/50' : chestUnlocked ? 'bg-amber-100 border-amber-400' : 'bg-card border-border/50'}`}>
            {chestUnlocked && !chestOpened && (
              <Animated.View style={{ position: 'absolute', width: '100%', height: '100%' }} entering={FadeIn}>
                <LinearGradient colors={['#fde047', '#fbbf24', '#f59e0b']} style={StyleSheet.absoluteFill} />
              </Animated.View>
            )}
            <Animated.View entering={chestUnlocked ? FadeInDown.springify() : undefined} className={`items-center justify-center w-16 h-16 rounded-2xl mb-2 ${chestOpened ? 'bg-green-500/20' : chestUnlocked ? 'bg-white shadow-lg' : 'bg-muted'}`}>
              {chestOpened ? <CheckCircle size={32} color="#22c55e" /> : <Gift size={32} color={chestUnlocked ? '#d97706' : '#888'} />}
            </Animated.View>
            <Text className={`text-sm font-black ${chestOpened ? 'text-green-500' : chestUnlocked ? 'text-amber-700' : 'text-muted-foreground'}`}>
              {chestOpened ? '+500 Bips resgatados!' : chestUnlocked ? 'TOCAR PARA ABRIR O BAÚ!' : 'Complete missões para abrir'}
            </Text>
          </TouchableOpacity>
          <View className="gap-3">
            {quests.map((quest) => {
              const Icon = quest.icon;
              return (
                <TouchableOpacity key={quest.id} onPress={() => handleQuestClick(quest.id)} disabled={quest.completed} className={`w-full flex-row items-center p-4 rounded-2xl border ${quest.completed ? 'bg-primary/10 border-primary/30' : 'bg-card border-border'}`}>
                  <View className={`w-12 h-12 rounded-full items-center justify-center mr-4 ${quest.completed ? 'bg-primary/20' : 'bg-muted'}`}>
                    {quest.completed ? <CheckCircle size={20} color="#ffcc00" /> : <Icon size={20} color="#888" />}
                  </View>
                  <View className="flex-1">
                    <Text className={`font-bold text-base ${quest.completed ? 'text-foreground line-through opacity-70' : 'text-foreground'}`}>{quest.title}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>

        <View className="mt-8 px-4 pb-8">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-xl font-black text-foreground">Feed Social</Text>
          </View>
          {feedPosts.map((post) => (
            <View key={post.id} className="bg-card border border-border p-5 rounded-3xl mb-4">
              <View className="flex-row items-center gap-3 mb-3">
                <Image source={{ uri: post.avatar }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                <View className="flex-1">
                  <Text className="text-foreground font-bold">{post.author}</Text>
                  <Text className="text-muted-foreground text-xs">{post.timeAgo}</Text>
                </View>
              </View>
              <Text className="text-foreground text-sm mb-3">{post.content}</Text>
              {post.imageUrl && <Image source={{ uri: post.imageUrl }} style={{ width: '100%', height: 192, borderRadius: 16, marginBottom: 12 }} resizeMode="cover" />}
              <View className="flex-row items-center gap-4 border-t border-border pt-3">
                <TouchableOpacity className="flex-row items-center gap-1">
                  <Heart size={18} color="#ef4444" />
                  <Text className="text-muted-foreground text-xs font-bold">{post.likes}</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-row items-center gap-1">
                  <MessageCircle size={18} color="#888" />
                  <Text className="text-muted-foreground text-xs font-bold">Comentar</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </Animated.ScrollView>

      <Animated.View className="bg-card-dark/95 border-b border-card-dark-foreground/10" style={[{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50, paddingTop: insets.top }, stickyHeaderStyle]}>
        <View className="px-4 py-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Image source={{ uri: beepLogoBase64 }} style={{ width: 24, height: 24 }} resizeMode="contain" />
            <View className="bg-primary/20 rounded-full px-1.5 py-0.5">
              <Text className="text-[10px] font-bold text-primary">R&TV</Text>
            </View>
          </View>
          <View className="flex-row items-center gap-2">
            <TouchableOpacity onPress={scrollToTop} accessibilityLabel="Voltar ao topo" className="w-8 h-8 rounded-full bg-card-dark-foreground/10 items-center justify-center">
              <ChevronDown size={14} color="#ffffff" style={{ transform: [{ rotate: '180deg' }] }} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleBellPress} accessibilityLabel="Notificações" className="w-8 h-8 rounded-full bg-card-dark-foreground/10 items-center justify-center relative">
              <Bell size={16} color="#fff" />
              {notifications.length > 0 && (
                <View className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full items-center justify-center">
                  <Text className="text-[8px] font-bold text-white">{notifications.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>

      <Modal visible={showNotifModal} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-card rounded-t-3xl p-6 h-[80%]">
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-xl font-black text-foreground">Momentos Salvos</Text>
              <TouchableOpacity onPress={() => setShowNotifModal(false)} className="bg-card-dark-foreground/10 p-2 rounded-full">
                <Text className="text-foreground font-bold text-lg leading-none">x</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {notifications.length === 0 ? (
                <View className="items-center py-12">
                  <Text className="text-muted-foreground text-center">Nenhum momento capturado ainda.{"\n"}Pressione Momentos na TV!</Text>
                </View>
              ) : notifications.map(n => (
                <View key={n.id} className="bg-background border border-border p-4 rounded-2xl mb-4 flex-row gap-4 items-center">
                  {n.type === 'image' && n.url ? (
                    <Image source={{ uri: n.url }} style={{ width: 64, height: 64, borderRadius: 12 }} />
                  ) : (
                    <View className="w-16 h-16 rounded-xl bg-primary/20 items-center justify-center">
                      <Tv size={24} color="#ffcc00" />
                    </View>
                  )}
                  <View className="flex-1">
                    <Text className="text-xs text-muted-foreground">{n.time}</Text>
                    <Text className="text-sm font-bold text-foreground mb-1">{n.title}</Text>
                    <Text className="text-xs text-muted-foreground" numberOfLines={1}>{n.content}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleShareOptions(n)} className="bg-primary/20 p-3 rounded-full">
                    <Share2 size={18} color="#ffcc00" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showPublishModal} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <View className="bg-card rounded-t-3xl p-6">
              <View className="flex-row justify-between items-center mb-6">
                <Text className="text-xl font-black text-foreground">Publicar no Feed</Text>
                <TouchableOpacity onPress={() => setShowPublishModal(false)} className="bg-card-dark-foreground/10 p-2 rounded-full">
                  <Text className="text-foreground font-bold text-lg leading-none">x</Text>
                </TouchableOpacity>
              </View>
              {publishMoment?.url && (
                <Image source={{ uri: publishMoment.url }} style={{ width: '100%', height: 160, borderRadius: 16, marginBottom: 16 }} resizeMode="cover" />
              )}
              <TextInput
                value={publishComment}
                onChangeText={setPublishComment}
                placeholder="Escreva um comentário sobre este momento..."
                placeholderTextColor="#888"
                multiline
                numberOfLines={3}
                style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 16, padding: 16, fontSize: 16, marginBottom: 24, textAlignVertical: 'top', minHeight: 100 }}
              />
              <TouchableOpacity onPress={handlePublishFeed} style={{ backgroundColor: '#ffcc00', padding: 16, borderRadius: 999, alignItems: 'center' }}>
                <Text style={{ color: '#000', fontWeight: '900', fontSize: 18 }}>Publicar no Feed</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
