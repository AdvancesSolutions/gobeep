import React from 'react';
import { View, Text } from 'react-native';

/** Aviso curto no topo da tela. Não ocupa espaço no layout. */
export function Toast({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View pointerEvents="none" className="absolute top-28 left-6 right-6 items-center z-50">
      <View className="bg-foreground px-4 py-2.5 rounded-full">
        <Text className="text-background font-bold text-sm text-center">{message}</Text>
      </View>
    </View>
  );
}
