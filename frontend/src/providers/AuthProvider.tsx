"use client";
import React, { createContext, useContext, useState, useEffect } from "react";

interface User {
    id: string;
    email: string;
    fullName: string;
    isAdmin: boolean;
}

interface AuthContextType {
    user: User | null;
    isLoaded: boolean;
    signIn: (email: string, isAdmin?: boolean) => void;
    signOut: () => void;
}

const mockUserDefault: User = {
    id: "mock_user_123",
    email: "test@alchemist.com",
    fullName: "Test User",
    isAdmin: true, // We'll default to admin to make testing both roles accessible without complex login UI
};

const AuthContext = createContext<AuthContextType>({
    user: null,
    isLoaded: false,
    signIn: () => {},
    signOut: () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        // Simulate a tiny delay for realism, then load mock user
        const timer = setTimeout(() => {
            const saved = localStorage.getItem("alchemist_mock_user");
            if (saved) {
                setUser(JSON.parse(saved));
            } else {
                // Auto login for prototype speed
                setUser(mockUserDefault);
                localStorage.setItem("alchemist_mock_user", JSON.stringify(mockUserDefault));
            }
            setIsLoaded(true);
        }, 500);
        return () => clearTimeout(timer);
    }, []);

    const signIn = (email: string, isAdmin: boolean = false) => {
        const newUser = { id: `mock_${Date.now()}`, email, fullName: email.split("@")[0], isAdmin };
        setUser(newUser);
        localStorage.setItem("alchemist_mock_user", JSON.stringify(newUser));
        // Simple trick to sync mock user to backend unconditionally for prototype
        fetch('http://localhost:8000/api/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clerk_id: newUser.id, email: newUser.email, name: newUser.fullName })
        }).catch(console.error);
    };

    const signOut = () => {
        setUser(null);
        localStorage.removeItem("alchemist_mock_user");
    };

    return (
        <AuthContext.Provider value={{ user, isLoaded, signIn, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}
