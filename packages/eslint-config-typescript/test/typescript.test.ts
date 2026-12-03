import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, test } from 'bun:test';
import { Linter } from 'eslint';

import typescriptFactory from '../src';
import NO_STANDALONE_FUNCTIONS from '../src/no-standalone-functions';

const SETUP = 'hexadrop/typescript/setup';
const SETUP_PARSER = 'hexadrop/typescript/setup/parser';
const SETUP_PARSER_TYPEAWARE = 'hexadrop/typescript/setup/parser/type-aware';
const RULES = 'hexadrop/typescript/rules';
const RULES_DTS = 'hexadrop/typescript/rules/dts';
const RULES_TYPEAWARE = 'hexadrop/typescript/rules/type-aware';
const RULES_TEST = 'hexadrop/typescript/rules/test';

describe('typescript config', () => {
	test('returns empty array when project is false', async () => {
		const configs = await typescriptFactory({ project: false });
		expect(configs).toEqual([]);
	});

	test('returns empty array when options is empty', async () => {
		const configs = await typescriptFactory();
		expect(configs).toEqual([]);
	});

	test('emits the correct config names (non-type-aware)', async () => {
		const configs = await typescriptFactory({ project: true });
		const names = configs.map(config => config.name);

		expect(names).toContain(SETUP);
		expect(names).toContain(SETUP_PARSER);
		expect(names).toContain(RULES);
		expect(names).toContain(RULES_DTS);
		expect(names).toContain(RULES_TEST);
		expect(names).not.toContain(RULES_TYPEAWARE);
		expect(names).not.toContain(SETUP_PARSER_TYPEAWARE);
	});

	test('emits the correct config names (type-aware)', async () => {
		const configs = await typescriptFactory({ project: ['tsconfig.json'] });
		const names = configs.map(config => config.name);

		expect(names).toContain(SETUP);
		expect(names).toContain(SETUP_PARSER);
		expect(names).toContain(SETUP_PARSER_TYPEAWARE);
		expect(names).toContain(RULES);
		expect(names).toContain(RULES_DTS);
		expect(names).toContain(RULES_TYPEAWARE);
		expect(names).toContain(RULES_TEST);
	});

	test('registers the typescript-eslint plugin under the `typescript` prefix', async () => {
		const configs = await typescriptFactory({ project: true });
		const setup = configs.find(config => config.name === SETUP);

		expect(setup?.plugins?.['typescript']).toBeDefined();
	});

	test('wires the parser to SOURCE_GLOBS when project is true', async () => {
		const configs = await typescriptFactory({ project: true });
		const parser = configs.find(config => config.name === SETUP_PARSER);

		expect(parser?.files?.length).toBeGreaterThan(0);
		expect(parser?.languageOptions?.['parser']).toBeDefined();
		expect(parser?.languageOptions?.['parserOptions']).toBeDefined();
	});

	test('wires type-aware parser with project and tsconfigRootDir', async () => {
		const configs = await typescriptFactory({
			project: ['tsconfig.json', 'tsconfig.build.json'],
			tsconfigRootDir: '/custom/root',
		});
		const parser = configs.find(config => config.name === SETUP_PARSER_TYPEAWARE);

		expect(parser?.files?.length).toBeGreaterThan(0);
		expect(parser?.ignores).toBeDefined();
		expect(parser?.languageOptions?.['parser']).toBeDefined();
		const parserOptions = parser?.languageOptions?.['parserOptions'] as Record<string, unknown> | undefined;
		expect(parserOptions).toBeDefined();
		expect(parserOptions?.['project']).toEqual(['tsconfig.json', 'tsconfig.build.json']);
		expect(parserOptions?.['tsconfigRootDir']).toBe('/custom/root');
	});

	test('merges extra parserOptions into the type-aware parser', async () => {
		const configs = await typescriptFactory({
			parserOptions: { allowDefaultProject: ['*.config.js'] },
			project: ['tsconfig.json'],
		});
		const parser = configs.find(config => config.name === SETUP_PARSER_TYPEAWARE);
		const parserOptions = parser?.languageOptions?.['parserOptions'] as Record<string, unknown> | undefined;

		expect(parserOptions).toBeDefined();
		expect(parserOptions?.['project']).toEqual(['tsconfig.json']);
		expect(typeof parserOptions?.['tsconfigRootDir']).toBe('string');
		expect(parserOptions?.['allowDefaultProject']).toEqual(['*.config.js']);
	});

	test('uses projectService and omits project when requested', async () => {
		const configs = await typescriptFactory({
			parserOptions: { projectService: true },
			project: ['tsconfig.json'],
		});
		const names = configs.map(config => config.name);
		const parser = configs.find(config => config.name === SETUP_PARSER_TYPEAWARE);
		const parserOptions = parser?.languageOptions?.['parserOptions'] as Record<string, unknown> | undefined;

		expect(names).toContain(SETUP_PARSER_TYPEAWARE);
		expect(names).toContain(RULES_TYPEAWARE);
		expect(parserOptions?.['project']).toBeUndefined();
		expect(parserOptions?.['projectService']).toBe(true);
	});

	test('enables type-aware linting with projectService and no project', async () => {
		const configs = await typescriptFactory({
			parserOptions: { projectService: true },
			tsconfigRootDir: '/custom/root',
		});
		const names = configs.map(config => config.name);
		const parser = configs.find(config => config.name === SETUP_PARSER_TYPEAWARE);
		const parserOptions = parser?.languageOptions?.['parserOptions'] as Record<string, unknown> | undefined;

		expect(names).toContain(SETUP_PARSER_TYPEAWARE);
		expect(names).toContain(RULES_TYPEAWARE);
		expect(parserOptions?.['project']).toBeUndefined();
		expect(parserOptions?.['projectService']).toBe(true);
		expect(parserOptions?.['tsconfigRootDir']).toBe('/custom/root');
	});

	test('expands solution-style tsconfig references into concrete projects', async () => {
		const directory = mkdtempSync(path.join(tmpdir(), 'hexadrop-tsconfig-'));

		try {
			mkdirSync(path.join(directory, 'app'), { recursive: true });
			writeFileSync(
				path.join(directory, 'tools.tsconfig.json'),
				'{\n\t// tools project with comments\n\t"include": ["*.ts"],\n}'
			);
			writeFileSync(path.join(directory, 'app', 'tsconfig.json'), JSON.stringify({ include: ['src'] }));
			writeFileSync(
				path.join(directory, 'tsconfig.json'),
				JSON.stringify({
					files: [],
					references: [{ path: './tools.tsconfig.json' }, { path: './app' }, { path: './app' }],
				})
			);

			const configs = await typescriptFactory({ project: path.join(directory, 'tsconfig.json') });
			const parser = configs.find(config => config.name === SETUP_PARSER_TYPEAWARE);
			const parserOptions = parser?.languageOptions?.['parserOptions'] as Record<string, unknown> | undefined;

			expect(parserOptions?.['project']).toEqual([
				path.join(directory, 'tools.tsconfig.json'),
				path.join(directory, 'app', 'tsconfig.json'),
			]);
		} finally {
			rmSync(directory, { force: true, recursive: true });
		}
	});

	test('applies eslint-recommended overrides on SOURCE_GLOBS', async () => {
		const configs = await typescriptFactory({ project: true });
		const rules = configs.find(config => config.name === RULES);

		expect(rules?.rules?.['typescript/explicit-module-boundary-types']).toEqual(['error']);
		expect(rules?.rules?.['typescript/no-extraneous-class']).toBe('off');
	});

	test('applies DTS-specific rules', async () => {
		const configs = await typescriptFactory({ project: true });
		const dts = configs.find(config => config.name === RULES_DTS);

		expect(dts?.rules?.['typescript/triple-slash-reference']).toBe('off');
	});

	test('applies type-aware rules only when project is a string', async () => {
		const configs = await typescriptFactory({ project: ['tsconfig.json'] });
		const typeawareConfig = configs.find(config => config.name === RULES_TYPEAWARE);

		expect(typeawareConfig?.rules?.['typescript/no-deprecated']).toBe('warn');
		expect(typeawareConfig?.rules?.['typescript/prefer-readonly']).toEqual(['error']);
		expect(typeawareConfig?.rules?.['typescript/switch-exhaustiveness-check']).toEqual(['error']);
	});

	test('relaxes no-confusing-void-expression on TEST_GLOBS', async () => {
		const configs = await typescriptFactory({ project: ['tsconfig.json'] });
		const testing = configs.find(config => config.name === RULES_TEST);

		expect(testing?.rules?.['typescript/no-confusing-void-expression']).toBe('off');
	});

	test('does not add no-restricted-syntax by default', async () => {
		const configs = await typescriptFactory({ project: true });
		const rules = configs.find(config => config.name === RULES);

		expect(rules?.rules?.['no-restricted-syntax']).toBeUndefined();
	});

	test('adds no-restricted-syntax when noStandaloneFunctions is true', async () => {
		const configs = await typescriptFactory({ noStandaloneFunctions: true, project: true });
		const rules = configs.find(config => config.name === RULES);
		const restricted = rules?.rules?.['no-restricted-syntax'] as unknown;

		expect(Array.isArray(restricted)).toBe(true);
		expect((restricted as unknown[])[0]).toBe('error');
		expect(restricted).toContainEqual(expect.objectContaining({ selector: 'Program > FunctionDeclaration' }));
	});

	test('flags standalone functions and allows class static methods', () => {
		const linter = new Linter();
		const config = {
			languageOptions: { ecmaVersion: 'latest' as const, sourceType: 'module' as const },
			rules: { 'no-restricted-syntax': ['error', ...NO_STANDALONE_FUNCTIONS] },
		} as Linter.Config;

		expect(linter.verify('function foo() {}', config)).toHaveLength(1);
		expect(linter.verify('export function foo() {}', config)).toHaveLength(1);
		expect(linter.verify('export const foo = () => {}', config)).toHaveLength(1);
		expect(linter.verify('export class Foo { static bar() {} }', config)).toHaveLength(0);
	});

	test('snapshot: full config structure (non-type-aware)', async () => {
		const configs = await typescriptFactory({ project: true });
		const sanitised = configs.map(({ languageOptions, plugins, ...rest }) => ({
			...rest,
			languageOptions: languageOptions
				? { parser: languageOptions['parser'] ? '<parser>' : undefined }
				: undefined,
			plugins: plugins ? Object.keys(plugins) : undefined,
		}));

		expect(sanitised).toMatchSnapshot('typescript-non-type-aware');
	});

	test('snapshot: full config structure (type-aware)', async () => {
		const configs = await typescriptFactory({ project: ['tsconfig.json'] });
		const sanitised = configs.map(({ languageOptions, plugins, ...rest }) => ({
			...rest,
			languageOptions: languageOptions
				? { parser: languageOptions['parser'] ? '<parser>' : undefined }
				: undefined,
			plugins: plugins ? Object.keys(plugins) : undefined,
		}));

		expect(sanitised).toMatchSnapshot('typescript-type-aware');
	});

	test('appends consumer configs after the internal slice', async () => {
		const configs = await typescriptFactory(
			{ project: true },
			{ name: 'consumer/override', rules: { 'typescript/no-var': 'off' } }
		);

		expect(configs.at(-1)?.name).toBe('consumer/override');
	});
});
