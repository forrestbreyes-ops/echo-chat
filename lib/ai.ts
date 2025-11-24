import { formatDistanceToNow } from 'date-fns';
import pool from './db';

export type AssistantRole = 'user' | 'assistant';

export interface AssistantMessage {
    id: string;
    user_id: string;
    role: AssistantRole;
    content: string;
    metadata: Record<string, any> | null;
    created_at: string;
}

interface AssistantResponse {
    content: string;
    metadata: Record<string, any>;
}

const AI_SUMMARY_WINDOW_HOURS = 24;
const GENERAL_CHANNEL_NAME = 'general';
const ACTION_REGEX = /(todo|action|need to|should|please|remind|deadline|due|fix|ship|send)/i;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

export async function getAssistantMessages(userId: string, limit = 50): Promise<AssistantMessage[]> {
    const result = await pool.query<AssistantMessage>(
        `SELECT id, user_id, role, content, metadata, created_at
         FROM ai_assistant_messages
         WHERE user_id = $1
         ORDER BY created_at ASC
         LIMIT $2`,
        [userId, limit]
    );

    return result.rows;
}

export async function saveAssistantMessage(
    userId: string,
    role: AssistantRole,
    content: string,
    metadata: Record<string, any> | null = null
): Promise<AssistantMessage> {
    const result = await pool.query<AssistantMessage>(
        `INSERT INTO ai_assistant_messages (user_id, role, content, metadata)
         VALUES ($1, $2, $3, $4)
         RETURNING id, user_id, role, content, metadata, created_at`,
        [userId, role, content, metadata]
    );

    return result.rows[0];
}

export async function generateDailySummary(userId: string): Promise<AssistantResponse> {
    const { rows: channelRows } = await pool.query<{ id: string }>(
        'SELECT id FROM channels WHERE LOWER(name) = LOWER($1) LIMIT 1',
        [GENERAL_CHANNEL_NAME]
    );

    if (channelRows.length === 0) {
        return {
            content: `I couldn't find a #${GENERAL_CHANNEL_NAME} channel yet, so there's nothing to summarize.`,
            metadata: {
                type: 'daily-summary',
                totalMessages: 0,
                channel: GENERAL_CHANNEL_NAME,
            },
        };
    }

    const channelId = channelRows[0].id;
    const since = new Date(Date.now() - AI_SUMMARY_WINDOW_HOURS * 60 * 60 * 1000);

    const { rows: messageRows } = await pool.query<{
        content: string;
        created_at: string;
        full_name: string;
    }>(
        `SELECT m.content, m.created_at, u.full_name
         FROM messages m
         JOIN users u ON m.user_id = u.id
         WHERE m.channel_id = $1
           AND m.created_at >= $2
           AND m.is_direct_message = FALSE
           AND m.deleted_at IS NULL
         ORDER BY m.created_at DESC
         LIMIT 60`,
        [channelId, since]
    );

    if (messageRows.length === 0) {
        return {
            content: `Nothing new happened in #${GENERAL_CHANNEL_NAME} during the last ${AI_SUMMARY_WINDOW_HOURS} hours.`,
            metadata: {
                type: 'daily-summary',
                totalMessages: 0,
                channel: GENERAL_CHANNEL_NAME,
            },
        };
    }

    const highlights = messageRows.slice(0, 10).map(row => {
        const relativeTime = formatDistanceToNow(new Date(row.created_at), {
            addSuffix: true,
        });

        return `• ${row.full_name} (${relativeTime}): ${truncate(row.content)}`;
    });

    const actionItems = messageRows
        .filter(row => ACTION_REGEX.test(row.content))
        .slice(0, 5)
        .map(row => `• ${row.full_name}: ${truncate(row.content)}`);

    let summary = `Here's what happened in #${GENERAL_CHANNEL_NAME} during the last ${AI_SUMMARY_WINDOW_HOURS} hours:\n\n`;
    summary += highlights.join('\n');

    if (actionItems.length > 0) {
        summary += `\n\nPossible action items:\n${actionItems.join('\n')}`;
    } else {
        summary += '\n\nI did not detect any urgent action items.';
    }

    const metadata: Record<string, any> = {
        type: 'daily-summary',
        totalMessages: messageRows.length,
        channel: GENERAL_CHANNEL_NAME,
        actionItems: actionItems.length,
        provider: 'heuristic',
    };

    const llmContext = buildContextBlock(messageRows, 40);
    const llmSummary = await callHostedModel(
        'You are Echo, an AI assistant that summarizes internal team chats. Produce concise markdown with a Highlights section and an Action Items section when applicable.',
        `Summarize the following messages from #${GENERAL_CHANNEL_NAME} covering roughly the last ${AI_SUMMARY_WINDOW_HOURS} hours:\n\n${llmContext}`
    );

    if (llmSummary) {
        summary = llmSummary.trim();
        metadata.provider = 'openai';
    }

    return {
        content: summary,
        metadata,
    };
}

export async function generateQuestionResponse(question: string): Promise<AssistantResponse> {
    const keywords = extractKeywords(question);
    if (keywords.length === 0) {
        return {
            content:
                "I'm not sure what to look for. Try asking about a topic, a teammate, or a task, and I'll search recent conversations.",
            metadata: {
                type: 'question',
                keywords: [],
            },
        };
    }

    const { rows: messageRows } = await pool.query<{
        content: string;
        created_at: string;
        full_name: string;
    }>(
        `SELECT m.content, m.created_at, u.full_name
         FROM messages m
         JOIN users u ON m.user_id = u.id
         WHERE m.created_at >= NOW() - INTERVAL '3 days'
           AND m.is_direct_message = FALSE
           AND m.deleted_at IS NULL
         ORDER BY m.created_at DESC
         LIMIT 120`
    );

    const matches = messageRows
        .map(row => ({
            row,
            score: keywords.reduce(
                (acc, keyword) => (row.content.toLowerCase().includes(keyword) ? acc + 1 : acc),
                0
            ),
        }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

    if (matches.length === 0) {
        return {
            content:
                "I checked the latest conversations but couldn't find anything relevant. Try rephrasing your question or ask for a daily summary.",
            metadata: {
                type: 'question',
                keywords,
                matches: 0,
                provider: 'heuristic',
            },
        };
    }

    const answerLines = matches.map(({ row }) => {
        const relativeTime = formatDistanceToNow(new Date(row.created_at), {
            addSuffix: true,
        });
        return `• ${row.full_name} (${relativeTime}): ${truncate(row.content)}`;
    });

    let answer =
        `Here's what I found related to "${question}":\n\n` +
        answerLines.join('\n') +
        '\n\nNeed more detail? Ask me to summarize #general for the day.';

    const metadata: Record<string, any> = {
        type: 'question',
        keywords,
        matches: matches.length,
        provider: 'heuristic',
    };

    const llmContext = buildContextBlock(
        matches.map(({ row }) => row),
        10
    );
    const llmAnswer = await callHostedModel(
        'You are Echo, an AI teammate that answers questions using recent chat logs. Always cite concrete observations and be concise.',
        `Question: ${question}\n\nRelevant chat excerpts:\n${llmContext}`
    );

    if (llmAnswer) {
        answer = llmAnswer.trim();
        metadata.provider = 'openai';
    }

    return {
        content: answer,
        metadata,
    };
}

function extractKeywords(question: string): string[] {
    const tokens = question
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .filter(token => token.length > 3 && !STOP_WORDS.has(token));

    return Array.from(new Set(tokens));
}

function truncate(text: string, maxLength = 160): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength - 3)}...`;
}

const STOP_WORDS = new Set([
    'what',
    'when',
    'where',
    'who',
    'whom',
    'this',
    'that',
    'with',
    'from',
    'have',
    'about',
    'your',
    'their',
    'which',
    'will',
    'they',
    'them',
    'been',
    'into',
    'need',
    'today',
    'yesterday',
    'tomorrow',
]);

function buildContextBlock(
    rows: { full_name: string; content: string; created_at: string }[],
    maxLines: number
): string {
    return rows
        .slice(0, maxLines)
        .map(row => {
            const relativeTime = formatDistanceToNow(new Date(row.created_at), {
                addSuffix: true,
            });
            return `${row.full_name} (${relativeTime}): ${row.content}`;
        })
        .join('\n')
        .slice(0, 4000);
}

async function callHostedModel(systemPrompt: string, userPrompt: string): Promise<string | null> {
    if (!OPENAI_API_KEY) {
        return null;
    }

    try {
        const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify({
                model: OPENAI_MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
                temperature: 0.2,
            }),
        });

        if (!response.ok) {
            console.error('AI provider error:', response.status, await response.text());
            return null;
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || null;
    } catch (error) {
        console.error('AI provider request failed:', error);
        return null;
    }
}
