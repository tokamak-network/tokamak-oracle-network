import type { ResponseFormatType, QueryDocument } from '../types/oracle.js';
import type { IInferenceProvider } from './IInferenceProvider.js';
import pino from 'pino';

const logger = pino({ name: 'ResponseNormalizer' });

const MAX_RETRIES = 3;

/**
 * Attempt to extract a conforming answer from raw AI output.
 * Returns the normalised value or null if extraction fails.
 */
function tryExtract(raw: string, format: ResponseFormatType): string | null {
  const upper = raw.toUpperCase().trim();

  switch (format) {
    case 'YES_NO': {
      if (/\bYES\b/.test(upper) && !/\bNO\b/.test(upper)) return 'YES';
      if (/\bNO\b/.test(upper) && !/\bYES\b/.test(upper)) return 'NO';
      const stripped = upper.replace(/[^A-Z]/g, '');
      if (stripped === 'YES') return 'YES';
      if (stripped === 'NO') return 'NO';
      return null;
    }

    case 'UP_DOWN': {
      if (/\bUP\b/.test(upper) && !/\bDOWN\b/.test(upper)) return 'UP';
      if (/\bDOWN\b/.test(upper) && !/\bUP\b/.test(upper)) return 'DOWN';
      const stripped = upper.replace(/[^A-Z]/g, '');
      if (stripped === 'UP') return 'UP';
      if (stripped === 'DOWN') return 'DOWN';
      return null;
    }
  }
}

/**
 * Build a correction prompt that asks the model to re-answer
 * in the exact required format.
 */
function buildCorrectionPrompt(
  originalPrompt: string,
  badAnswer: string,
  format: ResponseFormatType,
): string {
  const formatInstructions: Record<ResponseFormatType, string> = {
    YES_NO:
      'You MUST answer with exactly one word: YES or NO. Do not include any other text, explanation, or punctuation.',
    UP_DOWN:
      'You MUST answer with exactly one word: UP or DOWN. Do not include any other text, explanation, or punctuation.',
  };

  return (
    `Your previous answer was: "${badAnswer}"\n` +
    `This does not match the required format.\n\n` +
    `${formatInstructions[format]}\n\n` +
    `Original question: ${originalPrompt}\n\n` +
    `Answer:`
  );
}

/**
 * Get a format-specific system instruction to prepend to the prompt.
 */
export function getFormatInstruction(format: ResponseFormatType): string {
  switch (format) {
    case 'YES_NO':
      return 'You are an oracle agent. Answer the following question with exactly one word: YES or NO. Output nothing else.';
    case 'UP_DOWN':
      return 'You are an oracle agent. Answer the following question with exactly one word: UP or DOWN. Output nothing else.';
  }
}

/**
 * Normalise a raw AI result to the required response format.
 * If extraction fails, re-invoke the inference provider with a correction prompt
 * (up to MAX_RETRIES times).
 */
export async function normalizeResponse(
  rawResult: string,
  format: ResponseFormatType,
  originalPrompt: string,
  inferenceProvider: IInferenceProvider,
  queryDocument: QueryDocument,
): Promise<string> {
  // First try: extract from initial response
  const first = tryExtract(rawResult, format);
  if (first !== null) {
    logger.info({ format, raw: rawResult, normalised: first }, 'Response normalised on first attempt');
    return first;
  }

  logger.warn({ format, raw: rawResult }, 'Response does not match expected format, starting correction loop');

  let lastRaw = rawResult;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const correctionPrompt = buildCorrectionPrompt(originalPrompt, lastRaw, format);

    const correctionQuery: QueryDocument = {
      ...queryDocument,
      prompt: correctionPrompt,
      responseFormat: format,
    };

    try {
      lastRaw = await inferenceProvider.infer(correctionQuery);
      logger.info({ attempt, raw: lastRaw }, 'Correction response received');

      const extracted = tryExtract(lastRaw, format);
      if (extracted !== null) {
        logger.info({ format, attempt, normalised: extracted }, 'Response normalised after correction');
        return extracted;
      }
    } catch (err) {
      logger.error({ err, attempt }, 'Correction inference call failed');
    }
  }

  // All retries exhausted — last-resort extraction
  const lastResort = tryExtract(lastRaw, format);
  if (lastResort !== null) return lastResort;

  // Cannot produce a valid response — throw so the caller can handle it
  // instead of submitting an invalid result that the contract will reject.
  const errMsg = `Failed to normalise response to ${format} after ${MAX_RETRIES} retries. Last raw: "${lastRaw}"`;
  logger.error({ format, lastRaw }, errMsg);
  throw new Error(errMsg);
}
