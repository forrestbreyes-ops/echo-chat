import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.warn('⚠️ Missing Supabase environment variables. Real-time features will not work.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    realtime: {
        params: {
            eventsPerSecond: 10,
        },
    },
});

// Helper to subscribe to a channel for broadcast messages
export const subscribeToChannel = (channelId: string, onMessage: (payload: any) => void) => {
    const channel = supabase.channel(`room:${channelId}`);

    channel
        .on(
            'broadcast',
            { event: 'message' },
            (payload) => onMessage(payload)
        )
        .subscribe();

    return channel;
};

// Helper to send a broadcast message
export const sendBroadcastMessage = async (channel: any, message: any) => {
    return await channel.send({
        type: 'broadcast',
        event: 'message',
        payload: message,
    });
};
