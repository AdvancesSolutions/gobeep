import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withSequence, 
  withTiming 
} from 'react-native-reanimated';
import { Zap, Sparkles, Flame, Trophy } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTVSocket } from '../contexts/SocketContext';

export const FxEnergyBooster: React.FC = () => {
  const { fxEnergy, activeTvFx, sendFxEnergy } = useTVSocket();
  const [combo, setCombo] = useState(0);
  // Progresso otimista: a barra sobe na hora do toque, sem esperar o servidor.
  const [localPct, setLocalPct] = useState(0);
  useEffect(() => { setLocalPct(fxEnergy.percent); }, [fxEnergy.percent]);
  const comboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const scale = useSharedValue(1);
  const glow = useSharedValue(0);

  const handleTap = () => {

    // Button pulse animation
    scale.value = withSequence(
      withSpring(0.9, { damping: 10, stiffness: 400 }),
      withSpring(1, { damping: 12, stiffness: 300 })
    );

    // Combo system
    setCombo(prev => {
      const next = prev + 1;
      return next;
    });

    if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    comboTimerRef.current = setTimeout(() => {
      setCombo(0);
    }, 1800);

    // Send energy to backend (bonus energy for combos!)
    const boost = combo > 10 ? 100 : combo > 5 ? 75 : 50;
    sendFxEnergy(boost);
    setLocalPct(prev => Math.min(100, Math.max(prev, fxEnergy.percent) + Math.round((boost / (fxEnergy.goal || 200)) * 100)));
    // Haptics depois do envio (não atrasa o toque)
    Haptics.impactAsync(combo > 5 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.container}>
      {/* Header com Progresso Coletivo */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Zap size={16} color="#f59e0b" />
          <Text style={styles.title}>ENERGIA FX COLETIVA</Text>
        </View>

        <Text style={styles.percentText}>
          {activeTvFx ? '🔥 ATIVADO!' : `${Math.max(localPct, fxEnergy.percent)}%`}
        </Text>
      </View>

      {/* Barra de Progresso */}
      <View style={styles.progressBarBg}>
        <View 
          style={[
            styles.progressBarFill, 
            { 
              width: activeTvFx ? '100%' : `${Math.max(4, Math.max(localPct, fxEnergy.percent))}%`,
              backgroundColor: activeTvFx ? '#10b981' : '#f59e0b'
            }
          ]} 
        />
      </View>

      {/* Banner de Efeito Ativo na TV */}
      {activeTvFx && (
        <View style={styles.activeBanner}>
          <Flame size={16} color="#ef4444" />
          <Text style={styles.activeBannerText}>
            NO AR NA SMART TV: {activeTvFx.name}
          </Text>
        </View>
      )}

      {/* Botão de Impulso Rápido */}
      <Animated.View style={animStyle}>
        <TouchableOpacity
          onPress={handleTap}
          activeOpacity={0.8}
          style={[
            styles.tapButton,
            combo > 5 && styles.tapButtonHot,
            combo > 10 && styles.tapButtonSuper
          ]}
        >
          <View style={styles.buttonContent}>
            <Zap size={22} color="#000" />
            <Text style={styles.buttonText}>
              {combo > 0 ? `⚡ IMPULSO x${combo}!` : '⚡ ENVIAR ENERGIA FX'}
            </Text>
            {combo >= 5 && <Sparkles size={18} color="#000" />}
          </View>
        </TouchableOpacity>
      </Animated.View>

      <Text style={styles.hintText}>
        Toque rapidamente com a audiência para desbloquear efeitos visuais na TV!
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#161722',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    padding: 16,
    marginVertical: 12,
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  percentText: {
    color: '#f59e0b',
    fontSize: 13,
    fontWeight: '900',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  activeBannerText: {
    color: '#f87171',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tapButton: {
    backgroundColor: '#f59e0b',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  tapButtonHot: {
    backgroundColor: '#fb923c',
    shadowColor: '#fb923c',
  },
  tapButtonSuper: {
    backgroundColor: '#ef4444',
    shadowColor: '#ef4444',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
  },
});

export default FxEnergyBooster;
