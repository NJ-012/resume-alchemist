"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GoldButton } from "@/components/ui/GoldButton";

const INDUSTRIES = [
    { id: "full-stack", label: "Full-Stack Dev", icon: "⚡", color: "#00D4FF" },
    { id: "data-science", label: "Data Science", icon: "🔮", color: "#A78BFA" },
    { id: "cyber", label: "Cybersecurity", icon: "🛡️", color: "#34D399" },
    { id: "ai-ml", label: "AI / ML", icon: "🧠", color: "#F472B6" },
    { id: "ux", label: "UX Design", icon: "✦", color: "#C9A84C" },
    { id: "devops", label: "DevOps / Cloud", icon: "⚙️", color: "#F97316" },
];

export default function NewAnalysisWizard() {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [file, setFile] = useState<File | null>(null);
    const [resumeText, setResumeText] = useState("");
    const [jobDescription, setJobDescription] = useState("");
    const [industry, setIndustry] = useState("");
    const [isHovering, setIsHovering] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // Helper functions for drag and drop
    const onDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsHovering(true);
    };
    const onDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsHovering(false);
    };
    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsHovering(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setFile(e.dataTransfer.files[0]);
        }
    };

    const handleTransmutation = async () => {
        setIsUploading(true);
        // In real app, we would POST to /api/upload then /api/analyze here
        // For now simulate delay and redirect
        setTimeout(() => {
            setIsUploading(false);
            router.push("/app");
        }, 2000);
    };

    return (
        <div className="p-8 max-w-4xl mx-auto space-y-12">
            <div className="flex flex-col items-center">
                <h1 className="font-display text-4xl text-[var(--gold)] mb-4 font-bold">New Transmutation</h1>
                <div className="flex gap-4 items-center">
                    <span className={`w-8 h-8 flex items-center justify-center rounded-full ${step >= 1 ? 'bg-[var(--gold)] text-black' : 'bg-[var(--panel)] border border-[var(--graphite)]'}`}>1</span>
                    <div className={`w-12 h-1 ${step >= 2 ? 'bg-[var(--gold)]' : 'bg-[var(--graphite)]'}`} />
                    <span className={`w-8 h-8 flex items-center justify-center rounded-full ${step >= 2 ? 'bg-[var(--gold)] text-black' : 'bg-[var(--panel)] border border-[var(--graphite)]'}`}>2</span>
                    <div className={`w-12 h-1 ${step >= 3 ? 'bg-[var(--gold)]' : 'bg-[var(--graphite)]'}`} />
                    <span className={`w-8 h-8 flex items-center justify-center rounded-full ${step >= 3 ? 'bg-[var(--gold)] text-black' : 'bg-[var(--panel)] border border-[var(--graphite)]'}`}>3</span>
                </div>
            </div>

            {step === 1 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h2 className="text-2xl font-bold text-white mb-2">Upload Resume</h2>

                    <div
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        className={`
              relative flex flex-col items-center justify-center p-12 lg:p-24 
              border-2 border-dashed rounded-[16px] transition-all duration-300 cursor-pointer
              ${isHovering ? "border-[var(--gold)] bg-[var(--gold)]/5" : "border-[var(--gold)]/40 bg-[var(--panel)]"}
              ${file ? "border-solid border-green-500 bg-green-500/5" : ""}
            `}
                    >
                        {file ? (
                            <div className="text-center">
                                <span className="text-4xl">📄</span>
                                <p className="mt-4 font-bold text-white text-lg">{file.name}</p>
                                <div className="mt-2 inline-flex items-center px-3 py-1 bg-green-500/20 text-green-400 rounded-full border border-green-500/50">
                                    <span>✓ Ready</span>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center text-[var(--text-muted)] pointer-events-none">
                                <span className="text-4xl text-[var(--gold)] opacity-80">📥</span>
                                <p className="mt-4 text-lg">Drag & drop your PDF or DOCX</p>
                                <p className="text-sm mt-1">or click to browse files</p>
                            </div>
                        )}
                        <input type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[0]" onChange={(e) => e.target.files && setFile(e.target.files[0])} />
                    </div>

                    <div className="flex items-center gap-4 my-8">
                        <div className="flex-1 h-px bg-[var(--graphite)]" />
                        <span className="text-[var(--text-muted)] font-mono text-sm uppercase">or paste text</span>
                        <div className="flex-1 h-px bg-[var(--graphite)]" />
                    </div>

                    <textarea
                        value={resumeText}
                        onChange={(e) => setResumeText(e.target.value)}
                        placeholder="Paste your resume text here as an alternative..."
                        className="w-full h-40 bg-[var(--panel)] border border-[var(--graphite)] rounded-[12px] p-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)] outline-none transition-all"
                    />

                    <div className="flex justify-end pt-4">
                        <GoldButton
                            disabled={!file && resumeText.trim().length === 0}
                            onClick={() => setStep(2)}
                        >
                            Continue →
                        </GoldButton>
                    </div>
                </div>
            )}

            {step === 2 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
                    <h2 className="text-2xl font-bold text-white mb-2">Target Job Description</h2>
                    <p className="text-[var(--text-muted)] mb-6">Paste the exact job description you want to target to calibrate the Alchemist engines.</p>

                    <div className="relative">
                        <textarea
                            value={jobDescription}
                            onChange={(e) => setJobDescription(e.target.value)}
                            placeholder="Paste the full job description here..."
                            className="w-full h-80 bg-[var(--panel)] border border-[var(--graphite)] rounded-[12px] p-6 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)] outline-none transition-all font-body text-lg leading-relaxed"
                        />
                        <span className="absolute bottom-4 right-4 text-xs font-mono text-[var(--text-muted)]">
                            {jobDescription.length} / 10000
                        </span>
                    </div>

                    <div className="flex justify-between pt-4">
                        <button
                            onClick={() => setStep(1)}
                            className="px-6 py-2 text-[var(--text-muted)] hover:text-white transition-colors"
                        >
                            ← Back
                        </button>
                        <GoldButton
                            disabled={jobDescription.trim().length < 50}
                            onClick={() => setStep(3)}
                        >
                            Continue →
                        </GoldButton>
                    </div>
                </div>
            )}

            {step === 3 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
                    <h2 className="text-2xl font-bold text-white mb-2">Select Industry Context</h2>
                    <p className="text-[var(--text-muted)] mb-6">This sets the RAG context pipeline to benchmark against correct market expectations.</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {INDUSTRIES.map((ind) => (
                            <div
                                key={ind.id}
                                onClick={() => setIndustry(ind.id)}
                                className={`
                  cursor-pointer relative overflow-hidden flex flex-col items-center justify-center p-8 
                  rounded-[16px] border-2 transition-all duration-300
                  ${industry === ind.id
                                        ? "border-[var(--gold)] shadow-[0_0_20px_rgba(201,168,76,0.2)] scale-105"
                                        : "border-[var(--graphite)] bg-[var(--panel)] hover:border-[var(--text-muted)] hover:-translate-y-1"
                                    }
                `}
                                style={{
                                    backgroundColor: industry === ind.id ? `${ind.color}1A` : undefined // 10% opacity via hex append
                                }}
                            >
                                <span className="text-5xl mb-4 transform group-hover:scale-110 transition-transform">{ind.icon}</span>
                                <span className="font-bold text-lg text-white text-center">{ind.label}</span>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-between pt-8 mt-8 border-t border-[var(--graphite)]">
                        <button
                            onClick={() => setStep(2)}
                            className="px-6 py-2 text-[var(--text-muted)] hover:text-white transition-colors disabled:opacity-50"
                            disabled={isUploading}
                        >
                            ← Back
                        </button>
                        <GoldButton
                            disabled={!industry || isUploading}
                            onClick={handleTransmutation}
                            isLoading={isUploading}
                        >
                            Begin Transmutation ✨
                        </GoldButton>
                    </div>
                </div>
            )}
        </div>
    );
}
