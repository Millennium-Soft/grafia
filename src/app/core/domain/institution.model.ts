export type VisualProfile = 'primaria' | 'bachillerato' | 'adultos';

export type RecordStatus = 'active' | 'inactive';

export interface InstitutionBranding {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface InstitutionContact {
  email: string;
  phone: string;
  website: string;
  city: string;
  country: string;
}

export interface InstitutionPreferences {
  defaultProfile: VisualProfile;
  showGrafiaWatermark: boolean;
  locale: string;
  timezone: string;
}

export interface Institution {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string;
  branding: InstitutionBranding;
  contact: InstitutionContact;
  preferences: InstitutionPreferences;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export type CreateInstitutionInput = Omit<Institution, 'id' | 'createdAt' | 'updatedAt'>;
