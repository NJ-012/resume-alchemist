"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { GoldButton } from "@/components/ui/GoldButton";

const PARTICLES = Array.from({ length: 20 }, (_, id) => ({
    id,
    x: (id * 37.7) % 100,
    y: (id * 61.3) % 100,
    delay: (id * 0.71) % 5,
    duration: 10 + (id * 1.23) % 20,
    size: 2 + (id * 1.7) % 4,
}));

export default function LandingPage() {
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.2, delayChildren: 0.3 }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" } }
    };

    return (
        <div className="relative min-h-screen bg-[var(--obsidian)] text-[var(--text-primary)] overflow-hidden flex flex-col items-center justify-center px-4">
            {/* CSS-animated floating particles background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                {PARTICLES.map((p) => (
                    <div
                        key={p.id}
                        className="absolute rounded-full bg-[var(--gold)] opacity-30"
                        style={{
                            left: `${p.x}%`,
                            top: `${p.y}%`,
                            width: `${p.size}px`,
                            height: `${p.size}px`,
                            animation: `float-particle ${p.duration}s infinite alternate ease-in-out ${p.delay}s`,
                        }}
                    />
                ))}
            </div>

            {/* Main Content */}
            <motion.div
                className="relative z-10 max-w-5xl w-full text-center"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                <motion.h1
                    className="font-display text-5xl md:text-[80px] leading-tight text-white mb-6"
                    variants={itemVariants}
                >
                    The <span className="text-[var(--gold)] italic">Resume Alchemist</span>
                </motion.h1>

                <motion.p
                    className="font-body text-xl md:text-2xl text-[var(--text-muted)] italic mb-12"
                    variants={itemVariants}
                >
                    Transmute your career potential
                </motion.p>

                <motion.div className="flex flex-col sm:flex-row items-center justify-center gap-6 mb-24" variants={itemVariants}>
                    <Link href="/app">
                        <GoldButton className="text-lg px-8 py-4">Start Transmutation</GoldButton>
                    </Link>
                    <Link href="/demo">
                        <button className="px-8 py-4 rounded-[12px] font-semibold text-[var(--gold)] border border-[var(--gold)]/50 hover:bg-[var(--gold)]/10 transition-colors">
                            Try synthetic demo
                        </button>
                    </Link>
                    <Link href="#how-it-works">
                        <button className="px-8 py-4 rounded-[12px] font-semibold text-white border border-[var(--graphite)] hover:bg-[var(--panel)] transition-colors">
                            See How It Works
                        </button>
                    </Link>
                </motion.div>

                <motion.div className="grid grid-cols-1 md:grid-cols-3 gap-6" variants={itemVariants}>
                    {[
                        { title: "3D Market Mapping", desc: "Interact with global data.", icon: "🌍" },
                        { title: "Live Lab Analysis", desc: "Test changes instantly.", icon: "🧪" },
                        { title: "Deep Job Pulse", desc: "Understand industry trends.", icon: "📈" }
                    ].map((feature, i) => (
                        <div key={i} className="bg-[var(--panel)] p-8 rounded-[16px] border border-[var(--graphite)] text-left hover:-translate-y-2 transition-transform duration-300">
                            <div className="text-4xl mb-4">{feature.icon}</div>
                            <h3 className="font-display text-xl font-bold text-[var(--gold)] mb-2">{feature.title}</h3>
                            <p className="text-[var(--text-muted)]">{feature.desc}</p>
                        </div>
                    ))}
                </motion.div>
            </motion.div>

            <style jsx global>{`
        @keyframes float-particle {
          0% { transform: translateY(0) scale(1); opacity: 0.1; }
          50% { opacity: 0.5; }
          100% { transform: translateY(-100px) scale(1.5); opacity: 0.1; }
        }
      `}</style>
        </div>
    );
}
