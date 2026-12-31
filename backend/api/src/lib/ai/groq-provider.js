// Fournisseur Groq — API compatible OpenAI (fallback de CrowLLM).
import { DEFAULT_GROQ_MODELS } from "./aiConfig.js";
import { OpenAICompatibleProvider, createProviderFromEnv } from "./openaiCompatibleProvider.js";

export class GroqProvider extends OpenAICompatibleProvider {
  constructor(config = {}) {
    super({
      name: "groq",
      label: "Groq",
      envPrefix: "GROQ",
      baseUrl: "https://api.groq.com/openai/v1",
      models: DEFAULT_GROQ_MODELS,
      ...config,
    });
  }
}

export function createGroqProvider(envConfig = {}) {
  return createProviderFromEnv(GroqProvider, envConfig, "GROQ");
}

export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model }) => {
  const provider = createGroqProvider(process.env);
  return provider.streamChatCompletion({ messages, tools, signal, onDelta, model });
};
