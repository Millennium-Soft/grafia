import { ContestResult } from '../domain';

export abstract class ResultsRepository {
  abstract listByInstitution(institutionId: string): Promise<ContestResult[]>;
  abstract listByContest(contestId: string): Promise<ContestResult[]>;
  abstract getById(id: string): Promise<ContestResult | null>;
  abstract save(result: ContestResult): Promise<ContestResult>;
  abstract remove(id: string): Promise<void>;
}
