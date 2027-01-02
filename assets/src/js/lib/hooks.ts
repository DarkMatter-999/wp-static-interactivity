/**
 * Fire a public `dmsi:*` event from a component. Events bubble, so themes and
 * other plugins can listen on `document`.
 *
 * @param target     Component element.
 * @param name       Event name without the `dmsi:` prefix.
 * @param detail     Data handed to listeners.
 * @param cancelable Whether a listener may replace the default behaviour.
 * @return False when a listener called preventDefault().
 */
export function emit(
	target: Element,
	name: string,
	detail: object,
	cancelable = false
): boolean {
	return target.dispatchEvent(
		new CustomEvent( `dmsi:${ name }`, {
			bubbles: true,
			cancelable,
			detail,
		} )
	);
}

/**
 * Resolve once the document has been parsed. Module and deferred scripts run
 * before then, so waiting lets them listen for the earliest events.
 */
export function whenDocumentReady(): Promise< void > {
	if ( document.readyState !== 'loading' ) {
		return Promise.resolve();
	}

	return new Promise( ( resolve ) => {
		document.addEventListener( 'DOMContentLoaded', () => resolve(), {
			once: true,
		} );
	} );
}
