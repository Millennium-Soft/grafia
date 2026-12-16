import { Contest, CreateContestInput } from '../domain';

export abstract class ContestRepository {
  abstract listByInstitution(institutionId: string): Promise<Contest[]>;
  abstract getById(id: string): Promise<Contest | null>;
  abstract create(input: CreateContestInput): Promise<Contest>;
  abstract update(id: string, patch: Partial<Contest>): Promise<Contest>;
  abstract remove(id: string): Promise<void>;
}
