// Mapa ao vivo: quantos estao em cada canal agora (servidor). As posicoes dos cartoes sao ilustrativas.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ImageBackground, TouchableOpacity, ScrollView, StyleSheet, Animated, PanResponder, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';
import { ChevronLeft, Tv, Radio, Navigation, Plus, Minus } from 'lucide-react-native';
import { getAudienceUrl } from '../src/config/server';

type Spot = { name: string; cat: string; viewers: number; type: 'tv' | 'radio'; top: `${number}%`; left: `${number}%` };
const SLOTS: { top: `${number}%`; left: `${number}%` }[] = [
  { top: '28%', left: '24%' }, { top: '46%', left: '14%' }, { top: '63%', left: '16%' }, { top: '37%', left: '40%' }, { top: '55%', left: '36%' },
];
const COLORS = { tv: '#3b82f6', radio: '#a855f7' };

export default function NearbyScreen() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'all' | 'tv' | 'radio'>('all');
  const [spots, setSpots] = useState<Spot[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const load = async () => {
      try {
        const r = await fetch(`${getAudienceUrl()}/api/onair`);
        const d = await r.json();
        const list: Omit<Spot, 'top' | 'left'>[] = d.channels.map((c: any) => ({ ...c, type: /r[aá]dio/i.test(c.cat) ? 'radio' : 'tv' }));
        setSpots(list.map((c, i) => ({ ...c, ...SLOTS[i % SLOTS.length] })));
        setOnline(true);
      } catch { setOnline(false); }
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  // mapa interativo: arrastar, aproximar, afastar e centralizar
  const { width, height } = useWindowDimensions();
  const [zoom, setZoom] = useState(1.15);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const sizeRef = useRef({ width, height });
  sizeRef.current = { width, height };
  const pos = useRef(new Animated.ValueXY()).current;
  const last = useRef({ x: 0, y: 0 });
  const clamp = (x: number, y: number, z = zoomRef.current) => {
    const mx = (sizeRef.current.width * (z - 1)) / 2;
    const my = (sizeRef.current.height * (z - 1)) / 2;
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  const moveTo = (p: { x: number; y: number }) => { last.current = p; pos.setValue(p); };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
    onPanResponderMove: (_, g) => pos.setValue(clamp(last.current.x + g.dx, last.current.y + g.dy)),
    onPanResponderRelease: (_, g) => { last.current = clamp(last.current.x + g.dx, last.current.y + g.dy); },
    onPanResponderTerminate: (_, g) => { last.current = clamp(last.current.x + g.dx, last.current.y + g.dy); },
  })).current;
  const changeZoom = (d: number) => {
    const z = Math.max(1, Math.min(2.5, zoomRef.current + d));
    setZoom(z);
    moveTo(clamp(last.current.x, last.current.y, z));
  };
  const shown = spots.filter((s) => filter === 'all' || s.type === filter).slice(0, SLOTS.length);
  const count = (t: 'tv' | 'radio') => spots.filter((s) => s.type === t).reduce((n, s) => n + s.viewers, 0);
  const current = spots.find((s) => s.name === selected);
  const chips = [
    { id: 'all', label: 'Todos' },
    { id: 'tv', label: `TV  ${count('tv')}` },
    { id: 'radio', label: `Rádio  ${count('radio')}` },
  ] as const;

  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ headerShown: false }} />
      <Animated.View {...pan.panHandlers} style={[StyleSheet.absoluteFill, { transform: [...pos.getTranslateTransform(), { scale: zoom }] }]}>
        <ImageBackground source={require('../assets/images/nearby-city.jpg')} style={styles.fill} resizeMode="cover" imageStyle={styles.city} />
      {shown.map((s) => {
        const Icon = s.type === 'tv' ? Tv : Radio;
        return (
          <TouchableOpacity key={s.name} activeOpacity={0.9} onPress={() => setSelected(s.name)} style={[styles.spot, { top: s.top, left: s.left }]}>
            <View style={[styles.card, { borderColor: COLORS[s.type] }]}>
              <View style={[styles.badge, { backgroundColor: COLORS[s.type] }]}><Icon size={20} color="#fff" /></View>
              <View style={{ maxWidth: 190 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>{s.name}</Text>
                <Text style={styles.cardSub}>{s.viewers} {s.viewers === 1 ? 'pessoa agora' : 'pessoas agora'}</Text>
              </View>
            </View>
            <View style={[styles.pin, { backgroundColor: COLORS[s.type] }]} />
          </TouchableOpacity>
        );
      })}
      </Animated.View>

      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.round} accessibilityLabel="Voltar">
          <ChevronLeft size={22} color="#fff" />
        </TouchableOpacity>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {chips.map((c) => (
            <TouchableOpacity key={c.id} onPress={() => { setFilter(c.id); setSelected(null); }} style={[styles.chip, filter === c.id && styles.chipOn]}>
              <Text style={[styles.chipText, filter === c.id && { color: '#111' }]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={[styles.controls, { bottom: insets.bottom + 130 }]}>
        <TouchableOpacity style={styles.round} onPress={() => changeZoom(0.35)} accessibilityLabel="Aproximar"><Plus size={20} color="#fff" /></TouchableOpacity>
        <TouchableOpacity style={styles.round} onPress={() => changeZoom(-0.35)} accessibilityLabel="Afastar"><Minus size={20} color="#fff" /></TouchableOpacity>
        <TouchableOpacity style={styles.round} onPress={() => { setZoom(1.15); moveTo({ x: 0, y: 0 }); }} accessibilityLabel="Centralizar"><Navigation size={20} color="#fff" /></TouchableOpacity>
      </View>

      <View style={[styles.sheet, { bottom: insets.bottom + 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>
            {current ? current.name : online === false ? 'Sem conexão com o servidor' : online === null ? 'Carregando…' : spots.length ? 'Ao vivo agora' : 'Ninguém assistindo agora'}
          </Text>
          <Text style={styles.cardSub}>{current ? `${current.viewers} agora · ${current.cat}` : 'Atualiza a cada 5 segundos'}</Text>
          <Text style={styles.demo}>Audiência real · posições no mapa ilustrativas</Text>
        </View>
      </View>
    </View>
  );
}

const glass = 'rgba(20,24,32,0.78)';
const styles = StyleSheet.create({
  fill: { flex: 1 },
  city: { width: '100%', height: '100%' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: glass, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 42, paddingHorizontal: 18, borderRadius: 21, backgroundColor: glass, justifyContent: 'center' },
  chipOn: { backgroundColor: '#fff' },
  chipText: { color: '#fff', fontWeight: '700' },
  spot: { position: 'absolute', alignItems: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: glass, borderWidth: 1.5, borderRadius: 26, paddingVertical: 10, paddingLeft: 8, paddingRight: 18 },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cardSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  pin: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff', marginTop: 6 },
  controls: { position: 'absolute', right: 16, gap: 8 },
  sheet: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: glass, borderRadius: 24, padding: 16 },
  demo: { color: '#F7C600', fontSize: 10, marginTop: 4 },
});
