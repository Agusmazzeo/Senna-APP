import React from 'react';
import { Line } from '@shopify/react-native-skia';

interface GridLinesProps {
  width: number;
  height: number;
  opacity?: number;
}

export function GridLines({ width, height, opacity = 0.35 }: GridLinesProps) {
  const color = `rgba(255,255,255,${opacity})`;
  const strokeWidth = 1;

  return (
    <>
      {/* Vertical thirds */}
      <Line
        p1={{ x: width / 3, y: 0 }}
        p2={{ x: width / 3, y: height }}
        color={color}
        strokeWidth={strokeWidth}
      />
      <Line
        p1={{ x: (width * 2) / 3, y: 0 }}
        p2={{ x: (width * 2) / 3, y: height }}
        color={color}
        strokeWidth={strokeWidth}
      />
      {/* Horizontal thirds */}
      <Line
        p1={{ x: 0, y: height / 3 }}
        p2={{ x: width, y: height / 3 }}
        color={color}
        strokeWidth={strokeWidth}
      />
      <Line
        p1={{ x: 0, y: (height * 2) / 3 }}
        p2={{ x: width, y: (height * 2) / 3 }}
        color={color}
        strokeWidth={strokeWidth}
      />
    </>
  );
}
