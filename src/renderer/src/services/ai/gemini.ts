/**
 * Gemini AI Service
 * Uses Google's newest Flash model through the "latest" alias, so it does not expire.
 * Each user provides their own API key from aistudio.google.com
 */

const GEMINI_MODEL = 'gemini-flash-latest';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export type ChatMessage = {
    role: 'system' | 'user' | 'assistant';
    content: string;
};

function getApiKey(): string | null {
    return localStorage.getItem('gemini_api_key');
}

export function hasApiKey(): boolean {
    return Boolean(getApiKey());
}

export function saveApiKey(key: string): void {
    localStorage.setItem('gemini_api_key', key.trim());
}

export function clearApiKey(): void {
    localStorage.removeItem('gemini_api_key');
}

export async function chatWithAI(messages: ChatMessage[]): Promise<string> {
    const apiKey = getApiKey();

    if (!apiKey) {
        throw new Error('MISSING_API_KEY');
    }

    // Separate system instruction from conversation messages
    const systemMessages = messages.filter(m => m.role === 'system');
    const chatMessages = messages.filter(m => m.role !== 'system');

    // Build Gemini request body
    const body: Record<string, unknown> = {
        contents: chatMessages.map(msg => ({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.content }]
        })),
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4000,
        }
    };

    // Add system instruction if present
    if (systemMessages.length > 0) {
        body.systemInstruction = {
            parts: [{ text: systemMessages.map(m => m.content).join('\n') }]
        };
    }

    const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const error = Object.assign(new Error(errorData?.error?.message || `API error ${response.status}`), { status: response.status });
            throw error;
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');

        if (!text) {
            throw new Error('No response generated');
        }

        return text;
    } catch (error) {
        console.error('Gemini API Error:', error);
        throw error;
    }
}
