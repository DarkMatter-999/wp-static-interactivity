import { describe, expect, it } from 'vitest';
import { searchRequest } from '../../assets/src/js/lib/search-request';

const read = ( query: string ) =>
	new URL( `https://db.test/${ searchRequest( query ) }` );

describe( 'searchRequest', () => {
	it( 'asks for ranked results matching the start of every word', () => {
		const url = read( 'little vulk!' );
		expect( url.pathname ).toBe( '/rpc/dm_si_search' );
		expect( url.searchParams.get( 'query' ) ).toBe( 'little:* & vulk:*' );
		expect( url.searchParams.get( 'prefix' ) ).toBe( 'true' );
	} );

	it( 'hands punctuation over as typed', () => {
		const url = read( '&?' );
		expect( url.searchParams.get( 'query' ) ).toBe( '&?' );
		expect( url.searchParams.get( 'prefix' ) ).toBe( 'false' );
	} );
} );
