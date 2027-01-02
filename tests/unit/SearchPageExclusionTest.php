<?php
/**
 * Tests that the page hosting the results is not a result itself.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

use DM_Static_Interactivity\Search;

require_once __DIR__ . '/stubs.php';

function get_page_by_path( $path ) {
	return 'search' === $path ? (object) array( 'ID' => 12 ) : null;
}

class WP_Query {
	public function __construct( public array $args ) {}
}

test( 'the search page is removed from the index instead of synced', function () {
	$GLOBALS['si_options']   = array( 'dm_si_search_slug' => 'search' );
	$GLOBALS['si_requests']  = array();
	$GLOBALS['si_responses'] = array( array( 'code' => 200, 'body' => array() ) );
	$GLOBALS['si_post']      = (object) array(
		'ID'            => 12,
		'post_type'     => 'page',
		'post_name'     => 'search',
		'post_status'   => 'publish',
		'post_password' => '',
	);

	( new ReflectionClass( Search::class ) )->newInstanceWithoutConstructor()->sync_post_to_supabase( 12 );

	expect( $GLOBALS['si_requests'] )->toHaveCount( 1 )
		->and( $GLOBALS['si_requests'][0]['method'] )->toBe( 'DELETE' );
	$GLOBALS['si_options'] = array();
} );

test( 'rebuilding and counting leave the search page out', function () {
	$GLOBALS['si_options'] = array( 'dm_si_search_slug' => 'search' );

	expect( Search::query_indexable_posts( 1 )->args['post__not_in'] )->toBe( array( 12 ) );
	$GLOBALS['si_options'] = array();
} );
