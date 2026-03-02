"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ScoreRing } from "@/components/ui/ScoreRing";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface HotKeyword {
    keyword: string;
    present: boolean;
    importance?: string;
}

interface ScoreResponse {
    ats_score: number;
    keyword_score: number;
    format_score: number;
    hot_keywords: HotKeyword[];
    ats_warnings?: string[];
}

function applyKeywordHighlights(text: string, keywords: HotKeyword[]): string {
    if (!keywords.length) return escapeHtml(text);
    const toHighlight = keywords.filter((k) => k.present).map((k) => k.keyword);
    if (!toHighlight.length) return escapeHtml(text);

    const pattern = toHighlight
        .map((kw) => kw.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
        .join("|");
    const regex = new RegExp(`\\b(${pattern})\\b`, "gi");
    return escapeHtml(text).replace(regex, (match) => `<mark data-keyword="${escapeHtml(match)}">${match}</mark>`);
}

function escapeHtml(s: string): string {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
}

function getPlainText(html: string): string {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
}

function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);
    useEffect(() => {
        const handler = setTimeout(() => setDebouncedValue(value), delay);
        return () => clearTimeout(handler);
    }, [value, delay]);
    return debouncedValue;
}

export default function LabPage() {
    const searchParams = useSearchParams();
    const analysisId = searchParams.get("analysis_id");

    const [jobDescription, setJobDescription] = useState("");
    const [jobDescriptionExpanded, setJobDescriptionExpanded] = useState(false);
    const [resumeHtml, setResumeHtml] = useState("");
    const [originalResumeText, setOriginalResumeText] = useState("");
    const [isScoring, setIsScoring] = useState(false);
    const [scoreData, setScoreData] = useState<ScoreResponse | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [scoreDeltas, setScoreDeltas] = useState<{ ats: number; keyword: number; format: number }>({ ats: 0, keyword: 0, format: 0 });
    const [optimisticallyFound, setOptimisticallyFound] = useState<Set<string>>(new Set());
    const editorRef = useRef<HTMLDivElement>(null);
    const prevScoresRef = useRef<{ ats: number; keyword: number; format: number } | null>(null);
    const optimisticallyFoundRef = useRef<Set<string>>(new Set());

    const plainText = useMemo(() => getPlainText(resumeHtml), [resumeHtml]);

    optimisticallyFoundRef.current = optimisticallyFound;
    const debouncedPlainText = useDebounce(plainText, 800);
    const debouncedJd = useDebounce(jobDescription, 800);

    // Pre-populate from analysis_id
    useEffect(() => {
        if (!analysisId) return;
        const fetchAnalysis = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/result/${analysisId}`);
                const data = await res.json();
                const fullText = data?.agent_c?.ats_version?.full_text || "";
                if (fullText) {
                    setResumeHtml(fullText);
                    setOriginalResumeText(fullText);
                    requestAnimationFrame(() => {
                        if (editorRef.current) editorRef.current.innerHTML = fullText;
                    });
                }
            } catch (e) {
                console.error("Failed to load analysis", e);
            }
        };
        fetchAnalysis();
    }, [analysisId]);

    // Run scoring when resume or JD changes
    useEffect(() => {
        if (!debouncedPlainText.trim() && !debouncedJd.trim()) return;

        const runScore = async () => {
            setIsScoring(true);
            try {
                const res = await fetch(`${API_BASE}/api/lab/score`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        resume_text: debouncedPlainText,
                        job_description: debouncedJd || " ",
                    }),
                });
                const data: ScoreResponse = await res.json();

                // Compute deltas
                if (prevScoresRef.current) {
                    setScoreDeltas({
                        ats: (data.ats_score ?? 0) - prevScoresRef.current.ats,
                        keyword: (data.keyword_score ?? 0) - prevScoresRef.current.keyword,
                        format: (data.format_score ?? 0) - prevScoresRef.current.format,
                    });
                }
                prevScoresRef.current = {
                    ats: data.ats_score ?? 0,
                    keyword: data.keyword_score ?? 0,
                    format: data.format_score ?? 0,
                };

                setScoreData(data);
                setLastUpdated(new Date());

                // Apply highlights in editor
                const opt = optimisticallyFoundRef.current;
                const keywordsWithOptimistic = (data.hot_keywords || []).map((k) => ({
                    ...k,
                    present: k.present || opt.has(k.keyword.toLowerCase()),
                }));
                const highlighted = applyKeywordHighlights(debouncedPlainText, keywordsWithOptimistic);
                if (editorRef.current && getPlainText(editorRef.current.innerHTML) === debouncedPlainText) {
                    editorRef.current.innerHTML = highlighted;
                }
            } catch (e) {
                console.error("Scoring failed", e);
            } finally {
                setIsScoring(false);
            }
        };

        runScore();
    }, [debouncedPlainText, debouncedJd]);

    // Reset optimistically found when score response changes keywords
    useEffect(() => {
        if (scoreData?.hot_keywords) {
            const nowFound = new Set(scoreData.hot_keywords.filter((k) => k.present).map((k) => k.keyword.toLowerCase()));
            setOptimisticallyFound((prev) => {
                const next = new Set(prev);
                next.forEach((kw) => {
                    if (nowFound.has(kw)) next.delete(kw);
                });
                return next;
            });
        }
    }, [scoreData?.hot_keywords]);

    // Client-side: when user types a missing keyword, flip chip to green immediately
    useEffect(() => {
        if (!scoreData?.hot_keywords) return;
        const missing = scoreData.hot_keywords.filter((k) => !k.present && !optimisticallyFound.has(k.keyword.toLowerCase()));
        const lowerText = plainText.toLowerCase();
        const newlyFound: string[] = [];
        for (const k of missing) {
            const kw = k.keyword.toLowerCase();
            const regex = new RegExp(`\\b${kw.replace(/[.*+?^$()|[\]\\]/g, "\\$&")}\\b`, "i");
            if (regex.test(lowerText)) newlyFound.push(kw);
        }
        if (newlyFound.length) {
            setOptimisticallyFound((prev) => {
                const next = new Set(prev);
                newlyFound.forEach((kw) => next.add(kw));
                return next;
            });
        }
    }, [plainText, scoreData?.hot_keywords]);

    const handleEditorInput = useCallback(() => {
        const el = editorRef.current;
        if (!el) return;
        setResumeHtml(el.innerHTML);
    }, []);

    const handleEditorPaste = useCallback((e: React.ClipboardEvent) => {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
        if (editorRef.current) setResumeHtml(editorRef.current.innerHTML);
    }, []);

    const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
    const charCount = plainText.length;

    // ATS risk warnings (client-side)
    const atsWarnings = useMemo(() => {
        const w: string[] = [];
        if (plainText.includes("|")) w.push("Tables break ATS parsing");
        if (/\s{2,}/.test(plainText)) w.push("Use single spaces");
        return w;
    }, [plainText]);

    const hotKeywordsWithOptimistic = useMemo(() => {
        const list = scoreData?.hot_keywords || [];
        return list.map((k) => ({
            ...k,
            present: k.present || optimisticallyFound.has(k.keyword.toLowerCase()),
        }));
    }, [scoreData?.hot_keywords, optimisticallyFound]);

    const sortedKeywords = useMemo(() => {
        return [...hotKeywordsWithOptimistic].sort((a, b) => (a.present === b.present ? 0 : a.present ? 1 : -1));
    }, [hotKeywordsWithOptimistic]);

    const timeAgo = lastUpdated
        ? lastUpdated.getTime() > Date.now() - 60000
            ? "Updated just now"
            : `Updated ${Math.floor((Date.now() - lastUpdated.getTime()) / 1000)}s ago`
        : null;

    const handleCopyAts = () => {
        navigator.clipboard.writeText(plainText);
    };

    const handleDownloadPdf = () => {
        const win = window.open("", "_blank");
        if (win) {
            win.document.write(`
                <!DOCTYPE html>
                <html><head><title>Resume</title>
                <style>body{font-family:monospace;white-space:pre-wrap;padding:40px;max-width:800px;margin:0 auto;}</style>
                </head><body>${escapeHtml(plainText)}</body></html>
            `);
            win.document.close();
            win.focus();
            setTimeout(() => {
                win.print();
                win.close();
            }, 250);
        }
    };

    const handleReset = () => {
        setResumeHtml(originalResumeText);
        if (editorRef.current) editorRef.current.innerHTML = originalResumeText;
    };

    const jdFirstLine = jobDescription.split("\n")[0] || "";

    return (
        <div className="flex flex-col h-[calc(100vh-2rem)] min-h-0">
            {/* Page header */}
            <header className="px-6 py-4 border-b border-[var(--graphite)] shrink-0">
                <h1 className="text-3xl font-display italic text-[var(--gold)] mb-4" style={{ fontFamily: "var(--font-display), serif" }}>
                    The Alchemist&apos;s Lab
                </h1>

                {/* Job Description - collapsible */}
                <div className="border border-[var(--graphite)] rounded-lg overflow-hidden bg-[var(--panel)]">
                    <button
                        type="button"
                        onClick={() => setJobDescriptionExpanded(!jobDescriptionExpanded)}
                        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--graphite)]/30 transition-colors"
                    >
                        <span className="text-[var(--text-muted)] text-sm truncate pr-4">
                            Job Description: {jdFirstLine || "(none)"}
                        </span>
                        <span className="text-[var(--gold)] text-sm font-semibold shrink-0">Change</span>
                    </button>
                    <AnimatePresence>
                        {jobDescriptionExpanded && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                            >
                                <textarea
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                    placeholder="Paste job description here..."
                                    className="w-full p-4 bg-[var(--obsidian)] text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm resize-none min-h-[120px] border-t border-[var(--graphite)] outline-none focus:ring-1 focus:ring-[var(--gold)]"
                                    rows={5}
                                />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </header>

            {/* Split pane layout */}
            <div className="flex flex-1 min-h-0">
                {/* Left panel - Resume Editor */}
                <div className="flex-1 flex flex-col min-w-0 border-r shrink-0" style={{ borderColor: "#C9A84C", borderWidth: "1px" }}>
                    <div className="px-4 py-3 border-b border-[var(--graphite)] flex items-center justify-between shrink-0">
                        <h2 className="font-display font-bold text-lg text-white">Your Resume</h2>
                        <span className="text-xs font-mono text-[var(--text-muted)]">
                            {charCount} chars · {wordCount} words
                        </span>
                    </div>
                    <div className="relative flex-1 min-h-0 p-4">
                        {isScoring && (
                            <div className="absolute top-4 right-6 z-10 px-3 py-1 rounded-full bg-[var(--gold)]/20 text-[var(--gold)] text-xs font-mono border border-[var(--gold)]/40">
                                Scoring...
                            </div>
                        )}
                        <div
                            ref={editorRef}
                            contentEditable
                            suppressContentEditableWarning
                            onInput={handleEditorInput}
                            onPaste={handleEditorPaste}
                            className="lab-editor outline-none w-full min-h-[calc(100vh-200px)] p-8 rounded-lg overflow-auto"
                            style={{
                                background: "#0A0A18",
                                fontSize: "13px",
                                fontFamily: "var(--font-mono), monospace",
                                border: "1px solid #1E1E3A",
                                borderRadius: "8px",
                                color: "var(--text-primary)",
                            }}
                            data-placeholder="Paste or type your resume here..."
                        />
                    </div>
                </div>

                {/* Right panel - Live Score Dashboard */}
                <div className="w-[420px] shrink-0 flex flex-col overflow-hidden bg-[var(--panel)]">
                    <div className="px-4 py-3 border-b border-[var(--graphite)] shrink-0">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display font-bold text-lg text-white">Live Score</h2>
                            {timeAgo && <span className="text-xs text-[var(--text-muted)]">{timeAgo}</span>}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        {/* Score rings */}
                        <div className="flex gap-4 justify-between items-start">
                            <div className="flex flex-col items-center">
                                <ScoreRing
                                    value={scoreData?.ats_score ?? 0}
                                    label="ATS Score"
                                    color="var(--gold)"
                                    size={100}
                                />
                                {scoreDeltas.ats !== 0 && (
                                    <motion.span
                                        key={scoreDeltas.ats}
                                        initial={{ scale: 1.3, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        className={`text-xs font-bold mt-1 ${scoreDeltas.ats > 0 ? "text-green-400" : "text-red-400"}`}
                                    >
                                        {scoreDeltas.ats > 0 ? "+" : ""}
                                        {scoreDeltas.ats} {scoreDeltas.ats > 0 ? "↑" : "↓"}
                                    </motion.span>
                                )}
                            </div>
                            <div className="flex flex-col items-center">
                                <ScoreRing
                                    value={scoreData?.keyword_score ?? 0}
                                    label="Keyword Match"
                                    color="#A78BFA"
                                    size={100}
                                />
                                {scoreDeltas.keyword !== 0 && (
                                    <motion.span
                                        key={scoreDeltas.keyword}
                                        initial={{ scale: 1.3, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        className={`text-xs font-bold mt-1 ${scoreDeltas.keyword > 0 ? "text-green-400" : "text-red-400"}`}
                                    >
                                        {scoreDeltas.keyword > 0 ? "+" : ""}
                                        {scoreDeltas.keyword} {scoreDeltas.keyword > 0 ? "↑" : "↓"}
                                    </motion.span>
                                )}
                            </div>
                            <div className="flex flex-col items-center">
                                <ScoreRing
                                    value={scoreData?.format_score ?? 0}
                                    label="Format Score"
                                    color="#34D399"
                                    size={100}
                                />
                                {scoreDeltas.format !== 0 && (
                                    <motion.span
                                        key={scoreDeltas.format}
                                        initial={{ scale: 1.3, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        className={`text-xs font-bold mt-1 ${scoreDeltas.format > 0 ? "text-green-400" : "text-red-400"}`}
                                    >
                                        {scoreDeltas.format > 0 ? "+" : ""}
                                        {scoreDeltas.format} {scoreDeltas.format > 0 ? "↑" : "↓"}
                                    </motion.span>
                                )}
                            </div>
                        </div>

                        {/* Hot Keywords */}
                        <div>
                            <h3 className="font-display font-bold text-base text-white mb-3">Hot Keywords</h3>
                            <div className="flex flex-wrap gap-2">
                                {sortedKeywords.length === 0 && (
                                    <span className="text-[var(--text-muted)] text-sm">Paste a job description to see keywords.</span>
                                )}
                                {sortedKeywords.map((kw, i) => (
                                    <motion.span
                                        key={kw.keyword}
                                        layout
                                        initial={false}
                                        animate={{
                                            scale: 1,
                                            backgroundColor: kw.present ? "rgba(52, 211, 153, 0.2)" : "rgba(239, 68, 68, 0.2)",
                                            borderColor: kw.present ? "rgba(52, 211, 153, 0.5)" : "rgba(239, 68, 68, 0.5)",
                                        }}
                                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono border"
                                    >
                                        {kw.present ? (
                                            <span className="text-green-400">✓</span>
                                        ) : (
                                            <span className="text-red-400">×</span>
                                        )}
                                        <span className={kw.present ? "text-green-400" : "text-red-400"}>{kw.keyword}</span>
                                    </motion.span>
                                ))}
                            </div>
                        </div>

                        {/* ATS Risk Warnings */}
                        {atsWarnings.length > 0 && (
                            <div>
                                <h3 className="font-display font-bold text-base text-white mb-3">ATS Risk Warnings</h3>
                                <div className="flex flex-wrap gap-2">
                                    {atsWarnings.map((w, i) => (
                                        <span
                                            key={i}
                                            className="px-3 py-1.5 rounded-full text-xs bg-amber-500/20 text-amber-400 border border-amber-500/40"
                                        >
                                            ⚠ {w}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Quick Actions */}
                        <div>
                            <h3 className="font-display font-bold text-base text-white mb-3">Quick Actions</h3>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    onClick={handleCopyAts}
                                    className="px-4 py-2 rounded-lg border border-[var(--graphite)] text-sm text-[var(--text-primary)] hover:bg-[var(--graphite)] hover:border-[var(--gold)]/50 transition-colors"
                                >
                                    📋 Copy ATS Text
                                </button>
                                <button
                                    onClick={handleDownloadPdf}
                                    className="px-4 py-2 rounded-lg border border-[var(--graphite)] text-sm text-[var(--text-primary)] hover:bg-[var(--graphite)] hover:border-[var(--gold)]/50 transition-colors"
                                >
                                    ⬇️ Download PDF
                                </button>
                                <button
                                    onClick={handleReset}
                                    disabled={!originalResumeText}
                                    className="px-4 py-2 rounded-lg border border-[var(--graphite)] text-sm text-[var(--text-primary)] hover:bg-[var(--graphite)] hover:border-[var(--gold)]/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    ↩ Reset to Original
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
