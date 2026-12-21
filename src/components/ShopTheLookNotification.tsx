import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { ShoppingBag, ExternalLink, X, Sparkles } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTVSocket } from '../contexts/SocketContext';

export const ShopTheLookNotification = () => {
  const { activeProduct, dismissProduct } = useTVSocket();

  useEffect(() => {
    if (activeProduct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [activeProduct]);

  if (!activeProduct) return null;

  const handleBuyNow = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    const url = activeProduct.affiliateUrl || 'https://beepapp.com.br/shop';
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL('https://beepapp.com.br/shop');
      }
    } catch {
      Linking.openURL('https://beepapp.com.br/shop').catch(() => {});
    }
  };

  return (
    <Animated.View 
      entering={FadeInUp.springify().damping(15)} 
      exiting={FadeOutDown.duration(200)}
      style={styles.container}
    >
      <View style={styles.card}>
        {/* Header Tag */}
        <View style={styles.header}>
          <View style={styles.tag}>
            <ShoppingBag size={14} color="#000" />
            <Text style={styles.tagText}>SHOP THE LOOK • EXIBIDO NA TV</Text>
          </View>

          <TouchableOpacity onPress={dismissProduct} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <X size={16} color="#aaa" />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          <Image 
            source={{ uri: activeProduct.imageUrl }} 
            style={styles.productImage}
            resizeMode="cover"
          />

          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={2}>
              {activeProduct.name}
            </Text>
            <Text style={styles.price}>
              {activeProduct.price}
            </Text>
            <Text style={styles.subtitle}>
              Look oficial em exibição ao vivo
            </Text>
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity 
          style={styles.buyButton} 
          onPress={handleBuyNow}
          activeOpacity={0.85}
        >
          <Sparkles size={16} color="#000" />
          <Text style={styles.buyButtonText}>Comprar Agora</Text>
          <ExternalLink size={16} color="#000" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 9999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
  },
  card: {
    backgroundColor: '#14141c',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#f59e0b',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f59e0b',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  tagText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  info: {
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 18,
    marginBottom: 4,
  },
  price: {
    color: '#ffd700',
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 2,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
  },
  buyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffd700',
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  buyButtonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

export default ShopTheLookNotification;
