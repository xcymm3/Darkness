// Narrow web adapter for the existing Vite alias. Extend alongside tested web props.
declare module "react-native" {
  import type { ComponentType, ReactNode } from "react";

  type Base = {
    children?: ReactNode;
    accessibilityLabel?: string;
    testID?: string;
  };

  export const View: ComponentType<Base>;
  export const Text: ComponentType<Base & { numberOfLines?: number }>;
  export const Pressable: ComponentType<Base & {
    onPress: () => void;
    disabled?: boolean;
    accessibilityRole?: "button";
  }>;
}
