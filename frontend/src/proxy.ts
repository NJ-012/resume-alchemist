import { clerkMiddleware } from "@clerk/nextjs/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { NextResponse } from "next/server";

const isProtectedRoute = (request: NextRequest) => {
    const path = request.nextUrl.pathname;
    return ["/app", "/admin"].some((route) => path === route || path.startsWith(`${route}/`));
};
const handleClerk = clerkMiddleware(async (auth, request) => {
    if (isProtectedRoute(request)) await auth.protect();
});

export default function proxy(request: NextRequest, event: NextFetchEvent) {
    if (
        process.env.NEXT_PUBLIC_DEMO_MODE === "true" &&
        isProtectedRoute(request)
    ) {
        return NextResponse.redirect(new URL("/demo", request.url));
    }

    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
        if (isProtectedRoute(request)) {
            return NextResponse.json({ detail: "Clerk authentication is not configured." }, { status: 503 });
        }
        return NextResponse.next();
    }
    return handleClerk(request, event);
}

export const config = {
    matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
