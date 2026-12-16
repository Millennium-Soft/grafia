import { AppSettings } from '../domain';

export abstract class SettingsRepository {
  abstract get(): Promise<AppSettings>;
  abstract save(settings: AppSettings): Promise<AppSettings>;
}
