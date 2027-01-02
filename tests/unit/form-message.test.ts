import { describe, expect, it } from 'vitest';
import { showFormMessage } from '../../assets/src/js/lib/form-message';

describe( 'showFormMessage', () => {
	it( 'adds one status line to a form and reuses it', () => {
		const form = document.createElement( 'form' );

		showFormMessage( form, 'Sent', 'success' );
		showFormMessage( form, 'Failed', 'error' );

		const messages = form.querySelectorAll( '.comment-submit-msg' );
		expect( messages ).toHaveLength( 1 );
		expect( messages[ 0 ].textContent ).toBe( 'Failed' );
		expect(
			messages[ 0 ].classList.contains( 'comment-submit-error' )
		).toBe( true );
		expect( messages[ 0 ].getAttribute( 'role' ) ).toBe( 'status' );
	} );
} );
