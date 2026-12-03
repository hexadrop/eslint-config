const MESSAGE =
	'Standalone functions are forbidden. Move this behaviour to a class; use a static method if it has no state.';

/**
 * `no-restricted-syntax` selectors for module-level functions.
 *
 * Class methods and inline callbacks are not module-level API, so they do not
 * match. The option is opt-in because React components and hooks, scripts,
 * tests and framework handlers are top-level functions too.
 */
const NO_STANDALONE_FUNCTIONS = [
	{ message: MESSAGE, selector: 'Program > FunctionDeclaration' },
	{ message: MESSAGE, selector: 'Program > ExportNamedDeclaration > FunctionDeclaration' },
	{ message: MESSAGE, selector: 'Program > ExportDefaultDeclaration > FunctionDeclaration' },
	{ message: MESSAGE, selector: 'Program > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression' },
	{ message: MESSAGE, selector: 'Program > VariableDeclaration > VariableDeclarator > FunctionExpression' },
	{
		message: MESSAGE,
		selector:
			'Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression',
	},
	{
		message: MESSAGE,
		selector: 'Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression',
	},
	{ message: MESSAGE, selector: 'Program > ExportDefaultDeclaration > ArrowFunctionExpression' },
	{ message: MESSAGE, selector: 'Program > ExportDefaultDeclaration > FunctionExpression' },
] as const;

export default NO_STANDALONE_FUNCTIONS;
