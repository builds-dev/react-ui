/*
	The library's own style sheet, which holds the rules of the classes its elements have.
	It is added to the document's head when the library is first evaluated (imported), and each class is added to it where the class is defined.

	A class is named with a prefix, so that its name is not one an application uses for something else.
*/
const prefix = 'react_ui_'

let sheet

const add_rule = rule => {
	if (typeof document === 'undefined') {
		return
	}
	if (!sheet) {
		const element = document.createElement('style')
		element.setAttribute('data-react-ui', '')
		document.head.appendChild(element)
		sheet = element.sheet
	}
	try {
		sheet.insertRule(rule, sheet.cssRules.length)
	} catch (error) {
		// A rule the browser does not understand (e.g. `::-webkit-scrollbar` in Firefox) is skipped, as it would be in a style sheet's text.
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
