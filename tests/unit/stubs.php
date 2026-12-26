<?php
/**
 * WordPress stubs for tests that talk to the Supabase API.
 *
 * @package DM_Static_Interactivity
 */

// phpcs:ignoreFile -- tests stub the few WordPress functions they need.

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
	return $GLOBALS['si_options'][ $name ] ?? 'configured';
}
function wp_json_encode( $data ) {
	return json_encode( $data );
}
function wp_remote_request( $url, $args ) {
	$GLOBALS['si_requests'][] = array(
		'method' => $args['method'],
		'url'    => $url,
		'body'   => isset( $args['body'] ) ? json_decode( $args['body'], true ) : null,
	);
	return empty( $GLOBALS['si_responses'] ) ? $GLOBALS['si_response'] : array_shift( $GLOBALS['si_responses'] );
}
function wp_remote_retrieve_response_code( $response ) {
	return $response['code'];
}
function wp_remote_retrieve_body( $response ) {
	return json_encode( $response['body'] );
}

require_once SI_PLUGIN_PATH . 'include/helpers/autoloader.php';
