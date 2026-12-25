"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Monitor,
  HeartPulse,
  Bell,
  BarChart2,
  Wrench,
  ShieldCheck,
  History,
  Settings,
  Ticket,
  BookOpenCheck,
  FileCheck2,
  FileSpreadsheet,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useSidebar } from "@/contexts/SidebarContext";
import BrandLogo from "@/components/BrandLogo";

const navItems = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/machines", label: "Máquinas", icon: Monitor },
  { href: "/health-checks", label: "Health Checks", icon: HeartPulse },
  { href: "/alerts", label: "Alertas", icon: Bell },
  { href: "/tickets", label: "Tickets", icon: Ticket },
  { href: "/service-orders", label: "Análise de OS", icon: FileSpreadsheet },
  { href: "/metrics", label: "Métricas", icon: BarChart2 },
  { href: "/maintenance", label: "Manutenção", icon: Wrench },
  { href: "/playbooks", label: "Playbooks", icon: BookOpenCheck },
  { href: "/contracts", label: "Contratos e SLA", icon: FileCheck2 },
  { href: "/history", label: "Histórico", icon: History },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { unreadCount } = useNotifications();
  const { isOpen, close } = useSidebar();
  const { user } = useAuth();
  const visibleNavItems = user && (user.access_level ?? 0) >= 4
    ? [...navItems, { href: "/access-control", label: "Controle de Acesso", icon: ShieldCheck }]
    : navItems;

  const navContent = (
    <aside className="mobile-navigation flex w-64 flex-col bg-gray-900 text-white">
      <div className="px-5 py-5 border-b border-gray-700 flex items-center justify-between">
        <BrandLogo inverse />
        <button
          onClick={close}
          className="md:hidden p-1 rounded text-gray-400 hover:text-white"
          aria-label="Fechar menu"
        >
          <X size={20} />
        </button>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {visibleNavItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={close}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[#0a7f86] text-white"
                  : "text-gray-300 hover:bg-gray-800 hover:text-white"
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
        <Link
          href="/notifications"
          onClick={close}
          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            pathname === "/notifications"
              ? "bg-[#0a7f86] text-white"
              : "text-gray-300 hover:bg-gray-800 hover:text-white"
          }`}
        >
          <Bell size={18} />
          <span className="flex-1">Notificações</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 bg-red-500 text-white text-xs rounded-full font-semibold">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Link>
      </nav>
      <div className="px-3 py-4 border-t border-gray-700">
        <Link
          href="/settings"
          onClick={close}
          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            pathname === "/settings"
              ? "bg-[#0a7f86] text-white"
              : "text-gray-300 hover:bg-gray-800 hover:text-white"
          }`}
        >
          <Settings size={18} />
          Configurações
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:flex">{navContent}</div>

      {/* Mobile sidebar overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-40 flex h-dvh overflow-hidden md:hidden">
          <button
            className="fixed inset-0 bg-black/50 cursor-default"
            onClick={close}
            aria-label="Fechar menu"
          />
          <div className="relative z-50">{navContent}</div>
        </div>
      )}
    </>
  );
}
