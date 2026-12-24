import type { ChatMessage } from './gemini';

// The chat stays while you look at other pages, for the account that wrote it only.
let saved: { owner: string; messages: ChatMessage[] } = { owner: '', messages: [] };
export const loadChat = (owner: string) => (saved.owner === owner ? saved.messages : []);
export const saveChat = (owner: string, messages: ChatMessage[]) => { saved = { owner, messages }; };
