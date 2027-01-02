import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = ( event: CustomEvent ) => void;

const seen: string[] = [];
const details: Record< string, any > = {};
const listeners: Array< [ string, EventListener ] > = [];

function on( name: string, handler: Handler = () => {} ) {
	const listener = ( ( event: CustomEvent ) => {
		seen.push( name );
		details[ name ] = event.detail;
		handler( event );
	} ) as EventListener;
	document.addEventListener( name, listener );
	listeners.push( [ name, listener ] );
}

function reply( body: unknown, total: number, ok = true ) {
	return {
		ok,
		json: async () => body,
		headers: { get: () => `0-0/${ total }` },
	};
}

const settle = () => new Promise( ( resolve ) => setTimeout( resolve, 20 ) );

const SEARCH = `<dmsi-search><template><div class="wp-block-query">
	<ul class="wp-block-post-template"><li class="wp-block-post"><h2><a href="#">x</a></h2></li></ul>
	</div></template><div class="supabase-search-results"></div></dmsi-search>`;

const RESULT = {
	post_id: 1,
	title: 'Hello',
	excerpt: '',
	featured_image_url: null,
	permalink: '/hello/',
};

const COMMENT = {
	id: 1,
	post_id: 1,
	author_name: 'A',
	author_email_hash: 'abc123',
	content: 'Hi',
	created_at: '2026-01-01T00:00:00Z',
	status: 'approved',
};

beforeAll( async () => {
	( window as any ).dmSISettings = {
		supabase_url: 'https://example.test',
		supabase_anon_key: 'key',
		per_page: '1',
		enable_suggestions: false,
	};
	( window as any ).dmSiCommentTemplate =
		'<div><ol class="wp-block-comment-template"><li><div class="wp-block-comment-content"></div></li></ol></div>';
	await import( '../../assets/src/js/search' );
	await import( '../../assets/src/js/comments' );
} );

beforeEach( () => {
	listeners
		.splice( 0 )
		.forEach( ( [ n, l ] ) => document.removeEventListener( n, l ) );
	seen.length = 0;
	document.body.innerHTML = '';
	window.history.replaceState( {}, '', '/search/?s=hello' );
} );

async function mount( html: string ) {
	document.body.innerHTML = html;
	await settle();
}

describe( 'search hooks', () => {
	it( 'announces loading, each item and the finished results', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [ RESULT ], 1 ) );
		on( 'dmsi:search:loading' );
		on( 'dmsi:search:item' );
		on( 'dmsi:search:results' );

		await mount( SEARCH );

		expect( seen ).toEqual( [
			'dmsi:search:loading',
			'dmsi:search:item',
			'dmsi:search:results',
		] );
		expect( details[ 'dmsi:search:item' ].result ).toEqual( RESULT );
		expect( details[ 'dmsi:search:item' ].item.textContent ).toContain(
			'Hello'
		);
		expect( details[ 'dmsi:search:results' ] ).toMatchObject( {
			query: 'hello',
			total: 1,
			page: 1,
		} );
	} );

	it( 'lets a listener replace the empty message and the title', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [], 0 ) );
		on( 'dmsi:search:title', ( e ) => {
			e.preventDefault();
			e.detail.element.textContent = 'Mine';
		} );
		on( 'dmsi:search:empty', ( e ) => {
			e.preventDefault();
			e.detail.container.innerHTML = '<p>Nothing, styled</p>';
		} );

		await mount( '<h1 class="wp-block-query-title">t</h1>' + SEARCH );

		expect(
			document.querySelector( '.wp-block-query-title' )?.textContent
		).toBe( 'Mine' );
		expect(
			document.querySelector( '.supabase-search-results' )?.textContent
		).toBe( 'Nothing, styled' );
	} );

	it( 'keeps its own messages when nobody listens', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [], 0 ) );

		await mount( SEARCH );

		expect( document.body.textContent ).toContain( 'No results found.' );
	} );

	it( 'announces errors', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [], 0, false ) );
		on( 'dmsi:search:error' );

		await mount( SEARCH );

		expect( seen ).toEqual( [ 'dmsi:search:error' ] );
	} );

	it( 'waits for the document, so deferred scripts can listen', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [ RESULT ], 1 ) );
		const state = vi
			.spyOn( document, 'readyState', 'get' )
			.mockReturnValue( 'loading' );

		await mount( SEARCH );
		on( 'dmsi:search:loading' );
		expect( seen ).toEqual( [] );

		state.mockRestore();
		document.dispatchEvent( new Event( 'DOMContentLoaded' ) );
		await settle();

		expect( seen ).toContain( 'dmsi:search:loading' );
	} );
} );

describe( 'comment hooks', () => {
	const COMMENTS = `<dmsi-comments post-id="1"><div class="supabase-comments-wrapper"></div></dmsi-comments>`;

	it( 'announces items and the list, including later pages', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [ COMMENT ], 2 ) );
		on( 'dmsi:comments:loading' );
		on( 'dmsi:comments:item' );
		on( 'dmsi:comments:render' );

		await mount( COMMENTS );

		expect( seen ).toEqual( [
			'dmsi:comments:loading',
			'dmsi:comments:item',
			'dmsi:comments:render',
		] );
		expect( details[ 'dmsi:comments:item' ].comment ).toEqual( COMMENT );

		seen.length = 0;
		document.querySelector< HTMLButtonElement >( 'button' )!.click();
		await settle();

		expect( seen ).toEqual( [
			'dmsi:comments:item',
			'dmsi:comments:render',
		] );
		expect( document.querySelectorAll( 'li' ) ).toHaveLength( 2 );
	} );

	it( 'never asks for email addresses and takes avatars from the hash', async () => {
		const urls: string[] = [];
		vi.stubGlobal( 'fetch', async ( url: string ) => {
			urls.push( url );
			return reply( [ COMMENT ], 2 );
		} );
		( window as any ).dmSiCommentTemplate =
			'<div><ol class="wp-block-comment-template"><li><div class="wp-block-avatar"><img></div></li></ol></div>';

		await mount( COMMENTS );
		document.querySelector< HTMLButtonElement >( 'button' )!.click();
		await settle();

		expect( urls ).toHaveLength( 2 );
		for ( const url of urls ) {
			const select = new URL( url ).searchParams.get( 'select' ) ?? '';
			expect( select.split( ',' ) ).toContain( 'author_email_hash' );
			expect( select.split( ',' ) ).not.toContain( 'author_email' );
		}
		expect( document.querySelector( 'img' )?.src ).toContain(
			'/avatar/abc123?'
		);
	} );

	it( 'lets a listener replace the error message', async () => {
		vi.stubGlobal( 'fetch', async () => reply( [], 0, false ) );
		on( 'dmsi:comments:error', ( e ) => {
			e.preventDefault();
			e.detail.container.innerHTML = '<p>Styled error</p>';
		} );

		await mount( COMMENTS );

		expect( document.body.textContent?.trim() ).toBe( 'Styled error' );
	} );
} );
