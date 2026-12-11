import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { site } from "@/content/site";
import { CatProvider } from "@/context/CatContext";
import Oneko from "@/components/Oneko";
import FooterScene from "@/components/Footerscene";
import { Montserrat } from "next/font/google";
import { Fredoka } from "next/font/google";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-montserrat",
});

const fun = Fredoka({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: {
    default: "Bhavdeep Arora",
    template: "%s | Bhavdeep Arora",
  },
  description: site.bio,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <CatProvider>
          <main className="mx-auto max-w-2xl px-6 py-12">{children}</main>
          <FooterScene />
          <Oneko />
        </CatProvider>
      </body>
    </html>
  );
}
