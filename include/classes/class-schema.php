<?php
/**
 * Versioned Supabase database schema.
 *
 * @package DM_Static_Interactivity
 */

namespace DM_Static_Interactivity;

use WP_Error;

/**
 * Schema changes are numbered SQL files in include/migrations/, and each one
 * records its own number in the dm_si_schema table. The REST API cannot run
 * SQL, so the site owner pastes the pending files into the Supabase SQL editor.
 *
 * To change the schema, add the next file (002-name.sql) ending with its
 * INSERT into dm_si_schema. Never edit a file that has been released.
 *
 * @since 1.1.0
 */
class Schema {

	/**
	 * Every migration, in order.
	 *
	 * @return array<int,string> Version => SQL.
	 */
	public static function migrations() {
		$migrations = array();

		foreach ( glob( SI_PLUGIN_PATH . 'include/migrations/*.sql' ) as $file ) {
			$migrations[ (int) basename( $file ) ] = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a local file shipped with the plugin.
		}

		ksort( $migrations );

		return $migrations;
	}

	/**
	 * The version this copy of the plugin expects.
	 *
	 * @return int
	 */
	public static function latest_version() {
		return (int) array_key_last( self::migrations() );
	}

	/**
	 * The version applied to the database. 0 when it has never been recorded.
	 *
	 * @return int|WP_Error
	 */
	public static function current_version() {
		$rows = Supabase_API::request( 'dm_si_schema?select=version&order=version.desc&limit=1' );

		if ( is_wp_error( $rows ) ) {
			$data = $rows->get_error_data();
			// The version table does not exist (PostgREST and Postgres codes).
			if ( isset( $data['code'] ) && in_array( $data['code'], array( 'PGRST205', '42P01' ), true ) ) {
				return 0;
			}
			return $rows;
		}

		return isset( $rows[0]['version'] ) ? (int) $rows[0]['version'] : 0;
	}

	/**
	 * SQL for the migrations above a version.
	 *
	 * @param int $from Applied version.
	 *
	 * @return string Empty when nothing is pending.
	 */
	public static function pending_sql( $from ) {
		$pending = array_filter(
			self::migrations(),
			fn( $version ) => $version > $from,
			ARRAY_FILTER_USE_KEY
		);

		return implode( "\n", $pending );
	}
}
