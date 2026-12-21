import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://crazypp.kendra.es"),
  title: {
    default: "CrazyPP Hub — Universo Crazy Ping Pong VR",
    template: "%s · CrazyPP Hub",
  },
  description:
    "Portal interactivo oficial de Crazy Ping Pong VR: conoce a Máquina, descubre la física real en Meta Quest, juega minijuegos sin visor, explora clubes y solicita acceso beta.",
  keywords: [
    "CrazyPP",
    "Crazy Ping Pong VR",
    "WebXR",
    "Meta Quest",
    "ping pong VR",
    "tenis de mesa VR",
    "Máquina CrazyPP",
  ],
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "https://crazypp.kendra.es",
    siteName: "CrazyPP Hub",
    title: "CrazyPP Hub — Descubre, juega y compite en el universo Crazy Ping Pong VR",
    description:
      "Entra al portal interactivo con Máquina, prueba el Desafío de Máquina sin visor, observa demostraciones 3D y solicita acceso beta para Meta Quest.",
    images: [
      {
        url: "/assets/droide/droide_idle.jpg",
        width: 900,
        height: 900,
        alt: "Máquina, anfitrión del universo CrazyPP Hub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CrazyPP Hub — Universo Crazy Ping Pong VR",
    description:
      "Portal interactivo 3D con Máquina, minijuegos sin visor y acceso directo a CrazyPP VR en Meta Quest.",
    images: ["/assets/droide/droide_idle.jpg"],
  },
  icons: {
    icon: "/assets/brand/logo-192.png",
    apple: "/assets/brand/logo-512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#050810",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="antialiased selection:bg-amber-400/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
