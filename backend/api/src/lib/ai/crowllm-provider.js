// Fournisseur CrowLLM — API compatible OpenAI (modèles NVIDIA Nemotron).
import { DEFAULT_CROWLLM_MODELS } from "./aiConfig.js";
import { OpenAICompatibleProvider, createProviderFromEnv } from "./openaiCompatibleProvider.js";

export class CrowllmProvider extends OpenAICompatibleProvider {
  constructor(config = {}) {
    super({
      name: "crowllm",
      label: "CrowLLM",
      envPrefix: "CROWLLM",
      baseUrl: "https://crowllm.com/v1",
      models: DEFAULT_CROWLLM_MODELS,
      ...config,
    });
  }
}

export function createCrowllmProvider(envConfig = {}) {
  return createProviderFromEnv(CrowllmProvider, envConfig, "CROWLLM");
}

export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model }) => {
  const provider = createCrowllmProvider(process.env);
  return provider.streamChatCompletion({ messages, tools, signal, onDelta, model });
};
