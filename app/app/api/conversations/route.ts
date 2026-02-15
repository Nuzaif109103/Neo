import { NextResponse } from 'next/server';
import { historyService } from '@/backend/services/historyService';

export async function GET() {
    try {
        const conversations = historyService.getAllConversations();
        return NextResponse.json(conversations);
    } catch (error) {
        console.error('Error fetching conversations:', error);
        return NextResponse.json({ error: 'Failed to fetch conversations' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { modelUsed = "groq" } = body;
        const conversation = historyService.createConversation(modelUsed);
        return NextResponse.json(conversation);
    } catch (error) {
        console.error('Error creating conversation:', error);
        return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
    }
}
