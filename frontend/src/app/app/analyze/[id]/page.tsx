"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { GoldButton } from "@/components/ui/GoldButton";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { useAuth } from "@/providers/AuthProvider";
import { apiFetch, errorMessage } from "@/lib/api";

interface AnalysisResult {
    status: string;
    jd_match_estimate: number;
    resume_id: string;
    resume_preview: {
        full_text: string;
        unsupported_skills: string[];
        changes_applied: number;
    };
    missing_skills: Array<{ keyword: string; why_it_matters: string }>;
}

export default function ChecklistPage() {
    const params = useParams();
    const router = useRouter();
    const analysisId = String(params.id);
    const { getToken } = useAuth();
    const [status, setStatus] = useState<"loading" | "queued" | "running" | "completed" | "error">("loading");
    const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const [isRetrying, setIsRetrying] = useState(false);
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const poll = async () => {
            try {
                const token = await getToken();
                const response = await apiFetch(`/api/analyze/${analysisId}/status`, token);
                if (!response.ok) throw new Error(await errorMessage(response));
                const current = await response.json();
                if (cancelled) return;

                if (current.status === "error") {
                    setStatus("error");
                    setError(current.error_message || "Analysis failed. Please retry.");
                    return;
                }
                if (current.status === "completed") {
                    const resultResponse = await apiFetch(`/api/result/${analysisId}`, token);
                    if (!resultResponse.ok) throw new Error(await errorMessage(resultResponse));
                    const result = await resultResponse.json();
                    if (!cancelled) {
                        setAnalysis(result);
                        setStatus("completed");
                    }
                    return;
                }
                if (current.status !== "queued" && current.status !== "running") {
                    throw new Error(`Unexpected analysis status: ${current.status}`);
                }
                setStatus(current.status);
                timer = setTimeout(poll, 2000);
            } catch (pollError) {
                if (!cancelled) {
                    setStatus("error");
                    setError(pollError instanceof Error ? pollError.message : "Could not load analysis.");
                }
            }
        };

        void poll();
        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
        };
    }, [analysisId, getToken, retryCount]);

    const retryAnalysis = async () => {
        setIsRetrying(true);
        setError("");
        try {
            const token = await getToken();
            const response = await apiFetch(`/api/analyze/${analysisId}/retry`, token, { method: "POST" });
            if (!response.ok) throw new Error(await errorMessage(response));
            setStatus("queued");
            setRetryCount((count) => count + 1);
        } catch (retryError) {
            setError(retryError instanceof Error ? retryError.message : "Could not retry analysis.");
        } finally {
            setIsRetrying(false);
        }
    };

    const downloadPdf = async (format: "ats" | "human") => {
        setActionError("");
        try {
            const token = await getToken();
            const response = await apiFetch("/api/export/pdf", token, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ analysis_id: analysisId, format }),
            });
            if (!response.ok) throw new Error(await errorMessage(response));
            const url = URL.createObjectURL(await response.blob());
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `resume-${format}.pdf`;
            anchor.click();
            URL.revokeObjectURL(url);
        } catch (downloadError) {
            setActionError(downloadError instanceof Error ? downloadError.message : "PDF export failed.");
        }
    };

    const deleteResume = async () => {
        if (!analysis || !window.confirm("Delete this resume and all analyses made from it? This cannot be undone.")) return;
        setIsDeleting(true);
        setActionError("");
        try {
            const token = await getToken();
            const response = await apiFetch(`/api/resumes/${analysis.resume_id}`, token, { method: "DELETE" });
            if (!response.ok) throw new Error(await errorMessage(response));
            router.push("/app");
        } catch (deleteError) {
            setActionError(deleteError instanceof Error ? deleteError.message : "Resume deletion failed.");
            setIsDeleting(false);
        }
    };

    if (status === "loading" || status === "queued" || status === "running") {
        return (
            <div className="flex min-h-[80vh] flex-col items-center justify-center space-y-6 p-8 text-center">
                <ScoreRing value={status === "queued" ? 0 : 50} label={status === "queued" ? "Queued" : "Processing"} color="var(--purple)" />
                <h2 className="text-2xl font-display text-white">Analysis in progress</h2>
                <p className="text-[var(--text-muted)]">Your job-description match estimate and resume preview will appear here.</p>
            </div>
        );
    }

    if (status === "error") {
        return (
            <div className="mx-auto max-w-4xl p-8 text-center">
                <h2 className="mb-4 text-2xl text-red-400">Analysis failed</h2>
                <p role="alert" className="mb-6 text-[var(--text-muted)]">{error}</p>
                <button
                    onClick={() => void retryAnalysis()}
                    disabled={isRetrying}
                    className="mr-4 rounded-lg border border-[var(--gold)] px-4 py-2 text-[var(--gold)] disabled:opacity-50"
                >
                    {isRetrying ? "Retrying…" : "Retry analysis"}
                </button>
                <button onClick={() => router.push("/app")} className="text-[var(--gold)] hover:underline">Return to dashboard</button>
            </div>
        );
    }

    if (!analysis?.resume_preview) {
        return <p role="alert" className="p-8 text-red-400">Analysis completed without a saved resume preview.</p>;
    }

    return (
        <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-8">
            <h1 className="mb-8 font-display text-4xl font-bold text-[var(--gold)]">Analysis Results</h1>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card className="flex flex-col items-center justify-center p-8">
                    <ScoreRing value={analysis.jd_match_estimate} label="JD Match Estimate" color="var(--gold)" />
                    <p className="mt-4 text-center text-sm text-[var(--text-muted)]">
                        Estimate based on the submitted job description; not an ATS score or hiring prediction.
                    </p>
                </Card>
                <Card className="p-6 lg:col-span-2">
                    <h2 className="mb-3 text-xl font-bold text-white">Skills not verified in this resume</h2>
                    {analysis.resume_preview.unsupported_skills.length ? (
                        <ul className="list-disc space-y-2 pl-5 text-amber-300">
                            {analysis.resume_preview.unsupported_skills.map((skill) => <li key={skill}>{skill}</li>)}
                        </ul>
                    ) : (
                        <p className="text-[var(--text-muted)]">No unsupported skill additions were suggested.</p>
                    )}
                    <p className="mt-4 text-sm text-[var(--text-muted)]">
                        {analysis.resume_preview.changes_applied} evidence-checked bullet rewrite(s) applied.
                    </p>
                </Card>
            </div>

            <Card className="space-y-4 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <h2 className="text-2xl font-bold text-white">Saved resume preview</h2>
                    <div className="flex flex-wrap gap-2">
                        <button onClick={() => downloadPdf("ats")} className="rounded-lg border border-[var(--gold)] px-4 py-2 text-[var(--gold)] hover:bg-[var(--gold)] hover:text-black">
                            Download ATS PDF
                        </button>
                        <button onClick={() => downloadPdf("human")} className="rounded-lg border border-[var(--gold)] px-4 py-2 text-[var(--gold)] hover:bg-[var(--gold)] hover:text-black">
                            Download styled PDF
                        </button>
                    </div>
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-[var(--graphite)] bg-[var(--obsidian)] p-4 font-mono text-sm leading-relaxed text-[var(--text-primary)]">
                    {analysis.resume_preview.full_text}
                </pre>
                {actionError && <p role="alert" className="text-red-400">{actionError}</p>}
                <div className="flex justify-end">
                    <GoldButton onClick={deleteResume} isLoading={isDeleting} disabled={isDeleting}>
                        Delete source resume and analyses
                    </GoldButton>
                </div>
            </Card>
        </div>
    );
}
