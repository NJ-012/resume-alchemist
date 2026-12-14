"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiUrl, errorMessage } from "@/lib/api";

const TOKEN_KEY = "resume-alchemist-session";

export interface AppUser {
    id: string;
    email: string;
    fullName: string;
    isAdmin: boolean;
}

interface AuthContextValue {
    user: AppUser | null;
    isLoaded: boolean;
    getToken: () => Promise<string | null>;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (name: string, email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeUser(token: string): AppUser | null {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        const id = typeof payload.sub === "string" ? payload.sub.split(":").pop() : null;
        if (!id || !payload.email || !payload.exp || payload.exp * 1000 <= Date.now()) return null;
        return {
            id,
            email: payload.email,
            fullName: typeof payload.name === "string" ? payload.name : "Alchemist",
            isAdmin: false,
        };
    } catch {
        return null;
    }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AppUser | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const tokenRef = useRef<string | null>(null);

    useEffect(() => {
        const token = window.localStorage.getItem(TOKEN_KEY);
        const restoredUser = token ? decodeUser(token) : null;
        if (restoredUser && token) {
            tokenRef.current = token;
        } else {
            window.localStorage.removeItem(TOKEN_KEY);
        }
        const timer = window.setTimeout(() => {
            setUser(restoredUser);
            setIsLoaded(true);
        }, 0);
        return () => window.clearTimeout(timer);
    }, []);

    const getToken = useCallback(async () => tokenRef.current, []);

    const authenticate = useCallback(async (path: string, payload: Record<string, string>) => {
        const response = await fetch(apiUrl(path), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(await errorMessage(response));
        const result = await response.json();
        const nextToken = result.access_token as string;
        const nextUser = result.user as { id: string; email: string; full_name: string; is_admin: boolean };
        tokenRef.current = nextToken;
        window.localStorage.setItem(TOKEN_KEY, nextToken);
        setUser({
            id: nextUser.id,
            email: nextUser.email,
            fullName: nextUser.full_name,
            isAdmin: nextUser.is_admin,
        });
    }, []);

    const signIn = useCallback(
        (email: string, password: string) => authenticate("/api/auth/login", { email, password }),
        [authenticate],
    );
    const signUp = useCallback(
        (name: string, email: string, password: string) =>
            authenticate("/api/auth/register", { name, email, password }),
        [authenticate],
    );
    const signOut = useCallback(async () => {
        tokenRef.current = null;
        window.localStorage.removeItem(TOKEN_KEY);
        setUser(null);
    }, []);

    const value = useMemo(
        () => ({ user, isLoaded, getToken, signIn, signUp, signOut }),
        [user, isLoaded, getToken, signIn, signUp, signOut],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AppUserMenu() {
    const { user, signOut } = useAuth();
    if (!user) return null;
    return (
        <div className="space-y-2">
            <p className="truncate text-sm text-[var(--text-muted)]" title={user.email}>{user.fullName}</p>
            <button type="button" onClick={() => void signOut()} className="text-sm text-[var(--gold)] hover:underline">
                Sign out
            </button>
        </div>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within AuthProvider");
    return context;
}
