import React from 'react';
import { Stack } from 'expo-router';
import { TVRemote } from '../src/components/TVRemote';

export default function TVRemoteScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TVRemote />
    </>
  );
}
