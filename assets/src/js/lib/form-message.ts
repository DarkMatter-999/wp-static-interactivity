/**
 * Shows the outcome of a submission under the form, creating the line once.
 * @param form
 * @param text
 * @param type
 */
export function showFormMessage(
	form: HTMLFormElement,
	text: string,
	type: 'success' | 'error'
): void {
	let message = form.querySelector< HTMLElement >( '.comment-submit-msg' );
	if ( ! message ) {
		message = document.createElement( 'p' );
		message.setAttribute( 'role', 'status' );
		form.appendChild( message );
	}
	message.className = `comment-submit-msg comment-submit-${ type }`;
	message.textContent = text;
}
