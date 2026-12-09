import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { type ColorTokens, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type IconProps = {
  name: IconName;
  size?: number;
  color?: keyof ColorTokens;
  /** Raw colour override, for icons on coloured backgrounds (e.g. button text colour). */
  rawColor?: string;
};

/** Single icon set for the whole app (Ionicons, outline style to match the calm brand). */
export function Icon({ name, size = 22, color = 'ink', rawColor }: IconProps) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={size} color={rawColor ?? colors[color]} />;
}
