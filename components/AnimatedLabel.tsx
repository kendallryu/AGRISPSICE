import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View } from 'react-native';

interface AnimatedLabelProps {
  label: string;
  quality?: string;
}

export const AnimatedLabel: React.FC<AnimatedLabelProps> = ({ label, quality }) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const prevLabel = useRef(label + (quality || ''));

  useEffect(() => {
    if (prevLabel.current !== label + (quality || '')) {
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
      ]).start();
      prevLabel.current = label + (quality || '');
    }
  }, [label, quality]);

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}> 
      <Text style={styles.sizeText}>{label}</Text>
      {quality && <Text style={styles.qualityText}>{quality}</Text>}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 16,
    paddingHorizontal: 32,
    paddingVertical: 16,
    zIndex: 10,
    minWidth: 180,
    alignItems: 'center',
  },
  sizeText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 1,
  },
  qualityText: {
    color: '#ffd700',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
    letterSpacing: 0.5,
  },
}); 