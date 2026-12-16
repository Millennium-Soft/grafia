import { EnvironmentConfig } from './environment.model';

export type { EnvironmentConfig };

export const environment: EnvironmentConfig = {
  production: false,
  platformTarget: 'auto',
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  },
};
