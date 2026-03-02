"use client";
import React, { useState } from "react";

// Mock task data based on DB schema requirements
const INITIAL_TASKS = [
    { id: "1", priority: "critical", skill: "System Design", description: "Missing critical architecture keywords from JD completely.", completed: false, analysis: "Senior Engineer role" },
    { id: "2", priority: "critical", skill: "AWS Lambda", description: "Specifically requested serverless experience lacking.", completed: false, analysis: "Cloud Role" },
    { id: "3", priority: "high", skill: "Quantified Impact", description: "Add % improvements to bullets instead of vague 'improved performance'.", completed: false, analysis: "Data Analyst role" },
    { id: "4", priority: "high", skill: "Resume Format", description: "Remove multi-column layout affecting ATS readability.", completed: true, analysis: "Senior Engineer role" },
    { id: "5", priority: "medium", skill: "Soft Skills", description: "Add 'Cross-functional Collaboration' somewhere.", completed: false, analysis: "Product Manager role" },
];

export default function TasksPage() {
    const [tasks, setTasks] = useState(INITIAL_TASKS);

    const toggleTask = (id: string) => {
        setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
    };

    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const progress = Math.round((completed / total) * 100) || 0;

    const renderGroup = (priority: string, labelBaseColor: string) => {
        const groupTasks = tasks.filter(t => t.priority === priority);

        // In local state sorting we push completed to bottom implicitly via sorting or render filtering if desired
        // For now we'll sort them so uncompleted appear first
        const sortedGroupTasks = [...groupTasks].sort((a, b) => Number(a.completed) - Number(b.completed));

        return (
            <div className="mb-12">
                <h3 className="font-display text-xl font-bold uppercase tracking-wider mb-4 flex items-center gap-3">
                    <span style={{ color: labelBaseColor }}>{priority.toUpperCase()} ACTION ITEMS</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--panel)] border border-[var(--graphite)] text-[var(--text-muted)]">
                        {groupTasks.filter(t => !t.completed).length} pending
                    </span>
                </h3>

                {groupTasks.length === 0 ? (
                    <p className="text-[var(--text-muted)] italic pl-4">No {priority} tasks.</p>
                ) : (
                    <div className="space-y-3">
                        {sortedGroupTasks.map(t => (
                            <div
                                key={t.id}
                                className={`
                  flex items-start gap-4 p-5 rounded-[12px] border transition-all duration-300
                  ${t.completed ? "bg-[var(--panel)] border-[var(--graphite)] opacity-60" : "bg-[var(--onyx)] border-[var(--graphite)] hover:border-[var(--text-muted)]"}
                `}
                            >
                                <div className="pt-0.5">
                                    <input
                                        type="checkbox"
                                        checked={t.completed}
                                        onChange={() => toggleTask(t.id)}
                                        className="w-5 h-5 rounded border-[var(--text-muted)] bg-[var(--obsidian)] text-[var(--gold)] focus:ring-[var(--gold)] focus:ring-offset-[var(--panel)] cursor-pointer accent-[var(--gold)]"
                                    />
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                        <h4 className={`font-bold text-lg mb-1 transition-all ${t.completed ? "text-[var(--text-muted)] line-through" : "text-white"}`}>
                                            {t.skill}
                                        </h4>
                                        <span className="text-xs font-mono text-[var(--text-muted)] bg-[var(--obsidian)] px-2 py-1 rounded">
                                            {t.analysis}
                                        </span>
                                    </div>
                                    <p className={`text-sm ${t.completed ? "text-[var(--text-muted)]/70" : "text-[var(--text-muted)]"}`}>
                                        {t.description}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="p-8 max-w-5xl mx-auto">
            <div className="mb-8">
                <h1 className="font-display text-4xl text-white font-bold mb-4">Task Board</h1>

                {/* Progress Bar */}
                <div className="bg-[var(--panel)] p-6 rounded-[16px] border border-[var(--graphite)] mt-6">
                    <div className="flex justify-between text-sm font-semibold mb-3">
                        <span className="text-[var(--text-muted)]">Progress Overview</span>
                        <span className="text-[var(--gold)]">{completed} of {total} completed</span>
                    </div>
                    <div className="w-full bg-[var(--obsidian)] h-3 rounded-full overflow-hidden">
                        <div
                            className="bg-[var(--gold)] h-full transition-all duration-1000 ease-out"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>
            </div>

            <div className="mt-12 space-y-2">
                {tasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-16 bg-[var(--panel)] border border-[var(--graphite)] rounded-[16px] border-dashed text-center">
                        <span className="text-4xl mb-4">📝</span>
                        <h3 className="text-white font-display text-2xl font-bold mb-2">No tasks yet</h3>
                        <p className="text-[var(--text-muted)]">Complete an analysis to get your personalized to-do list</p>
                    </div>
                ) : (
                    <>
                        {renderGroup("critical", "var(--red)")}
                        {renderGroup("high", "#F97316")} {/* Orange */}
                        {renderGroup("medium", "var(--purple)")}
                    </>
                )}
            </div>
        </div>
    );
}
