import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

/**
 * Componente de fondo Web3 con efectos visuales
 * Usa círculos y formas geométricas para crear un efecto moderno
 */
export const Web3Background: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <View style={styles.container}>
      {/* Capa base con efecto de grid */}
      <View style={styles.baseLayer} />

      {/* Círculos decorativos */}
      <View style={[styles.circle, styles.circle1]} />
      <View style={[styles.circle, styles.circle2]} />
      <View style={[styles.circle, styles.circle3]} />
      <View style={[styles.circle, styles.circle4]} />

      {/* Líneas decorativas Web3 */}
      <View style={[styles.line, styles.line1]} />
      <View style={[styles.line, styles.line2]} />

      {/* Contenido */}
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0E0E0E',
    overflow: 'hidden',
  },
  baseLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#0E0E0E',
  },
  circle: {
    position: 'absolute',
    borderRadius: 9999,
    opacity: 0.6,
  },
  circle1: {
    width: width * 1.5,
    height: width * 1.5,
    top: -width * 0.5,
    right: -width * 0.5,
    backgroundColor: 'rgba(29, 185, 84, 0.08)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 100,
  },
  circle2: {
    width: width * 1.2,
    height: width * 1.2,
    bottom: -width * 0.3,
    left: -width * 0.5,
    backgroundColor: 'rgba(0, 179, 126, 0.06)',
    shadowColor: '#00B37E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 80,
  },
  circle3: {
    width: width * 0.9,
    height: width * 0.9,
    top: height * 0.4,
    right: -width * 0.2,
    backgroundColor: 'rgba(29, 185, 84, 0.04)',
    shadowColor: '#1DB954',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 60,
  },
  circle4: {
    width: width * 0.7,
    height: width * 0.7,
    top: height * 0.15,
    left: -width * 0.3,
    backgroundColor: 'rgba(0, 179, 126, 0.05)',
    shadowColor: '#00B37E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 50,
  },
  line: {
    position: 'absolute',
    height: 1,
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
    transform: [{ rotate: '45deg' }],
  },
  line1: {
    width: width * 2,
    top: height * 0.2,
    left: -width * 0.5,
  },
  line2: {
    width: width * 2,
    top: height * 0.7,
    left: -width * 0.5,
    backgroundColor: 'rgba(0, 179, 126, 0.08)',
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
});
