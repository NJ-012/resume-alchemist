"use client";

import React, { createContext, useContext } from "react";
import { ClerkProvider, UserButton, useAuth as useClerkAuth, useUser } from "@clerk/nextjs";

export interface AppUser {
    id: string;
    email: string;
    fullName: string;
    isAdmin: boolean;
}

interface AuthContextValue {
    user: AppUser | null;
    isLoaded: boolean;
    clerkEnabled: boolean;
    getToken: () => Promise<string | null>;
    signOut: () => Promise<void>;
}

const disabledAuth: AuthContextValue = {
    user: null,
    isLoaded: true,
    clerkEnabled: false,
    getToken: async () => null,
    signOut: async () => {},
};
const AuthContext = createContext<AuthContextValue>(disabledAuth);

const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

function ClerkIdentity({ children }: { children: React.ReactNode }) {
    const { user, isLoaded: userLoaded } = useUser();
    const { getToken, isLoaded: authLoaded, signOut } = useClerkAuth();
    const metadata = user?.publicMetadata as { role?: string } | undefined;
    const appUser: AppUser | null = user
        ? {
              id: user.id,
              email: user.primaryEmailAddress?.emailAddress ?? "",
              fullName: user.fullName ?? user.firstName ?? "Alchemist",
              isAdmin: metadata?.role === "admin",
          }
        : null;
    const value: AuthContextValue = {
        user: appUser,
        isLoaded: userLoaded && authLoaded,
        clerkEnabled: true,
        getToken,
        signOut,
    };
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    if (!clerkConfigured) return <AuthContext.Provider value={disabledAuth}>{children}</AuthContext.Provider>;
    return (
        <ClerkProvider>
            <ClerkIdentity>{children}</ClerkIdentity>
        </ClerkProvider>
    );
}

export function ClerkUserMenu() {
    const { clerkEnabled } = useAuth();
    return clerkEnabled ? <UserButton /> : null;
}

export function useAuth() {
    return useContext(AuthContext);
}
