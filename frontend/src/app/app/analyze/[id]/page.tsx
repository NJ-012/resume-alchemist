"use client";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import SkillConstellation from "@/components/three/SkillConstellation";
import { Card } from "@/components/ui/Card";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { GoldButton } from "@/components/ui/GoldButton";
import { SkeletonCard } from "@/components/ui/SkeletonCard";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { useWindowSize } from "@/hooks/useWindowSize";
import toast from "react-hot-toast";

type ViewMode = "ats" | "human" | "diff";

export default function AnalyzePage() {
    const { id } = useParams();
    const router = useRouter();

    const [status, setStatus] = useState<"queued" | "running" | "done" | "error">("running");
    const [progress, setProgress] = useState(0);
    const [errorMessage, setErrorMessage] = useState("");

    const [analysisData, setAnalysisData] = useState<any>(null);
    const [viewMode, setViewMode] = useState<ViewMode>("diff");
    const [acceptedChanges, setAcceptedChanges] = useState<Record<number, boolean | null>>({});

    const [addingTask, setAddingTask] = useState<Record<string, boolean>>({});
    const [selectedSkill, setSelectedSkill] = useState<{ skill: string, type: string } | null>(null);

    const handleSkillClick = (skill: string, type: string) => {
        if (type === "missing") {
            setSelectedSkill({ skill, type });
        }
    };

    const { width } = useWindowSize();
    const isMobile = width ? width < 768 : false;

    // Polling Effect
    useEffect(() => {
        let interval: NodeJS.Timeout;

        const pollStatus = async () => {
            try {
                // Fetch from API internally
                const res = await fetch(`http://localhost:8000/api/analyze/${id}/status`);
                const data = await res.json();

                setStatus(data.status);
                setProgress(data.progress);

                if (data.status === "error") {
                    setErrorMessage(data.error_message);
                    toast.error("Analysis sequence failed.");
                    clearInterval(interval);
                } else if (data.status === "done") {
                    toast.success("Analysis complete!");
                    clearInterval(interval);
                    fetchResults();
                }
            } catch (err) {
                console.error("Polling error", err);
            }
        };

        if (status !== "done" && status !== "error") {
            pollStatus(); // Initial check
            interval = setInterval(pollStatus, 2000);
        }

        return () => clearInterval(interval);
    }, [id, status]);

    const fetchResults = async () => {
        try {
            const res = await fetch(`http://localhost:8000/api/result/${id}`);
            const data = await res.json();
            setAnalysisData(data);
        } catch (err) {
            console.error("Error fetching results", err);
        }
    };

    const addTask = async (skill: string, description: string, priority: string, taskKey: string) => {
        setAddingTask(prev => ({ ...prev, [taskKey]: true }));
        try {
            await fetch("http://localhost:8000/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: "user_123", // mocked clerk ID
                    analysis_id: id as string,
                    skill,
                    description,
                    priority
                }),
            });
            setAddingTask(prev => ({ ...prev, [`${taskKey}_done`]: true }));
            toast.success("Task added to your queue");
        } catch (e) {
            console.error(e);
            toast.error("Failed to append task");
        } finally {
            setAddingTask(prev => ({ ...prev, [taskKey]: false }));
        }
    };

    // PROCESSING STATE
    if (status !== "done" && status !== "error") {
        const steps = [
            { num: 0, label: "Agent A: Extracting structure..." },
            { num: 1, label: "Agent B: Matching keywords..." },
            { num: 2, label: "Agent C: Transmuting resume..." },
            { num: 3, label: "Forging your report..." }
        ];

        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
                <div className="text-6xl mb-6 animate-[spin_3s_linear_infinite]">🧪</div>
                <h1 className="font-display text-4xl text-[var(--gold)] mb-12 italic">Transmutation in Progress</h1>

                <div className="w-full max-w-md space-y-3">
                    {steps.map((step, idx) => {
                        const isCompleted = progress > step.num;
                        const isCurrent = progress === step.num;
                        const isFuture = progress < step.num;

                        return (
                            <div
                                key={idx}
                                className={`
                  flex items-center justify-between h-[60px] px-6 rounded-[12px] border transition-all duration-500
                  ${isCompleted ? "bg-[var(--gold)]/20 border-[var(--gold)]/50" : ""}
                  ${isCurrent ? "bg-[var(--panel)] border-yellow-500/80 shadow-[0_0_15px_rgba(234,179,8,0.2)] animate-pulse" : ""}
                  ${isFuture ? "bg-[var(--panel)] border-[var(--graphite)] opacity-30" : ""}
                `}
                            >
                                <span className="font-semibold text-white">{step.label}</span>
                                {isCompleted && <span className="text-[var(--gold)] font-bold">✓</span>}
                                {isCurrent && <span className="text-yellow-500 text-sm font-mono">running...</span>}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    if (status === "error") {
        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
                <h1 className="font-display text-4xl text-red-500 mb-4">Transmutation Failed</h1>
                <p className="text-[var(--text-muted)]">{errorMessage}</p>
                <button onClick={() => router.push("/app/new")} className="mt-8 underline text-[var(--gold)]">Try Again</button>
            </div>
        );
    }

    if (!analysisData) {
        return (
            <div className="p-8 max-w-7xl mx-auto space-y-6">
                <SkeletonCard className="h-40" />
                <div className={`flex ${isMobile ? 'flex-col' : 'flex-row'} gap-6`}>
                    <SkeletonCard className="h-[500px] flex-1" />
                    <SkeletonCard className="h-[500px] flex-1" />
                </div>
            </div>
        );
    }

    const { agent_b, agent_c, scores, agent_a } = analysisData;
    const changesMade = agent_c?.changes_made || [];
    const totalChanges = changesMade.length;
    const acceptedCount = Object.values(acceptedChanges).filter(Boolean).length;
    const reviewedCount = Object.keys(acceptedChanges).length;

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 }
    };

    // RESULTS STATE
    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
            <div className="mb-8 flex justify-between items-end">
                <div>
                    <h1 className="font-display text-4xl text-white font-bold mb-2">Transmutation Complete</h1>
                    <p className="text-[var(--text-muted)]">Your resume has been structurally aligned.</p>
                </div>
            </div>

            <ErrorBoundary>
                <div className={`flex ${isMobile ? 'flex-col' : 'flex-row'} gap-6`}>

                    {/* LEFT PANEL: Transmuted Resume */}
                    <div className="flex flex-col flex-1 h-full bg-[var(--panel)] border border-[var(--graphite)] rounded-[16px] overflow-hidden">
                        <div className="p-4 border-b border-[var(--graphite)] flex gap-2">
                            <button
                                onClick={() => setViewMode("diff")}
                                className={`px-4 py-2 text-sm font-bold rounded-md transition-colors ${viewMode === "diff" ? "bg-[var(--gold)] text-black" : "text-[var(--text-muted)] hover:bg-[var(--graphite)]"}`}
                            >
                                📄 DIFF VIEW
                            </button>
                            <button
                                onClick={() => setViewMode("ats")}
                                className={`px-4 py-2 text-sm font-bold rounded-md transition-colors ${viewMode === "ats" ? "bg-[var(--gold)] text-black" : "text-[var(--text-muted)] hover:bg-[var(--graphite)]"}`}
                            >
                                🤖 ATS VIEW
                            </button>
                            <button
                                onClick={() => setViewMode("human")}
                                className={`px-4 py-2 text-sm font-bold rounded-md transition-colors ${viewMode === "human" ? "bg-[var(--gold)] text-black" : "text-[var(--text-muted)] hover:bg-[var(--graphite)]"}`}
                            >
                                ✨ HUMAN VIEW
                            </button>
                        </div>

                        <div className="flex-1 max-h-[520px] overflow-y-auto bg-[#050510] relative">
                            {viewMode === "ats" && (
                                <pre className="p-6 font-mono text-xs text-[var(--text-muted)] leading-loose whitespace-pre-wrap">
                                    {agent_c?.ats_version?.full_text || "No ATS text available."}
                                </pre>
                            )}

                            {viewMode === "human" && (
                                <div className="p-6 font-body text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                                    {agent_c?.human_version?.full_text || "No Human text available."}
                                </div>
                            )}

                            {viewMode === "diff" && (
                                <div className="p-6 space-y-4">
                                    <div className="mb-4 text-xs font-mono text-[var(--gold)]">
                                        {acceptedCount} of {totalChanges} changes accepted
                                    </div>

                                    {changesMade.map((change: any, i: number) => (
                                        <div key={i} className="border border-[var(--graphite)] rounded-lg overflow-hidden flex flex-col xl:flex-row">
                                            <div className="xl:w-1/2 p-3 bg-red-400/[0.05] border-r border-[var(--graphite)]">
                                                <p className="text-xs text-red-400 line-through mb-2">{change.original}</p>
                                            </div>
                                            <div className="xl:w-1/2 p-3 bg-green-400/[0.05] relative">
                                                <p className="text-xs text-green-400 mb-6">{change.rewritten}</p>
                                                <div className="absolute bottom-2 right-2 flex gap-2">
                                                    <button
                                                        onClick={() => setAcceptedChanges(prev => ({ ...prev, [i]: true }))}
                                                        className={`px-2 py-1 text-[10px] uppercase font-bold rounded border ${acceptedChanges[i] === true ? "bg-green-500/20 text-green-400 border-green-500/50" : "text-[var(--text-muted)] border-[var(--graphite)] hover:text-white"}`}
                                                    >
                                                        {acceptedChanges[i] === true ? "✓ Accepted" : "✓ Accept"}
                                                    </button>
                                                    <button
                                                        onClick={() => setAcceptedChanges(prev => ({ ...prev, [i]: false }))}
                                                        className={`px-2 py-1 text-[10px] uppercase font-bold rounded border ${acceptedChanges[i] === false ? "bg-red-500/20 text-red-400 border-red-500/50" : "text-[var(--text-muted)] border-[var(--graphite)] hover:text-white"}`}
                                                    >
                                                        {acceptedChanges[i] === false ? "✗ Rejected" : "✗ Reject"}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    <div className="flex justify-center mt-6 py-4">
                                        <GoldButton disabled={reviewedCount < totalChanges} className="w-full">
                                            Download Final Resume
                                        </GoldButton>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="p-4 border-t border-[var(--graphite)] bg-[var(--obsidian)]">
                            <p className="text-sm italic text-[var(--text-muted)]">{agent_c?.transmutation_summary || "Adjustments applied for maximum ATS compatibility."}</p>
                        </div>
                    </div>

                    {/* RIGHT PANEL: Gap & Growth Report */}
                    <motion.div
                        className="space-y-6"
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                    >
                        {/* Section 1: Scores */}
                        <motion.div variants={itemVariants} className="flex gap-4 justify-between bg-[var(--panel)] p-6 rounded-[16px] border border-[var(--graphite)]">
                            <ScoreRing value={scores?.ats || 0} size={100} label="ATS Score" color="var(--gold)" />
                            <ScoreRing value={scores?.keyword || 0} size={100} label="Keyword Match" color="#A78BFA" />
                            <ScoreRing value={scores?.format || 0} size={100} label="Format Score" color="#34D399" />
                        </motion.div>

                        {/* Section 2: Insight */}
                        <motion.div variants={itemVariants} className="bg-[var(--panel)] p-6 rounded-[16px] border-y border-r border-l-4 border-l-[var(--gold)] border-y-[var(--graphite)] border-r-[var(--graphite)] shadow-lg">
                            <p className="italic text-[var(--gold)] font-display text-lg">"{agent_b?.alchemist_insight || "Your resume aligns well, but structural deficiencies hinder algorithmic discovery."}"</p>
                        </motion.div>

                        {/* Section 3: Missing Ingredients */}
                        <motion.div variants={itemVariants}>
                            <h3 className="font-display font-bold text-xl mb-3">Missing Ingredients</h3>
                            <div className="space-y-3">
                                {(agent_b?.missing_critical || []).map((ms: any, i: number) => {
                                    const priorityLower = (ms.importance || "medium").toLowerCase();
                                    const badgeColor = priorityLower === "critical" ? "text-red-400 bg-red-400/10 border-red-400/30" : (priorityLower === "high" ? "text-orange-400 bg-orange-400/10 border-orange-400/30" : "text-purple-400 bg-purple-400/10 border-purple-400/30");
                                    const taskKey = `missing_${i}`;
                                    return (
                                        <Card key={i} className="!p-4 border-l-[3px] !border-l-transparent">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${badgeColor}`}>
                                                        {priorityLower}
                                                    </span>
                                                    <h4 className="font-bold text-white mt-2">{ms.keyword}</h4>
                                                    <p className="text-xs text-[var(--text-muted)] mt-1">{ms.why_it_matters}</p>
                                                </div>
                                                <button
                                                    onClick={() => addTask(ms.keyword, ms.why_it_matters, priorityLower, taskKey)}
                                                    disabled={addingTask[`${taskKey}_done`] || addingTask[taskKey]}
                                                    className={`text-xs px-3 py-1 border rounded transition-colors whitespace-nowrap
                          ${addingTask[`${taskKey}_done`]
                                                            ? "bg-green-500/20 text-green-400 border-green-500/30 cursor-default"
                                                            : "text-[var(--gold)] border-[var(--gold)] hover:bg-[var(--gold)] hover:text-black"}
                        `}
                                                >
                                                    {addingTask[`${taskKey}_done`] ? "✓ Added" : "+ Add to Tasks"}
                                                </button>
                                            </div>
                                        </Card>
                                    );
                                })}
                            </div>
                        </motion.div>

                        {/* Section 4: Matched Skills */}
                        <motion.div variants={itemVariants}>
                            <h3 className="font-display font-bold text-xl mb-3">Matched Foundational Elements</h3>
                            <div className="flex flex-wrap gap-2">
                                {(agent_b?.matched_keywords || []).map((kw: string, i: number) => (
                                    <span key={i} className="px-3 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-full text-xs font-mono">
                                        {kw}
                                    </span>
                                ))}
                                {(!agent_b?.matched_keywords?.length) && <span className="text-[var(--text-muted)] text-sm">No exact keyword matches isolated.</span>}
                            </div>
                        </motion.div>

                        {/* Section 5: Experience Gaps */}
                        <motion.div variants={itemVariants}>
                            <h3 className="font-display font-bold text-xl mb-3">Experience Misalignments</h3>
                            <div className="space-y-3">
                                {(agent_b?.experience_gaps || []).map((gap: any, i: number) => {
                                    const tKey = `gap_${i}`;
                                    return (
                                        <details key={i} className="group bg-[var(--panel)] border border-[var(--graphite)] rounded-[12px] overflow-hidden [&_summary::-webkit-details-marker]:hidden">
                                            <summary className="cursor-pointer p-4 flex justify-between items-center bg-[var(--onyx)] group-open:bg-[var(--panel)] transition-colors">
                                                <span className="font-bold text-white pr-4">{gap.gap_area || gap.keyword || "Missing Experience"}</span>
                                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded border border-[var(--graphite)] text-[var(--text-muted)] whitespace-nowrap group-hover:border-[var(--gold)] transition-colors">
                                                    Expand ↓
                                                </span>
                                            </summary>
                                            <div className="p-4 border-t border-[var(--graphite)]">
                                                <p className="text-sm text-[var(--text-muted)] mb-4">{gap.bridge_suggestion || gap.why_it_matters}</p>
                                                <button
                                                    onClick={() => addTask(gap.gap_area || gap.keyword, gap.bridge_suggestion, "high", tKey)}
                                                    disabled={addingTask[`${tKey}_done`] || addingTask[tKey]}
                                                    className={`text-xs px-3 py-1 border rounded transition-colors
                          ${addingTask[`${tKey}_done`]
                                                            ? "bg-green-500/20 text-green-400 border-green-500/30 cursor-default"
                                                            : "text-[var(--gold)] border-[var(--gold)] hover:bg-[var(--gold)] hover:text-black"}
                        `}
                                                >
                                                    {addingTask[`${tKey}_done`] ? "✓ Added" : "+ Add to Tasks"}
                                                </button>
                                            </div>
                                        </details>
                                    );
                                })}
                            </div>
                        </motion.div>

                        {/* Section 6: Interview Prep */}
                        <motion.div variants={itemVariants}>
                            <h3 className="font-display font-bold text-xl mb-3">Interrogation Preparation</h3>
                            <div className="space-y-3">
                                {(agent_b?.interview_landmines || []).map((lm: string, i: number) => (
                                    <div key={i} className="p-4 bg-red-400/5 border-l-[3px] border-l-red-400 border-y border-r border-[var(--graphite)] rounded-r-[12px]">
                                        <p className="text-xs font-bold text-red-400 mb-1">⚠ Watch out for this</p>
                                        <p className="text-sm text-white/80">{lm}</p>
                                    </div>
                                ))}
                                {(agent_b?.talking_points || []).map((tp: string, i: number) => (
                                    <div key={i} className="p-4 bg-green-400/5 border-l-[3px] border-l-green-400 border-y border-r border-[var(--graphite)] rounded-r-[12px]">
                                        <p className="text-xs font-bold text-green-400 mb-1">✓ Lead with this</p>
                                        <p className="text-sm text-white/80">{tp}</p>
                                    </div>
                                ))}
                            </div>
                        </motion.div>

                    </motion.div>
                </div>
            </ErrorBoundary>

            {/* Section 7: Skill Constellation (Below split panels) */}
            <motion.div
                className="mt-6 w-full"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
            >
                <Card className="h-[400px] !p-0 overflow-hidden relative border-[var(--graphite)] group">
                    <div className="absolute top-4 left-4 z-10 pointer-events-none">
                        <h3 className="font-display font-bold text-xl text-white drop-shadow-md">✦ Skill Constellation</h3>
                        <p className="text-sm text-[var(--text-muted)] drop-shadow-md">3D topological map of your competencies</p>
                    </div>

                    <SkillConstellation
                        yourSkills={agent_a?.skills?.technical || []}
                        requiredSkills={agent_b?.matched_keywords || []}
                        missingSkills={(agent_b?.missing_critical || []).map((m: any) => m.keyword)}
                        onSkillClick={handleSkillClick}
                    />

                    <AnimatePresence>
                        {selectedSkill && (
                            <motion.div
                                initial={{ x: "100%" }}
                                animate={{ x: 0 }}
                                exit={{ x: "100%" }}
                                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                                className="absolute top-0 right-0 w-80 h-full bg-[var(--panel)] border-l border-[var(--gold)] shadow-2xl p-6 z-20 flex flex-col"
                            >
                                <button
                                    onClick={() => setSelectedSkill(null)}
                                    className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-white transition-colors"
                                >
                                    ✕
                                </button>
                                <h4 className="font-display text-2xl font-bold text-white mb-2">{selectedSkill.skill}</h4>
                                <span className="inline-block px-2 py-1 bg-purple-500/20 text-purple-400 text-xs font-bold rounded mb-4 w-fit border border-purple-500/50">MISSING SKILL</span>

                                <div className="flex-1 overflow-y-auto pr-2">
                                    <p className="text-sm text-[var(--text-muted)] mb-4">
                                        {agent_b?.missing_critical?.find((m: any) => m.keyword === selectedSkill.skill)?.why_it_matters || "Identified as a critical gap for this role."}
                                    </p>
                                </div>

                                <GoldButton
                                    className="w-full mt-auto"
                                    onClick={() => {
                                        const skillData = agent_b?.missing_critical?.find((m: any) => m.keyword === selectedSkill.skill);
                                        addTask(
                                            selectedSkill.skill,
                                            skillData?.why_it_matters || "Skill gap",
                                            "critical",
                                            `missing_3d_${selectedSkill.skill}`
                                        );
                                        setSelectedSkill(null);
                                    }}
                                >
                                    + Add to Task List
                                </GoldButton>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </Card>
            </motion.div>

        </div>
    );
}
