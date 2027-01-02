<?php
/**
 * Tests for the row written to the search index.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

use DM_Static_Interactivity\Search;

defined( 'SI_PLUGIN_PATH' ) || define( 'SI_PLUGIN_PATH', dirname( __DIR__, 2 ) . '/' );
require_once SI_PLUGIN_PATH . 'include/helpers/autoloader.php';

function get_the_post_thumbnail_url() {
	return false;
}
function get_permalink() {
	return 'https://example.test/real/';
}
function wp_parse_url( $url, $component = -1 ) {
	return parse_url( $url, $component );
}
function wp_strip_all_tags( $text ) {
	return strip_tags( $text );
}
function get_the_category() {
	return array( (object) array( 'term_id' => 3, 'name' => 'Q &amp; A', 'slug' => 'qa' ) );
}
function get_category_link() {
	return 'https://example.test/category/qa/';
}
function apply_filters( $name, $value ) {
	return $value;
}

test( 'an index row carries the type, date and categories', function () {
	$method = new ReflectionMethod( Search::class, 'build_search_index_row' );

	$row = $method->invoke(
		null,
		(object) array(
			'ID'            => 5,
			'post_title'    => 'Real',
			'post_excerpt'  => 'Excerpt',
			'post_type'     => 'post',
			'post_date_gmt' => '2026-12-04 10:00:00',
		)
	);

	expect( $row['post_type'] )->toBe( 'post' )
		->and( $row['published_at'] )->toBe( '2026-12-04T10:00:00Z' )
		->and( $row['categories'] )->toBe(
			array(
				array(
					'name' => 'Q & A',
					'slug' => 'qa',
					'url'  => '/category/qa/',
				),
			)
		);
} );
