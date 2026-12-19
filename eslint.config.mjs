import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'android/**/*', 'node_modules/**/*']
  },
  {
    files: ['firestore.rules', 'firestore.dev.rules'],
    ...firebaseRulesPlugin.configs['flat/recommended']
  }
];
