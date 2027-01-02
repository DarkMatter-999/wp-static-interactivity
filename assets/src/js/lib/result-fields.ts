import { dateI18n, humanTimeDiff } from '@wordpress/date';

export interface SearchResult {
	post_id: number;
	title: string;
	excerpt: string;
	featured_image_url: string | null;
	permalink: string;
	post_type?: string | null;
	published_at?: string | null;
	categories?: Array< { name: string; slug: string; url: string } >;
}

// Blocks whose data is not in the index: copying them would show the sample post's.
const NOT_INDEXED = [
	'.wp-block-post-content',
	'.wp-block-post-author',
	'.wp-block-post-author-name',
	'.wp-block-post-author-biography',
	'.wp-block-avatar',
	'.wp-block-post-date:not([data-dmsi-format])',
	'.wp-block-post-terms:not(.taxonomy-category)',
].join( ',' );

/**
 * Turn a copy of the sample post into one search result.
 *
 * @param item   Copy of the sample post.
 * @param result Row from the search index.
 */
export function fillResult( item: HTMLElement, result: SearchResult ) {
	item.querySelectorAll( NOT_INDEXED ).forEach( ( el ) => el.remove() );

	item.querySelectorAll< HTMLAnchorElement >( 'h2 a, h3 a' ).forEach(
		( a ) => {
			a.setAttribute( 'href', result.permalink );
			a.textContent = result.title;
		}
	);

	item.querySelectorAll( '.wp-block-post-excerpt__excerpt' ).forEach(
		( p ) => {
			p.textContent = result.excerpt || '';
		}
	);
	item.querySelectorAll( '.wp-block-post-excerpt__more-link' ).forEach(
		( a ) => a.setAttribute( 'href', result.permalink )
	);

	fillImages( item, result );
	fillDates( item, result );
	fillCategories( item, result );
	fillClasses( item, result );
}

function fillImages( item: HTMLElement, result: SearchResult ) {
	item.querySelectorAll< HTMLElement >(
		'.wp-block-post-featured-image'
	).forEach( ( figure ) => {
		if ( ! result.featured_image_url ) {
			figure.remove();
			return;
		}

		figure.style.display = '';
		figure.querySelector( 'a' )?.setAttribute( 'href', result.permalink );

		const img = figure.querySelector( 'img' );
		if ( img ) {
			img.src = result.featured_image_url;
			img.srcset = '';
			img.alt = result.title;
			img.style.display = '';
		}
	} );
}

function fillDates( item: HTMLElement, result: SearchResult ) {
	item.querySelectorAll< HTMLElement >( '.wp-block-post-date' ).forEach(
		( block ) => {
			const time = block.querySelector( 'time' );
			const date = result.published_at;
			if ( ! time || ! date ) {
				block.remove();
				return;
			}

			const format = block.dataset.dmsiFormat as string;
			time.setAttribute( 'datetime', date );
			time.textContent =
				format === 'human-diff'
					? humanTimeDiff( date, undefined )
					: dateI18n( format, date, undefined );
			block
				.querySelector( 'a' )
				?.setAttribute( 'href', result.permalink );
		}
	);
}

function fillCategories( item: HTMLElement, result: SearchResult ) {
	item.querySelectorAll< HTMLElement >( '.wp-block-post-terms' ).forEach(
		( block ) => {
			const categories = result.categories ?? [];
			if ( ! categories.length ) {
				block.remove();
				return;
			}

			block
				.querySelectorAll( 'a, .wp-block-post-terms__separator' )
				.forEach( ( el ) => el.remove() );

			// The block's own suffix, if it has one, stays last.
			const suffix = block.querySelector(
				'.wp-block-post-terms__suffix'
			);

			categories.forEach( ( category, index ) => {
				if ( index ) {
					const separator = document.createElement( 'span' );
					separator.className = 'wp-block-post-terms__separator';
					separator.textContent = block.dataset.dmsiSeparator || ' ';
					block.insertBefore( separator, suffix );
				}

				const link = document.createElement( 'a' );
				link.setAttribute( 'href', category.url );
				link.rel = 'tag';
				link.textContent = category.name;
				block.insertBefore( link, suffix );
			} );
		}
	);
}

// Themes may style by the classes WordPress puts on each post.
function fillClasses( item: HTMLElement, result: SearchResult ) {
	const classes = item.classList;

	[ ...classes ]
		.filter( ( name ) => /^(post-\d+|category-.+|tag-.+)$/.test( name ) )
		.forEach( ( name ) => classes.remove( name ) );

	const sampleType = [ ...classes ].find( ( name ) =>
		name.startsWith( 'type-' )
	);
	if (
		sampleType &&
		result.post_type &&
		sampleType !== `type-${ result.post_type }`
	) {
		classes.replace( sampleType.slice( 5 ), result.post_type );
		classes.replace( sampleType, `type-${ result.post_type }` );
	}

	if ( ! result.featured_image_url ) {
		classes.remove( 'has-post-thumbnail' );
	}

	classes.add(
		`post-${ result.post_id }`,
		...( result.categories ?? [] ).map( ( c ) => `category-${ c.slug }` )
	);
}
