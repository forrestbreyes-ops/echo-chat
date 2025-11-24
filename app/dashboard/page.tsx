'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Hash, Send, Paperclip, Image as ImageIcon, Video, FileText, X, LogOut, Download, Copy, Maximize2, MoreVertical, Edit2, Trash2, Check, Bell, Smile, Bold, Italic, Code, List } from 'lucide-react';
import { supabase, subscribeToChannel, sendBroadcastMessage } from '@/lib/supabase';
import dynamic from 'next/dynamic';

const EmojiPicker = dynamic(() => import('emoji-picker-react'), { ssr: false });
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

interface User {
    id: string;
    name: string;
    email: string;
    color: string;
    status?: string;
    last_activity?: Date;
    isAssistant?: boolean;
}

interface FileAttachment {
    id: string;
    name: string;
    size: number;
    mimeType: string;
    url: string;
}

interface Message {
    id: string;
    user: User;
    content: string;
    timestamp: Date;
    files?: FileAttachment[];
    edited_at?: Date;
    deleted_at?: Date;
    edit_count?: number;
    reactions?: Reaction[];
    metadata?: Record<string, any>;
}

interface Reaction {
    emoji: string;
    count: number;
    users: string[];
    userIds: string[];
}

const USER_COLORS: { [key: string]: string } = {
    'Forrest Reyes': 'from-blue-500 to-purple-500',
    'Nate Scherer': 'from-green-500 to-teal-500',
    'Christian Reyes': 'from-orange-500 to-red-500',
};

const AI_ASSISTANT_ID = 'ai-assistant';
const AI_ASSISTANT_USER: User = {
    id: AI_ASSISTANT_ID,
    name: 'Echo AI Assistant',
    email: 'assistant@echo',
    color: 'from-indigo-500 to-purple-500',
    status: 'online',
    isAssistant: true,
};

export default function Dashboard() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedChannel, setSelectedChannel] = useState<string>('general');
    const [selectedDM, setSelectedDM] = useState<string | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [wordCount, setWordCount] = useState(0);
    const [fullscreenFile, setFullscreenFile] = useState<FileAttachment | null>(null);
    const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
    const [realtimeChannel, setRealtimeChannel] = useState<any>(null);
    const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
    const [editingContent, setEditingContent] = useState('');
    const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
    const [messageMenuOpen, setMessageMenuOpen] = useState<string | null>(null);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [emojiPickerOpen, setEmojiPickerOpen] = useState<string | null>(null);
    const [isAtBottom, setIsAtBottom] = useState(true);
    const [hasNewMessages, setHasNewMessages] = useState(false);
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);
    const [mentionIndex, setMentionIndex] = useState<number>(-1);
    const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
    const [assistantLoading, setAssistantLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const messageInputRef = useRef<HTMLTextAreaElement>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const MAX_WORDS = 500;

    // Channel UUIDs from database
    const CHANNEL_IDS: { [key: string]: string } = {
        'general': 'b8ad1a9b-9391-4a98-87bd-5766e92b9aa0',
        'random': 'dd0f444a-8129-4a6d-b5af-4bf66caa8f52',
    };

    // Fetch current authenticated user and all users
    useEffect(() => {
        fetchCurrentUser();
        fetchAllUsers();

        // Poll for user list updates every 10 seconds to refresh online/offline status
        const interval = setInterval(fetchAllUsers, 10000);
        return () => clearInterval(interval);
    }, []);

    // Set online status on mount and offline on unmount
    useEffect(() => {
        // Online on mount
        const goOnline = async () => {
            try {
                await fetch('/api/users/status', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'online' }),
                });
            } catch (error) {
                console.error('Failed to set online status:', error);
            }
        };
        goOnline();

        // Offline on unmount
        return () => {
            const goOffline = async () => {
                try {
                    await fetch('/api/users/status', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: 'offline' }),
                    });
                } catch (error) {
                    console.error('Failed to set offline status:', error);
                }
            };
            goOffline();
        };
    }, []);

    // Initialize Supabase Realtime when channel changes
    useEffect(() => {
        if (!currentUser) return;

        // Clean up previous subscription
        if (realtimeChannel) {
            supabase.removeChannel(realtimeChannel);
        }

        const channelId = selectedDM
            ? `dm:${[currentUser.id, selectedDM].sort().join(':')}` // Unique room for DM pair
            : `channel:${CHANNEL_IDS[selectedChannel]}`;

        console.log(`🔌 Subscribing to Supabase channel: ${channelId}`);

        const channel = supabase.channel(channelId)
            .on('broadcast', { event: 'message' }, (payload) => {
                console.log('📨 New message received:', payload);

                // Only add if it's not from us (we add our own immediately)
                if (payload.payload.userId !== currentUser.id) {
                    const sender = allUsers.find(u => u.id === payload.payload.userId);

                    const newMsg: Message = {
                        id: payload.payload.messageId,
                        content: payload.payload.content,
                        timestamp: new Date(payload.payload.timestamp),
                        user: sender || {
                            id: payload.payload.userId,
                            name: payload.payload.userName || payload.payload.userEmail.split('@')[0],
                            email: payload.payload.userEmail,
                            color: payload.payload.userColor || 'from-gray-500 to-gray-600'
                        },
                        files: [],
                    };

                    setMessages(prev => {
                        // Prevent duplicates
                        if (prev.some(m => m.id === newMsg.id)) {
                            return prev;
                        }
                        return [...prev, newMsg];
                    });
                }
            })
            .on('broadcast', { event: 'typing' }, (payload) => {
                if (payload.payload.userId === currentUser.id) return;

                if (payload.payload.isTyping) {
                    setTypingUsers(prev => new Set(prev).add(payload.payload.userEmail));
                } else {
                    setTypingUsers(prev => {
                        const newSet = new Set(prev);
                        newSet.delete(payload.payload.userEmail);
                        return newSet;
                    });
                }
            })
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    console.log('✅ Connected to Supabase Realtime');
                }
            });

        setRealtimeChannel(channel);

        return () => {
            supabase.removeChannel(channel);
        };
    }, [selectedChannel, selectedDM, currentUser, allUsers]);



    // Load messages when channel/DM changes and poll for updates
    useEffect(() => {
        if (currentUser) {
            loadMessages();

            // CRITICAL: Poll every 3 seconds since Supabase Realtime won't work with placeholder credentials
            const interval = setInterval(() => {
                loadMessages();
            }, 3000);

            return () => clearInterval(interval);
        }
    }, [selectedChannel, selectedDM, currentUser]);

    useEffect(() => {
        if (selectedDM === AI_ASSISTANT_ID) {
            setSelectedFiles([]);
        }
    }, [selectedDM]);


    // Request notification permission on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Auto-scroll to bottom when new messages arrive (only if already at bottom)
    useEffect(() => {
        if (isAtBottom) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            setHasNewMessages(false);
        } else {
            // User is scrolled up, show new messages indicator
            setHasNewMessages(true);
        }

        // System Notification
        if (messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            // Only notify if:
            // 1. App is not focused
            // 2. Message is not from current user
            // 3. Message is recent (within last 10 seconds) - to avoid notifications on initial load
            const isRecent = new Date().getTime() - new Date(lastMessage.timestamp).getTime() < 10000;

            console.log('Checking notification:', {
                hasFocus: document.hasFocus(),
                isFromOther: lastMessage.user.id !== currentUser?.id,
                isRecent,
                permission: Notification.permission
            });

            if (!document.hasFocus() && lastMessage.user.id !== currentUser?.id && isRecent) {
                if (Notification.permission === 'granted') {
                    console.log('🔔 Triggering notification for:', lastMessage.content);
                    const notification = new Notification(`New message from ${lastMessage.user.name}`, {
                        body: lastMessage.content || (lastMessage.files?.length ? 'Sent a file' : 'Sent a message'),
                        silent: false
                    });

                    notification.onclick = () => {
                        window.focus();
                        notification.close();
                    };
                } else {
                    console.log('❌ Notification permission not granted');
                }
            }
        }
    }, [messages, isAtBottom, currentUser]);

    // Track scroll position
    const handleScroll = () => {
        if (!messagesContainerRef.current) return;

        const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
        const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

        // Consider "at bottom" if within 100px of bottom
        setIsAtBottom(distanceFromBottom < 100);
    };

    // Scroll to bottom function
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        setHasNewMessages(false);
    };

    // Presence tracking - update status every 30 seconds
    useEffect(() => {
        if (!currentUser) return;

        // Set online status when user enters dashboard
        const setOnline = async () => {
            try {
                await fetch('/api/users/status', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'online' }),
                });
            } catch (error) {
                console.error('Failed to set online status:', error);
            }
        };

        setOnline();

        // Update status every 30 seconds to keep presence active
        const interval = setInterval(setOnline, 30000);

        // Set offline when leaving
        const setOffline = async () => {
            try {
                await fetch('/api/users/status', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'offline' }),
                });
            } catch (error) {
                console.error('Failed to set offline status:', error);
            }
        };

        window.addEventListener('beforeunload', setOffline);

        return () => {
            clearInterval(interval);
            window.removeEventListener('beforeunload', setOffline);
            setOffline();
        };
    }, [currentUser]);

    // Fetch notifications
    const fetchNotifications = async () => {
        try {
            const response = await fetch('/api/notifications?unreadOnly=true');
            if (response.ok) {
                const data = await response.json();
                setNotifications(data.notifications);
                setUnreadCount(data.notifications.length);
            }
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
        }
    };

    // Fetch notifications periodically
    useEffect(() => {
        if (currentUser) {
            fetchNotifications();
            const interval = setInterval(fetchNotifications, 10000); // Every 10 seconds
            return () => clearInterval(interval);
        }
    }, [currentUser]);

    const markNotificationRead = async (notificationId?: string) => {
        try {
            await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    notificationId,
                    markAllRead: !notificationId
                }),
            });
            fetchNotifications();
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    };

    const fetchCurrentUser = async () => {
        try {
            const response = await fetch('/api/auth/me');
            if (response.ok) {
                const data = await response.json();
                setCurrentUser({
                    id: data.user.id,
                    name: data.user.full_name,
                    email: data.user.email,
                    color: USER_COLORS[data.user.full_name] || 'from-gray-500 to-gray-600'
                });
            } else {
                router.push('/');
            }
        } catch (error) {
            console.error('Failed to fetch user:', error);
            router.push('/');
        } finally {
            setLoading(false);
        }
    };

    const fetchAllUsers = async () => {
        try {
            const response = await fetch('/api/users');
            if (response.ok) {
                const data = await response.json();
                const mappedUsers = data.users.map((u: any) => ({
                    id: u.id,
                    name: u.full_name,
                    email: u.email,
                    color: USER_COLORS[u.full_name] || 'from-gray-500 to-gray-600',
                    status: u.status,
                }));
                const withoutAssistant = mappedUsers.filter((user: User) => user.id !== AI_ASSISTANT_ID);
                setAllUsers([AI_ASSISTANT_USER, ...withoutAssistant]);
            }
        } catch (error) {
            console.error('Failed to fetch users:', error);
        }
    };

    const loadMessages = async () => {
        if (!currentUser) return;

        if (selectedDM === AI_ASSISTANT_ID) {
            try {
                const response = await fetch('/api/ai-assistant');
                if (response.ok) {
                    const data = await response.json();
                    setMessages(
                        data.messages.map((m: any) => ({
                            id: m.id,
                            content: m.content,
                            timestamp: new Date(m.created_at),
                            user: m.role === 'assistant' ? AI_ASSISTANT_USER : currentUser,
                            metadata: m.metadata || undefined,
                        }))
                    );
                }
            } catch (error) {
                console.error('Failed to load AI assistant messages:', error);
            }
        } else if (selectedDM) {
            // Load DM messages
            try {
                const response = await fetch(`/api/direct-messages?userId=${selectedDM}`);
                if (response.ok) {
                    const data = await response.json();
                    setMessages(data.messages.map((m: any) => ({
                        id: m.id,
                        content: m.content,
                        timestamp: new Date(m.created_at),
                        user: {
                            id: m.sender.id,
                            name: m.sender.full_name,
                            email: m.sender.email,
                            color: USER_COLORS[m.sender.full_name] || 'from-gray-500 to-gray-600'
                        },
                        files: m.files || [],
                    })));
                }
            } catch (error) {
                console.error('Failed to load DMs:', error);
            }
        } else {
            // Load channel messages
            try {
                const channelId = CHANNEL_IDS[selectedChannel];
                const response = await fetch(`/api/messages?channelId=${channelId}`);
                if (response.ok) {
                    const data = await response.json();
                    console.log('🔍 Raw API Response:', data.messages.slice(-3)); // Last 3 messages
                    const mapped = data.messages.map((m: any) => {
                        const mappedMsg = {
                            ...m,
                            timestamp: new Date(m.created_at),
                            user: {
                                id: m.user.id,
                                name: m.user.full_name,
                                email: m.user.email,
                                color: USER_COLORS[m.user.full_name] || 'from-gray-500 to-gray-600'
                            }
                        };
                        if (m.content === '(file attachment)') {
                            console.log('📎 File message mapping:', {
                                rawUser: m.user,
                                mappedUser: mappedMsg.user
                            });
                        }
                        return mappedMsg;
                    });
                    setMessages(mapped);
                }
            } catch (error) {
                console.error('Failed to load messages:', error);
            }
        }
    };
    const callAssistant = async (payload: { mode: 'question' | 'daily-summary'; question?: string }) => {
        if (!currentUser) return;
        try {
            setAssistantLoading(true);
            const response = await fetch('/api/ai-assistant', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                const data = await response.json();
                setMessages(
                    data.messages.map((m: any) => ({
                        id: m.id,
                        content: m.content,
                        timestamp: new Date(m.created_at),
                        user: m.role === 'assistant' ? AI_ASSISTANT_USER : currentUser!,
                        metadata: m.metadata || undefined,
                    }))
                );
            } else {
                const errorData = await response.json();
                alert(errorData.error || 'Failed to talk to the assistant.');
            }
        } catch (error) {
            console.error('Assistant error:', error);
        } finally {
            setAssistantLoading(false);
            setNewMessage('');
            setWordCount(0);
            setSelectedFiles([]);
        }
    };

    const requestDailySummary = async () => {
        await callAssistant({ mode: 'daily-summary' });
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMessage.trim() && selectedFiles.length === 0) return;

        // Check word limit
        if (wordCount > MAX_WORDS) {
            alert(`Message exceeds ${MAX_WORDS} word limit. Current: ${wordCount} words.`);
            return;
        }

        // Stop typing indicator
        if (realtimeChannel) {
            realtimeChannel.send({
                type: 'broadcast',
                event: 'typing',
                payload: {
                    userId: currentUser?.id,
                    userEmail: currentUser?.email,
                    isTyping: false
                }
            });
        }

        try {
            let messageId;

            if (selectedDM === AI_ASSISTANT_ID) {
                if (newMessage.trim()) {
                    await callAssistant({ mode: 'question', question: newMessage.trim() });
                }
                return;
            } else if (selectedDM) {
                // Send direct message
                const dmResponse = await fetch('/api/direct-messages', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        recipientId: selectedDM,
                        content: newMessage || '(file attachment)',
                    }),
                });

                if (dmResponse.ok) {
                    const dmData = await dmResponse.json();
                    messageId = dmData.message.id;

                    // Broadcast via Supabase
                    if (realtimeChannel) {
                        await realtimeChannel.send({
                            type: 'broadcast',
                            event: 'message',
                            payload: {
                                messageId,
                                content: newMessage,
                                userId: currentUser?.id,
                                userEmail: currentUser?.email,
                                userName: currentUser?.name,
                                userColor: currentUser?.color,
                                timestamp: new Date().toISOString(),
                            }
                        });
                    }

                    // Add to local state immediately
                    const newMsg: Message = {
                        id: messageId,
                        content: newMessage,
                        timestamp: new Date(),
                        user: currentUser!,
                        files: [],
                    };
                    setMessages(prev => [...prev, newMsg]);
                }
            } else {
                // Send channel message
                const channelId = CHANNEL_IDS[selectedChannel];

                // Detect mentions
                const mentions = allUsers
                    .filter(u => newMessage.includes(`@${u.name}`))
                    .map(u => u.id);

                const messageResponse = await fetch('/api/messages', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        channelId,
                        content: newMessage || '(file attachment)',
                        mentions,
                    }),
                });

                if (messageResponse.ok) {
                    const messageData = await messageResponse.json();
                    messageId = messageData.message.id;

                    // Broadcast via Supabase
                    if (realtimeChannel) {
                        await realtimeChannel.send({
                            type: 'broadcast',
                            event: 'message',
                            payload: {
                                messageId,
                                content: newMessage,
                                userId: currentUser?.id,
                                userEmail: currentUser?.email,
                                userName: currentUser?.name,
                                userColor: currentUser?.color,
                                timestamp: new Date().toISOString(),
                            }
                        });
                    }

                    // Add to local state immediately
                    const newMsg: Message = {
                        id: messageId,
                        content: newMessage,
                        timestamp: new Date(),
                        user: currentUser!,
                        files: [],
                    };
                    setMessages(prev => [...prev, newMsg]);
                }
            }

            // Upload files if any
            const uploadedFiles: FileAttachment[] = [];
            if (messageId && selectedFiles.length > 0) {
                await Promise.all(selectedFiles.map(async (file) => {
                    const formData = new FormData();
                    formData.append('file', file);
                    formData.append('messageId', messageId);

                    const response = await fetch('/api/upload', {
                        method: 'POST',
                        body: formData,
                    });

                    if (response.ok) {
                        const data = await response.json();
                        uploadedFiles.push(data.file);
                    }
                }));

                // Update the message with the uploaded files
                setMessages(prev => prev.map(m =>
                    m.id === messageId
                        ? { ...m, files: uploadedFiles }
                        : m
                ));
            }

            setNewMessage('');
            setSelectedFiles([]);
            setWordCount(0);
            // Don't reload messages, we added it locally
            // loadMessages();
        } catch (error) {
            console.error('Failed to send message:', error);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (selectedDM === AI_ASSISTANT_ID) {
            alert('File uploads are not supported in the AI assistant thread.');
            e.target.value = '';
            return;
        }
        if (e.target.files) {
            setSelectedFiles(Array.from(e.target.files));
        }
    };

    const removeFile = (index: number) => {
        setSelectedFiles(files => files.filter((_, i) => i !== index));
    };

    const selectChannel = (channel: string) => {
        setSelectedChannel(channel);
        setSelectedDM(null);
    };

    const selectDM = (userId: string) => {
        setSelectedDM(userId);
        setSelectedChannel('');
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
            router.push('/');
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    const downloadFile = (file: FileAttachment) => {
        const link = document.createElement('a');
        link.href = file.url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const copyFileUrl = async (file: FileAttachment) => {
        const fullUrl = `${window.location.origin}${file.url}`;
        try {
            await navigator.clipboard.writeText(fullUrl);
            alert('File URL copied to clipboard!');
        } catch (error) {
            console.error('Failed to copy:', error);
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const startEditingMessage = (message: Message) => {
        setEditingMessageId(message.id);
        setEditingContent(message.content);
        setMessageMenuOpen(null);
    };

    const cancelEditing = () => {
        setEditingMessageId(null);
        setEditingContent('');
    };

    const saveEditedMessage = async (messageId: string) => {
        if (!editingContent.trim()) return;

        try {
            const response = await fetch(`/api/messages/${messageId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: editingContent }),
            });

            if (response.ok) {
                // Update local state
                setMessages(prev => prev.map(m =>
                    m.id === messageId
                        ? { ...m, content: editingContent, edited_at: new Date(), edit_count: (m.edit_count || 0) + 1 }
                        : m
                ));
                cancelEditing();
            } else {
                const data = await response.json();
                alert(data.error || 'Failed to edit message');
            }
        } catch (error) {
            console.error('Edit message error:', error);
            alert('Failed to edit message');
        }
    };

    const deleteMessage = async (messageId: string) => {
        if (!confirm('Are you sure you want to delete this message?')) {
            return;
        }

        setDeletingMessageId(messageId);
        setMessageMenuOpen(null);

        try {
            const response = await fetch(`/api/messages/${messageId}`, {
                method: 'DELETE',
            });

            if (response.ok) {
                // Update local state
                setMessages(prev => prev.map(m =>
                    m.id === messageId
                        ? { ...m, content: '[Message deleted]', deleted_at: new Date() }
                        : m
                ));
            } else {
                const data = await response.json();
                alert(data.error || 'Failed to delete message');
            }
        } catch (error) {
            console.error('Delete message error:', error);
            alert('Failed to delete message');
        } finally {
            setDeletingMessageId(null);
        }
    };

    const addReaction = async (messageId: string, emoji: string) => {
        console.log('Adding reaction:', { messageId, emoji });
        try {
            const response = await fetch(`/api/messages/${messageId}/reactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ emoji }),
            });

            if (!response.ok) {
                const error = await response.json();
                console.error('Failed to add reaction:', error);
                return;
            }

            console.log('Reaction added successfully');

            // Fetch updated reactions
            fetchReactions(messageId);
            setEmojiPickerOpen(null);
        } catch (error) {
            console.error('Add reaction error:', error);
        }
    };

    const insertMention = (user: User) => {
        if (mentionIndex === -1) return;

        const before = newMessage.substring(0, mentionIndex);
        const after = newMessage.substring(messageInputRef.current?.selectionStart || newMessage.length);
        const inserted = `@${user.name} `;

        setNewMessage(before + inserted + after);
        setMentionQuery(null);

        // Focus back and set cursor
        setTimeout(() => {
            if (messageInputRef.current) {
                messageInputRef.current.focus();
                const newCursorPos = (before + inserted).length;
                messageInputRef.current.setSelectionRange(newCursorPos, newCursorPos);
            }
        }, 0);
    };

    const removeReaction = async (messageId: string, emoji: string) => {
        try {
            await fetch(`/api/messages/${messageId}/reactions?emoji=${encodeURIComponent(emoji)}`, {
                method: 'DELETE',
            });

            // Fetch updated reactions
            fetchReactions(messageId);
        } catch (error) {
            console.error('Remove reaction error:', error);
        }
    };

    const fetchReactions = async (messageId: string) => {
        try {
            const response = await fetch(`/api/messages/${messageId}/reactions`);
            if (response.ok) {
                const data = await response.json();
                setMessages(prev => prev.map(m =>
                    m.id === messageId ? { ...m, reactions: data.reactions } : m
                ));
            }
        } catch (error) {
            console.error('Fetch reactions error:', error);
        }
    };


    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-gray-900 text-xl">Loading...</div>
            </div>
        );
    }

    if (!currentUser) {
        return null;
    }

    const otherUsers = allUsers
        .filter(u => u.id !== currentUser.id)
        .sort((a, b) => {
            if (a.isAssistant && !b.isAssistant) return -1;
            if (!a.isAssistant && b.isAssistant) return 1;
            return a.name.localeCompare(b.name);
        });
    const isAssistantThread = selectedDM === AI_ASSISTANT_ID;
    const activeDMUser = selectedDM ? otherUsers.find(u => u.id === selectedDM) : null;

    return (
        <div className="h-screen bg-gray-50 flex overflow-hidden">
            {/* Fullscreen File Viewer */}
            {fullscreenFile && (
                <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4">
                    <div className="relative max-w-6xl w-full h-full flex flex-col">
                        {/* Header */}
                        <div className="flex items-center justify-between p-4 bg-black bg-opacity-50">
                            <div className="text-white">
                                <h3 className="font-semibold">{fullscreenFile.name}</h3>
                                <p className="text-sm text-gray-300">{formatFileSize(fullscreenFile.size)}</p>
                            </div>
                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={() => downloadFile(fullscreenFile)}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2"
                                >
                                    <Download className="w-4 h-4" />
                                    <span>Download</span>
                                </button>
                                <button
                                    onClick={() => copyFileUrl(fullscreenFile)}
                                    className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 flex items-center space-x-2"
                                >
                                    <Copy className="w-4 h-4" />
                                    <span>Copy URL</span>
                                </button>
                                <button
                                    onClick={() => setFullscreenFile(null)}
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 flex items-center justify-center overflow-auto">
                            {fullscreenFile.mimeType.startsWith('image/') ? (
                                <img
                                    src={fullscreenFile.url}
                                    alt={fullscreenFile.name}
                                    className="max-w-full max-h-full object-contain"
                                />
                            ) : fullscreenFile.mimeType.startsWith('video/') ? (
                                <video
                                    src={fullscreenFile.url}
                                    controls
                                    className="max-w-full max-h-full"
                                />
                            ) : (
                                <div className="text-white text-center">
                                    <FileText className="w-24 h-24 mx-auto mb-4 opacity-50" />
                                    <p className="text-lg mb-4">{fullscreenFile.name}</p>
                                    <button
                                        onClick={() => downloadFile(fullscreenFile)}
                                        className="px-6 py-3 bg-blue-600 rounded-lg hover:bg-blue-700"
                                    >
                                        Download to view
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Sidebar */}
            <div className="w-64 bg-white border-r border-gray-200 flex flex-col shadow-sm">
                {/* Header */}
                <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-2">
                        <MessageSquare className="w-8 h-8 text-blue-600" />
                        <span className="text-xl font-bold text-gray-900">Echo</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Team Communication</p>
                </div>

                {/* Channels */}
                <div className="flex-1 overflow-y-auto">
                    <div className="p-4">
                        <h3 className="text-gray-600 text-xs font-semibold uppercase mb-2">Channels</h3>
                        <div className="space-y-1">
                            <button
                                onClick={() => selectChannel('general')}
                                className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${selectedChannel === 'general' && !selectedDM
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-700 hover:bg-gray-100'
                                    }`}
                            >
                                <Hash className="w-4 h-4" />
                                <span>general</span>
                            </button>
                            <button
                                onClick={() => selectChannel('random')}
                                className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${selectedChannel === 'random' && !selectedDM
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-700 hover:bg-gray-100'
                                    }`}
                            >
                                <Hash className="w-4 h-4" />
                                <span>random</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4">
                        <h3 className="text-gray-600 text-xs font-semibold uppercase mb-2">Direct Messages</h3>
                        <div className="space-y-1">
                            {otherUsers.map(user => (
                                <button
                                    key={user.id}
                                    onClick={() => selectDM(user.id)}
                                    className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${selectedDM === user.id
                                        ? 'bg-blue-600 text-white'
                                        : 'text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    <div className="relative">
                                        <div className={`w-8 h-8 bg-gradient-to-br ${user.color} rounded-full flex items-center justify-center text-white font-semibold text-sm`}>
                                            {user.name.charAt(0)}
                                        </div>
                                        {/* Online status indicator */}
                                        <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 ${selectedDM === user.id ? 'border-blue-600' : 'border-white'} ${user.status === 'online' ? 'bg-green-500' : user.status === 'away' ? 'bg-yellow-500' : 'bg-gray-400'
                                            }`} />
                                    </div>
                                    <span className="flex-1 text-left truncate">
                                        {user.name}
                                        {user.isAssistant && (
                                            <span className="ml-2 text-[10px] uppercase tracking-wide text-indigo-200 bg-indigo-700 px-1.5 py-0.5 rounded-full">
                                                AI
                                            </span>
                                        )}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Current User Profile */}
                <div className="p-4 border-t border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className={`w-10 h-10 bg-gradient-to-br ${currentUser.color} rounded-full flex items-center justify-center text-white font-semibold`}>
                                {currentUser.name.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-gray-900 font-medium truncate">{currentUser.name}</div>
                                <div className="text-gray-500 text-xs truncate">{currentUser.email}</div>
                            </div>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="text-gray-500 hover:text-gray-700"
                            title="Logout"
                        >
                            <LogOut className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col">
                {/* Chat Header */}
                <div className="bg-white border-b border-gray-200">
                    <div className="flex items-center justify-between p-4 gap-3 flex-wrap">
                        <div className="flex items-center flex-1 min-w-0">
                            {selectedDM ? (
                                <>
                                    <div className={`w-10 h-10 bg-gradient-to-br ${activeDMUser?.color || 'from-gray-500 to-gray-600'} rounded-full flex items-center justify-center text-white font-semibold`}>
                                        {activeDMUser?.name.charAt(0)}
                                    </div>
                                    <div className="ml-3 flex-1 min-w-0">
                                        <div className="flex items-center space-x-2">
                                            <h2 className="text-gray-900 font-semibold truncate">{activeDMUser?.name}</h2>
                                            <div
                                                className={`w-2.5 h-2.5 rounded-full ${activeDMUser?.status === 'online' ? 'bg-green-500' : 'bg-gray-400'}`}
                                                title={activeDMUser?.status === 'online' ? 'Online' : 'Offline'}
                                            />
                                        </div>
                                        <p className="text-gray-500 text-sm">
                                            {isAssistantThread ? 'AI Assistant' : 'Direct Message'}
                                        </p>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <Hash className="w-6 h-6 text-gray-500 flex-shrink-0" />
                                    <div className="ml-3 flex-1">
                                        <h2 className="text-gray-900 font-semibold">{selectedChannel}</h2>
                                        <p className="text-gray-500 text-sm">
                                            {selectedChannel === 'general' ? 'Team-wide discussions' : 'Random conversations'}
                                        </p>
                                    </div>
                                </>
                            )}
                        </div>

                        {isAssistantThread && (
                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={requestDailySummary}
                                    disabled={assistantLoading}
                                    className="px-3 py-2 text-sm font-medium rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                                >
                                    {assistantLoading ? 'Working...' : 'Summarize #general'}
                                </button>
                            </div>
                        )}

                        {/* Notification Bell */}
                        <div className="relative">
                            <button
                                onClick={() => {
                                    setNotificationsOpen(!notificationsOpen);
                                    // Request permission on click if not granted
                                    if (Notification.permission === 'default') {
                                        Notification.requestPermission().then(permission => {
                                            console.log('Notification permission:', permission);
                                        });
                                    }
                                }}
                                className="relative p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                                title={Notification.permission === 'default' ? 'Enable Notifications' : 'Notifications'}
                            >
                                <Bell className={`w-5 h-5 ${Notification.permission === 'default' ? 'text-blue-500 animate-pulse' : ''}`} />
                                {unreadCount > 0 && (
                                    <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </button>

                            {/* Notifications Dropdown */}
                            {notificationsOpen && (
                                <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
                                    <div className="p-3 border-b border-gray-200 flex items-center justify-between">
                                        <h3 className="font-semibold text-gray-900">Notifications</h3>
                                        <div className="flex items-center space-x-2">
                                            <button
                                                onClick={() => {
                                                    alert(`Current permission status: ${Notification.permission}`);
                                                    if (Notification.permission === 'granted') {
                                                        try {
                                                            new Notification('Test Notification', {
                                                                body: 'If you see this, notifications are working!',
                                                            });
                                                        } catch (e) {
                                                            alert(`Error creating notification: ${e}`);
                                                        }
                                                    } else {
                                                        Notification.requestPermission().then(permission => {
                                                            alert(`Permission request result: ${permission}`);
                                                            if (permission === 'granted') {
                                                                new Notification('Test Notification', {
                                                                    body: 'If you see this, notifications are working!',
                                                                });
                                                            }
                                                        });
                                                    }
                                                }}
                                                className="text-xs text-gray-500 hover:text-gray-700 underline"
                                            >
                                                Test
                                            </button>
                                            {unreadCount > 0 && (
                                                <button
                                                    onClick={() => markNotificationRead()}
                                                    className="text-xs text-blue-600 hover:text-blue-700"
                                                >
                                                    Mark all read
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="divide-y divide-gray-100">
                                        {notifications.length === 0 ? (
                                            <div className="p-4 text-center text-gray-500 text-sm">
                                                No new notifications
                                            </div>
                                        ) : (
                                            notifications.map((notif) => (
                                                <div
                                                    key={notif.id}
                                                    onClick={() => markNotificationRead(notif.id)}
                                                    className="p-3 hover:bg-gray-50 cursor-pointer"
                                                >
                                                    <div className="flex items-start space-x-3">
                                                        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                                            {notif.from_user_name?.charAt(0) || 'S'}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm text-gray-900">
                                                                <span className="font-semibold">{notif.from_user_name || 'System'}</span>
                                                                {notif.type === 'dm' && ' sent you a message'}
                                                                {notif.type === 'mention' && ' mentioned you'}
                                                                {notif.type === 'new_message' && ' sent a message'}
                                                            </p>
                                                            {notif.message_content && (
                                                                <p className="text-xs text-gray-600 truncate mt-1">
                                                                    {notif.message_content}
                                                                </p>
                                                            )}
                                                            <p className="text-xs text-gray-400 mt-1">
                                                                {new Date(notif.created_at).toLocaleTimeString()}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Messages */}
                <div
                    ref={messagesContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50 relative"
                >
                    {messages.length === 0 ? (
                        <div className="text-center text-gray-500 mt-20">
                            <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                            <p className="text-lg">No messages yet</p>
                            <p className="text-sm">Be the first to send a message!</p>
                        </div>
                    ) : (
                        messages.map((message) => (
                            <div key={message.id} className="flex items-start space-x-3 group relative">
                                <div className={`w-10 h-10 bg-gradient-to-br ${message.user.color} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0`}>
                                    {message.user.name.charAt(0)}
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-baseline space-x-2">
                                        <span className="text-gray-900 font-semibold">{message.user.name}</span>
                                        <span className="text-gray-500 text-xs">
                                            {message.timestamp.toLocaleTimeString()}
                                        </span>
                                        {isAssistantThread && message.metadata?.type && message.user.id === AI_ASSISTANT_ID && (
                                            <span className="text-[10px] uppercase tracking-wide text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                                                {message.metadata.type === 'daily-summary' ? 'Daily Summary' : 'Answer'}
                                            </span>
                                        )}
                                        {message.edited_at && !message.deleted_at && (
                                            <span className="text-gray-400 text-xs italic">(edited)</span>
                                        )}
                                    </div>

                                    {/* Message content or edit input */}
                                    {editingMessageId === message.id ? (
                                        <div className="mt-1 space-y-2">
                                            <input
                                                type="text"
                                                value={editingContent}
                                                onChange={(e) => setEditingContent(e.target.value)}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                autoFocus
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') saveEditedMessage(message.id);
                                                    if (e.key === 'Escape') cancelEditing();
                                                }}
                                            />
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={() => saveEditedMessage(message.id)}
                                                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 flex items-center space-x-1"
                                                >
                                                    <Check className="w-4 h-4" />
                                                    <span>Save</span>
                                                </button>
                                                <button
                                                    onClick={cancelEditing}
                                                    className="px-3 py-1 bg-gray-200 text-gray-700 text-sm rounded hover:bg-gray-300"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className={`mt-1 prose prose-sm max-w-none ${message.deleted_at ? 'text-gray-400 italic' : 'text-gray-700'}`}>
                                            {message.deleted_at ? (
                                                <p>{message.content}</p>
                                            ) : (
                                                <ReactMarkdown
                                                    remarkPlugins={[remarkGfm]}
                                                    components={{
                                                        code({ node, inline, className, children, ...props }: any) {
                                                            const match = /language-(\w+)/.exec(className || '');
                                                            return !inline && match ? (
                                                                <SyntaxHighlighter
                                                                    style={vscDarkPlus}
                                                                    language={match[1]}
                                                                    PreTag="div"
                                                                    {...props}
                                                                >
                                                                    {String(children).replace(/\n$/, '')}
                                                                </SyntaxHighlighter>
                                                            ) : (
                                                                <code className={className} {...props}>
                                                                    {children}
                                                                </code>
                                                            );
                                                        },
                                                        // Custom renderer for text nodes to highlight mentions
                                                        p: ({ children }) => {
                                                            return (
                                                                <p className="mb-0">
                                                                    {React.Children.map(children, child => {
                                                                        if (typeof child === 'string') {
                                                                            // Split by @mentions (e.g., @Name)
                                                                            // Regex looks for @ followed by words, allowing spaces for names like "Forrest Reyes"
                                                                            // We stop at non-word chars or end of string
                                                                            const parts = child.split(/(@[a-zA-Z0-9_ ]+)/g);
                                                                            return parts.map((part, index) => {
                                                                                if (part.startsWith('@')) {
                                                                                    // Check if this potential mention matches a known user
                                                                                    const name = part.substring(1).trim();
                                                                                    const user = allUsers.find(u => u.name === name);
                                                                                    if (user) {
                                                                                        return (
                                                                                            <span key={index} className="bg-blue-100 text-blue-800 px-1 rounded font-medium">
                                                                                                {part}
                                                                                            </span>
                                                                                        );
                                                                                    }
                                                                                }
                                                                                return part;
                                                                            });
                                                                        }
                                                                        return child;
                                                                    })}
                                                                </p>
                                                            );
                                                        }
                                                    }}
                                                >
                                                    {message.content}
                                                </ReactMarkdown>
                                            )}
                                        </div>
                                    )}

                                    {/* Message actions menu - only show for own messages */}
                                    {currentUser && message.user.id === currentUser.id && !message.deleted_at && !editingMessageId && (
                                        <div className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <div className="relative">
                                                <button
                                                    onClick={() => setMessageMenuOpen(messageMenuOpen === message.id ? null : message.id)}
                                                    className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                                                >
                                                    <MoreVertical className="w-4 h-4" />
                                                </button>
                                                {messageMenuOpen === message.id && (
                                                    <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                                                        <button
                                                            onClick={() => startEditingMessage(message)}
                                                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2 rounded-t-lg"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                            <span>Edit</span>
                                                        </button>
                                                        <button
                                                            onClick={() => deleteMessage(message.id)}
                                                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2 rounded-b-lg"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Reactions Display */}
                                    {message.reactions && message.reactions.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {message.reactions.map((reaction) => (
                                                <button
                                                    key={reaction.emoji}
                                                    onClick={() => {
                                                        if (currentUser && reaction.userIds.includes(currentUser.id)) {
                                                            removeReaction(message.id, reaction.emoji);
                                                        } else {
                                                            addReaction(message.id, reaction.emoji);
                                                        }
                                                    }}
                                                    className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-sm border transition-colors ${currentUser && reaction.userIds.includes(currentUser.id)
                                                        ? 'bg-blue-100 border-blue-300 hover:bg-blue-200'
                                                        : 'bg-gray-100 border-gray-200 hover:bg-gray-200'
                                                        }`}
                                                    title={reaction.users.join(', ')}
                                                >
                                                    <span>{reaction.emoji}</span>
                                                    <span className="text-xs font-medium">{reaction.count}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Add Reaction Button */}
                                    {!message.deleted_at && (
                                        <div className="relative mt-2">
                                            <button
                                                onClick={() => {
                                                    setEmojiPickerOpen(emojiPickerOpen === message.id ? null : message.id);
                                                    if (emojiPickerOpen !== message.id) {
                                                        fetchReactions(message.id);
                                                    }
                                                }}
                                                className="inline-flex items-center space-x-1 px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
                                            >
                                                <Smile className="w-4 h-4" />
                                                <span className="text-xs">Add reaction</span>
                                            </button>

                                            {/* Emoji Picker */}
                                            {emojiPickerOpen === message.id && (
                                                <div className="absolute left-0 mt-2 z-50">
                                                    <EmojiPicker
                                                        onEmojiClick={(emoji: any) => addReaction(message.id, emoji.emoji)}
                                                        width={300}
                                                        height={400}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* File Attachments */}
                                    {message.files && message.files.length > 0 && (
                                        <div className="mt-2 space-y-2">
                                            {message.files.map((file) => (
                                                <div key={file.id} className="bg-white border border-gray-200 rounded-lg p-3 max-w-md">
                                                    {file.mimeType.startsWith('image/') ? (
                                                        <div className="relative group">
                                                            <img
                                                                src={file.url}
                                                                alt={file.name}
                                                                className="rounded-lg max-h-64 cursor-pointer"
                                                                onClick={() => setFullscreenFile(file)}
                                                            />
                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all rounded-lg flex items-center justify-center">
                                                                <Maximize2 className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                                            </div>
                                                        </div>
                                                    ) : file.mimeType.startsWith('video/') ? (
                                                        <div className="relative group cursor-pointer" onClick={() => setFullscreenFile(file)}>
                                                            <video src={file.url} className="rounded-lg max-h-64" />
                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all rounded-lg flex items-center justify-center">
                                                                <Maximize2 className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center space-x-2">
                                                                <FileText className="w-5 h-5 text-gray-600" />
                                                                <div>
                                                                    <p className="text-sm font-medium text-gray-900">{file.name}</p>
                                                                    <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center space-x-1">
                                                                <button
                                                                    onClick={() => downloadFile(file)}
                                                                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                                                                    title="Download"
                                                                >
                                                                    <Download className="w-4 h-4" />
                                                                </button>
                                                                <button
                                                                    onClick={() => copyFileUrl(file)}
                                                                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                                                                    title="Copy URL"
                                                                >
                                                                    <Copy className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                                                        <span className="text-xs text-gray-500">{file.name}</span>
                                                        <div className="flex items-center space-x-1">
                                                            <button
                                                                onClick={() => downloadFile(file)}
                                                                className="text-xs text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                                                            >
                                                                <Download className="w-3 h-3" />
                                                                <span>Download</span>
                                                            </button>
                                                            <span className="text-gray-300">|</span>
                                                            <button
                                                                onClick={() => copyFileUrl(file)}
                                                                className="text-xs text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                                                            >
                                                                <Copy className="w-3 h-3" />
                                                                <span>Copy</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Typing Indicators */}
                {typingUsers.size > 0 && (
                    <div className="px-6 py-2 bg-gray-50 border-t border-gray-200">
                        <div className="flex items-center space-x-2 text-sm text-gray-600">
                            <div className="flex space-x-1">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                            </div>
                            <span>
                                {Array.from(typingUsers).slice(0, 3).join(', ')}
                                {typingUsers.size === 1 ? ' is' : ' are'} typing...
                            </span>
                        </div>
                    </div>
                )}

                {/* Auto-scroll anchor */}
                <div ref={messagesEndRef} />

                {/* Message Input */}
                <div className="p-4 bg-white border-t border-gray-200">
                    {!isAssistantThread && selectedFiles.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-2">
                            {selectedFiles.map((file, idx) => (
                                <div key={idx} className="flex items-center space-x-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm">
                                    {file.type.startsWith('image/') && <ImageIcon className="w-4 h-4" />}
                                    {file.type.startsWith('video/') && <Video className="w-4 h-4" />}
                                    {!file.type.startsWith('image/') && !file.type.startsWith('video/') && <FileText className="w-4 h-4" />}
                                    <span>{file.name}</span>
                                    <button onClick={() => removeFile(idx)} className="hover:text-blue-900">
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    {/* Formatting Toolbar */}
                    {!isAssistantThread && mentionQuery !== null && filteredUsers.length > 0 && (
                        <div className="absolute bottom-full left-0 mb-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto z-50">
                            {filteredUsers.map(user => (
                                <button
                                    key={user.id}
                                    onClick={() => insertMention(user)}
                                    className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-2"
                                >
                                    <div className={`w-6 h-6 rounded-full bg-gradient-to-r ${USER_COLORS[user.name] || 'from-gray-400 to-gray-500'} flex items-center justify-center text-white text-xs font-medium`}>
                                        {user.name.charAt(0)}
                                    </div>
                                    <span className="text-sm text-gray-900">{user.name}</span>
                                    <span className={`w-2 h-2 rounded-full ${user.status === 'online' ? 'bg-green-500' :
                                        user.status === 'away' ? 'bg-yellow-500' : 'bg-gray-400'
                                        }`}></span>
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="flex items-center space-x-1 mb-2 px-2">
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault(); // Prevent losing focus
                                const input = messageInputRef.current;
                                console.log('Bold clicked', { input, start: input?.selectionStart, end: input?.selectionEnd });
                                if (input) {
                                    const start = input.selectionStart || 0;
                                    const end = input.selectionEnd || 0;
                                    const text = input.value;
                                    const newText = text.substring(0, start) + '**' + text.substring(start, end) + '**' + text.substring(end);
                                    setNewMessage(newText);
                                    // Use setTimeout to ensure state update has processed before setting selection
                                    setTimeout(() => {
                                        input.focus();
                                        // If text was selected, keep selection around it. If not, place cursor inside.
                                        if (start === end) {
                                            input.setSelectionRange(start + 2, start + 2);
                                        } else {
                                            input.setSelectionRange(start, end + 4);
                                        }
                                    }, 0);
                                }
                            }}
                            className="p-1 text-gray-500 hover:bg-gray-100 rounded"
                            title="Bold"
                        >
                            <Bold className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                const input = messageInputRef.current;
                                if (input) {
                                    const start = input.selectionStart || 0;
                                    const end = input.selectionEnd || 0;
                                    const text = input.value;
                                    const newText = text.substring(0, start) + '*' + text.substring(start, end) + '*' + text.substring(end);
                                    setNewMessage(newText);
                                    setTimeout(() => {
                                        input.focus();
                                        if (start === end) {
                                            input.setSelectionRange(start + 1, start + 1);
                                        } else {
                                            input.setSelectionRange(start, end + 2);
                                        }
                                    }, 0);
                                }
                            }}
                            className="p-1 text-gray-500 hover:bg-gray-100 rounded"
                            title="Italic"
                        >
                            <Italic className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                const input = messageInputRef.current;
                                if (input) {
                                    const start = input.selectionStart || 0;
                                    const end = input.selectionEnd || 0;
                                    const text = input.value;
                                    const newText = text.substring(0, start) + '`' + text.substring(start, end) + '`' + text.substring(end);
                                    setNewMessage(newText);
                                    setTimeout(() => {
                                        input.focus();
                                        if (start === end) {
                                            input.setSelectionRange(start + 1, start + 1);
                                        } else {
                                            input.setSelectionRange(start, end + 2);
                                        }
                                    }, 0);
                                }
                            }}
                            className="p-1 text-gray-500 hover:bg-gray-100 rounded"
                            title="Code"
                        >
                            <Code className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                const input = messageInputRef.current;
                                if (input) {
                                    const start = input.selectionStart || 0;
                                    const end = input.selectionEnd || 0;
                                    const text = input.value;
                                    const newText = text.substring(0, start) + '\n- ' + text.substring(start, end) + text.substring(end);
                                    setNewMessage(newText);
                                    setTimeout(() => {
                                        input.focus();
                                        input.setSelectionRange(start + 3, end + 3);
                                    }, 0);
                                }
                            }}
                            className="p-1 text-gray-500 hover:bg-gray-100 rounded"
                            title="List"
                        >
                            <List className="w-4 h-4" />
                        </button>
                    </div>

                    <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
                        <label
                            className={`p-2 text-gray-500 rounded-lg cursor-pointer ${isAssistantThread ? 'opacity-40 cursor-not-allowed' : 'hover:text-gray-700 hover:bg-gray-100'
                                }`}
                            title={isAssistantThread ? 'Uploads are disabled in the assistant thread' : 'Attach files'}
                        >
                            <Paperclip className="w-5 h-5" />
                            <input
                                type="file"
                                multiple
                                className="hidden"
                                disabled={isAssistantThread}
                                onChange={handleFileSelect}
                            />
                        </label>
                        <textarea
                            ref={messageInputRef}
                            value={newMessage}
                            onChange={(e) => {
                                const text = e.target.value;
                                const selectionStart = e.target.selectionStart;
                                setNewMessage(text);

                                // Check for mention trigger
                                if (isAssistantThread) {
                                    setMentionQuery(null);
                                } else {
                                    const lastAtPos = text.lastIndexOf('@', selectionStart);
                                    if (lastAtPos !== -1) {
                                        const query = text.substring(lastAtPos + 1, selectionStart);
                                        // Only trigger if @ is at start or preceded by space, and query has no spaces
                                        if ((lastAtPos === 0 || text[lastAtPos - 1] === ' ' || text[lastAtPos - 1] === '\n') && !query.includes(' ')) {
                                            setMentionQuery(query);
                                            setMentionIndex(lastAtPos);
                                            setFilteredUsers(allUsers.filter(u =>
                                                u.name.toLowerCase().includes(query.toLowerCase()) &&
                                                u.id !== currentUser?.id
                                            ));
                                        } else {
                                            setMentionQuery(null);
                                        }
                                    } else {
                                        setMentionQuery(null);
                                    }
                                }

                                const words = text.trim().split(/\s+/).filter(w => w.length > 0);
                                setWordCount(words.length);

                                // Handle typing indicators
                                if (text.trim()) {
                                    // Start typing
                                    if (realtimeChannel) {
                                        realtimeChannel.send({
                                            type: 'broadcast',
                                            event: 'typing',
                                            payload: {
                                                userId: currentUser?.id,
                                                userEmail: currentUser?.email,
                                                isTyping: true
                                            }
                                        });
                                    }

                                    // Clear previous timeout
                                    if (typingTimeoutRef.current) {
                                        clearTimeout(typingTimeoutRef.current);
                                    }

                                    // Stop typing after 2 seconds of inactivity
                                    typingTimeoutRef.current = setTimeout(() => {
                                        if (realtimeChannel) {
                                            realtimeChannel.send({
                                                type: 'broadcast',
                                                event: 'typing',
                                                payload: {
                                                    userId: currentUser?.id,
                                                    userEmail: currentUser?.email,
                                                    isTyping: false
                                                }
                                            });
                                        }
                                    }, 2000);
                                } else {
                                    // Empty input, stop typing
                                    if (realtimeChannel) {
                                        realtimeChannel.send({
                                            type: 'broadcast',
                                            event: 'typing',
                                            payload: {
                                                userId: currentUser?.id,
                                                userEmail: currentUser?.email,
                                                isTyping: false
                                            }
                                        });
                                    }
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                    e.preventDefault();
                                    handleSendMessage(e);
                                }
                            }}
                            placeholder={
                                selectedDM
                                    ? isAssistantThread
                                        ? 'Ask Echo AI to summarize or clarify anything'
                                        : `Message ${activeDMUser?.name}`
                                    : '#' + selectedChannel
                            }
                            className="flex-1 px-4 py-3 bg-gray-100 text-gray-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-500 resize-none min-h-[48px] max-h-32"
                            rows={1}
                        />
                        {wordCount > 0 && (
                            <span className={`text-xs ${wordCount > MAX_WORDS ? 'text-red-600' : 'text-gray-500'}`}>
                                {wordCount}/{MAX_WORDS} words
                            </span>
                        )}
                        <button
                            type="submit"
                            disabled={(isAssistantThread ? newMessage.trim().length === 0 : (!newMessage.trim() && selectedFiles.length === 0)) || assistantLoading}
                            className="p-3 btn-primary rounded-lg hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            title={assistantLoading ? 'Assistant is working' : undefined}
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    </form>
                </div>
            </div>
        </div >
    );
}
