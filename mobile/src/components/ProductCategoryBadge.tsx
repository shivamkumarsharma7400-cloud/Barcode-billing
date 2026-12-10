import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProductCategoryIcon } from '../domain/types';
import { COLORS } from '../theme/tokens';

interface ProductCategoryBadgeProps {
  icon: ProductCategoryIcon;
  size?: number;
  variant?: 'icon' | 'letter';
  label?: string;
  tintIndex?: number;
}

const LETTER_TINTS = [
  { bg: COLORS.badgeTintLavender, text: '#3546FF' },
  { bg: COLORS.badgeTintPeach, text: '#C85A4A' },
  { bg: COLORS.badgeTintRose, text: '#BD4678' },
  { bg: COLORS.badgeTintMint, text: '#267D52' },
];

export const ProductCategoryBadge: React.FC<ProductCategoryBadgeProps> = ({
  icon,
  size = 34,
  variant = 'icon',
  label = '',
  tintIndex = 0,
}) => {
  if (variant === 'letter') {
    const palette = LETTER_TINTS[tintIndex % LETTER_TINTS.length];
    const letter = (label.trim()[0] || 'P').toUpperCase();
    return (
      <View
        style={[
          styles.base,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.34),
            backgroundColor: palette.bg,
          },
        ]}
      >
        <Text style={[styles.letterText, { color: palette.text, fontSize: Math.round(size * 0.42) }]}>
          {letter}
        </Text>
      </View>
    );
  }

  let ionName: keyof typeof Ionicons.glyphMap = 'pricetag-outline';
  switch (icon) {
    case 'tag':
      ionName = 'pricetag-outline';
      break;
    case 'wafer':
      ionName = 'albums-outline';
      break;
    case 'coffee':
      ionName = 'cafe-outline';
      break;
    case 'bottle':
      ionName = 'flask-outline';
      break;
    case 'box':
      ionName = 'cube-outline';
      break;
  }

  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: COLORS.lavenderAccent,
        },
      ]}
    >
      <Ionicons name={ionName} size={Math.round(size * 0.5)} color={COLORS.lavenderChipText} />
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontWeight: '600',
  },
});
