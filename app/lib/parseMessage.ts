/**
 * Parses a raw AI response string into segments of text and code blocks.
 * Detects markdown fenced code blocks (```lang ... ```) and splits them out.
 */
export interface TextSegment {
    type: "text";
    content: string;
}

export interface CodeSegment {
    type: "code";
    language: string;
    code: string;
}

export type MessageSegment = TextSegment | CodeSegment;

export function parseMessageContent(raw: string): MessageSegment[] {
    const segments: MessageSegment[] = [];
    // Match fenced code blocks: ```lang\n...code...\n```
    const regex = /```(\w*)\n([\s\S]*?)```/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(raw)) !== null) {
        // Text before this code block
        const textBefore = raw.slice(lastIndex, match.index).trim();
        if (textBefore) {
            segments.push({ type: "text", content: textBefore });
        }

        segments.push({
            type: "code",
            language: match[1] || "plaintext",
            code: match[2].trimEnd(),
        });

        lastIndex = match.index + match[0].length;
    }

    // Remaining text after last code block
    const remaining = raw.slice(lastIndex).trim();
    if (remaining) {
        segments.push({ type: "text", content: remaining });
    }

    return segments;
}
