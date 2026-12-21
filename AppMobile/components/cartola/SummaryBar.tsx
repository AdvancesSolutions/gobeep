import React from 'react';
import { View, Text } from 'react-native';

interface SummaryBarProps {
  balance: number;
  inPlayers: number;
  roundPts: number;
}

/** Barra de resumo única: saldo da carteira, valor em jogadores e pontos da rodada. */
export function SummaryBar({ balance, inPlayers, roundPts }: SummaryBarProps) {
  return (
    <View className="bg-card border border-border rounded-2xl py-3 px-2 mb-4 flex-row">
      <Cell label="Saldo" value={`${Math.round(balance)} Bips`} />
      <Cell label="Em jogadores" value={`${inPlayers} Bips`} />
      <Cell label="Pontos da rodada" value={`${roundPts.toFixed(1)} pts`} highlight />
    </View>
  );
}

function Cell({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View className="flex-1 items-center">
      <Text className="text-muted-foreground text-[11px]">{label}</Text>
      <Text className={`text-base font-black mt-0.5 ${highlight ? 'text-primary' : 'text-foreground'}`}>{value}</Text>
    </View>
  );
}
