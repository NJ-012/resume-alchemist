"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";

export default function AdminDashboard() {
    const { user, isLoaded } = useAuth();
    const router = useRouter();
    const [users, setUsers] = useState<any[]>([]);
    
    // Auth guard
    useEffect(() => {
        if (isLoaded && (!user || !user.isAdmin)) {
            router.push('/app'); // Redirect non-admins
        }
    }, [user, isLoaded, router]);

    // Mock admin fetch since we don't have a real GET /api/admin/users
    // For this prototype, we'll just mock some data
    useEffect(() => {
        if (user && user.isAdmin) {
            setUsers([
                { id: 1, email: "john@example.com", analyses: 12, lastActive: "2026-04-03" },
                { id: 2, email: "sarah_dev@tech.com", analyses: 4, lastActive: "2026-04-04" },
                { id: 3, email: "mike.jones@startup.io", analyses: 21, lastActive: "2026-04-01" },
            ]);
        }
    }, [user]);

    if (!isLoaded || !user?.isAdmin) return null;

    return (
        <div className="min-h-screen bg-[var(--obsidian)] text-white p-8">
            <h1 className="font-display text-4xl font-bold text-[var(--gold)] mb-8">Admin Nexus</h1>
            
            <div className="bg-[var(--panel)] border border-[var(--graphite)] rounded-[16px] overflow-hidden">
                <table className="w-full text-left font-body">
                    <thead className="bg-[#111128]">
                        <tr>
                            <th className="p-4 border-b border-[var(--graphite)] font-semibold text-[var(--text-muted)]">User Email</th>
                            <th className="p-4 border-b border-[var(--graphite)] font-semibold text-[var(--text-muted)] text-center">Analyses Triggered</th>
                            <th className="p-4 border-b border-[var(--graphite)] font-semibold text-[var(--text-muted)] text-right">Last Active</th>
                            <th className="p-4 border-b border-[var(--graphite)] font-semibold text-[var(--text-muted)] text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--graphite)]">
                        {users.map(u => (
                            <tr key={u.id} className="hover:bg-[#1A1A3A] transition-colors">
                                <td className="p-4 font-mono text-sm">{u.email}</td>
                                <td className="p-4 text-center font-bold">{u.analyses}</td>
                                <td className="p-4 text-right text-[var(--text-muted)]">{u.lastActive}</td>
                                <td className="p-4 text-center">
                                    <button className="text-red-400 hover:text-red-300 border border-red-500/30 px-3 py-1 rounded-[6px] text-xs transition-colors">
                                        Suspend
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
