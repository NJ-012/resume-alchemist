"use client";
import React, { useEffect, useState } from "react";

interface ScoreRingProps {
    value: number;
    label?: string;
    color?: string;
    size?: number;
    strokeWidth?: number;
}

export function ScoreRing({
    value,
    label,
    color = "var(--gold)",
    size = 120,
    strokeWidth = 8
}: ScoreRingProps) {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        // Slight delay to trigger CSS transition on mount
        const timer = setTimeout(() => {
            setProgress(value);
        }, 100);
        return () => clearTimeout(timer);
    }, [value]);

    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
        <div className="relative flex flex-col items-center justify-center" style={{ width: size, height: size }}>
            <svg className="transform -rotate-90" width={size} height={size}>
                {/* Background track */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="var(--graphite)"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                />
                {/* Progress ring */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={color}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeLinecap="round"
                    style={{
                        strokeDasharray: circumference,
                        strokeDashoffset: strokeDashoffset,
                        transition: "stroke-dashoffset 1s ease-in-out"
                    }}
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-3xl" style={{ color }}>
                    {value}
                </span>
                {label && <span className="text-xs text-[var(--text-muted)] font-mono">{label}</span>}
            </div>
        </div>
    );
}
