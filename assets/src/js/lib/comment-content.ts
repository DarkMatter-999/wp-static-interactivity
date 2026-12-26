// The tags WordPress lets commenters use, plus basic block text.
const ALLOWED = new Set(
	'a abbr acronym b blockquote br cite code del em i li ol p pre q s strike strong ul'.split(
		' '
	)
);
const DROPPED = new Set( [
	'script',
	'style',
	'template',
	'iframe',
	'object',
] );
const SAFE_URL = /^(https?:|mailto:)/i;

function copy( source: Node, target: Node, inPre: boolean ): void {
	for ( const node of Array.from( source.childNodes ) ) {
		if ( node instanceof Text ) {
			appendText( node.data, target, inPre );
			continue;
		}

		if ( ! ( node instanceof Element ) || DROPPED.has( node.localName ) ) {
			continue;
		}

		if ( ! ALLOWED.has( node.localName ) ) {
			copy( node, target, inPre );
			continue;
		}

		const element = document.createElement( node.localName );
		if ( element instanceof HTMLAnchorElement ) {
			const href = node.getAttribute( 'href' ) ?? '';
			if ( SAFE_URL.test( href ) ) {
				element.setAttribute( 'href', href );
			}
			element.rel = 'nofollow ugc noopener';
		}
		copy( node, element, inPre || node.localName === 'pre' );
		target.appendChild( element );
	}
}

function appendText( text: string, target: Node, inPre: boolean ): void {
	const inList = [ 'UL', 'OL' ].includes( target.nodeName );
	if ( inList && ! text.trim() ) {
		return;
	}

	const lines = inPre ? [ text ] : text.split( /\r?\n/ );
	lines.forEach( ( line, index ) => {
		if ( index ) {
			target.appendChild( document.createElement( 'br' ) );
		}
		if ( line ) {
			target.appendChild( document.createTextNode( line ) );
		}
	} );
}

/**
 * Turns a stored comment into safe nodes. The text is parsed in an inert
 * document and rebuilt tag by tag, so no attribute or script survives.
 * @param text
 */
export function commentContent( text: string ): DocumentFragment {
	const parsed = new DOMParser().parseFromString( text, 'text/html' );
	const fragment = document.createDocumentFragment();
	copy( parsed.body, fragment, false );
	return fragment;
}
