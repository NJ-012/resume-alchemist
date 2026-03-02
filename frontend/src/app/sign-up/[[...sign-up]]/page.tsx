import { SignUp } from "@clerk/nextjs";

export default function Page() {
    return (
        <div className="flex items-center justify-center min-h-screen bg-[var(--obsidian)] px-4">
            <div className="relative">
                <div className="absolute inset-0 bg-[var(--gold)]/20 blur-3xl rounded-full" />
                <SignUp
                    appearance={{
                        variables: {
                            colorBackground: '#0D0D1A',
                            colorText: '#E8E8F0',
                            colorPrimary: '#C9A84C',
                            colorInputBackground: '#111128',
                            colorInputText: '#E8E8F0',
                        },
                        elements: {
                            card: "border border-[var(--graphite)] shadow-2xl rounded-2xl",
                            headerTitle: "font-display text-white",
                            headerSubtitle: "text-[var(--text-muted)]",
                            formButtonPrimary: "bg-[var(--gold)] text-black hover:bg-[var(--gold-light)] transition-colors",
                            socialButtonsBlockButton: "border border-[var(--graphite)] hover:bg-[var(--panel)]",
                            socialButtonsBlockButtonText: "text-white",
                            footerActionLink: "text-[var(--gold)] hover:text-[#F0D98C]",
                        },
                    }}
                />
            </div>
        </div>
    );
}
