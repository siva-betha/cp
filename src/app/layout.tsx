import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { AppHeader } from "@/components/layout/app-header";
import {
  CommandPalette,
  ShortcutsDialog,
} from "@/components/layout/command-palette";
import { GlobalShortcuts } from "@/components/layout/global-shortcuts";
import { StoreHydration } from "@/components/providers/store-hydration";
import { SwRegister } from "@/components/providers/sw-register";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme";
import { URL_STATE_INIT_SCRIPT } from "@/lib/url-state/init-script";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: color picker, palettes and converters`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The inline script sets data-theme before paint, so the server markup and
    // the live attribute differ on purpose.
    <html
      lang="en"
      className={`${instrumentSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: URL_STATE_INIT_SCRIPT }} />
      </head>
      <body className="bg-canvas text-fg flex min-h-full flex-col">
        <TooltipProvider>
          <StoreHydration />
          <SwRegister />
          <AppHeader />
          {children}
          <CommandPalette />
          <ShortcutsDialog />
          <GlobalShortcuts />
        </TooltipProvider>
      </body>
    </html>
  );
}
