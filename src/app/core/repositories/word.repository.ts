import { CreateWordInput, WordEntry } from '../domain';

export abstract class WordRepository {
  abstract listByInstitution(institutionId: string): Promise<WordEntry[]>;
  abstract getById(id: string): Promise<WordEntry | null>;
  abstract create(input: CreateWordInput): Promise<WordEntry>;
  abstract createBulk(inputs: CreateWordInput[]): Promise<WordEntry[]>;
  abstract update(id: string, patch: Partial<WordEntry>): Promise<WordEntry>;
  abstract remove(id: string): Promise<void>;
  abstract removeBulk(ids: string[]): Promise<void>;
}
