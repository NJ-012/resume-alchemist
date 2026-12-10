"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { apiFetch, errorMessage } from "@/lib/api";

interface UserTask {
    id: string;
    analysis_id: string;
    skill: string;
    description: string;
    priority: "critical" | "high" | "medium";
    completed: boolean;
}

export default function TasksPage() {
    const { user, isLoaded, getToken } = useAuth();
    const [tasks, setTasks] = useState<UserTask[]>([]);
    const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const loading = !isLoaded || Boolean(user && loadedUserId !== user.id);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        const loadTasks = async () => {
            try {
                const token = await getToken();
                const response = await apiFetch("/api/tasks", token);
                if (!response.ok) throw new Error(await errorMessage(response));
                const data = await response.json();
                if (!cancelled) setTasks(data.tasks || []);
            } catch (loadError) {
                if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load tasks.");
            } finally {
                if (!cancelled) setLoadedUserId(user.id);
            }
        };
        void loadTasks();
        return () => { cancelled = true; };
    }, [user, getToken]);

    const toggleTask = async (task: UserTask) => {
        setError("");
        try {
            const token = await getToken();
            const response = await apiFetch(`/api/tasks/${task.id}`, token, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ completed: !task.completed }),
            });
            if (!response.ok) throw new Error(await errorMessage(response));
            setTasks((current) => current.map((item) =>
                item.id === task.id ? { ...item, completed: !item.completed } : item
            ));
        } catch (updateError) {
            setError(updateError instanceof Error ? updateError.message : "Could not update task.");
        }
    };

    const completed = tasks.filter((task) => task.completed).length;
    const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
    const colors = { critical: "var(--red)", high: "#F97316", medium: "var(--purple)" };

    return (
        <div className="mx-auto max-w-5xl p-4 md:p-8">
            <div className="mb-8">
                <h1 className="mb-4 font-display text-4xl font-bold text-white">Task Board</h1>
                <div className="mt-6 rounded-[16px] border border-[var(--graphite)] bg-[var(--panel)] p-6">
                    <div className="mb-3 flex justify-between text-sm font-semibold">
                        <span className="text-[var(--text-muted)]">Progress Overview</span>
                        <span className="text-[var(--gold)]">{completed} of {tasks.length} completed</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--obsidian)]">
                        <div className="h-full bg-[var(--gold)] transition-all" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            </div>

            {error && <p role="alert" className="mb-6 text-red-400">{error}</p>}
            {loading ? (
                <p className="text-center text-[var(--text-muted)]">Loading your saved tasks…</p>
            ) : !user ? (
                <p className="text-center text-[var(--text-muted)]">Sign in to view your saved tasks.</p>
            ) : tasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--graphite)] bg-[var(--panel)] p-16 text-center">
                    <span className="mb-4 text-4xl">📝</span>
                    <h2 className="mb-2 font-display text-2xl font-bold text-white">No saved tasks</h2>
                    <p className="text-[var(--text-muted)]">Tasks appear here after they are saved from an analysis.</p>
                </div>
            ) : (
                ["critical", "high", "medium"].map((priority) => {
                    const group = tasks.filter((task) => task.priority === priority)
                        .sort((left, right) => Number(left.completed) - Number(right.completed));
                    return (
                        <section key={priority} className="mb-12">
                            <h2 className="mb-4 flex items-center gap-3 font-display text-xl font-bold uppercase tracking-wider" style={{ color: colors[priority as keyof typeof colors] }}>
                                {priority} action items
                                <span className="rounded-full border border-[var(--graphite)] bg-[var(--panel)] px-2 py-0.5 font-mono text-xs text-[var(--text-muted)]">
                                    {group.filter((task) => !task.completed).length} pending
                                </span>
                            </h2>
                            {group.length === 0 ? <p className="pl-4 italic text-[var(--text-muted)]">No {priority} tasks.</p> : (
                                <div className="space-y-3">
                                    {group.map((task) => (
                                        <label key={task.id} className={`flex cursor-pointer items-start gap-4 rounded-[12px] border p-5 transition-all ${task.completed ? "border-[var(--graphite)] bg-[var(--panel)] opacity-60" : "border-[var(--graphite)] bg-[var(--onyx)] hover:border-[var(--text-muted)]"}`}>
                                            <input type="checkbox" checked={task.completed} onChange={() => void toggleTask(task)} className="mt-1 h-5 w-5 accent-[var(--gold)]" />
                                            <span className="flex-1">
                                                <span className={`mb-1 block text-lg font-bold ${task.completed ? "text-[var(--text-muted)] line-through" : "text-white"}`}>{task.skill}</span>
                                                <span className="block text-sm text-[var(--text-muted)]">{task.description}</span>
                                                <span className="mt-2 block text-xs text-[var(--text-muted)]">Analysis {task.analysis_id.slice(0, 8)}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </section>
                    );
                })
            )}
        </div>
    );
}
