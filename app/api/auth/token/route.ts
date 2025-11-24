import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;

        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        // Return the token for Socket.io authentication
        return NextResponse.json({ token });
    } catch (error) {
        console.error('Token fetch error:', error);
        return NextResponse.json({ error: 'Failed to fetch token' }, { status: 500 });
    }
}
