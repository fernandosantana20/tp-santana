import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface CountdownOverlayProps {
  seconds: number;
  visible: boolean;
  onComplete: () => void;
  onCancel?: () => void;
}

export function CountdownOverlay({
  seconds,
  visible,
  onComplete,
}: CountdownOverlayProps) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (!visible) return;
    if (seconds <= 0) {
      onComplete();
      return;
    }

    setRemaining(seconds);
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimeout(onComplete, 120);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, seconds, onComplete]);

  if (!visible || remaining <= 0) return null;

  return (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.ring}>
        <Text style={styles.number}>{remaining}</Text>
      </View>
      <Text style={styles.caption}>Prepare-se para iniciar...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(6, 8, 12, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  ring: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 3,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: 64,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  caption: {
    marginTop: 18,
    fontSize: 15,
    fontWeight: '600',
    color: '#CBD5E1',
  },
});
