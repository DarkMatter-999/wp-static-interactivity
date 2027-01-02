import { describe, expect, it } from 'vitest';
import { removeUnsavedFields } from '../../assets/src/js/lib/comment-form';

describe( 'removeUnsavedFields', () => {
	it( 'drops the fields Supabase does not keep', () => {
		const form = document.createElement( 'form' );
		form.innerHTML =
			'<p class="comment-form-email"></p><p class="comment-form-url"></p><p class="comment-form-cookies-consent"></p>';

		removeUnsavedFields( form );

		expect( [ ...form.children ].map( ( el ) => el.className ) ).toEqual( [
			'comment-form-email',
		] );
	} );
} );
