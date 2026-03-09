import type { IInferenceProvider } from './IInferenceProvider.js';
import type { QueryDocument } from '../types/oracle.js';
import { getFormatInstruction } from './ResponseNormalizer.js';
import pino from 'pino';

const logger = pino({ name: 'OllamaProvider' });

export class OllamaProvider implements IInferenceProvider {
  private baseUrl: string;
  private defaultModel: string;

  constructor(baseUrl: string = 'http://localhost:11434', model: string = 'glm-5:cloud') {
    this.baseUrl = baseUrl;
    this.defaultModel = model;
  }

  async infer(query: QueryDocument): Promise<string> {
    const model = query.model?.name || this.defaultModel;
    const temperature = query.model?.temperature ?? 0;
    const seed = query.model?.seed ?? 42;

    // Build prompt with format instruction
    const formatInstruction = query.responseFormat
      ? getFormatInstruction(query.responseFormat)
      : 'You are an oracle agent. Follow the instructions precisely and respond only as requested.';
    let prompt = `${formatInstruction}\n\n${query.prompt}`;

    logger.info({ model, temperature, seed, promptLength: prompt.length, responseFormat: query.responseFormat }, 'Running Ollama inference');

    try {
      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          options: {
            temperature,
            seed,
            num_predict: 256,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama request failed: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { response: string };
      const result = data.response.trim();

      logger.info({ result }, 'Ollama inference complete');
      return result;
    } catch (err) {
      logger.error({ err }, 'Ollama inference failed');
      throw err;
    }
  }
}
