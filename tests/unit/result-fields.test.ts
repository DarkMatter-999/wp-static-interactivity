import { describe, expect, it } from 'vitest';
import { fillResult } from '../../assets/src/js/lib/result-fields';

// One copied result, as rendered for the sample post.
const SAMPLE = `<li class="wp-block-post post-9 post type-post status-publish category-sample">
	<figure class="wp-block-post-featured-image"><a href="/sample/"><img src="/sample.png" alt="Sample"></a></figure>
	<div class="wp-block-post-date" data-dmsi-format="M j, Y"><a href="/sample/"><time datetime="2020-01-01T00:00:00+00:00">Jan 1, 2020</time></a></div>
	<div class="wp-block-post-date" id="modified"><time>Updated</time></div>
	<h2 class="wp-block-post-title"><a href="/sample/">Sample</a></h2>
	<div class="wp-block-post-content">Sample body</div>
	<div class="wp-block-post-author-name">Sample author</div>
	<div class="taxonomy-category wp-block-post-terms" data-dmsi-separator=" / "><a href="/c/sample/" rel="tag">Sample</a></div>
	<div class="taxonomy-post_tag wp-block-post-terms"><a href="/t/sample/">Tag</a></div>
</li>`;

const RESULT = {
	post_id: 5,
	title: 'Real',
	excerpt: 'Real excerpt',
	featured_image_url: '/real.png',
	permalink: '/real/',
	post_type: 'post',
	published_at: '2026-12-04T10:00:00+00:00',
	categories: [
		{ name: 'Projects', slug: 'projects', url: '/c/projects/' },
		{ name: 'Code', slug: 'code', url: '/c/code/' },
	],
};

function fill( result: object ) {
	const host = document.createElement( 'ul' );
	host.innerHTML = SAMPLE;
	const item = host.firstElementChild as HTMLElement;
	fillResult( item, { ...RESULT, ...result } );
	return item;
}

const hrefs = ( item: Element, selector: string ) =>
	[ ...item.querySelectorAll( selector ) ].map( ( a ) =>
		a.getAttribute( 'href' )
	);

describe( 'fillResult', () => {
	it( "writes the result's own date in the block's format", () => {
		const item = fill( {} );
		const time = item.querySelector( 'time' )!;

		expect( time.textContent ).toBe( 'Dec 4, 2026' );
		expect( time.getAttribute( 'datetime' ) ).toBe( RESULT.published_at );
		expect( hrefs( item, '.wp-block-post-date a' ) ).toEqual( [
			'/real/',
		] );
	} );

	it( "writes the result's own categories", () => {
		const terms = fill( {} ).querySelector( '.taxonomy-category' )!;

		expect( terms.textContent ).toBe( 'Projects / Code' );
		expect( hrefs( terms, 'a' ) ).toEqual( [ '/c/projects/', '/c/code/' ] );
	} );

	it( 'leaves nothing behind from the sample post', () => {
		const item = fill( {} );

		expect( item.textContent ).not.toMatch( /Sample|Updated|Tag/ );
		expect( hrefs( item, 'h2 a, figure a' ) ).toEqual( [
			'/real/',
			'/real/',
		] );
		expect( item.querySelector( 'img' )!.alt ).toBe( 'Real' );
		expect( item.className ).toBe(
			'wp-block-post post type-post status-publish post-5 category-projects category-code'
		);
	} );

	it( 'removes what an old index row cannot fill', () => {
		const item = fill( {
			published_at: null,
			categories: undefined,
			featured_image_url: null,
		} );

		expect(
			item.querySelector(
				'.wp-block-post-date, .wp-block-post-terms, figure'
			)
		).toBeNull();
	} );
} );
