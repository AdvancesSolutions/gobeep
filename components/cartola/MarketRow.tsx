import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Star } from 'lucide-react-native';
import { Player } from '../../constants/cartola';

interface MarketRowProps {
  player: Player;
  price: number;
  /** Variação em Bips desde o preço inicial */
  diff: number;
  owned: boolean;
  isCaptain: boolean;
  onTrade: () => void;
  onCaptain: () => void;
}

/** Linha do mercado: nome, clube, preço com ▲▼ e o botão principal Comprar/Vender. */
export function MarketRow({ player, price, diff, owned, isCaptain, onTrade, onCaptain }: MarketRowProps) {
  const trendColor = diff > 0 ? '#16a34a' : diff < 0 ? '#dc2626' : '#888';
  const trend = diff > 0 ? `▲ ${diff}` : diff < 0 ? `▼ ${Math.abs(diff)}` : '=';

  return (
    <View className="bg-card border border-border rounded-2xl p-3 mb-2 flex-row items-center gap-2">
      <View className="flex-1">
        <Text className="text-foreground font-bold">{player.name}</Text>
        <Text className="text-muted-foreground text-xs mt-0.5">
          {player.club} · {player.pos} · média {player.avg.toFixed(1)}
        </Text>
        <Text className="text-foreground text-sm font-bold mt-0.5">
          {price} Bips <Text style={{ color: trendColor, fontSize: 12 }}>{trend}</Text>
        </Text>
      </View>
      {owned && (
        <TouchableOpacity onPress={onCaptain} className="w-9 h-9 rounded-full border border-border items-center justify-center">
          <Star size={16} color={isCaptain ? '#FFCC00' : '#888'} fill={isCaptain ? '#FFCC00' : 'transparent'} />
        </TouchableOpacity>
      )}
      <TouchableOpacity
        onPress={onTrade}
        className={`px-4 py-2.5 rounded-xl ${owned ? 'border border-border' : 'bg-primary'}`}
      >
        <Text className={`text-xs font-black ${owned ? 'text-foreground' : 'text-primary-foreground'}`}>
          {owned ? 'Vender' : 'Comprar'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
