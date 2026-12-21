import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Image, Alert, LayoutChangeEvent } from 'react-native';
import { User, Camera, Trophy, ChevronRight, ChevronDown, CheckCircle2, Bell, Eye, Smartphone, LayoutGrid, Shield, Activity, Mail, Tv, Star, Sliders, AlertCircle, MessageSquare, Download, Sun, Moon, Volume2, ShieldCheck, MapPin, Landmark, Music, Laptop, Smile, Newspaper, Clapperboard, LogOut } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useColorScheme } from 'nativewind';
import { usePoints } from '../../contexts/PointsContext';
import { useGamification } from '../../contexts/GamificationContext';
import { ACHIEVEMENTS } from '../../constants/achievements';
import { PageHeader } from '../../components/PageHeader';
import { clearSession } from '../../src/services/auth';

const INTERESTS = [
  { id: "politica", label: "Política", icon: Landmark },
  { id: "esportes", label: "Esportes", icon: Trophy },
  { id: "novelas", label: "Novelas", icon: Tv },
  { id: "musica", label: "Música", icon: Music },
  { id: "tecnologia", label: "Tecnologia", icon: Laptop },
  { id: "humor", label: "Humor", icon: Smile },
  { id: "noticias", label: "Notícias", icon: Newspaper },
  { id: "cinema", label: "Cinema", icon: Clapperboard },
];

const INSTITUTIONAL_ROLES = [
  { icon: Trophy, label: "Criador de Apostas", route: "/(tabs)/bets" },
  { icon: Star, label: "Anunciante", route: "/advertiser" },
  { icon: ShieldCheck, label: "Gabinete", route: "/politician" },
  { icon: Tv, label: "Apresentador", route: "/presenter" },
  { icon: Sliders, label: "Diretor", route: "/director" },
  { icon: Volume2, label: "Diretor de Áudio", route: "/audio-director" },
];

function SectionTitle({ title }: { title: string }) {
  return <Text className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest mb-3 mt-8">{title}</Text>;
}

function ProfileAccordion({ title, subtitle, isOpen, onToggle, onLayout, children }: {
  title: string;
  subtitle?: string;
  isOpen: boolean;
  onToggle: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <View onLayout={onLayout} className="mb-3">
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.85}
        className={`bg-card border rounded-2xl p-4 flex-row items-center justify-between shadow-sm ${isOpen ? 'border-primary/40' : 'border-border'}`}
      >
        <View className="flex-1 pr-3">
          <Text className="font-bold text-[15px] text-foreground">{title}</Text>
          {subtitle ? <Text className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</Text> : null}
        </View>
        <Animated.View entering={FadeIn.duration(150)} style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
          <ChevronDown size={20} color="#ffcc00" />
        </Animated.View>
      </TouchableOpacity>
      {isOpen && (
        <Animated.View
          layout={LinearTransition.springify().damping(20)}
          entering={FadeInDown.duration(200)}
          className="mt-3"
        >
          {children}
        </Animated.View>
      )}
    </View>
  );
}

function ToggleRow({ icon: Icon, title, desc, value, onToggle }: any) {
  return (
    <View className="flex-row items-center justify-between p-4 border-b border-border/50">
      <View className="flex-row items-center gap-3.5 flex-1 pr-4">
        <Icon size={22} color="#ffcc00" />
        <View className="flex-1">
          <Text className="font-bold text-foreground text-[15px]">{title}</Text>
          <Text className="text-xs text-muted-foreground mt-0.5">{desc}</Text>
        </View>
      </View>
      <Switch value={value} onValueChange={onToggle} trackColor={{ true: '#ffcc00', false: '#333' }} />
    </View>
  );
}

function SliderTrack({ value, color, label, rightLabel }: any) {
  return (
    <View className="mb-5">
      <View className="flex-row justify-between mb-2">
        <Text className="text-sm font-bold text-foreground">{label}</Text>
        <Text className="text-xs font-bold" style={{ color }}>{rightLabel}</Text>
      </View>
      <View className="h-2.5 bg-muted rounded-full w-full overflow-hidden">
        <View className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const { totalPoints } = usePoints();
  const { xp, level, nextLevelXp, unlockedAchievements } = useGamification();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const insets = useSafeAreaInsets();

  const scrollRef = useRef<ScrollView>(null);
  const sectionY = useRef<Record<string, number>>({});
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const [userName, setUserName] = useState("Alessandro");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[]>(['musica', 'tecnologia', 'humor', 'cinema']);
  const [betStats, setBetStats] = useState({ pendentes: 0, vencidas: 0, perdidas: 0 });

  const [toggles, setToggles] = useState({
    aoVivo: true,
    destaqueLocal: false,
    exclusivos: true,
    evitarSpoilers: false,
    push: true,
    email: false,
    sms: true,
    silenciar: false,
    nomePublico: true,
    fotoPerfil: true,
    pontuacao: true,
    gostosVisiveis: false,
    autenticacao2fa: false,
    marketing: true,
    personalizacao: true,
    dadosAnonimos: true,
    altoContraste: false,
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const savedName = await AsyncStorage.getItem("beep_user_name");
        if (savedName) setUserName(savedName);
        const savedAvatar = await AsyncStorage.getItem("beep_avatar");
        if (savedAvatar) setAvatar(savedAvatar);
        const savedBets = await AsyncStorage.getItem("beep_user_bets");
        if (savedBets) {
          const bets = JSON.parse(savedBets) as { status: string }[];
          setBetStats({
            pendentes: bets.filter(b => b.status === "pendente").length,
            vencidas: bets.filter(b => b.status === "vencida").length,
            perdidas: bets.filter(b => b.status === "perdida").length,
          });
        }
      } catch (e) {}
    };
    loadProfile();
  }, []);

  const handleToggle = (key: keyof typeof toggles) => {
    Haptics.selectionAsync();
    setToggles(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleInterest = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInterests(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handlePickImage = async () => {
    Haptics.impactAsync();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setAvatar(uri);
      await AsyncStorage.setItem("beep_avatar", uri);
    }
  };

  const toggleTheme = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setColorScheme(isDark ? 'light' : 'dark');
  };

  const handleAction = (message: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Ação realizada", message);
  };

  const toggleSection = (key: string) => {
    Haptics.selectionAsync();
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const captureY = (key: string) => (e: LayoutChangeEvent) => {
    sectionY.current[key] = e.nativeEvent.layout.y;
  };

  const openAndScroll = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: true }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    requestAnimationFrame(() => {
      const y = sectionY.current[key];
      if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    });
  };

  const checklist = [
    { label: "Nome atualizado", done: !!userName && userName !== "Alessandro" },
    { label: "Foto adicionada", done: !!avatar },
    { label: "Gostos escolhidos", done: interests.length >= 4 },
    { label: "Preferências de comunicação", done: toggles.push && toggles.sms },
  ];
  const pct = Math.round((checklist.filter(i => i.done).length / checklist.length) * 100);

  return (
    <View className="flex-1 bg-background">
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 170 }} showsVerticalScrollIndicator={false}>

        {/* ===== Header escuro ===== */}
        <View className="bg-card-dark rounded-b-[40px] pb-8">
          <PageHeader title="Meu Perfil" totalPoints={totalPoints} showBack={true} isDark={true} />

          <Animated.View entering={FadeInDown.delay(100)} className="mt-6 px-5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-4 flex-1 pr-3">
                <View className="relative">
                  <View className="w-20 h-20 rounded-2xl bg-primary/20 items-center justify-center overflow-hidden border-2 border-primary/30">
                    {avatar ? (
                      <Image source={{ uri: avatar }} className="w-full h-full" resizeMode="cover" />
                    ) : (
                      <User size={36} color="#ffcc00" />
                    )}
                  </View>
                  <TouchableOpacity onPress={handlePickImage} accessibilityLabel="Trocar foto" className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-primary items-center justify-center border-2 border-card-dark">
                    <Camera size={16} color="#1c1c1e" />
                  </TouchableOpacity>
                </View>

                <View className="flex-1">
                  <Text className="text-2xl font-black text-card-dark-foreground" numberOfLines={1}>{userName}</Text>
                  <View className="flex-row items-center gap-2 mt-1.5">
                    <View className="flex-row items-center gap-1.5 bg-primary/20 px-2.5 py-1 rounded-md">
                      <Trophy size={13} color="#ffcc00" />
                      <Text className="text-xs text-primary font-bold">Nível {level}</Text>
                    </View>
                    <Text className="text-xs text-muted-foreground font-bold">{totalPoints} Bips</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity className="bg-primary/10 border border-primary/20 rounded-xl px-5 py-2.5">
                <Text className="text-primary font-bold text-sm">Editar</Text>
              </TouchableOpacity>
            </View>

            {/* XP em largura total */}
            <View className="mt-5">
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-[11px] text-muted-foreground font-bold uppercase">XP</Text>
                <Text className="text-[11px] text-primary font-bold uppercase">{xp} / {nextLevelXp}</Text>
              </View>
              <View className="h-2.5 bg-card-dark-foreground/10 rounded-full overflow-hidden">
                <View className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (xp / nextLevelXp) * 100)}%` }} />
              </View>
            </View>

            {/* Stats de apostas */}
            <View className="flex-row justify-between gap-3 mt-5">
              <View className="flex-1 bg-card-dark-foreground/5 rounded-2xl p-4 items-center border border-card-dark-foreground/10">
                <Text className="text-3xl font-black text-card-dark-foreground">{betStats.pendentes}</Text>
                <Text className="text-[11px] uppercase font-bold text-card-dark-foreground/50 tracking-wider mt-1">Pendentes</Text>
              </View>
              <View className="flex-1 bg-green-500/10 rounded-2xl p-4 items-center border border-green-500/20">
                <Text className="text-3xl font-black text-green-500">{betStats.vencidas}</Text>
                <Text className="text-[11px] uppercase font-bold text-green-500/70 tracking-wider mt-1">Vencidas</Text>
              </View>
              <View className="flex-1 bg-red-500/10 rounded-2xl p-4 items-center border border-red-500/20">
                <Text className="text-3xl font-black text-red-500">{betStats.perdidas}</Text>
                <Text className="text-[11px] uppercase font-bold text-red-500/70 tracking-wider mt-1">Perdidas</Text>
              </View>
            </View>
          </Animated.View>
        </View>

        <View className="px-5">

          {/* ===== Acesso Institucional (horizontal) ===== */}
          <Animated.View entering={FadeInDown.delay(150)}>
            <SectionTitle title="Acesso Institucional" />
          </Animated.View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            {INSTITUTIONAL_ROLES.map((role, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => router.push(role.route as never)}
                activeOpacity={0.85}
                className="w-[124px] bg-card border border-border rounded-2xl p-4 items-center gap-2.5 shadow-sm"
              >
                <View className="w-12 h-12 rounded-xl bg-primary/10 items-center justify-center">
                  <role.icon size={22} color="#ffcc00" />
                </View>
                <Text className="text-[12px] font-bold text-foreground text-center leading-tight">{role.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* ===== Ações Rápidas ===== */}
          <Animated.View entering={FadeInDown.delay(200)}>
            <SectionTitle title="Ações Rápidas" />
            <View className="flex-row flex-wrap justify-between gap-y-3">
              {[
                { icon: User, label: "Editar perfil", onPress: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) },
                { icon: MessageSquare, label: "Comunicação", onPress: () => openAndScroll("comunicacao") },
                { icon: Shield, label: "Privacidade", onPress: () => openAndScroll("privacidade") },
                { icon: Smartphone, label: "Dispositivos", onPress: () => openAndScroll("seguranca") },
              ].map((item, i) => (
                <TouchableOpacity key={i} onPress={item.onPress} activeOpacity={0.85} className="w-[48%] bg-card border border-border rounded-2xl p-4 items-center gap-2 shadow-sm">
                  <item.icon size={24} color="#ffcc00" />
                  <Text className="text-sm font-bold text-foreground text-center">{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* ===== Complete seu perfil ===== */}
          <Animated.View entering={FadeInDown.delay(250)}>
            <SectionTitle title="Complete seu perfil" />
            <View className="bg-card border border-border rounded-2xl p-5 shadow-sm">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-xs text-muted-foreground">Ganhe mais relevância nas recomendações.</Text>
                <Text className="font-black text-primary text-base">{pct}%</Text>
              </View>
              <View className="h-3 bg-muted rounded-full w-full overflow-hidden mt-2 mb-4">
                <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: '#ffcc00' }} />
              </View>
              <View className="flex-row flex-wrap gap-y-3">
                {checklist.map((item, i) => (
                  <View key={i} className="w-1/2 flex-row items-center gap-2">
                    <CheckCircle2 size={18} color={item.done ? "#ffcc00" : "#d4d4d4"} />
                    <Text className={`text-xs font-bold ${item.done ? 'text-foreground' : 'text-muted-foreground'}`}>{item.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </Animated.View>

          {/* ===== Conquistas ===== */}
          <Animated.View entering={FadeInDown.delay(300)}>
            <SectionTitle title="Conquistas" />
          </Animated.View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
            {ACHIEVEMENTS.map((badge, i) => {
              const isUnlocked = unlockedAchievements.includes(badge.id);
              const Icon = badge.icon;
              return (
                <View key={i} className={`bg-card border border-border rounded-2xl p-4 w-[150px] shadow-sm ${!isUnlocked ? 'opacity-50' : ''}`}>
                  <View className="w-11 h-11 rounded-full mb-3 items-center justify-center" style={{ backgroundColor: isUnlocked ? `${badge.color}20` : '#e5e5e5' }}>
                    <Icon size={22} color={isUnlocked ? badge.color : '#999'} />
                  </View>
                  <Text className="font-bold text-foreground text-[15px] mb-1">{badge.title}</Text>
                  <Text className="text-[11px] text-muted-foreground">{badge.description}</Text>
                </View>
              );
            })}
          </ScrollView>

          {/* ===== Meus Gostos ===== */}
          <Animated.View entering={FadeInDown.delay(350)}>
            <SectionTitle title="Meus Gostos" />
            <View className="flex-row flex-wrap gap-2">
              {INTERESTS.map(item => {
                const isActive = interests.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => toggleInterest(item.id)}
                    className={`flex-row items-center gap-1.5 px-4 py-3 rounded-full border ${
                      isActive ? "bg-primary border-primary" : "bg-card border-border"
                    }`}
                  >
                    <item.icon size={18} color="#ffcc00" />
                    <Text className={`text-sm font-bold ${isActive ? "text-card-dark" : "text-muted-foreground"}`}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>

          {/* ===== Aparência ===== */}
          <Animated.View entering={FadeInDown.delay(400)}>
            <SectionTitle title="Aparência" />
            <View className="flex-row bg-card border border-border rounded-2xl p-1 shadow-sm">
              <TouchableOpacity
                onPress={toggleTheme}
                className={`flex-1 flex-row items-center justify-center gap-2 py-3.5 rounded-xl ${!isDark ? 'bg-background shadow-sm' : ''}`}
              >
                <Sun size={20} color={!isDark ? "#ffcc00" : "#999"} />
                <Text className={`font-bold text-sm ${!isDark ? 'text-foreground' : 'text-muted-foreground'}`}>Light</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleTheme}
                className={`flex-1 flex-row items-center justify-center gap-2 py-3.5 rounded-xl ${isDark ? 'bg-background shadow-sm' : ''}`}
              >
                <Moon size={20} color={isDark ? "#ffcc00" : "#999"} />
                <Text className={`font-bold text-sm ${isDark ? 'text-foreground' : 'text-muted-foreground'}`}>Dark</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* ===== Acordeões de configuração ===== */}
          <Animated.View entering={FadeInDown.delay(450)} className="mt-8">
            <ProfileAccordion
              title="Preferências de conteúdo"
              subtitle="Formatos, frequência e recomendações"
              isOpen={!!openSections.conteudo}
              onToggle={() => toggleSection("conteudo")}
              onLayout={captureY("conteudo")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm p-5 mb-3">
                <Text className="text-sm font-bold text-foreground mb-3">Formatos preferidos</Text>
                <View className="flex-row gap-2 mb-2">
                  {["Rádio", "TV", "Clipes", "Podcasts"].map((f, i) => (
                    <View key={i} className={`px-3.5 py-2 rounded-lg border ${i < 2 ? 'bg-primary/20 border-primary/30' : 'bg-muted border-border'}`}>
                      <Text className={`text-xs font-bold ${i < 2 ? 'text-primary' : 'text-muted-foreground'}`}>{f}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View className="bg-card border border-border rounded-2xl shadow-sm p-5 mb-3">
                <SliderTrack label="Novidades vs. conhecidos" rightLabel="60%" value={60} color="#ffcc00" />
                <SliderTrack label="Profundidade do conteúdo" rightLabel="50%" value={50} color="#3b82f6" />
                <Text className="text-sm font-bold text-foreground mt-1 mb-3">Frequência de recomendações</Text>
                <View className="flex-row gap-2">
                  <View className="flex-1 bg-muted py-2.5 rounded-lg items-center"><Text className="text-xs font-bold text-muted-foreground">Baixa</Text></View>
                  <View className="flex-1 bg-primary py-2.5 rounded-lg items-center"><Text className="text-xs font-bold text-card-dark">Média</Text></View>
                  <View className="flex-1 bg-muted py-2.5 rounded-lg items-center"><Text className="text-xs font-bold text-muted-foreground">Alta</Text></View>
                </View>
              </View>

              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                <ToggleRow icon={Activity} title="Priorizar conteúdo ao vivo" desc="Emissoras no ar." value={toggles.aoVivo} onToggle={() => handleToggle("aoVivo")} />
                <ToggleRow icon={MapPin} title="Dar destaque ao conteúdo local" desc="Com base no GPS." value={toggles.destaqueLocal} onToggle={() => handleToggle("destaqueLocal")} />
                <ToggleRow icon={Star} title="Exclusivos e bastidores" desc="Conteúdo Vip." value={toggles.exclusivos} onToggle={() => handleToggle("exclusivos")} />
                <ToggleRow icon={Eye} title="Evitar spoilers" desc="Ocultar fofocas recentes." value={toggles.evitarSpoilers} onToggle={() => handleToggle("evitarSpoilers")} />
              </View>
            </ProfileAccordion>

            <ProfileAccordion
              title="Comunicação"
              subtitle="Push, e-mail, SMS e silenciar"
              isOpen={!!openSections.comunicacao}
              onToggle={() => toggleSection("comunicacao")}
              onLayout={captureY("comunicacao")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden mb-3">
                <ToggleRow icon={Bell} title="Push no app" desc="Alertas em tempo real." value={toggles.push} onToggle={() => handleToggle("push")} />
                <ToggleRow icon={Mail} title="E-mail" desc="Relatórios e novidades." value={toggles.email} onToggle={() => handleToggle("email")} />
                <ToggleRow icon={Smartphone} title="SMS" desc="Alertas críticos." value={toggles.sms} onToggle={() => handleToggle("sms")} />
                <ToggleRow icon={Moon} title="Silenciar em horário" desc="Evite notificações tarde da noite." value={toggles.silenciar} onToggle={() => handleToggle("silenciar")} />
              </View>
              {toggles.silenciar && (
                <View className="flex-row gap-3">
                  <View className="flex-1 bg-card border border-border p-4 rounded-2xl items-center shadow-sm">
                    <Text className="text-[11px] text-muted-foreground uppercase font-bold mb-1">Início</Text>
                    <Text className="text-xl font-black text-foreground">22:00</Text>
                  </View>
                  <View className="flex-1 bg-card border border-border p-4 rounded-2xl items-center shadow-sm">
                    <Text className="text-[11px] text-muted-foreground uppercase font-bold mb-1">Fim</Text>
                    <Text className="text-xl font-black text-foreground">07:00</Text>
                  </View>
                </View>
              )}
            </ProfileAccordion>

            <ProfileAccordion
              title="Privacidade e visibilidade"
              subtitle="O que os outros veem do seu perfil"
              isOpen={!!openSections.privacidade}
              onToggle={() => toggleSection("privacidade")}
              onLayout={captureY("privacidade")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden mb-3">
                <ToggleRow icon={User} title="Nome público" desc="Exibir seu nome no perfil." value={toggles.nomePublico} onToggle={() => handleToggle("nomePublico")} />
                <ToggleRow icon={Camera} title="Foto de perfil" desc="Mostrar seu avatar." value={toggles.fotoPerfil} onToggle={() => handleToggle("fotoPerfil")} />
                <ToggleRow icon={Trophy} title="Pontuação" desc="Exibir seus pontos." value={toggles.pontuacao} onToggle={() => handleToggle("pontuacao")} />
                <ToggleRow icon={Star} title="Gostos" desc="Mostrar interesses selecionados." value={toggles.gostosVisiveis} onToggle={() => handleToggle("gostosVisiveis")} />
              </View>
              <View className="bg-card border border-border p-4 rounded-2xl shadow-sm flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="font-bold text-foreground text-[15px]">Pré-visualização pública</Text>
                  <Text className="text-xs text-muted-foreground mt-0.5">Veja como outros enxergam seu perfil.</Text>
                </View>
                <TouchableOpacity className="bg-primary/20 px-4 py-2 rounded-lg">
                  <Text className="text-xs font-bold text-primary">Ver agora</Text>
                </TouchableOpacity>
              </View>
            </ProfileAccordion>

            <ProfileAccordion
              title="Segurança e dispositivos"
              subtitle="2FA, sessões ativas e histórico"
              isOpen={!!openSections.seguranca}
              onToggle={() => toggleSection("seguranca")}
              onLayout={captureY("seguranca")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden mb-3">
                <ToggleRow icon={ShieldCheck} title="Autenticação em duas etapas" desc="Proteção extra na conta." value={toggles.autenticacao2fa} onToggle={() => handleToggle("autenticacao2fa")} />
              </View>

              <TouchableOpacity
                onPress={() => router.push('/tv-remote')}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#ffcc00', paddingVertical: 14, borderRadius: 28, marginBottom: 24 }}
              >
                <Tv size={22} color="#000" />
                <Text style={{ color: '#000', fontWeight: 'bold', fontSize: 16 }}>Controle TV</Text>
              </TouchableOpacity>

              <Text className="text-sm font-bold text-foreground mb-3 ml-1">Dispositivos conectados</Text>
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden mb-3">
                {[
                  { name: "iPhone 15 Pro", loc: "São Paulo, BR • Agora", current: true, icon: Smartphone },
                  { name: "Chrome no Windows", loc: "Campinas, BR • Ha 2 horas", current: false, icon: LayoutGrid },
                  { name: "Smart TV Samsung", loc: "Santos, BR • Ontem", current: false, icon: Tv },
                ].map((dev, i) => (
                  <View key={i} className="flex-row items-center justify-between p-4 border-b border-border/50">
                    <View className="flex-row items-center gap-3.5 flex-1 pr-3">
                      <dev.icon size={22} color={dev.current ? "#ffcc00" : "#999"} />
                      <View className="flex-1">
                        <Text className="font-bold text-foreground text-[15px]">{dev.name}</Text>
                        <Text className="text-xs text-muted-foreground mt-0.5">{dev.loc}</Text>
                      </View>
                    </View>
                    {dev.current ? (
                      <Text className="text-xs font-bold text-primary">Este dispositivo</Text>
                    ) : (
                      <TouchableOpacity onPress={() => handleAction("Dispositivo desconectado.")}>
                        <Text className="text-xs font-bold text-red-500">Encerrar</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>

              <View className="flex-row items-center justify-between mb-3 ml-1">
                <Text className="text-sm font-bold text-foreground">Histórico de acessos</Text>
                <TouchableOpacity onPress={() => handleAction("Histórico limpo.")} className="bg-muted px-3 py-2 rounded-lg">
                  <Text className="text-xs font-bold text-foreground">Limpar antigos</Text>
                </TouchableOpacity>
              </View>
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                {[
                  { name: "iPhone 15 Pro", loc: "São Paulo, BR • Hoje, 08:32 • 189.40.22.10", ok: true },
                  { name: "Chrome no Windows", loc: "Campinas, BR • Ontem, 22:11 • 189.40.22.10", ok: true },
                  { name: "Smart TV Samsung", loc: "Santos, BR • 20/03, 19:06 • 201.10.40.55", ok: true },
                  { name: "Android 14", loc: "Rio de Janeiro, BR • 19/03, 07:54 • 191.90.33.12", ok: false },
                ].map((acc, i) => (
                  <View key={i} className="p-4 border-b border-border/50">
                    <View className="flex-row justify-between mb-1">
                      <Text className="font-bold text-foreground text-[15px]">{acc.name}</Text>
                      <Text className={`text-xs font-bold ${acc.ok ? 'text-green-500' : 'text-red-500'}`}>
                        {acc.ok ? 'Acesso ok' : 'Bloqueado'}
                      </Text>
                    </View>
                    <Text className="text-xs text-muted-foreground">{acc.loc}</Text>
                  </View>
                ))}
              </View>
            </ProfileAccordion>

            <ProfileAccordion
              title="Dados e acessibilidade"
              subtitle="Consentimentos, exportação e contraste"
              isOpen={!!openSections.dados}
              onToggle={() => toggleSection("dados")}
              onLayout={captureY("dados")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden mb-3">
                <ToggleRow icon={Mail} title="Marketing e novidades" desc="Receber ofertas e comunicados." value={toggles.marketing} onToggle={() => handleToggle("marketing")} />
                <ToggleRow icon={Sliders} title="Personalização de conteúdo" desc="Recomendações mais relevantes." value={toggles.personalizacao} onToggle={() => handleToggle("personalizacao")} />
                <ToggleRow icon={Activity} title="Compartilhar dados anônimos" desc="Melhorar o produto." value={toggles.dadosAnonimos} onToggle={() => handleToggle("dadosAnonimos")} />
              </View>

              <View className="bg-card border border-border p-4 rounded-2xl shadow-sm flex-row items-center justify-between mb-3">
                <View className="flex-1 pr-3">
                  <Text className="font-bold text-foreground text-[15px]">Exportar meus dados</Text>
                  <Text className="text-xs text-muted-foreground mt-0.5">Baixe um arquivo com suas informações.</Text>
                </View>
                <TouchableOpacity onPress={() => handleAction("Exportação iniciada. Você receberá um e-mail em breve.")} className="bg-muted px-4 py-2.5 rounded-lg flex-row items-center gap-1.5">
                  <Download size={18} color="#666" />
                  <Text className="text-xs font-bold text-foreground">Exportar</Text>
                </TouchableOpacity>
              </View>

              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                <ToggleRow icon={Eye} title="Alto contraste" desc="Aumenta a legibilidade." value={toggles.altoContraste} onToggle={() => handleToggle("altoContraste")} />
                <View className="p-5 border-t border-border/50">
                  <SliderTrack label="Tamanho da fonte" rightLabel="100%" value={50} color="#ffcc00" />
                </View>
              </View>
            </ProfileAccordion>

            <ProfileAccordion
              title="Ajuda e Configurações"
              subtitle="Suporte, notificações e avaliação"
              isOpen={!!openSections.ajuda}
              onToggle={() => toggleSection("ajuda")}
              onLayout={captureY("ajuda")}
            >
              <View className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                {[
                  { icon: Bell, label: "Notificações" },
                  { icon: Shield, label: "Privacidade e Segurança" },
                  { icon: AlertCircle, label: "Ajuda e Suporte" },
                  { icon: Star, label: "Avalie o BEEP" },
                ].map((item, i) => (
                  <TouchableOpacity key={i} className="flex-row items-center justify-between p-4 border-b border-border/50 active:bg-muted">
                    <View className="flex-row items-center gap-3">
                      <View className="w-10 h-10 rounded-full bg-muted items-center justify-center">
                        <item.icon size={19} color="#666" />
                      </View>
                      <Text className="font-bold text-foreground text-[15px]">{item.label}</Text>
                    </View>
                    <ChevronRight size={19} color="#999" />
                  </TouchableOpacity>
                ))}
              </View>
            </ProfileAccordion>
          </Animated.View>

          {/* ===== Sair da conta ===== */}
          <Animated.View entering={FadeInDown.delay(500)} className="mt-8 mb-4">
            <TouchableOpacity
              accessibilityLabel="Sair da conta"
              onPress={() =>
                Alert.alert('Sair da conta', 'Você vai precisar entrar de novo para ver o feed.', [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Sair',
                    style: 'destructive',
                    onPress: async () => {
                      // Remove só a sessão; preferências e saldo continuam salvos neste aparelho.
                      await clearSession();
                      router.replace('/conta' as never);
                    },
                  },
                ])
              }
              activeOpacity={0.85}
              className="flex-row items-center justify-center gap-2 bg-card border border-border rounded-2xl py-4"
            >
              <LogOut size={19} color="#ef4444" />
              <Text className="font-bold text-[15px] text-red-500">Sair da conta</Text>
            </TouchableOpacity>
          </Animated.View>

        </View>
      </ScrollView>

    </View>
  );
}
