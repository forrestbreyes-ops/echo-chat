import Link from 'next/link';
import { MessageSquare, User } from 'lucide-react';

const teamMembers = [
    { id: 'forrest', name: 'Forrest Reyes', email: 'forrest@echo.com' },
    { id: 'nate', name: 'Nate Scherer', email: 'nate@echo.com' },
    { id: 'christian', name: 'Christian Reyes', email: 'christian@echo.com' },
];

export default function Home() {
    return (
        <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
            <div className="max-w-2xl w-full">
                {/* Logo */}
                <div className="text-center mb-12">
                    <div className="flex items-center justify-center space-x-3 mb-4">
                        <MessageSquare className="w-16 h-16 text-blue-600" />
                        <span className="text-5xl font-bold text-gray-900">Echo</span>
                    </div>
                    <p className="text-xl text-gray-700">
                        Team Communication Dashboard
                    </p>
                    <p className="text-gray-600 mt-2">
                        Select your profile to continue
                    </p>
                </div>

                {/* User Selection Grid */}
                <div className="grid md:grid-cols-3 gap-6">
                    {teamMembers.map((member) => (
                        <Link
                            key={member.id}
                            href={`/login?user=${member.id}`}
                            className="glass p-8 rounded-2xl hover:shadow-xl transition-all transform hover:-translate-y-2 text-center group"
                        >
                            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                                <User className="w-10 h-10 text-white" />
                            </div>
                            <h2 className="text-xl font-bold text-gray-900 mb-1">
                                {member.name}
                            </h2>
                            <p className="text-sm text-gray-600">{member.email}</p>
                        </Link>
                    ))}
                </div>

                {/* Footer */}
                <p className="mt-12 text-center text-gray-600 text-sm">
                    &copy; 2025 Echo. Secure team communication.
                </p>
            </div>
        </div>
    );
}
