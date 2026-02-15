// Quick test script for /api/chat endpoint
async function test() {
    console.log("Testing /api/chat endpoint...\n");

    const tests = [
        { label: "Conversation: hi", message: "hi" },
        { label: "Execution: /build", message: "/build:scaffold" },
    ];

    for (const t of tests) {
        console.log(`--- ${t.label} ---`);
        try {
            const res = await fetch("http://localhost:3000/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: t.message }),
            });
            const data = await res.json();
            console.log("Status:", res.status);
            console.log("Provider:", data.provider || "N/A");
            console.log("Mode:", data.mode || "N/A");
            console.log("Content:", (data.content || data.error || "").substring(0, 200));
            console.log("Tokens:", data.tokens?.total || 0);
            console.log("Latency:", data.latencyMs || 0, "ms");
        } catch (err) {
            console.error("Error:", err.message);
        }
        console.log();
    }
}

test();
