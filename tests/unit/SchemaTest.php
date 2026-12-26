<?php
/**
 * Tests for database schema versioning.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

use DM_Static_Interactivity\Schema;

defined( 'SI_PLUGIN_PATH' ) || define( 'SI_PLUGIN_PATH', dirname( __DIR__, 2 ) . '/' );

if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		public function __construct( public $code = '', public $message = '', public $data = null ) {}
		public function get_error_message() {
			return $this->message;
		}
		public function get_error_data() {
			return $this->data;
		}
	}
}

function is_wp_error( $value ) {
	return $value instanceof WP_Error;
}
function get_option( $name, $fallback = false ) {
	return 'configured';
}
function wp_json_encode( $data ) {
	return json_encode( $data );
}
function wp_remote_request( $url, $args ) {
	$GLOBALS['si_requests'][] = $url;
	return $GLOBALS['si_response'];
}
function wp_remote_retrieve_response_code( $response ) {
	return $response['code'];
}
function wp_remote_retrieve_body( $response ) {
	return json_encode( $response['body'] );
}

require_once SI_PLUGIN_PATH . 'include/helpers/autoloader.php';

function si_respond( int $code, $body ): void {
	$GLOBALS['si_response'] = array(
		'code' => $code,
		'body' => $body,
	);
}

test( 'migrations are numbered without gaps and each records its version', function () {
	$migrations = Schema::migrations();

	expect( array_keys( $migrations ) )->toBe( range( 1, count( $migrations ) ) );
	foreach ( $migrations as $version => $sql ) {
		expect( $sql )->toContain( "INSERT INTO public.dm_si_schema (version) VALUES ($version)" );
	}
} );

test( 'reads the applied version from the database', function () {
	si_respond( 200, array( array( 'version' => 3 ) ) );

	expect( Schema::current_version() )->toBe( 3 );
} );

test( 'a database without the version table is at version 0', function ( string $code ) {
	si_respond( 404, array( 'code' => $code ) );

	expect( Schema::current_version() )->toBe( 0 );
} )->with( array( 'PGRST205', '42P01' ) );

test( 'other failures are errors, not version 0', function () {
	si_respond( 401, array( 'message' => 'Invalid API key' ) );

	expect( Schema::current_version() )->toBeInstanceOf( WP_Error::class );
} );

test( 'pending SQL holds only the migrations not yet applied', function () {
	$latest = Schema::latest_version();

	expect( Schema::pending_sql( 0 ) )->toContain( 'CREATE TABLE IF NOT EXISTS public.search_index' )
		->and( Schema::pending_sql( $latest ) )->toBe( '' );
} );
