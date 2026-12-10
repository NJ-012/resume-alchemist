"use client";

import { useAuth } from "@/providers/AuthProvider";

export default function AdminDashboard() {
    const { user, isLoaded } = useAuth();

    if (!isLoaded || !user?.isAdmin) return null;

    return (
        <div className="min-h-screen bg-[var(--obsidian)] p-8 text-white">
            <h1 className="mb-4 font-display text-4xl font-bold text-[var(--gold)]">Admin Nexus</h1>
            <p className="text-[var(--text-muted)]">
                Signed in as {user.email || user.fullName}. Administrative data is not exposed by this release.
            </p>
        </div>
    );
}
