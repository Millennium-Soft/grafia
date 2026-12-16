import { CreateParticipantInput, Participant } from '../domain';

export abstract class ParticipantRepository {
  abstract listByInstitution(institutionId: string): Promise<Participant[]>;
  abstract getById(id: string): Promise<Participant | null>;
  abstract create(input: CreateParticipantInput): Promise<Participant>;
  abstract createBulk(inputs: CreateParticipantInput[]): Promise<Participant[]>;
  abstract update(id: string, patch: Partial<Participant>): Promise<Participant>;
  abstract remove(id: string): Promise<void>;
}
