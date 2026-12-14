"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
    const router = useRouter();
    const { signIn, signUp } = useAuth();
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const isSignUp = mode === "sign-up";

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        setSubmitting(true);
        try {
            if (isSignUp) await signUp(name, email, password);
            else await signIn(email, password);
            router.replace("/app");
        } catch (authError) {
            setError(authError instanceof Error ? authError.message : "Could not authenticate.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-[var(--obsidian)] px-4 py-10">
            <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl border border-[var(--graphite)] bg-[var(--panel)] p-6 shadow-2xl sm:p-8">
                <header className="space-y-2 text-center">
                    <h1 className="font-display text-3xl font-bold text-[var(--gold)]">
                        {isSignUp ? "Create your account" : "Welcome back"}
                    </h1>
                    <p className="text-sm text-[var(--text-muted)]">
                        Your resumes and analyses are private to your account.
                    </p>
                </header>
                {isSignUp && (
                    <label className="block space-y-2 text-sm text-[var(--text-primary)]">
                        Name
                        <input required minLength={1} maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-lg border border-[var(--graphite)] bg-[var(--obsidian)] p-3" />
                    </label>
                )}
                <label className="block space-y-2 text-sm text-[var(--text-primary)]">
                    Email
                    <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-[var(--graphite)] bg-[var(--obsidian)] p-3" />
                </label>
                <label className="block space-y-2 text-sm text-[var(--text-primary)]">
                    Password (at least 12 characters)
                    <input required type="password" minLength={12} maxLength={128} autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-lg border border-[var(--graphite)] bg-[var(--obsidian)] p-3" />
                </label>
                {error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
                <button disabled={submitting} className="w-full rounded-lg bg-[var(--gold)] px-4 py-3 font-semibold text-black disabled:opacity-60">
                    {submitting ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
                </button>
                <p className="text-center text-sm text-[var(--text-muted)]">
                    {isSignUp ? "Already registered? " : "New here? "}
                    <Link className="text-[var(--gold)] hover:underline" href={isSignUp ? "/sign-in" : "/sign-up"}>
                        {isSignUp ? "Sign in" : "Create an account"}
                    </Link>
                </p>
                <p className="text-center text-xs text-[var(--text-muted)]">12-hour sessions. Use a unique password.</p>
            </form>
        </main>
    );
}
