import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ChatWidget — Open-Source BYOK AI Chat Widget",
  description:
    "Customizable, open-source, bring-your-own-key AI chat widget, Studio, and Inbox by UseCarly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-screen bg-[#FAFAFA] font-sans text-[#0A0A0A] antialiased selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
        {children}
      </body>
    </html>
  );
}
