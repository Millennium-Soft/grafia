import { EnvironmentConfig } from './environment.model';

export type { EnvironmentConfig };

export const environment: EnvironmentConfig = {
  production: false,
  platformTarget: 'auto',
  firebase: {
    apiKey: 'AIzaSyADdS0qJWZQLXOEm5KKiLzCrZwE1qWXXtk',
    authDomain: 'grafia-85a7b.firebaseapp.com',
    projectId: 'grafia-85a7b',
    storageBucket: 'grafia-85a7b.firebasestorage.app',
    messagingSenderId: '44585890571',
    appId: '1:44585890571:web:c1c12de35b4b26c218680e',
    measurementId: 'G-RS1BSKSGM0',
  },
};
