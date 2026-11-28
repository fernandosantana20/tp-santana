import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { mediumTap, successNotify } from '@/utils/haptics';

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
  onCancel,
}: CountdownOverlayProps) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (!visible) return;
    if (seconds <= 0) {
      onComplete();
      return;
    }

    setRemaining(seconds);
    mediumTap();

    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          successNotify();
          setTimeout(onComplete, 120);
          return 0;
        }
        mediumTap();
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
      {onCancel ? (
        <Pressable onPress={onCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancelar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(6, 8, 12, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  ring: {
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 3,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: 66,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  caption: {
    marginTop: 18,
    fontSize: 15,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  cancelBtn: {
    marginTop: 28,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  cancelText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
  },
});
