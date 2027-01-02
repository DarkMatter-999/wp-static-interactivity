import { describe, expect, it } from 'vitest';
import { titleWithQuery } from '../../assets/src/js/lib/document-title';

const format = 'Search Results for “%s”';

describe( 'titleWithQuery', () => {
	it( 'fills the title a static page was exported with', () => {
		expect(
			titleWithQuery( 'Search Results for “” – Site', format, '$&' )
		).toBe( 'Search Results for “$&” – Site' );
	} );

	it( 'leaves a title that already holds the query', () => {
		const title = 'Search Results for “vulkan” – Site';
		expect( titleWithQuery( title, format, 'vulkan' ) ).toBe( title );
	} );

	it( 'leaves the title alone without a format', () => {
		expect( titleWithQuery( 'Site', undefined, 'a' ) ).toBe( 'Site' );
	} );
} );
