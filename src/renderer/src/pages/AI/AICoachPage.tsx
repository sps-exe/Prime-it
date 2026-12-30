
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Send, Sparkles, Bot, User, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { chatWithAI, hasApiKey, saveApiKey, ChatMessage } from '../../services/ai/gemini';
import { gatherUserContext } from '../../services/ai/context';
import { Navigate } from 'react-router-dom';
import { useTaskStore } from '../../store/useTaskStore';
import { loadChat, saveChat } from '../../services/ai/chat';
import { isDemo, openExternal } from '../../lib/env';

export default function AICoachPage() {
    const navigate = useNavigate();
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const owner = useTaskStore((state) => state.ownerId);
    const [messages, setMessages] = useState<ChatMessage[]>(() => loadChat(owner));
    const isPremium = useTaskStore((state) => state.isPremium());
    useEffect(() => { saveChat(owner, messages); }, [owner, messages]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        // With only the greeting there is nothing below it, and scrolling would cut its top off.
        if (messages.length > 1) scrollToBottom();
    }, [messages]);

    // Initial greeting
    useEffect(() => {
        if (messages.length === 0) {
            setMessages([
                {
                    role: 'assistant',
                    content: "Hi! I'm your AI productivity coach. I can help you plan your day, break down tasks, or just give you a motivation boost. What's on your mind?"
                }
            ]);
        }
    }, [messages.length]);

    const [showKeyInput, setShowKeyInput] = useState(false);
    const [apiKeyInput, setApiKeyInput] = useState('');

    const handleSaveKey = () => {
        const trimmed = apiKeyInput.trim();
        if (/^\S{20,}$/.test(trimmed)) {
            saveApiKey(trimmed);
            setShowKeyInput(false);
            setApiKeyInput('');
            setMessages(prev => [...prev, { role: 'assistant', content: "Key saved! I'm ready to help. What's the plan?" }]);
        } else {
            setMessages(prev => [...prev, { role: 'assistant', content: 'That does not look like a Gemini key. Copy the whole key, with no spaces.' }]);
        }
    };

    const handleSend = async (text: string = input) => {
        if (!text.trim() || isLoading) return;
        if (isDemo) {
            setMessages(prev => [...prev, { role: 'user', content: text }, { role: 'assistant', content: 'This is the demo, so nothing is sent to an AI. In the app, the coach reads your task list and answers here.' }]);
            setInput('');
            return;
        }
        if (!hasApiKey()) return setShowKeyInput(true);

        const userMessage: ChatMessage = { role: 'user', content: text };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            // Context injection
            const context = gatherUserContext();
            const systemMessage: ChatMessage = {
                role: 'system',
                content: `You are an expert productivity coach named 'Prime'.
                ${context}
                Keep responses under 3 sentences unless asked for a detailed plan. Use plain words. No markdown: no stars or headings.`
            };

            const history = messages.slice(1).map(m => ({ role: m.role, content: m.content }));
            const response = await chatWithAI([systemMessage, ...history, userMessage]);

            setMessages(prev => [...prev, { role: 'assistant', content: response }]);
        } catch (e) {
            const error = e as Error & { status?: number };
            console.error('Chat Error:', error);
            if (error.message === 'MISSING_API_KEY' || error.status === 401) {
                setMessages(prev => [...prev, { role: 'assistant', content: "I need a Gemini API key to function. It's free!" }]);
                setShowKeyInput(true);
            } else if (error.status === 429) {
                setMessages(prev => [...prev, { role: 'assistant', content: "Your API key's quota is exhausted. This usually means your Google Cloud project hit its daily limit. Try creating a new API key from a new project at aistudio.google.com/apikey, or wait until tomorrow for the limit to reset." }]);
                setShowKeyInput(true);
            } else if (error.status === 400) {
                setMessages(prev => [...prev, { role: 'assistant', content: "Invalid API key. Please check your key and try again." }]);
                setShowKeyInput(true);
            } else {
                setMessages(prev => [...prev, { role: 'assistant', content: 'I could not reach Google just now. Check your internet and your key, then try again.' }]);
            }
        } finally {
            setIsLoading(false);
        }
    };

    if (!isPremium) return <Navigate to="/dashboard" replace />;

    const QuickPrompts = [
        { label: "Plan my day", prompt: "Based on my pending tasks, suggest a schedule for today." },
        { label: "Break down current task", prompt: "Help me break down my top priority task into smaller steps." },
        { label: "Motivation boost", prompt: "I'm feeling stuck. Give me a quick motivation boost based on my streak." },
    ];

    return (
        <div className="panel relative h-full w-full flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b-2 border-line">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/dashboard')} className="btn">
                        <ArrowLeft className="w-4 h-4" /> Home
                    </button>
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-sun border-2 border-ink flex items-center justify-center">
                            <Bot className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-base font-bold">AI Coach</h1>
                            <div className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-leaf" />
                                <span className="text-sm text-leaf font-medium">
                                    {isDemo ? 'Demo' : hasApiKey() ? 'Ready' : 'Needs a key'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, idx) => (
                    <div
                        key={idx}
                        className={`pop-in flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        {msg.role === 'assistant' && (
                            <div className="w-8 h-8 rounded-full bg-sun flex items-center justify-center flex-shrink-0 border-2 border-ink">
                                <Bot className="w-4 h-4" />
                            </div>
                        )}
                        <div
                            className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${msg.role === 'user'
                                ? 'bg-ink text-white rounded-tr-none'
                                : 'bg-ground rounded-tl-none'
                                }`}
                        >
                            {msg.content}
                        </div>
                        {msg.role === 'user' && (
                            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center flex-shrink-0 border-2 border-ink">
                                <User className="w-4 h-4" />
                            </div>
                        )}
                    </div>
                ))}
                {isLoading && (
                    <div className="flex gap-3 justify-start">
                        <div className="w-8 h-8 rounded-full bg-sun flex items-center justify-center flex-shrink-0 border-2 border-ink">
                            <Bot className="w-4 h-4" />
                        </div>
                        <div className="bg-ground rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span className="text-sm text-mute animate-pulse">Thinking...</span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 border-t-2 border-line">
                {/* Quick Prompts */}
                {messages.length < 3 && (
                    <div className="flex flex-wrap gap-2 mb-4 pb-2">
                        {QuickPrompts.map((qp, i) => (
                            <button
                                key={i}
                                onClick={() => handleSend(qp.prompt)}
                                className="btn shrink-0 !min-h-10 text-sm"
                            >
                                <Sparkles className="w-3 h-3 text-tomato" />
                                {qp.label}
                            </button>
                        ))}
                    </div>
                )}

                <div className="relative flex items-center gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                        placeholder="Ask your coach anything..."
                        aria-label="Message your coach"
                        className="field w-full min-w-0"
                    />
                    <button onClick={() => handleSend()} disabled={!input.trim() || isLoading} className="btn btn-main shrink-0">
                        <Send className="w-4 h-4" /> Send
                    </button>
                </div>
                <div className="text-center mt-2">
                    <p className="text-sm text-mute">
                        Powered by Gemini. AI can make mistakes, so check its plans.
                    </p>
                </div>
            </div>

            {/* API Key Modal */}
            {showKeyInput && (
                <div className="absolute inset-0 bg-ink/60 flex items-center justify-center z-50 p-3 overflow-y-auto">
                    <div className="pop-in panel !border-ink p-6 w-full max-w-md shadow-2xl m-auto">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-sun border-2 border-ink flex items-center justify-center">
                                <Sparkles className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Connect AI Coach</h3>
                                <p className="text-sm text-leaf font-medium">Free from Google. If you are under 18, ask an adult.</p>
                            </div>
                        </div>

                        {/* Instructions */}
                        <div className="bg-ground rounded-xl p-4 mb-4 text-sm space-y-2">
                            <p className="font-bold">Get your free key:</p>
                            <ol className="list-decimal list-inside space-y-1">
                                <li>Go to <button onClick={() => openExternal('https://aistudio.google.com/apikey')} className="text-leaf underline break-all">aistudio.google.com/apikey</button></li>
                                <li>Sign in with your Google account</li>
                                <li>Click "Create API key"</li>
                                <li>Copy and paste it below</li>
                            </ol>
                        </div>

                        <input
                            type="password"
                            placeholder="Paste your key"
                            aria-label="Gemini key"
                            value={apiKeyInput}
                            onChange={(e) => setApiKeyInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveKey()}
                            className="field w-full mb-4"
                        />

                        <div className="flex gap-2">
                            <button
                                onClick={() => setShowKeyInput(false)}
                                className="btn flex-1"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveKey}
                                className="btn btn-main flex-1"
                            >
                                Connect Coach
                            </button>
                        </div>
                        <p className="text-sm text-mute text-center mt-4">
                            Your key stays on this computer and goes only to Google, with your task list.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
