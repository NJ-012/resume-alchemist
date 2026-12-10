"use client";

import React from 'react';
import { useTheme } from '@/providers/ThemeProvider';

export const ThemeToggle = () => {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      onClick={toggleTheme}
      className="fixed top-4 right-4 bg-[var(--panel)] text-[var(--text-primary)] p-2 rounded-full shadow-lg"
      aria-label="Toggle dark mode"
    >
      {isDark ? '☀️' : '🌙'}
    </button>
  );
};
