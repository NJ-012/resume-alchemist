import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    accentColor?: string;
}

export function Card({ children, accentColor, className = "", ...props }: CardProps) {
    return (
        <div
            {...props}
            className={`
        relative overflow-hidden
        bg-[var(--panel)] border border-[var(--graphite)] 
        rounded-[16px] p-6
        shadow-[0_4px_24px_rgba(0,0,0,0.4)]
        ${className}
      `}
        >
            {accentColor && (
                <div
                    className="absolute top-0 left-0 w-full h-1"
                    style={{ backgroundColor: accentColor }}
                />
            )}
            {children}
        </div>
    );
}
