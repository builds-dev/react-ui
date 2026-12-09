import babel from '@rollup/plugin-babel'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'
import replace from '@rollup/plugin-replace'
import _linaria from '@linaria/rollup'
import postcss from 'rollup-plugin-postcss'
import { readFileSync } from 'node:fs'
const linaria = _linaria.default
const babel_config = JSON.parse(readFileSync('.babelrc.json'))

/*
	Bundles a benchmark page with the library in the current directory.
	Run from the root of the tree to measure (its `.babelrc.json` has to apply):
		BENCH_INPUT=bench/page.jsx BENCH_OUTPUT=bench/build/page.js rollup -c bench/rollup.config.js
	React is its production build, which is what performance matters for.
*/
export default {
	input: process.env.BENCH_INPUT || 'bench/page.jsx',
	output: {
		file: process.env.BENCH_OUTPUT || 'bench/build/page.js',
		format: 'iife'
	},
	onwarn: (warning, warn) => warning.code === 'THIS_IS_UNDEFINED' || warn(warning),
	plugins: [
		replace({
			preventAssignment: true,
			values: {
				'process.env.NODE_ENV': JSON.stringify(process.env.BENCH_NODE_ENV || 'production')
			}
		}),
		nodeResolve({
			browser: true,
			preferBuiltins: false
		}),
		commonjs(),
		linaria({
			preprocessor: 'none',
			sourceMap: false
		}),
		postcss({
			extract: false,
			plugins: []
		}),
		babel({
			babelrc: false,
			babelHelpers: 'bundled',
			compact: false,
			presets: babel_config.presets
		})
	]
}
