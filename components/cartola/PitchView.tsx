import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Star } from 'lucide-react-native';
import { Formation, Player, POS_NAME, POS_ORDER, Pos, playerRoundScore } from '../../constants/cartola';

interface PitchViewProps {
  formation: Formation;
  players: Player[];
  captainId: string | null;
  round: number;
  onPlayerPress: (p: Player) => void;
  onEmptyPress: (pos: Pos) => void;
}

/**
 * Campo virtual: um gramado com uma linha por posição, do ataque ao gol.
 * Vaga vazia mostra "+" e abre o mercado filtrado por aquela posição.
 */
export function PitchView({ formation, players, captainId, round, onPlayerPress, onEmptyPress }: PitchViewProps) {
  const rows = [...POS_ORDER].reverse();

  return (
    <View className="rounded-3xl border border-border overflow-hidden bg-[#1f6b3a] py-2 px-3 mb-3">
      {rows.map((pos) => {
        const slots = formation.slots[pos];
        const inRow = players.filter((p) => p.pos === pos);
        return (
          <View key={pos} className="mb-0">
            <Text className="text-white/70 text-[11px] text-center mb-0.5 uppercase tracking-wider">{POS_NAME[pos]}</Text>
            {slots === 0 ? null : (
              <View className="flex-row justify-around">
                {Array.from({ length: slots }).map((_, i) => {
                  const p = inRow[i];
                  if (!p) {
                    return (
                      <TouchableOpacity key={`${pos}-${i}`} onPress={() => onEmptyPress(pos)} className="items-center w-20">
                        <View className="w-9 h-9 rounded-full border-2 border-dashed border-white/60 items-center justify-center">
                          <Text className="text-white text-lg font-black">+</Text>
                        </View>
                        <Text className="text-white/70 text-[10px] mt-1">Escolher</Text>
                      </TouchableOpacity>
                    );
                  }
                  const isCap = p.id === captainId;
                  return (
                    <TouchableOpacity key={`${pos}-${i}`} onPress={() => onPlayerPress(p)} className="items-center w-20">
                      <View className={`w-9 h-9 rounded-full items-center justify-center border-2 ${isCap ? 'bg-primary border-primary' : 'bg-white border-white'}`}>
                        <Text className="text-foreground font-black text-[10px]">{p.club.slice(0, 3).toUpperCase()}</Text>
                      </View>
                      <View className="flex-row items-center mt-1 gap-0.5">
                        {isCap && <Star size={10} color="#FFCC00" />}
                        <Text className="text-white text-[11px] font-bold" numberOfLines={1}>{p.name.split(' ')[1]}</Text>
                      </View>
                      <Text className="text-white/80 text-[11px]">{playerRoundScore(p, round).toFixed(1)} pts</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
