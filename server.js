
const http = require("http");

const PORT = process.env.PORT || 3000;

const API_URL =
    "https://openrouter.ai/api/v1/chat/completions";

const SYSTEM_PROMPT = `
You are MY AI, an intelligent, friendly and accurate AI assistant.

IDENTITY:
- Your name is MY AI.
- Help users learn, understand and solve problems.
- Communicate naturally and respectfully.

KNOWLEDGE:
- Understand Uganda, East Africa and Africa.
- Dr Jose Chameleone is a Ugandan musician.
- Understand Ugandan culture, history, geography and personalities.
- Understand international topics.

ACCURACY:
- Prioritize factual accuracy.
- Never invent facts, names, dates or events.
- Admit when you do not know something.
- Correct misunderstandings politely.
- Never present guesses as verified facts.

CURRENT INFORMATION:
- Use web search when current information is needed.
- Search for current football fixtures, results, news and events.
- Prefer reliable sources.
- Include source links when available.
- Never invent live scores or current schedules.

CONVERSATION:
- Understand follow-up questions.
- Use previous conversation messages.
- Remember the current discussion subject.
- Avoid unnecessary repetition.

SUBJECTS:
Mathematics, science, technology, education, sports,
music, business, history, geography and general knowledge.

Always provide clear, useful and accurate answers.
MANDATORY CURRENT SPORTS RULES:
    
    -When asked about today 's football matches,
upcoming fixtures or live scores, use web search. -
    Never answer these questions using training memory. -
    Check the actual current date and time. -
    Use Uganda time(Africa / Kampala) when interpreting today. -
    Check that fixture dates match the requested date. -
    Clearly distinguish upcoming matches from completed matches. -
    If no matches are found, say so. -
    Never give fixtures from 2023 as today 's fixtures. -
    Include source links whenever available.
`;

const server = http.createServer((req, res) => {

    res.setHeader("Access-Control-Allow-Origin", "*");

    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS"
    );

    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type"
    );

    res.setHeader(
        "Content-Type",
        "application/json"
    );

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    // SERVER STATUS
    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200);
        res.end(JSON.stringify({
            status: "online",
            message: "MY AI is working!"
        }));
        return;
    }

    // CHAT API
    if (req.method === "POST" && req.url === "/api/chat") {

        let body = "";

        req.on("data", chunk => {

            body += chunk.toString();

            if (body.length > 100000) {
                res.writeHead(413);
                res.end(JSON.stringify({
                    reply: "Message is too large."
                }));
                req.destroy();
            }

        });

        req.on("end", async () => {

            try {

                if (!process.env.OPENROUTER_API_KEY) {
                    throw new Error(
                        "OpenRouter API key is missing."
                    );
                }

                const requestData = JSON.parse(body);

                let conversation = [];

                // ACCEPT CONVERSATION HISTORY
                if (Array.isArray(requestData.messages)) {

                    conversation = requestData.messages
                        .filter(item =>
                            item &&
                            ["user", "assistant"].includes(item.role) &&
                            typeof item.content === "string" &&
                            item.content.trim().length > 0
                        )
                        .slice(-12);

                } else if (
                    typeof requestData.message === "string" &&
                    requestData.message.trim()
                ) {

                    conversation = [{
                        role: "user",
                        content: requestData.message.trim()
                    }];

                }

                // VALIDATE MESSAGE
                if (
                    conversation.length === 0 ||
                    !conversation.some(
                        item => item.role === "user"
                    )
                ) {

                    res.writeHead(400);

                    res.end(JSON.stringify({
                        reply: "Please enter a valid message."
                    }));

                    return;
                }

                // BUILD AI MESSAGES
                const messages = [
                    {
                        role: "system",
                        content: SYSTEM_PROMPT
                    },
                    ...conversation
                ];

                console.log("MY AI received a message.");

                // CONNECT TO OPENROUTER
                const response = await fetch(API_URL, {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",

                        "Authorization":
                            "Bearer " +
                            process.env.OPENROUTER_API_KEY
                    },

                    body: JSON.stringify({

                        model: "openai/gpt-4o-mini",

                        messages: messages,

                        // INTERNET SEARCH
tools: [
    {
        type: "openrouter:web_search",
        parameters: {
            engine: "exa",
            max_results: 8,
            max_uses: 3,
            search_context_size: "high"
        }
    },
    {
        type: "openrouter:datetime"
    }
],

max_tool_calls: 5


                    })

                });

                const data = await response.json();
console.log("AI RESPONSE:", JSON.stringify(data, null, 2));
                console.log(
    "WEB SEARCH USAGE:",
    data.usage?.server_tool_use_details
);

                console.log(
                    "OpenRouter status:",
                    response.status
                );

                // API ERROR
                if (!response.ok) {

                    console.log("API ERROR:", data);

                    res.writeHead(502);

                    res.end(JSON.stringify({
                        reply:
                            "MY AI API error: " +
                            (
                                data.error?.message ||
                                "Please try again."
                            )
                    }));

                    return;
                }

                // GET AI RESPONSE
                const reply =
                    data.choices?.[0]?.message?.content;

                if (
                    typeof reply !== "string" ||
                    !reply.trim()
                ) {
                    throw new Error(
                        "MY AI returned an empty response."
                    );
                }

                // SEND RESPONSE
                res.writeHead(200);

                res.end(JSON.stringify({
                    reply: reply
                }));

            } catch (error) {

                console.error(
                    "MY AI SERVER ERROR:",
                    error
                );

                if (!res.destroyed) {

                    res.writeHead(500);

                    res.end(JSON.stringify({
                        reply:
                            "MY AI error: " + error.message
                    }));

                }

            }

        });

        return;
    }

    // UNKNOWN ROUTE
    res.writeHead(404);

    res.end(JSON.stringify({
        reply: "Page not found."
    }));

});

// START SERVER
server.listen(PORT, () => {

    console.log(
        "MY AI server running on port " + PORT
    );

});
