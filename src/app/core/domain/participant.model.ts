import { RecordStatus, VisualProfile } from './institution.model';

export interface Participant {
  id: string;
  institutionId: string;
  firstName: string;
  lastName: string;
  documentNumber?: string;
  groupOrGrade: string;
  category: string;
  educationLevel: VisualProfile;
  photoUrl?: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export type CreateParticipantInput = Omit<Participant, 'id' | 'createdAt' | 'updatedAt'>;

export interface ParticipantImportSummary {
  imported: number;
  skipped: number;
  errors: string[];
}
