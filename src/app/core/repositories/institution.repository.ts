import { CreateInstitutionInput, Institution } from '../domain';

export abstract class InstitutionRepository {
  abstract list(): Promise<Institution[]>;
  abstract getById(id: string): Promise<Institution | null>;
  abstract create(input: CreateInstitutionInput): Promise<Institution>;
  abstract update(id: string, patch: Partial<Institution>): Promise<Institution>;
  abstract remove(id: string): Promise<void>;
}
