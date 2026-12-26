import { describe, expect, it } from 'vitest';
import { commentContent } from '../../assets/src/js/lib/comment-content';

const render = ( text: string ) => {
	const box = document.createElement( 'div' );
	box.append( commentContent( text ) );
	return box.innerHTML;
};

describe( 'commentContent', () => {
	it( 'keeps the formatting WordPress allows commenters', () => {
		expect( render( '<strong>Hi</strong> <em>you</em>\nbye' ) ).toBe(
			'<strong>Hi</strong> <em>you</em><br>bye'
		);
	} );

	it( 'keeps web links and marks them as user content', () => {
		expect(
			render( '<a href="https://example.test/" onclick="x()">go</a>' )
		).toBe(
			'<a href="https://example.test/" rel="nofollow ugc noopener">go</a>'
		);
	} );

	it( 'drops unsafe link addresses', () => {
		expect( render( '<a href=" javascript:alert(1)">go</a>' ) ).toBe(
			'<a rel="nofollow ugc noopener">go</a>'
		);
	} );

	it( 'removes scripts and unwraps other tags', () => {
		expect(
			render(
				'<script>x()</script><h1 style="a">Title</h1><img src=x onerror=x()>'
			)
		).toBe( 'Title' );
	} );

	it( 'leaves a lone angle bracket as text', () => {
		expect( render( '1 < 2' ) ).toBe( '1 &lt; 2' );
	} );

	it( 'adds no line breaks between list items', () => {
		expect( render( '<ul>\n<li>a</li>\n</ul>' ) ).toBe(
			'<ul><li>a</li></ul>'
		);
	} );
} );
