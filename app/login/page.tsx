'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, Mail, Lock, AlertCircle, CheckCircle } from 'lucide-react';

const teamMembers: { [key: string]: { name: string; email: string } } = {
    forrest: { name: 'Forrest Reyes', email: 'forrest@echo.com' },
    nate: { name: 'Nate Scherer', email: 'nate@echo.com' },
    christian: { name: 'Christian Reyes', email: 'christian@echo.com' },
};

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const userId = searchParams.get('user');

    const [formData, setFormData] = useState({
        email: '',
        password: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [selectedUser, setSelectedUser] = useState<{ name: string; email: string } | null>(null);

    useEffect(() => {
        if (searchParams.get('registered') === 'true') {
            setSuccessMessage('Account created successfully! Please sign in.');
        }

        if (userId && teamMembers[userId]) {
            setSelectedUser(teamMembers[userId]);
            setFormData(prev => ({ ...prev, email: teamMembers[userId].email }));
        }
    }, [searchParams, userId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccessMessage('');

        if (!formData.email || !formData.password) {
            setError('Email and password are required');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            const data = await response.json();

            if (!response.ok) {
                // If user doesn't exist, redirect to signup
                // REMOVED: This was causing confusion when password was wrong
                // if (response.status === 401 && userId) {
                //     router.push(`/signup?user=${userId}`);
                //     return;
                // }
                setError(data.error || 'Login failed');
                setLoading(false);
                return;
            }

            // Success! Redirect to dashboard
            window.location.href = '/dashboard';
        } catch (err) {
            setError('An error occurred. Please try again.');
            setLoading(false);
        }
    };

    const handleCreateAccount = () => {
        if (userId) {
            router.push(`/signup?user=${userId}`);
        }
    };

    return (
        <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Logo */}
                <div className="text-center mb-8">
                    <Link href="/" className="inline-flex items-center space-x-2 mb-4">
                        <MessageSquare className="w-10 h-10 text-blue-600" />
                        <span className="text-3xl font-bold text-gray-900">Echo</span>
                    </Link>
                    {selectedUser ? (
                        <>
                            <h1 className="text-3xl font-bold text-gray-900 mb-2">
                                Welcome, {selectedUser.name}
                            </h1>
                            <p className="text-gray-600">Sign in to your account</p>
                        </>
                    ) : (
                        <>
                            <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome Back</h1>
                            <p className="text-gray-600">Sign in to your account</p>
                        </>
                    )}
                </div>

                {/* Login Form */}
                <div className="glass p-8 rounded-2xl">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Success Message */}
                        {successMessage && (
                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start space-x-3">
                                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                                <p className="text-green-700 text-sm">{successMessage}</p>
                            </div>
                        )}

                        {/* Error Message */}
                        {error && (
                            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
                                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                <p className="text-red-700 text-sm">{error}</p>
                            </div>
                        )}

                        {/* Email */}
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    id="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="you@example.com"
                                    readOnly={!!selectedUser}
                                    required
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                                Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    id="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 btn-primary rounded-lg font-semibold shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Signing In...' : 'Sign In'}
                        </button>
                    </form>

                    {/* Create Account Link */}
                    {selectedUser && (
                        <div className="mt-6 text-center">
                            <p className="text-gray-600 mb-3">Don't have an account yet?</p>
                            <button
                                onClick={handleCreateAccount}
                                className="text-blue-600 hover:text-blue-700 font-semibold"
                            >
                                Create account for {selectedUser.name}
                            </button>
                        </div>
                    )}

                    {/* Back to selection */}
                    <p className="mt-4 text-center">
                        <Link href="/" className="text-gray-600 hover:text-gray-900 text-sm">
                            ← Back to user selection
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen gradient-bg flex items-center justify-center"><div className="text-gray-600">Loading...</div></div>}>
            <LoginForm />
        </Suspense>
    );
}
