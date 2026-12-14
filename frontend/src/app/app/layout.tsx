"use client";
import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppUserMenu, useAuth } from "@/providers/AuthProvider";

const NAV_ITEMS = [
    { label: "Dashboard", href: "/app", icon: "📊" },
    { label: "New Analysis", href: "/app/new", icon: "✨" },
    { label: "Live Lab", href: "/app/lab", icon: "🧪" },
    { label: "Tasks", href: "/app/tasks", icon: "📝" },
    { label: "Market Pulse", href: "/app/market", icon: "📈" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const { user, isLoaded } = useAuth();

    useEffect(() => {
        if (isLoaded && !user) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    }, [isLoaded, pathname, router, user]);

    if (!isLoaded || !user) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--obsidian)] p-6 text-center text-[var(--text-muted)]">
                {isLoaded ? "Redirecting to sign in..." : "Loading account..."}
            </div>
        );
    }

    return (
        <div className="flex h-screen w-full bg-[var(--obsidian)] text-[var(--text-primary)]">
            {/* Sidebar - Hidden on mobile, bottom bar instead */}
            <aside className="hidden md:flex flex-col w-[220px] bg-[var(--obsidian)] border-r border-[var(--graphite)] h-full">
                <div className="p-6">
                    <Link href="/" className="flex items-center space-x-2">
                        <span className="text-[var(--gold)] text-xl font-display italic">✦ Alchemist</span>
                    </Link>
                </div>

                <nav className="flex-1 px-4 py-8 space-y-2">
                    {NAV_ITEMS.map((item) => {
                        const isActive = pathname === item.href || (item.href !== "/app" && pathname.startsWith(item.href));
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`
                  flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors
                  ${isActive
                                        ? "bg-[var(--panel)] text-[var(--gold)] border-l-[3px] border-[var(--gold)]"
                                        : "text-[var(--text-muted)] hover:text-white hover:bg-[var(--graphite)] border-l-[3px] border-transparent"
                                    }
                `}
                            >
                                <span>{item.icon}</span>
                                <span className="font-semibold">{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-6 border-t border-[var(--graphite)]">
                    <AppUserMenu />
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 overflow-y-auto w-full pb-20 md:pb-0">
                {children}
            </main>

            {/* Mobile Bottom Tab Bar */}
            <div className="md:hidden fixed bottom-0 left-0 w-full bg-[var(--panel)] border-t border-[var(--graphite)] px-2 py-3 flex justify-between items-center z-50">
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.href || (item.href !== "/app" && pathname.startsWith(item.href));
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center justify-center p-2 rounded-lg 
                ${isActive ? "text-[var(--gold)]" : "text-[var(--text-muted)]"}
              `}
                        >
                            <span className="text-xl mb-1">{item.icon}</span>
                            <span className="text-[10px] font-medium">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
