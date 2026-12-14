import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const isProtectedRoute = (request: NextRequest) => {
    const path = request.nextUrl.pathname;
    return ["/app", "/admin"].some((route) => path === route || path.startsWith(`${route}/`));
};
export default function proxy(request: NextRequest) {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true" && isProtectedRoute(request)) {
        return NextResponse.redirect(new URL("/demo", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
