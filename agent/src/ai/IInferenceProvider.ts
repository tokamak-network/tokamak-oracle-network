import type { QueryDocument } from '../types/oracle.js';

export interface IInferenceProvider {
  /// Run inference on a query document and return the result string
  infer(query: QueryDocument): Promise<string>;
}
