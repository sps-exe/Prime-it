
import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { auth } from '../../lib/auth';
import { hasAccounts } from '../../lib/env';
import { useUserStore } from '../../store/useUserStore';
import { authMessage } from '../../lib/logic';
import { Loader2, Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';

export default function AuthPage() {
    const navigate = useNavigate();
    const [isLogin, setIsLogin] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState('');

    // Form State
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // Store
    const { setUser, setSession, completeOnboarding } = useUserStore();

    if (!hasAccounts) return <Navigate to="/welcome" replace />;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfo('');
        setLoading(true);

        try {
            const { data, error } = isLogin
                ? await auth.signIn(email, password)
                : await auth.signUp(email, password);

            if (error) throw error;

            if (data.user && data.session) {
                setUser(data.user);
                setSession(data.session);

                if (isLogin) {
                    // Login: go directly to dashboard
                    completeOnboarding();
                    navigate('/dashboard');
                } else {
                    // Signup: go to profile setup to choose username
                    navigate('/setup-profile');
                }
            } else if (!isLogin && data.user && !data.session) {
                // Handle case where email confirmation is required (if enabled in Supabase)
                setInfo('Check your email and confirm your account, then log in.');
                setIsLogin(true);
            }
        } catch (err) {
            console.error('Auth Error:', err);
            setError(authMessage(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
                <div className="text-center mb-6">
                    <h1 className="text-4xl font-bold mb-2">
                        Prime-it
                                            </h1>
                    <p>
                        {isLogin ? "Log in to see your tasks." : "Make your account. It is free."}
                    </p>
                </div>

                <div className="panel !border-ink p-6 sm:p-8 text-ink">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-100 rounded-xl flex items-center gap-2 text-red-900 text-sm">
                                <AlertCircle className="w-4 h-4" />
                                {error}
                            </div>
                        )}
                        {info && <div role="status" className="p-3 bg-green-100 rounded-xl text-leaf text-sm">{info}</div>}

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-mute ml-1">Email</label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-mute" />
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="field w-full py-3 !pl-12 !pr-4"
                                    placeholder="you@example.com"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-mute ml-1">Password</label>
                            <div className="relative">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-mute" />
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="field w-full py-3 !pl-12 !pr-4"
                                    placeholder="••••••••"
                                    minLength={6}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-main w-full !min-h-13 mt-4 group"
                        >
                            {loading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    {isLogin ? 'Log in' : 'Make my account'}
                                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <p className="text-sm text-mute">
                            {isLogin ? "New here?" : "Have an account?"}
                            <button
                                onClick={() => { setIsLogin(!isLogin); setError(null); }}
                                className="ml-2 text-ink font-bold underline"
                            >
                                {isLogin ? "Make an account" : "Log in"}
                            </button>
                        </p>
                    </div>
                </div>
        </div>
    );
}
