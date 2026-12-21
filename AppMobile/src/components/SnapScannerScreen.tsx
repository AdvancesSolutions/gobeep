import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Animated,
  Image,
  Alert,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import { getServerUrl } from '../config/server';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Tv,
  Scan,
  Zap,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  RotateCcw,
  MessageSquare,
  Calendar,
  Crosshair,
  ZoomIn,
} from 'lucide-react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const SERVER_URL = getServerUrl();

export interface BroadcasterDetection {
  logoDetected: boolean;
  channelId: string;
  channelName: string;
  logoUrl?: string;
  group?: string;
  currentProgram?: string;
  confidence: number;
  extractedText?: string;
}

const PRESET_BROADCASTERS: BroadcasterDetection[] = [
  {
    logoDetected: true,
    channelId: 'globo',
    channelName: 'TV Globo',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/TV_Globo_logo_2021.svg/320px-TV_Globo_logo_2021.svg.png',
    group: 'TV Aberta',
    currentProgram: 'Jornal Nacional • Ao Vivo',
    confidence: 0.98,
  },
  {
    logoDetected: true,
    channelId: 'sbt',
    channelName: 'SBT',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Logo_SBT.svg/320px-Logo_SBT.svg.png',
    group: 'TV Aberta',
    currentProgram: 'Programa Ao Vivo • SBT',
    confidence: 0.97,
  },
  {
    logoDetected: true,
    channelId: 'record',
    channelName: 'Record TV',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Record_TV_logo_2016.svg/320px-Record_TV_logo_2016.svg.png',
    group: 'TV Aberta',
    currentProgram: 'Jornal da Record • Ao Vivo',
    confidence: 0.96,
  },
  {
    logoDetected: true,
    channelId: 'band',
    channelName: 'Band',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/BandNews_TV.png/320px-BandNews_TV.png',
    group: 'TV Aberta',
    currentProgram: 'Jornal da Band • Ao Vivo',
    confidence: 0.95,
  },
  {
    logoDetected: true,
    channelId: 'redetv',
    channelName: 'RedeTV!',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/RedeTV%21_logo_2017.svg/320px-RedeTV%21_logo_2017.svg.png',
    group: 'TV Aberta',
    currentProgram: 'RedeTV News • Ao Vivo',
    confidence: 0.94,
  },
];

export default function SnapScannerScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [zoom, setZoom] = useState<number>(0);
  const [isScanning, setIsScanning] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  
  // Focus ring state
  const [focusCoords, setFocusCoords] = useState<{ x: number; y: number } | null>(null);
  const focusAnim = useRef(new Animated.Value(0)).current;

  // Detection states
  const [detectedBroadcaster, setDetectedBroadcaster] = useState<BroadcasterDetection | null>(null);

  const cameraRef = useRef<any>(null);
  const laserAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Laser scanning animation
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [laserAnim]);

  // Pulse animation for capture button
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const handleNavigate = useCallback((targetRoute: string) => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    router.push(targetRoute as any);
  }, []);

  /**
   * Tap to focus on camera
   */
  const handleTapToFocus = (event: any) => {
    const { locationX, locationY } = event.nativeEvent;
    setFocusCoords({ x: locationX, y: locationY });

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    focusAnim.setValue(0);
    Animated.sequence([
      Animated.spring(focusAnim, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
      Animated.timing(focusAnim, {
        toValue: 0,
        duration: 800,
        delay: 500,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setFocusCoords(null);
    });
  };

  /**
   * Identifica a logo da emissora a partir da foto ou frame da câmera via API REAL do Servidor
   */
  const detectTVLogo = async (imageBase64OrUri?: string, manualPreset?: BroadcasterDetection) => {
    setIsScanning(true);
    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}

      // Se for acionado por preset de teste direto da interface
      if (manualPreset) {
        setDetectedBroadcaster(manualPreset);
        try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
        setIsScanning(false);
        return;
      }

      let base64Payload = imageBase64OrUri;
      if (imageBase64OrUri && imageBase64OrUri.startsWith('file://')) {
        try {
          base64Payload = await FileSystem.readAsStringAsync(imageBase64OrUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
        } catch {
          base64Payload = undefined;
        }
      }

      // Requisição HTTP POST para a rota real do Servidor
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6500);

      try {
        const response = await fetch(`${SERVER_URL}/api/recognize-logo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Payload ? `data:image/jpeg;base64,${base64Payload}` : undefined,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          if (data && data.success === true) {
            // Emissora identificada com sucesso
            setDetectedBroadcaster({
              logoDetected: true,
              channelId: data.channelId || 'globo',
              channelName: data.channelName,
              logoUrl: data.logoUrl || PRESET_BROADCASTERS[0].logoUrl,
              group: data.group || 'TV Aberta',
              currentProgram: data.currentProgram || 'Ao Vivo',
              confidence: data.confidence || 0.95,
              extractedText: data.extractedText,
            });
            try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
            setIsScanning(false);
            return;
          }
        }
      } catch (netErr) {
        clearTimeout(timeoutId);
      }

      // Emissora não identificada (ou falha de rede/imagem sem logo)
      setCapturedPhoto(null);
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } catch {}
      Alert.alert(
        'Emissora não identificada',
        'Não foi possível identificar. Tente focar melhor na logo da emissora (canto da tela) e tire uma foto nítida.'
      );
    } catch (err: any) {
      console.warn('[detectTVLogo] Erro:', err.message);
      setCapturedPhoto(null);
      Alert.alert(
        'Emissora não identificada',
        'Não foi possível identificar. Tente focar melhor na logo da emissora (canto da tela) e tire uma foto nítida.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  /**
   * Captura foto da câmera com alta fidelidade para close-up ou tela cheia
   */
  const captureAndIdentify = async () => {
    if (!cameraRef.current || isScanning) return;
    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } catch {}

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: true,
        shutterSound: false,
      });

      if (photo && photo.uri) {
        setCapturedPhoto(photo.uri);
        await detectTVLogo(photo.base64 || photo.uri);
      }
    } catch (e: any) {
      console.error('[SnapScanner] Falha ao capturar imagem:', e);
      Alert.alert('Erro', 'Não foi possível capturar a foto. Tente novamente.');
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        setCapturedPhoto(asset.uri);
        await detectTVLogo(asset.base64 || asset.uri);
      }
    } catch (e) {
      console.warn('[SnapScanner] Erro na galeria:', e);
    }
  };

  const resetScan = () => {
    setCapturedPhoto(null);
    setDetectedBroadcaster(null);
  };

  const translateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 240],
  });

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <LinearGradient
          colors={['#18181b', '#09090b']}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={styles.permissionCard}>
          <Tv size={56} color="#ffcc00" strokeWidth={1.5} />
          <Text style={styles.permissionTitle}>Reconhecimento de Emissora (TV)</Text>
          <Text style={styles.permissionText}>
            Aponte a câmera para a logo da emissora na tela da TV para identificar o canal, entrar no chat ao vivo e dar palpites no BeepBets.
          </Text>
          <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Permitir Acesso à Câmera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backBtnAlt} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 1. Camera View com Toque para Focar */}
      <TouchableWithoutFeedback onPress={handleTapToFocus}>
        <View style={StyleSheet.absoluteFillObject}>
          {!capturedPhoto ? (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFillObject}
              facing={facing}
              zoom={zoom}
              autofocus="on"
            />
          ) : (
            <Image source={{ uri: capturedPhoto }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
          )}
        </View>
      </TouchableWithoutFeedback>

      {/* Retículo de Foco ao Tocar */}
      {focusCoords && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.focusReticle,
            {
              left: focusCoords.x - 30,
              top: focusCoords.y - 30,
              opacity: focusAnim,
              transform: [{ scale: focusAnim.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }],
            },
          ]}
        >
          <Crosshair size={32} color="#ffcc00" strokeWidth={2} />
        </Animated.View>
      )}

      {/* 2. Top Header Bar (Sem títulos de navegação duplicados) */}
      <LinearGradient
        colors={['rgba(0,0,0,0.92)', 'rgba(0,0,0,0.6)', 'transparent']}
        style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 44) }]}
      >
        <TouchableOpacity style={styles.iconCircle} onPress={() => router.back()}>
          <ArrowLeft size={22} color="#ffffff" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Reconhecimento de Emissora</Text>
          <Text style={styles.headerSubtitle}>BeepApp TV Vision AI</Text>
        </View>

        {/* Zoom & Flip Controls */}
        <View style={styles.topRightControls}>
          <TouchableOpacity
            style={styles.zoomChip}
            onPress={() => setZoom((prev) => (prev === 0 ? 0.3 : prev === 0.3 ? 0.6 : 0))}
          >
            <ZoomIn size={14} color="#ffcc00" />
            <Text style={styles.zoomText}>{zoom === 0 ? '1x' : zoom === 0.3 ? '1.5x' : '2x'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconCircle}
            onPress={() => setFacing((prev) => (prev === 'back' ? 'front' : 'back'))}
          >
            <RotateCcw size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* 3. Center Scanner Target Box & Guided Marker */}
      {!detectedBroadcaster && (
        <View style={styles.targetContainer} pointerEvents="none">
          <View style={styles.targetFrame}>
            {/* 4 Corner Markers */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {/* Central Target Reticle */}
            <View style={styles.centerReticle}>
              <Tv size={36} color="rgba(255,204,0,0.35)" />
            </View>

            {/* Moving Laser Beam */}
            <Animated.View
              style={[
                styles.laser,
                {
                  transform: [{ translateY }],
                },
              ]}
            />
          </View>
          <View style={styles.targetHintContainer}>
            <Text style={styles.targetHint}>Aponte ou aproxime da logo da emissora na TV</Text>
          </View>
        </View>
      )}

      {/* 4. Bottom Controls & Actionable Broadcaster Card com Safe Area Elevada */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.92)', '#000000']}
        style={[
          styles.bottomArea,
          {
            paddingBottom: Math.max(insets.bottom + 28, 72),
          },
        ]}
      >
        {isScanning && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#ffcc00" />
            <Text style={styles.loadingText}>Identificando emissora e canal ao vivo...</Text>
          </View>
        )}

        {/* Modal Card: Emissora Identificada */}
        {detectedBroadcaster && !isScanning && (
          <View style={styles.resultCard}>
            {/* Header com Logo e Nome */}
            <View style={styles.broadcasterHeader}>
              <View style={styles.logoWrap}>
                {detectedBroadcaster.logoUrl ? (
                  <Image
                    source={{ uri: detectedBroadcaster.logoUrl }}
                    style={styles.channelLogoImg}
                    resizeMode="contain"
                  />
                ) : (
                  <Tv size={32} color="#ffcc00" />
                )}
              </View>
              <View style={styles.broadcasterInfo}>
                <View style={styles.badgeRow}>
                  <View style={styles.verifiedBadge}>
                    <CheckCircle2 size={13} color="#ffcc00" />
                    <Text style={styles.verifiedText}>Logo Reconhecida</Text>
                  </View>
                  <Text style={styles.confidenceText}>{Math.round(detectedBroadcaster.confidence * 100)}% precisão</Text>
                </View>
                <Text style={styles.broadcasterName}>📺 Emissora Identificada: {detectedBroadcaster.channelName}</Text>
                <Text style={styles.programText} numberOfLines={1}>
                  {detectedBroadcaster.currentProgram || 'Transmissão Ao Vivo'}
                </Text>
              </View>
            </View>

            {/* Ações Rápidas da Emissora */}
            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={styles.actionCardPrimary}
                onPress={() => handleNavigate('/tv-chat')}
              >
                <View style={styles.actionIconPrimary}>
                  <Tv size={18} color="#000000" strokeWidth={2.5} />
                </View>
                <View style={styles.actionTextWrap}>
                  <Text style={styles.actionTitlePrimary}>Confirmar e Abrir Canal</Text>
                  <Text style={styles.actionSubtitlePrimary}>Sintonizar interatividade & Chat ao vivo</Text>
                </View>
                <ChevronRight size={18} color="#000000" strokeWidth={3} />
              </TouchableOpacity>

              <View style={styles.actionRowTwo}>
                <TouchableOpacity
                  style={styles.actionCardSecondary}
                  onPress={() => handleNavigate('/(tabs)/bets')}
                >
                  <TrendingUp size={18} color="#ffcc00" />
                  <Text style={styles.actionTitleSecondary}>Palpites (BeepBets)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionCardSecondary}
                  onPress={() => handleNavigate('/stationprofile')}
                >
                  <Calendar size={18} color="#ffffff" />
                  <Text style={styles.actionTitleSecondary}>Ver Programação</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Botão para Nova Leitura */}
            <TouchableOpacity style={styles.newScanBtn} onPress={resetScan}>
              <RotateCcw size={16} color="rgba(255,255,255,0.7)" />
              <Text style={styles.newScanBtnText}>Escanear Outro Canal</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Botão de Disparo "Identificar Emissora" Elevado & Presets Rápidos */}
        {!detectedBroadcaster && !isScanning && (
          <View style={styles.captureSection}>
            {/* Presets Rápidos para Testes */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetsRow}
            >
              {PRESET_BROADCASTERS.map((preset) => (
                <TouchableOpacity
                  key={preset.channelId}
                  style={styles.presetChip}
                  onPress={() => detectTVLogo(undefined, preset)}
                >
                  <Text style={styles.presetText}>{preset.channelName}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.triggerRow}>
              <TouchableOpacity style={styles.galleryBtn} onPress={pickImage}>
                <ImageIcon size={24} color="#ffffff" />
              </TouchableOpacity>

              {/* Botão Principal: Identificar Emissora */}
              <Animated.View style={{ flex: 1, transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity style={styles.identifyBtn} onPress={captureAndIdentify}>
                  <LinearGradient
                    colors={['#ffcc00', '#ff9d00']}
                    style={styles.identifyBtnGradient}
                  >
                    <Tv size={26} color="#000000" strokeWidth={2.5} />
                    <Text style={styles.identifyBtnText}>IDENTIFICAR EMISSORA</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>

              <TouchableOpacity style={styles.galleryBtn} onPress={() => detectTVLogo(undefined, PRESET_BROADCASTERS[0])}>
                <Sparkles size={24} color="#ffcc00" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    padding: 32,
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 18,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
  },
  permissionBtn: {
    backgroundColor: '#ffcc00',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginTop: 24,
  },
  permissionBtnText: {
    color: '#000000',
    fontWeight: '900',
    fontSize: 15,
  },
  backBtnAlt: {
    marginTop: 14,
    padding: 8,
  },
  backBtnText: {
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '600',
    fontSize: 14,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 30,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    color: '#ffcc00',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 2,
  },
  topRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zoomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,204,0,0.4)',
  },
  zoomText: {
    color: '#ffcc00',
    fontWeight: '800',
    fontSize: 12,
  },
  focusReticle: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: '#ffcc00',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 25,
  },
  targetContainer: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.22,
    left: (SCREEN_WIDTH - 300) / 2,
    width: 300,
    alignItems: 'center',
    zIndex: 20,
  },
  targetFrame: {
    width: 300,
    height: 240,
    borderWidth: 1.5,
    borderColor: 'rgba(255,204,0,0.4)',
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.2)',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerReticle: {
    opacity: 0.7,
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: '#ffcc00',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 22,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 22,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 22,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 22,
  },
  laser: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#ffcc00',
    shadowColor: '#ffcc00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 8,
  },
  targetHintContainer: {
    marginTop: 18,
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,204,0,0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  targetHint: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
  bottomArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 24,
    zIndex: 30,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  loadingText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
    marginTop: 14,
    textAlign: 'center',
  },
  resultCard: {
    backgroundColor: '#121218',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#ffcc00',
    padding: 20,
    shadowColor: '#ffcc00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 25,
    elevation: 12,
  },
  broadcasterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  logoWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  channelLogoImg: {
    width: '100%',
    height: '100%',
  },
  broadcasterInfo: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,204,0,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,204,0,0.3)',
  },
  verifiedText: {
    color: '#ffcc00',
    fontWeight: '900',
    fontSize: 10,
    textTransform: 'uppercase',
  },
  confidenceText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '700',
  },
  broadcasterName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  programText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  actionGrid: {
    marginTop: 16,
    gap: 10,
  },
  actionCardPrimary: {
    backgroundColor: '#ffcc00',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#ffcc00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  actionIconPrimary: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextWrap: {
    flex: 1,
  },
  actionTitlePrimary: {
    color: '#000000',
    fontWeight: '900',
    fontSize: 15,
  },
  actionSubtitlePrimary: {
    color: 'rgba(0,0,0,0.7)',
    fontWeight: '600',
    fontSize: 11,
  },
  actionRowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCardSecondary: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionTitleSecondary: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12,
  },
  newScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 6,
  },
  newScanBtnText: {
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '700',
    fontSize: 12,
  },
  captureSection: {
    alignItems: 'center',
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 16,
    paddingHorizontal: 4,
  },
  presetChip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  presetText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12,
  },
  triggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 4,
    gap: 12,
  },
  galleryBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  identifyBtn: {
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#ffcc00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 8,
  },
  identifyBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  identifyBtnText: {
    color: '#000000',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 0.8,
  },
});
