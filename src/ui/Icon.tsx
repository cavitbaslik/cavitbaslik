// Only Ionicons is imported (one font file, ~384 KB) so other icon families never reach the bundle.
import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}
