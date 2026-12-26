/**
 * PostgREST conditions for the filters in a WordPress search address:
 * `post_type` and `category_name`.
 *
 * @param search The page's query string.
 * @return Text to append to the search_index request; empty when unfiltered.
 */
export function searchFilters( search: string ): string {
	const params = new URLSearchParams( search );
	let filters = '';

	const type = params.get( 'post_type' ) ?? '';
	if ( type !== 'any' && /^[a-z0-9_-]+$/.test( type ) ) {
		filters += `&post_type=eq.${ type }`;
	}

	const slug = params.get( 'category_name' );
	if ( slug ) {
		filters += `&categories=cs.${ encodeURIComponent(
			JSON.stringify( [ { slug } ] )
		) }`;
	}

	return filters;
}
