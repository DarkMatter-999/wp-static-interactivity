import { describe, expect, it } from 'vitest';
import { searchFilters } from '../../assets/src/js/lib/search-filters';

const read = ( query: string ) => decodeURIComponent( searchFilters( query ) );

describe( 'searchFilters', () => {
	it( 'adds nothing to an unfiltered search', () => {
		expect( searchFilters( '?s=a' ) ).toBe( '' );
	} );

	it( 'filters by post type and by category, as WordPress URLs do', () => {
		expect( read( '?s=a&post_type=post' ) ).toBe( '&post_type=eq.post' );
		expect( read( '?s=a&category_name=projects' ) ).toBe(
			'&categories=cs.[{"slug":"projects"}]'
		);
	} );

	it( 'ignores a post type that is not one', () => {
		expect( searchFilters( '?post_type=any' ) ).toBe( '' );
		expect( searchFilters( '?post_type=a%26select%3Dx' ) ).toBe( '' );
	} );
} );
