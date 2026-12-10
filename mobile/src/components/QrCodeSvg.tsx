import React, { useMemo } from 'react';
import { View } from 'react-native';
import QRCode from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 140 }) => {
  const pathData = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const modules = qr.modules;
      const count = modules.size;
      const data = modules.data;
      const parts: string[] = [];
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (data[r * count + c]) {
            parts.push(`M${c} ${r}h1v1h-1z`);
          }
        }
      }
      return { count, d: parts.join('') };
    } catch {
      return null;
    }
  }, [value]);

  if (!pathData) return null;

  const pad = 2;
  const vb = pathData.count + pad * 2;

  return (
    <View style={{ width: size, height: size, backgroundColor: '#FFFFFF' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`}>
        <Rect x={0} y={0} width={vb} height={vb} fill="#FFFFFF" />
        <Path d={pathData.d} fill="#111111" transform={`translate(${pad}, ${pad})`} />
      </Svg>
    </View>
  );
};
