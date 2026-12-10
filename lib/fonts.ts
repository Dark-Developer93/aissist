import localFont from "next/font/local";

// Self-hosted so `next build` does not depend on fetching Google Fonts
// at compile time (that fetch is flaky in CI).

export const fontSans = localFont({
  src: "../app/fonts/Inter-latin.woff2",
  variable: "--font-sans",
  display: "swap",
  weight: "100 900",
});

export const fontDisplay = localFont({
  src: "../app/fonts/SpaceGrotesk-latin.woff2",
  variable: "--font-display",
  display: "swap",
  weight: "300 700",
});

export const fontMono = localFont({
  src: "../app/fonts/JetBrainsMono-latin.woff2",
  variable: "--font-mono",
  display: "swap",
  weight: "100 800",
});

export const fontVariables = `${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable}`;
