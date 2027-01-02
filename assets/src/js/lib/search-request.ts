/**
 * The ranked search request, relative to the REST root. Each word matches the
 * start of a word; a query with no words in it is handed over as typed.
 *
 * @param query Search text.
 */
export function searchRequest( query: string ): string {
	const words = query
		.replace( /[^\p{L}\p{N}\s]/gu, '' )
		.split( /\s+/ )
		.filter( Boolean );

	const params = new URLSearchParams( {
		select: '*',
		query: words.length
			? words.map( ( word ) => `${ word }:*` ).join( ' & ' )
			: query,
		prefix: String( words.length > 0 ),
	} );

	return `rpc/dm_si_search?${ params }`;
}
