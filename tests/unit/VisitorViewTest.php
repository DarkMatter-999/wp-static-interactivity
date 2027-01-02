<?php
/**
 * Tests for what a static page shows its visitors.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

use DM_Static_Interactivity\Comments;
use DM_Static_Interactivity\Options;

require_once __DIR__ . '/stubs.php';

function get_current_user_id() {
	return $GLOBALS['si_user'];
}
function wp_set_current_user( $id ) {
	$GLOBALS['si_user'] = $id;
}

function si_render_as_visitor( callable $render ) {
	return ( new ReflectionMethod( Comments::class, 'render_as_visitor' ) )->invoke( null, $render );
}

test( 'the comment form is rendered as a visitor and the user is restored', function () {
	$GLOBALS['si_user'] = 3;

	expect( si_render_as_visitor( fn() => 'user ' . get_current_user_id() ) )->toBe( 'user 0' )
		->and( $GLOBALS['si_user'] )->toBe( 3 );
} );

test( 'the user is restored when rendering fails', function () {
	$GLOBALS['si_user'] = 3;

	expect( fn() => si_render_as_visitor( fn() => throw new RuntimeException() ) )->toThrow( RuntimeException::class )
		->and( $GLOBALS['si_user'] )->toBe( 3 );
} );

test( 'an unticked suggestions box is off, as a boolean', function () {
	$GLOBALS['si_options'] = array( 'dm_si_enable_suggestions' => '' );
	expect( Options::suggestions_enabled() )->toBeFalse();

	$GLOBALS['si_options'] = array( 'dm_si_enable_suggestions' => '1' );
	expect( Options::suggestions_enabled() )->toBeTrue();

	$GLOBALS['si_options'] = array();
} );
