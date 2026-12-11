import type { Metadata } from "next";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/sora/wght.css";
import "./globals.css";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { SidebarProvider } from "@/contexts/SidebarContext";
import ToastManager from "@/components/ToastManager";
import AppShell from "@/components/AppShell";
import { AuthProvider } from "@/contexts/AuthContext";
import AuthGuard from "@/components/AuthGuard";
import LanguageRuntime from "@/components/LanguageRuntime";
import ThemeBootstrap from "@/components/ThemeBootstrap";
import { APP_NAME } from "@/lib/brand";
import { SITE_URL as siteUrl, organizationJsonLd } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${APP_NAME} | Copiloto de diagnóstico para equipamentos médicos`,
  description:
    "OPSPECTA: copiloto de diagnóstico para equipamentos médicos de qualquer tipo e marca. Suas ordens de serviço e códigos de erro apontam a causa provável. Teste grátis com 20 OS.",
  applicationName: APP_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: APP_NAME,
    url: "/",
    title: `${APP_NAME} | Copiloto de diagnóstico para equipamentos médicos`,
    description: "Suas OS e códigos de erro apontam a causa provável da falha em qualquer equipamento médico. Um engenheiro revisa antes de valer.",
    images: [{ url: "/brand/opspecta-hero.png", width: 1672, height: 941, alt: `${APP_NAME} - Copiloto de diagnóstico para equipamentos médicos` }],
  },
  robots: { index: true, follow: true },
  verification: { google: "d9rudtZ0yhQ2R647hmNxKq0jFs6R9Pihe_8eJvf9njA" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <ThemeBootstrap />
        <AuthProvider>
          <AuthGuard>
            <NotificationProvider>
              <SidebarProvider>
                <AppShell>{children}</AppShell>
                <ToastManager />
                <LanguageRuntime />
              </SidebarProvider>
            </NotificationProvider>
          </AuthGuard>
        </AuthProvider>
      </body>
    </html>
  );
}
