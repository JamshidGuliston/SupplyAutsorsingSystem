import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { IconProps } from './types';

// "Menyu" tabi: taomlar ro'yxati yozilgan varaq.
export function MenuIcon({ size = 22, color, testID }: IconProps) {
  return (
    <Svg
      testID={testID}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Rect x={4.5} y={3} width={15} height={18} rx={3} />
      <Path d="M9 8.5h6M9 12.5h6M9 16.5h3.5" />
    </Svg>
  );
}
