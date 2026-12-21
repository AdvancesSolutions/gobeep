import { useEffect, useState } from 'react';
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';

// Estado do botão flutuante de rádio: some enquanto a lista rola e volta ao parar.
type Listener = (hidden: boolean) => void;
let hidden = false;
const listeners = new Set<Listener>();

export function setFabHidden(value: boolean) {
  if (hidden === value) return;
  hidden = value;
  listeners.forEach(l => l(value));
}

export function useFabHidden(): boolean {
  const [value, setValue] = useState(hidden);
  useEffect(() => {
    listeners.add(setValue);
    return () => { listeners.delete(setValue); };
  }, []);
  return value;
}

// Props para ScrollView/FlatList: esconde ao começar a arrastar e mostra ao parar.
export const fabScrollProps = {
  onScrollBeginDrag: () => setFabHidden(true),
  onScrollEndDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) setFabHidden(false);
  },
  onMomentumScrollEnd: () => setFabHidden(false),
};
