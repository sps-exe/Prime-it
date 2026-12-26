import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { auth } from '../../lib/auth';
import { useUserStore } from '../../store/useUserStore';
import { Loader2, User, ArrowRight, AlertCircle } from 'lucide-react';

export default function SetupProfilePage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [username, setUsername] = useState('');

    const { user, setUser, completeOnboarding } = useUserStore();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Validation
        const trimmed = username.trim();
        if (trimmed.length < 2) {
            setError('Username must be at least 2 characters');
            return;
        }
        if (trimmed.length > 20) {
            setError('Username must be 20 characters or less');
            return;
        }

        setLoading(true);

        try {
            const { data, error } = await auth.updateUserMetadata({
                first_name: trimmed
            });

            if (error) throw error;

            // Update local user state with new metadata
            if (data.user) {
                setUser(data.user);
            }

            completeOnboarding();
            navigate('/dashboard');
        } catch (err) {
            console.error('Profile Setup Error:', err);
            setError(err instanceof Error ? err.message : 'Could not save your name');
        } finally {
            setLoading(false);
        }
    };

    // If no user, redirect to auth
    if (!user) {
        return <Navigate to="/auth" replace />;
    }

    return (
        <div>
                <div className="text-center mb-6">
                    <h1 className="text-4xl font-bold mb-2">
                        What should we call you?
                    </h1>
                    <p className="text-mute">
                        Type your name, then press the button.
                    </p>
                </div>

                <div className="panel !border-ink p-6 sm:p-8">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-100 rounded-xl flex items-center gap-2 text-red-900 text-sm">
                                <AlertCircle className="w-4 h-4" />
                                {error}
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-mute ml-1">
                                Your Name
                            </label>
                            <div className="relative">
                                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-mute" />
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="field w-full py-3.5 !pl-12 !pr-4 text-lg"
                                    placeholder="Enter your name"
                                    autoFocus
                                    maxLength={20}
                                />
                            </div>
                            <p className="text-sm text-mute ml-1">
                                {username.length}/20 characters
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || username.trim().length < 2}
                            className="btn btn-main w-full !min-h-13 mt-6 group"
                        >
                            {loading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    Let's Go!
                                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>
                </div>
        </div>
    );
}
