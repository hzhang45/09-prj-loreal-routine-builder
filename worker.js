export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    let payload;
    try {
      payload = await request.json();
    } catch (error) {
      return new Response("Invalid JSON payload", { status: 400 });
    }

    const messages = payload.messages;
    if (!Array.isArray(messages)) {
      return new Response("Request body must include a messages array.", {
        status: 400,
      });
    }

    const openAiResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-search-preview",
          messages,
          max_tokens: 800,
          temperature: 0.7,
          top_p: 0.95,
        }),
      },
    );

    const responseBody = await openAiResponse.text();
    return new Response(responseBody, {
      status: openAiResponse.status,
      headers: { "Content-Type": "application/json" },
    });
  },
};
