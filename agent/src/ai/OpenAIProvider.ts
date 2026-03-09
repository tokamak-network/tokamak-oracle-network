import OpenAI from 'openai';
import type { IInferenceProvider } from './IInferenceProvider.js';
import type { QueryDocument } from '../types/oracle.js';
import { getFormatInstruction } from './ResponseNormalizer.js';
import pino from 'pino';

const logger = pino({ name: 'OpenAIProvider' });

export class OpenAIProvider implements IInferenceProvider {
  private client: OpenAI;
  private defaultModel: string;

  constructor(apiKey: string, model: string = 'glm-5:cloud') {
    this.client = new OpenAI({ apiKey });
    this.defaultModel = model;
  }

  async infer(query: QueryDocument): Promise<string> {
    const model = query.model?.name || this.defaultModel;
    const temperature = query.model?.temperature ?? 0;
    const seed = query.model?.seed;

    const systemPrompt = query.responseFormat
      ? getFormatInstruction(query.responseFormat)
      : 'You are an oracle agent. Follow the instructions precisely and respond only as requested.';

    const userPrompt = query.prompt;

    logger.info({ model, temperature, seed, promptLength: userPrompt.length }, 'Running OpenAI inference');

    try {
      const params: any = {
        model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 256,
      };

      if (seed !== undefined) {
        params.seed = seed;
      }

      const response = await this.client.chat.completions.create(params);
      const result = response.choices[0]?.message?.content?.trim() || '';

      logger.info({ result }, 'OpenAI inference complete');
      return result;
    } catch (err) {
      logger.error({ err }, 'OpenAI inference failed');
      throw err;
    }
  }
}
