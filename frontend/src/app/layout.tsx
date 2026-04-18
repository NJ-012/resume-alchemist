import type { Metadata } from "next";
import { Cormorant_Garamond, JetBrains_Mono, DM_Sans } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

import { AuthProvider } from "@/providers/AuthProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: '--font-display',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: '--font-mono',
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: "Resume Alchemist",
  description: "Advanced full-stack resume optimizing agent.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ThemeProvider>
      <html lang="en">
        <body className={`${cormorant.variable} ${jetbrainsMono.variable} ${dmSans.variable} antialiased`}>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: { background: "#111128", color: "#fff", border: "1px solid #1E1E3A" },
              success: { iconTheme: { primary: "#C9A84C", secondary: "#000" } },
              error: { style: { border: "1px solid #EF4444" } },
            }}
          />
          <ThemeToggle />
          <AuthProvider>{children}</AuthProvider>
        </body>
      </html>
    </ThemeProvider>
  );
}
