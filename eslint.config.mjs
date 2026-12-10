import { dirname } from 'path'
import { fileURLToPath } from 'url'
import { FlatCompat } from '@eslint/eslintrc'

// las reglas de Next.js vienen en el formato viejo de configuracion (.eslintrc);
// FlatCompat las traduce al formato nuevo que usa ESLint 9
const __dirname = dirname(fileURLToPath(import.meta.url))
const compat = new FlatCompat({ baseDirectory: __dirname })

const eslintConfig = [
  // .github/modernize lo crea una extension de VS Code; git ya lo ignora
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', '.github/modernize/**'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
]

export default eslintConfig
