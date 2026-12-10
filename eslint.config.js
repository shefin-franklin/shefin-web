import tseslint from 'typescript-eslint'
export default tseslint.config(
  { ignores: ['third_party/studio-admin/**', '**/dist/**', '**/node_modules/**', 'test-results/**', 'playwright-report/**'] },
  ...tseslint.configs.recommended,
)
