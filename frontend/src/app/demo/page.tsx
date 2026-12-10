"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { apiFetch, errorMessage } from "@/lib/api";

interface DemoData {
    label: string;
    status: string;
    jd_match_estimate: number;
    source_resume: string;
    job_description: string;
    missing_skills: Array<{ keyword: string; why_it_matters: string }>;
    resume_preview: { full_text: string; unsupported_skills: string[]; changes_applied: number };
}

export default function DemoPage() {
    const [demo, setDemo] = useState<DemoData | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        apiFetch("/api/demo", null)
            .then(async (response) => {
                if (!response.ok) throw new Error(await errorMessage(response));
                return response.json();
            })
            .then((data) => { if (!cancelled) setDemo(data); })
            .catch((loadError) => {
                if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Demo could not be loaded.");
            });
        return () => { cancelled = true; };
    }, []);

    const download = async () => {
        try {
            const response = await apiFetch("/api/demo/export/pdf?format=ats", null);
            if (!response.ok) throw new Error(await errorMessage(response));
            const url = URL.createObjectURL(await response.blob());
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "synthetic-demo-resume.pdf";
            anchor.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (downloadError) {
            setError(downloadError instanceof Error ? downloadError.message : "Demo PDF export failed.");
        }
    };

    if (error) return <p role="alert" className="p-8 text-red-400">{error}</p>;
    if (!demo) return <p className="p-8 text-center text-white">Loading synthetic demo…</p>;

    return (
        <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
            <header>
                <h1 className="font-display text-4xl font-bold text-[var(--gold)]">Synthetic demo</h1>
                <p className="mt-2 text-amber-300">{demo.label}</p>
            </header>
            <Card className="p-6">
                <h2 className="mb-2 font-bold text-white">Example job description</h2>
                <p className="text-[var(--text-muted)]">{demo.job_description}</p>
            </Card>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card className="flex flex-col items-center p-8">
                    <ScoreRing value={demo.jd_match_estimate} label="JD Match Estimate" />
                    <p className="mt-3 text-center text-xs text-[var(--text-muted)]">Illustrative token overlap; not an ATS score.</p>
                </Card>
                <Card className="p-6 lg:col-span-2">
                    <h2 className="mb-3 text-xl font-bold text-white">Unverified skill suggestions</h2>
                    <ul className="list-disc space-y-2 pl-5 text-amber-300">
                        {demo.resume_preview.unsupported_skills.map((skill) => <li key={skill}>{skill}</li>)}
                    </ul>
                    <button onClick={download} className="mt-6 rounded-lg border border-[var(--gold)] px-4 py-2 text-[var(--gold)] hover:bg-[var(--gold)] hover:text-black">
                        Download synthetic PDF
                    </button>
                </Card>
            </div>
            <Card className="p-4 md:p-8">
                <h2 className="mb-4 text-2xl font-bold text-white">Preview (source facts preserved)</h2>
                <pre className="whitespace-pre-wrap break-words font-mono text-sm text-[var(--text-primary)]">{demo.resume_preview.full_text}</pre>
            </Card>
        </main>
    );
}
