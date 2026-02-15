import { NextResponse } from 'next/server';
import { historyService } from '@/backend/services/historyService';

export async function GET(
    request: Request,
    { params }: { params: { id: string } }
) {
    const { id } = params;
    try {
        const data = historyService.getConversation(id);
        if (!data) {
            return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
        }
        return NextResponse.json(data);
    } catch (error) {
        console.error(`Error fetching conversation ${id}:`, error);
        return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    const { id } = params;
    try {
        const deleted = historyService.deleteConversation(id);
        if (!deleted) {
            return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error(`Error deleting conversation ${id}:`, error);
        return NextResponse.json({ error: 'Failed to delete conversation' }, { status: 500 });
    }
}
