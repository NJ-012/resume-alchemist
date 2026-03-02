"use client";
import React from "react";

interface GoldButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    isLoading?: boolean;
}

export function GoldButton({ children, isLoading, className = "", ...props }: GoldButtonProps) {
    return (
        <button
            {...props}
            disabled={isLoading || props.disabled}
            className={`
        relative inline-flex items-center justify-center 
        px-[28px] py-[14px] rounded-[12px]
        font-semibold text-black
        bg-gradient-to-br from-[var(--gold)] to-[var(--gold-light)]
        transition-all duration-200 ease-out
        hover:scale-102 hover:brightness-110
        disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:brightness-100
        ${className}
      `}
            style={{
                background: "linear-gradient(135deg, var(--gold), var(--gold-light))"
            }}
        >
            {isLoading ? (
                <svg
                    className="animate-spin -ml-1 mr-2 h-5 w-5 text-black"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                >
                    <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                    ></circle>
                    <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                </svg>
            ) : null}
            {children}
        </button>
    );
}
