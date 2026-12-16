import { VisualProfile } from './institution.model';

export interface AppSettings {
  id: string;
  activeInstitutionId: string;
  defaultVisualProfile: VisualProfile;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  reducedMotion: boolean;
  highContrast: boolean;
  schemaVersion: number;
  updatedAt: string;
}
