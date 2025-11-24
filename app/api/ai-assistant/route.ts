import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
    getAssistantMessages,
    saveAssistantMessage,
    generateDailySummary,
    generateQuestionResponse,
} from '@/lib/ai';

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

        const messages = await getAssistantMessages(decoded.userId);
        return NextResponse.json({ messages });
    } catch (error) {
        console.error('AI assistant GET error:', error);
        return NextResponse.json({ error: 'Failed to load assistant thread' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { mode, question } = await request.json();

        if (mode !== 'question' && mode !== 'daily-summary') {
            return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });
        }

        if (mode === 'question') {
            if (!question || typeof question !== 'string' || question.trim().length === 0) {
                return NextResponse.json({ error: 'A question is required' }, { status: 400 });
            }

            await saveAssistantMessage(decoded.userId, 'user', question.trim(), {
                type: 'question',
            });

            const assistantResponse = await generateQuestionResponse(question.trim());
            await saveAssistantMessage(decoded.userId, 'assistant', assistantResponse.content, assistantResponse.metadata);
        } else {
            const assistantResponse = await generateDailySummary(decoded.userId);
            await saveAssistantMessage(decoded.userId, 'assistant', assistantResponse.content, assistantResponse.metadata);
        }

        const messages = await getAssistantMessages(decoded.userId);
        return NextResponse.json({ messages });
    } catch (error) {
        console.error('AI assistant POST error:', error);
        console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
        console.error('Error message:', error instanceof Error ? error.message : String(error));
        return NextResponse.json({
            error: 'Failed to process assistant request',
            details: error instanceof Error ? error.message : String(error)
        }, { status: 500 });
    }
}

