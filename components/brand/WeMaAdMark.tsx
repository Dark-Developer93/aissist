"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";

export type WeMaAdMarkVariant = "lockup" | "icon";
export type WeMaAdMarkSurface = "light" | "dark";

const ASSETS: Record<
  WeMaAdMarkVariant,
  { light: string; dark: string; width: number; height: number }
> = {
  // Full "Hook" lockup: icon + wordmark, baked onto its own background.
  lockup: {
    light: "/brand/wemaad/wemaad-lockup-light.svg",
    dark: "/brand/wemaad/wemaad-lockup-dark.svg",
    width: 837,
    height: 240,
  },
  // Icon-only square mark for tight spots (sidebar footer, dialogs).
  icon: {
    light: "/brand/wemaad/wemaad-icon-light.svg",
    dark: "/brand/wemaad/wemaad-icon-dark.svg",
    width: 400,
    height: 400,
  },
};

interface WeMaAdMarkProps {
  /** Full lockup (icon + "WeMaAd" wordmark) or the icon-only square mark. */
  variant?: WeMaAdMarkVariant;
  /**
   * Which asset to render. Omit to follow the app's light/dark theme; pass
   * this explicitly on surfaces that don't track next-themes, such as the
   * marketing/auth pages, which are always forced light.
   */
  surface?: WeMaAdMarkSurface;
  className?: string;
  /** Rendered height in px; width follows the asset's aspect ratio. */
  height?: number;
}

/**
 * WeMaAd's "Hook" brand mark — the agency byline shown alongside the AIssist
 * product logo, never in place of it. Automatically swaps to the asset drawn
 * for dark surfaces once the app is in dark mode (next-themes), unless an
 * explicit `surface` is provided.
 */
export function WeMaAdMark({
  variant = "lockup",
  surface,
  className,
  height = 20,
}: WeMaAdMarkProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const asset = ASSETS[variant];
  const resolvedSurface: WeMaAdMarkSurface =
    surface ?? (mounted && resolvedTheme === "dark" ? "dark" : "light");
  const width = Math.round((asset.width / asset.height) * height);

  return (
    <Image
      src={resolvedSurface === "dark" ? asset.dark : asset.light}
      alt="WeMaAd"
      width={width}
      height={height}
      unoptimized
      className={cn("select-none", className)}
    />
  );
}

export default WeMaAdMark;
