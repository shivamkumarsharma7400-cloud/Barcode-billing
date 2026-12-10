import React from 'react';
import { Image, StyleSheet } from 'react-native';

interface BrandMarkProps {
  size?: number;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const BRAND_LOGO = require('../../assets/icon.png');

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 28 }) => {
  return (
    <Image
      source={BRAND_LOGO}
      style={[
        styles.image,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.26),
        },
      ]}
      resizeMode="cover"
      accessibilityLabel="KartPOS logo"
    />
  );
};

const styles = StyleSheet.create({
  image: {
    overflow: 'hidden',
  },
});
