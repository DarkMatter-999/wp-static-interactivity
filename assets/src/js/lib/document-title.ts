/**
 * A static copy of the search page was exported without a query, so its tab
 * title has an empty one. Fills it in.
 *
 * @param title  The current document title.
 * @param format WordPress's search title, with %s for the query.
 * @param query  Search text.
 */
export function titleWithQuery(
	title: string,
	format: string | undefined,
	query: string
): string {
	if ( ! format ) {
		return title;
	}

	return title.replace( format.replace( '%s', '' ), () =>
		format.replace( '%s', () => query )
	);
}
