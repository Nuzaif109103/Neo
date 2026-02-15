import fs from 'fs';
import path from 'path';
import { Conversation, Message } from '../models/conversation';

const DATA_DIR = path.join(process.cwd(), 'data', 'conversations');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const historyService = {
    createConversation: (modelUsed: "groq" | "gemini" = "groq"): Conversation => {
        const id = crypto.randomUUID();
        const now = Date.now();
        const conversation: Conversation = {
            id,
            title: "New Conversation",
            createdAt: now,
            updatedAt: now,
            modelUsed
        };

        const data = {
            conversation,
            messages: []
        };

        fs.writeFileSync(path.join(DATA_DIR, `${id}.json`), JSON.stringify(data, null, 2));
        return conversation;
    },

    getAllConversations: (): Conversation[] => {
        if (!fs.existsSync(DATA_DIR)) return [];

        const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
        const conversations: Conversation[] = [];

        for (const file of files) {
            try {
                const content = fs.readFileSync(path.join(DATA_DIR, file), 'utf-8');
                const data = JSON.parse(content);
                if (data.conversation) {
                    conversations.push(data.conversation);
                }
            } catch (err) {
                console.error(`Error reading conversation ${file}:`, err);
            }
        }

        return conversations.sort((a, b) => b.updatedAt - a.updatedAt);
    },

    getConversation: (id: string): { conversation: Conversation; messages: Message[] } | null => {
        const filePath = path.join(DATA_DIR, `${id}.json`);
        if (!fs.existsSync(filePath)) return null;

        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            return JSON.parse(content);
        } catch (err) {
            console.error(`Error reading conversation ${id}:`, err);
            return null;
        }
    },

    addMessage: (conversationId: string, role: "user" | "assistant", content: string, provider: "groq" | "gemini" | "system" = "system"): Message => {
        const filePath = path.join(DATA_DIR, `${conversationId}.json`);
        if (!fs.existsSync(filePath)) {
            throw new Error(`Conversation ${conversationId} not found`);
        }

        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(fileContent);

        const message: Message = {
            id: crypto.randomUUID(),
            conversationId,
            role,
            content,
            provider,
            createdAt: Date.now()
        };

        data.messages.push(message);
        data.conversation.updatedAt = Date.now();

        // Auto-generate title if it's the first user message and title is redundant
        if (role === 'user' && data.messages.length <= 2 && data.conversation.title === "New Conversation") {
            data.conversation.title = historyService.generateTitle(content);
        }

        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return message;
    },

    deleteConversation: (id: string): boolean => {
        const filePath = path.join(DATA_DIR, `${id}.json`);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            return true;
        }
        return false;
    },

    generateTitle: (content: string): string => {
        // Simple heuristic: take first 5-6 words
        const words = content.split(' ');
        if (words.length <= 6) return content;
        return words.slice(0, 6).join(' ') + '...';
    }
};
