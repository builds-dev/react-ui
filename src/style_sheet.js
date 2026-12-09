/*
	The library's own style sheet, which holds the rules of the classes its elements have.
	A document or shadow root has a copy of it once a UI is mounted in it (see `install_style_sheet`), as does the document the library is evaluated in, if any,
	for a UI rendered by other means (with `Ui_Context`). A class defined after a copy is made is added to every copy.

	A class is named with a prefix, so that its name is not one an application uses for something else.
*/
const prefix = 'react_ui_'

const rules = []

// The `style` element of the copy in each document or shadow root, and all of them, held weakly so that a document or shadow root that is gone can be collected.
const copies = new WeakMap()
const all_copies = new Set()

const insert = (element, rule) => {
	try {
		element.sheet.insertRule(rule, element.sheet.cssRules.length)
	} catch (error) {
		// A rule the browser does not understand (e.g. `::-webkit-scrollbar` in Firefox) is skipped, as it would be in a style sheet's text.
	}
}

/*
	Adds a copy of the style sheet to `root`, a document or a shadow root, unless it has one.
	A copy is a `style` element in the document's head, or at the start of the shadow root.
*/
export const install_style_sheet = root => {
	const existing = copies.get(root)
	if (existing && existing.isConnected) {
		return
	}
	const element = (root.ownerDocument || root).createElement('style')
	element.setAttribute('data-react-ui', '')
	if (root.head) {
		root.head.appendChild(element)
	} else {
		root.prepend(element)
	}
	copies.set(root, element)
	all_copies.add(new WeakRef(element))
	for (const rule of rules) {
		insert(element, rule)
	}
}

const add_rule = rule => {
	rules.push(rule)
	for (const reference of all_copies) {
		const element = reference.deref()
		if (element && element.sheet) {
			insert(element, rule)
		} else if (!element) {
			all_copies.delete(reference)
		}
	}
}

/*
	Defines a class and returns its name.
	`declarations` are the declarations of the class's rule.
	`rules` are other rules for the class, by selector, in which `&` stands for the class's selector, as `{ '& > *': 'height: 100%;' }`.
*/
export const define_class = (name, declarations, rules = {}) => {
	const class_name = prefix + name
	const selector = '.' + class_name
	add_rule(`${selector} {${declarations}}`)
	for (const [ rule_selector, rule_declarations ] of Object.entries(rules)) {
		add_rule(`${rule_selector.replaceAll('&', selector)} {${rule_declarations}}`)
	}
	return class_name
}

if (typeof document !== 'undefined') {
	install_style_sheet(document)
}
