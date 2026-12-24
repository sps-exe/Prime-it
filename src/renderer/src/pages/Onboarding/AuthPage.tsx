
import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { auth } from '../../lib/auth';
import { hasAccounts } from '../../lib/env';
import { useUserStore } from '../../store/useUserStore';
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
                setInfo('Check your email and confirm your account, then sign in.');
                setIsLogin(true);
            }
        } catch (err) {
            console.error('Auth Error:', err);
            setError(err instanceof Error ? err.message : 'Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
                <div className="text-center mb-6">
                    <h1 className="text-4xl font-black bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent mb-2">
                        Prime-it
                        <span className="text-purple-500">.</span>
                    </h1>
                    <p className="text-gray-400">
                        {isLogin ? "Sign in to see your tasks." : "Make your account. It is free."}
                    </p>
                </div>

                <div className="bg-[#13141b] border border-white/10 rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2 text-red-400 text-sm">
                                <AlertCircle className="w-4 h-4" />
                                {error}
                            </div>
                        )}
                        {info && <div role="status" className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-sm">{info}</div>}

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Email</label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full bg-[#0a0a0f] border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 transition-all placeholder:text-gray-400"
                                    placeholder="you@example.com"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Password</label>
                            <div className="relative">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-[#0a0a0f] border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 transition-all placeholder:text-gray-400"
                                    placeholder="••••••••"
                                    minLength={6}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-purple-900/20 flex items-center justify-center gap-2 mt-4 disabled:opacity-50 disabled:cursor-not-allowed group"
                        >
                            {loading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    {isLogin ? 'Sign In' : 'Create Account'}
                                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <p className="text-sm text-gray-400">
                            {isLogin ? "Don't have an account?" : "Already have an account?"}
                            <button
                                onClick={() => setIsLogin(!isLogin)}
                                className="ml-2 text-white font-bold hover:text-purple-400 transition-colors"
                            >
                                {isLogin ? "Sign Up" : "Log In"}
                            </button>
                        </p>
                    </div>
                </div>
        </div>
    );
}
