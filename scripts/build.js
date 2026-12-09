import { rmSync } from 'node:fs'
import { join } from 'node:path'
import * as esbuild from 'esbuild'
import { root } from './tools.js'

/*
	Builds the package: `dist/esm/index.mjs` (ES module) and `dist/index.cjs` (CommonJS), as `package.json` exports them.
	Imports of other packages (`react`, `react-dom/client`) are left as imports. JSX is `React.createElement`.
	Syntax is not lowered (`esnext`): what is written in `src` is what is published.

		npm run build
*/

const options = {
	entryPoints: [ join(root, 'src/index.js') ],
	bundle: true,
	packages: 'external',
	platform: 'neutral',
	target: 'esnext',
	jsx: 'transform',
	legalComments: 'none',
	logLevel: 'warning'
}

rmSync(join(root, 'dist'), { recursive: true, force: true })
await esbuild.build({ ...options, format: 'esm', outfile: join(root, 'dist/esm/index.mjs') })
await esbuild.build({ ...options, format: 'cjs', outfile: join(root, 'dist/index.cjs') })
console.log('built dist/esm/index.mjs and dist/index.cjs')
