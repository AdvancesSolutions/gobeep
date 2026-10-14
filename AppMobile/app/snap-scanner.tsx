import React from 'react';
import { Stack } from 'expo-router';
import SnapScannerScreen from '../src/components/SnapScannerScreen';

export default function SnapScannerPage() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SnapScannerScreen />
    </>
  );
}
