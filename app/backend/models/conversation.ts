export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  modelUsed: "groq" | "gemini";
}

export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  provider?: "groq" | "gemini" | "system";
  createdAt: number;
}
