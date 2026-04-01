class OpenAIChatGPTWrapper {
  constructor({ apiKey, model = "gpt-4.1-mini", systemPrompt = "" }) {
    this.apiKey = apiKey;
    this.model = model;
    this.systemPrompt = systemPrompt;
    this.messages = [];
  }

  async callHttpApi({
    url,
    method = "GET",
    headers = {},
    query = {},
    body = null,
  }) {
    const upperMethod = method.toUpperCase();
    const allowedMethods = [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "HEAD",
      "OPTIONS",
    ];

    if (!allowedMethods.includes(upperMethod)) {
      throw new Error(`Unsupported method: ${method}`);
    }

    const target = new URL(url);
    Object.entries(query || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        target.searchParams.set(key, String(value));
      }
    });

    const requestInit = {
      method: upperMethod,
      headers: { ...headers },
    };

    if (body !== null && upperMethod !== "GET" && upperMethod !== "HEAD") {
      requestInit.body =
        typeof body === "string" ? body : JSON.stringify(body, null, 2);
      if (!requestInit.headers["Content-Type"]) {
        requestInit.headers["Content-Type"] = "application/json";
      }
    }

    const response = await fetch(target.toString(), requestInit);
    const text = await response.text();

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      body: text,
    };
  }

  async chat(userText) {
    this.messages.push({ role: "user", content: userText });
    const tools = [
      {
        type: "function",
        function: {
          name: "call_http_api",
          description:
            "Perform HTTP API calls with any standard HTTP method from the browser.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "Full URL to call." },
              method: {
                type: "string",
                enum: [
                  "GET",
                  "POST",
                  "PUT",
                  "PATCH",
                  "DELETE",
                  "HEAD",
                  "OPTIONS",
                ],
              },
              headers: {
                type: "object",
                additionalProperties: { type: "string" },
              },
              query: {
                type: "object",
                additionalProperties: {
                  anyOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }],
                },
              },
              body: {
                description: "Optional JSON or string payload.",
              },
            },
            required: ["url"],
          },
        },
      },
    ];

    while (true) {
      const payload = {
        model: this.model,
        messages: [
          ...(this.systemPrompt
            ? [{ role: "system", content: this.systemPrompt }]
            : []),
          ...this.messages,
        ],
        tools,
        tool_choice: "auto",
      };

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
      }

      const completion = await response.json();
      const choice = completion.choices?.[0]?.message;
      if (!choice) {
        throw new Error("No message returned from OpenAI.");
      }

      this.messages.push(choice);

      const toolCalls = choice.tool_calls || [];
      if (!toolCalls.length) {
        return choice.content || "";
      }

      for (const toolCall of toolCalls) {
        if (toolCall.type !== "function") continue;
        const fnName = toolCall.function.name;
        const args = JSON.parse(toolCall.function.arguments || "{}");

        let result;
        if (fnName === "call_http_api") {
          try {
            result = await this.callHttpApi(args);
          } catch (error) {
            result = { error: String(error) };
          }
        } else {
          result = { error: `Unknown tool: ${fnName}` };
        }

        this.messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }
    }
  }

  clear() {
    this.messages = [];
  }
}

const state = {
  agent: null,
};

const apiKeyEl = document.getElementById("apiKey");
const connectBtn = document.getElementById("connectBtn");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const userInputEl = document.getElementById("userInput");
const chatLogEl = document.getElementById("chatLog");
const statusEl = document.getElementById("status");
const systemPromptEl = document.getElementById("systemPrompt");

function addMessage(role, content) {
  const div = document.createElement("div");
  div.className = "msg";
  div.innerHTML = `<span class=\"role\">${role}:</span> ${String(content)}`;
  chatLogEl.appendChild(div);
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
}

connectBtn.addEventListener("click", () => {
  const apiKey = apiKeyEl.value.trim();
  if (!apiKey) {
    statusEl.textContent = "Please provide an API key.";
    return;
  }

  state.agent = new OpenAIChatGPTWrapper({
    apiKey,
    model: "gpt-4.1-mini",
    systemPrompt: systemPromptEl.value.trim(),
  });

  statusEl.textContent = "Connected. Ready to chat.";
  sendBtn.disabled = false;
});

sendBtn.addEventListener("click", async () => {
  if (!state.agent) return;
  const text = userInputEl.value.trim();
  if (!text) return;

  userInputEl.value = "";
  addMessage("User", text);
  statusEl.textContent = "Thinking...";

  try {
    const reply = await state.agent.chat(text);
    addMessage("Assistant", reply);
    statusEl.textContent = "Ready.";
  } catch (error) {
    addMessage("Error", String(error));
    statusEl.textContent = "Request failed.";
  }
});

clearBtn.addEventListener("click", () => {
  chatLogEl.innerHTML = "";
  if (state.agent) {
    state.agent.clear();
  }
  statusEl.textContent = "Chat cleared.";
});
