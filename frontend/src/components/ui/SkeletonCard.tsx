import React from "react";
import { Card } from "@/components/ui/Card";

export const SkeletonCard = ({ className = "" }: { className?: string }) => {
    return (
        <Card className={`overflow-hidden relative ${className}`}>
            <div
                className="absolute inset-0 z-0 bg-gradient-to-r from-[#1E1E3A] via-[#252545] to-[#1E1E3A] animate-[shimmer_2s_infinite]"
                style={{ backgroundSize: "200% 100%" }}
            />
            <div className="relative z-10 space-y-3 opacity-20">
                <div className="h-6 bg-white/50 rounded w-1/3"></div>
                <div className="h-4 bg-white/50 rounded w-full mt-4"></div>
                <div className="h-4 bg-white/50 rounded w-5/6"></div>
                <div className="h-10 bg-white/50 rounded w-full mt-6"></div>
            </div>
        </Card>
    );
};
