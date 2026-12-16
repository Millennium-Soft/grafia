export interface EnvironmentConfig {
  production: boolean;
  platformTarget: 'web' | 'desktop' | 'auto';
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId?: string;
  };
}
