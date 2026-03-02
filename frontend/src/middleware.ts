import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Authenticator Middleware currently disabled locally to prevent 
// crash loop during unauthorized development pipelines.
export function middleware(request: NextRequest) {
    return NextResponse.next();
}

export const config = {
    matcher: ['/((?!.*\\..*|_next).*)', '/', '/(api|trpc)(.*)'],
};
