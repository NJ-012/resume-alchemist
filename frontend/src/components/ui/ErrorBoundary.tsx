"use client";
import React, { Component, ErrorInfo, ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { GoldButton } from "@/components/ui/GoldButton";

interface Props {
    children?: ReactNode;
}

interface State {
    hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false
    };

    public static getDerivedStateFromError(_: Error): State {
        return { hasError: true };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }

    public render() {
        if (this.state.hasError) {
            return (
                <Card className="flex flex-col items-center justify-center p-8 text-center border-red-500/30 bg-red-500/5">
                    <h2 className="font-display text-2xl text-red-400 mb-2">Something went wrong</h2>
                    <p className="text-[var(--text-muted)] text-sm mb-6">Algorithms failed to synthesize this component&apos;s structures.</p>
                    <GoldButton onClick={() => this.setState({ hasError: false })}>
                        Retry Component
                    </GoldButton>
                </Card>
            );
        }

        return this.props.children;
    }
}
