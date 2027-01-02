<?php
/**
 * Tests for pushing comments to Supabase.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

use DM_Static_Interactivity\Comments;

require_once __DIR__ . '/stubs.php';

function get_comments( $args ) {
	return empty( $args['count'] ) ? $GLOBALS['si_comments'] : count( $GLOBALS['si_comments'] );
}
function get_post( $id ) {
	return $GLOBALS['si_post'] ?? (object) array( 'post_password' => 9 === (int) $id ? 'secret' : '' );
}
function get_comment_meta( $id ) {
	return $GLOBALS['si_meta'][ $id ] ?? '';
}
function update_comment_meta( $id, $key, $value ) {
	$GLOBALS['si_meta'][ $id ] = $value;
}
function delete_comment_meta( $id ) {
	unset( $GLOBALS['si_meta'][ $id ] );
}

function si_comment( int $id, int $post_id ): object {
	return (object) array(
		'comment_ID'           => $id,
		'comment_post_ID'      => $post_id,
		'comment_author'       => 'A',
		'comment_author_email' => 'a@example.test',
		'comment_content'      => 'Hi',
		'comment_date_gmt'     => '2026-12-04 10:00:00',
		'comment_approved'     => '1',
	);
}

function si_push( array $comments, array $meta, array ...$responses ): array {
	$GLOBALS['si_comments']  = $comments;
	$GLOBALS['si_meta']      = $meta;
	$GLOBALS['si_requests']  = array();
	$GLOBALS['si_responses'] = array_map(
		fn( $body ) => array( 'code' => 200, 'body' => $body ),
		$responses
	);

	$sync = ( new ReflectionClass( Comments::class ) )->newInstanceWithoutConstructor();

	return $sync->push_comments_chunk();
}

test( 'Supabase assigns the id of a new comment and WordPress stores it', function () {
	$result = si_push( array( si_comment( 5, 1 ) ), array(), array( array( 'id' => 77 ) ) );

	expect( $GLOBALS['si_requests'][0]['method'] )->toBe( 'POST' )
		->and( $GLOBALS['si_requests'][0]['body'] )->not->toHaveKey( 'id' )
		->and( $GLOBALS['si_meta'] )->toBe( array( 5 => 77 ) )
		->and( $result['pushed'] )->toBe( 1 );
} );

test( 'an already linked comment is updated without sending an id', function () {
	si_push( array( si_comment( 5, 1 ) ), array( 5 => 40 ), array( array( 'id' => 40 ) ) );

	expect( $GLOBALS['si_requests'] )->toHaveCount( 1 )
		->and( $GLOBALS['si_requests'][0]['url'] )->toContain( 'comments?id=eq.40' )
		->and( $GLOBALS['si_requests'][0]['body'] )->not->toHaveKey( 'id' );
} );

test( 'a link to a missing row is replaced with a new one', function () {
	si_push( array( si_comment( 5, 1 ) ), array( 5 => 40 ), array(), array( array( 'id' => 78 ) ) );

	expect( $GLOBALS['si_meta'] )->toBe( array( 5 => 78 ) );
} );

test( 'comments on a password-protected post are withdrawn, not pushed', function () {
	si_push( array( si_comment( 5, 9 ), si_comment( 6, 9 ) ), array( 5 => 40 ), array() );

	expect( $GLOBALS['si_requests'] )->toHaveCount( 1 )
		->and( $GLOBALS['si_requests'][0]['method'] )->toBe( 'DELETE' )
		->and( $GLOBALS['si_meta'] )->toBe( array() );
} );
