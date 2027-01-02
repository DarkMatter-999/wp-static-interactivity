<?php
/**
 * Syncs published posts/pages to a Supabase search_index table and serves
 * search results from Supabase on the front end.
 *
 * @package DM_Static_Interactivity
 */

namespace DM_Static_Interactivity;

use DM_Static_Interactivity\Traits\Singleton;

/**
 * Search class.
 *
 * @since 1.0.0
 */
class Search {
	use Singleton;

	/**
	 * Post types that get synced to the Supabase search index.
	 *
	 * @var string[]
	 */
	const SYNCED_POST_TYPES = array( 'post', 'page' );

	/**
	 * Constructor for the Search class.
	 *
	 * @return void
	 */
	private function __construct() {
		add_action( 'pre_get_posts', array( $this, 'handle_search_page_query' ) );
		add_action( 'save_post', array( $this, 'schedule_post_sync' ), 10, 2 );
		add_action( 'dm_si_sync_post_to_supabase', array( $this, 'sync_post_to_supabase' ) );
		add_action( 'before_delete_post', array( $this, 'delete_post_from_supabase' ), 10, 1 );
		add_action( 'wp_trash_post', array( $this, 'delete_post_from_supabase' ), 10, 1 );
		add_action( 'render_block', array( $this, 'override_search_loop' ), 10, 2 );
		add_action( 'wp_ajax_dm_si_replace_index', array( $this, 'ajax_replace_index' ) );
		add_filter( 'template_include', array( $this, 'load_search_template' ) );
	}

	/**
	 * Normalize the main query when visiting /<slug>/?s=query.
	 *
	 * WordPress sees both pagename and s query vars, which conflict and cause a 404.
	 * This strips the page portion so the query becomes a clean search query.
	 *
	 * @param \WP_Query $query The query object.
	 *
	 * @return void
	 */
	public function handle_search_page_query( $query ) {
		if ( ! $query->is_main_query() ) {
			return;
		}

		$search_slug = Options::search_slug();
		$pagename    = $query->get( 'pagename' );
		$s           = $query->get( 's' );

		if ( $pagename !== $search_slug || empty( $s ) ) {
			return;
		}

		$query->is_page     = false;
		$query->is_search   = true;
		$query->is_singular = false;
		$query->set( 'pagename', null );
		$query->set( 'page_id', null );
		$query->set( 's', $s );
	}

	/**
	 * Check if the current page is the designated search page.
	 *
	 * @return bool
	 */
	public static function is_search_page() {
		$search_slug = Options::search_slug();
		if ( ! $search_slug || ! is_page() ) {
			return false;
		}
		$page = get_queried_object();
		return $page instanceof \WP_Post && $page->post_name === $search_slug;
	}

	/**
	 * Override the template for the search page.
	 *
	 * Loads the theme's search template instead of the page template.
	 *
	 * @param string $template The path to the template file.
	 *
	 * @return string
	 */
	public function load_search_template( $template ) {
		if ( ! self::is_search_page() ) {
			return $template;
		}

		global $wp_query;

		$search_query = isset( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- this is a public search query, not a sensitive action.

		$wp_query->is_search   = true;
		$wp_query->is_page     = false;
		$wp_query->is_singular = false;
		$wp_query->set( 's', $search_query );

		return get_search_template();
	}

	/**
	 * Schedule an async Supabase sync for a saved post instead of doing it
	 * inline on save_post, so a slow/unreachable Supabase never holds up
	 * saving content in wp-admin.
	 *
	 * @param int      $post_id Post ID.
	 * @param \WP_Post $post    Post object.
	 *
	 * @return void
	 */
	public function schedule_post_sync( $post_id, $post ) {
		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
			return;
		}

		if ( wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
			return;
		}

		if ( ! in_array( $post->post_type, self::SYNCED_POST_TYPES, true ) ) {
			return;
		}

		if ( ! wp_next_scheduled( 'dm_si_sync_post_to_supabase', array( $post_id ) ) ) {
			wp_schedule_single_event( time(), 'dm_si_sync_post_to_supabase', array( $post_id ) );
		}
	}

	/**
	 * Sync post data to Supabase. Runs on the dm_si_sync_post_to_supabase
	 * cron event scheduled by schedule_post_sync(), not directly on save_post.
	 *
	 * @param int $post_id Post ID.
	 *
	 * @return void
	 */
	public function sync_post_to_supabase( $post_id ) {
		$post = get_post( $post_id );

		if ( ! $post ) {
			return;
		}

		// Password-protected content must not reach the public index, and the
		// page that shows the results is not one.
		if ( 'publish' !== $post->post_status || '' !== $post->post_password || self::is_search_page_post( $post ) ) {
			$this->delete_post_from_supabase( $post_id );
			return;
		}

		$response = Supabase_API::request(
			'search_index',
			'POST',
			self::build_search_index_row( $post ),
			array(
				'Prefer' => 'resolution=merge-duplicates,return=representation',
			)
		);

		if ( is_wp_error( $response ) ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- intentional: surface sync failures since this runs in the background with no admin-visible feedback.
			error_log( '[DM Static Interactivity] Failed to sync post ' . $post_id . ' to Supabase: ' . $response->get_error_message() );
		}
	}

	/**
	 * Whether a post is the page the search results are shown on.
	 *
	 * @param \WP_Post $post Post object.
	 *
	 * @return bool
	 */
	private static function is_search_page_post( $post ) {
		return 'page' === $post->post_type && Options::search_slug() === $post->post_name;
	}

	/**
	 * Delete post data from Supabase when a post is deleted or trashed.
	 *
	 * @param int $post_id Post ID.
	 *
	 * @return void
	 */
	public function delete_post_from_supabase( $post_id ) {
		$endpoint = 'search_index?post_id=eq.' . intval( $post_id );

		Supabase_API::request( $endpoint, 'DELETE' );
	}

	/**
	 * Build the Supabase search_index row for a post.
	 *
	 * @param \WP_Post $post Post object.
	 *
	 * @return array
	 */
	private static function build_search_index_row( $post ) {
		$featured_image_url = get_the_post_thumbnail_url( $post->ID, 'full' );
		$permalink          = get_permalink( $post->ID );
		$parsed_url         = wp_parse_url( $permalink );
		$relative_permalink = isset( $parsed_url['path'] ) ? $parsed_url['path'] : '/';

		$relative_featured_image_url = null;
		if ( $featured_image_url ) {
			$parsed_featured             = wp_parse_url( $featured_image_url );
			$relative_featured_image_url = isset( $parsed_featured['path'] ) ? $parsed_featured['path'] : $featured_image_url;
		}

		$categories = array();
		foreach ( get_the_category( $post->ID ) as $category ) {
			$categories[] = array(
				'name' => html_entity_decode( $category->name, ENT_QUOTES, 'UTF-8' ),
				'slug' => $category->slug,
				'url'  => wp_parse_url( get_category_link( $category->term_id ), PHP_URL_PATH ),
			);
		}

		$row = array(
			'post_id'            => $post->ID,
			'post_type'          => $post->post_type,
			'published_at'       => gmdate( 'Y-m-d\TH:i:s\Z', strtotime( $post->post_date_gmt . ' UTC' ) ),
			'categories'         => $categories,
			'title'              => $post->post_title,
			'excerpt'            => wp_strip_all_tags( $post->post_excerpt ? $post->post_excerpt : wp_trim_words( $post->post_content, apply_filters( 'excerpt_length', 55 ) ) ),
			'featured_image_url' => $relative_featured_image_url,
			'permalink'          => $relative_permalink,
		);

		/**
		 * Filters a row before it is written to the search index.
		 *
		 * A key added here needs a matching column in the search_index table,
		 * or Supabase rejects the write.
		 *
		 * @param array    $row  Column => value.
		 * @param \WP_Post $post The post being indexed.
		 */
		return apply_filters( 'dm_si_search_index_row', $row, $post );
	}

	/**
	 * The posts that belong in the search index: published, without a password,
	 * other than the search page.
	 *
	 * @param int $limit  Posts to return.
	 * @param int $offset Posts to skip.
	 *
	 * @return \WP_Query Holds post IDs.
	 */
	public static function query_indexable_posts( $limit, $offset = 0 ) {
		$search_page = get_page_by_path( Options::search_slug() );

		return new \WP_Query(
			array(
				'post_type'      => self::SYNCED_POST_TYPES,
				'post_status'    => 'publish',
				'has_password'   => false,
				'post__not_in'   => $search_page ? array( $search_page->ID ) : array(), // phpcs:ignore WordPressVIPMinimum.Performance.WPQueryParams.PostNotIn_post__not_in -- one ID, on an admin-only query.
				'posts_per_page' => $limit,
				'offset'         => $offset,
				'orderby'        => 'ID',
				'order'          => 'ASC',
				'fields'         => 'ids',
			)
		);
	}

	/**
	 * Process a batch for the replace-index AJAX action.
	 *
	 * @return void
	 */
	public function ajax_replace_index() {
		check_ajax_referer( 'dm_si_replace_index' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( 'Insufficient permissions.' );
		}

		$offset = isset( $_POST['offset'] ) ? intval( $_POST['offset'] ) : 0;

		if ( 0 === $offset ) {
			$version = Schema::current_version();
			if ( is_wp_error( $version ) || $version < Schema::latest_version() ) {
				wp_send_json_error( 'Run the pending database SQL first (see Database Schema).' );
			}

			if ( get_transient( 'dm_si_replace_index_lock' ) ) {
				wp_send_json_error( 'A search index rebuild is already in progress. Please wait for it to finish.' );
			}
			set_transient( 'dm_si_replace_index_lock', true, 5 * MINUTE_IN_SECONDS );

			$delete_result = Supabase_API::request(
				'search_index?post_id=gte.0',
				'DELETE'
			);

			if ( is_wp_error( $delete_result ) ) {
				delete_transient( 'dm_si_replace_index_lock' );
				// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- intentional: surface sync failures in background context.
				error_log( '[DM Static Interactivity] Failed to clear search index: ' . $delete_result->get_error_message() );
				wp_send_json_error( 'Failed to clear existing search index. Please check your Supabase configuration and try again.' );
			}
		}

		$query = self::query_indexable_posts( 50, $offset );

		$post_ids = $query->posts;
		$total    = (int) $query->found_posts;

		if ( empty( $post_ids ) ) {
			delete_transient( 'dm_si_replace_index_lock' );
			wp_send_json_success(
				array(
					'count' => 0,
					'total' => $total,
					'more'  => false,
				)
			);
		}

		$data = array();
		foreach ( $post_ids as $post_id ) {
			$data[] = self::build_search_index_row( get_post( $post_id ) );
		}

		$response = Supabase_API::request(
			'search_index',
			'POST',
			$data,
			array(
				'Prefer' => 'resolution=merge-duplicates,return=representation',
			)
		);

		$more = count( $post_ids ) >= 50;

		if ( ! $more || is_wp_error( $response ) ) {
			delete_transient( 'dm_si_replace_index_lock' );
		}

		if ( is_wp_error( $response ) ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- surface the real error for debugging without exposing infra details to the AJAX response.
			error_log( '[DM Static Interactivity] Search index rebuild failed at offset ' . $offset . ': ' . $response->get_error_message() );
			wp_send_json_error( 'Failed to sync search index. Please check your Supabase configuration and try again.' );
		}

		wp_send_json_success(
			array(
				'count' => count( $post_ids ),
				'total' => $total,
				'more'  => $more,
			)
		);
	}

	/**
	 * Override the search query block on search results pages.
	 *
	 * Replaces the default query block with a custom element that fetches results
	 * from Supabase and renders them using the theme's template structure.
	 *
	 * @param string $block_content The block content.
	 * @param array  $block         The block data.
	 *
	 * @return string
	 */
	public function override_search_loop( $block_content, $block ) {
		if ( 'core/search' === $block['blockName'] ) {
			$home_url      = home_url( '/' );
			$search_slug   = Options::search_slug();
			$search_url    = home_url( "/$search_slug/" );
			$block_content = str_replace( 'action="' . esc_url( $home_url ) . '"', 'action="' . esc_url( $search_url ) . '"', $block_content );
			$block_content = str_replace( 'action="/"', 'action="/' . $search_slug . '/"', $block_content );
		}

		if ( 'core/query' === $block['blockName'] && ( is_search() || self::is_search_page() ) ) {

			$is_main_query = false;
			if ( isset( $block['attrs']['query']['inherit'] ) && $block['attrs']['query']['inherit'] ) {
				$is_main_query = true;
			} elseif ( isset( $block['attrs']['namespace'] ) && 'core/search' === $block['attrs']['namespace'] ) {
				$is_main_query = true;
			}

			if ( $is_main_query ) {
				$saved_posts      = $GLOBALS['wp_query']->posts;
				$saved_post_count = $GLOBALS['wp_query']->post_count;
				$saved_max_pages  = $GLOBALS['wp_query']->max_num_pages;

				$template_post  = self::get_sample_post();
				$template_posts = array( $template_post );

				$GLOBALS['wp_query']->posts         = $template_posts;
				$GLOBALS['wp_query']->post_count    = count( $GLOBALS['wp_query']->posts );
				$GLOBALS['wp_query']->max_num_pages = 1;

				remove_action( 'render_block', array( $this, 'override_search_loop' ), 10 );
				add_filter( 'render_block_core/post-date', array( $this, 'mark_date_block' ), 10, 2 );
				add_filter( 'render_block_core/post-terms', array( $this, 'mark_terms_block' ), 10, 2 );

				try {
					$query_block   = new \WP_Block( $block );
					$template_html = $query_block->render();
				} finally {
					add_action( 'render_block', array( $this, 'override_search_loop' ), 10, 2 );
					remove_filter( 'render_block_core/post-date', array( $this, 'mark_date_block' ), 10 );
					remove_filter( 'render_block_core/post-terms', array( $this, 'mark_terms_block' ), 10 );

					$GLOBALS['wp_query']->posts         = $saved_posts;
					$GLOBALS['wp_query']->post_count    = $saved_post_count;
					$GLOBALS['wp_query']->max_num_pages = $saved_max_pages;
				}

				/**
				 * Filters the markup the browser copies for each search result.
				 *
				 * @param string $template_html Rendered Query Loop with one sample post.
				 * @param array  $block         The parsed Query Loop block.
				 */
				$template_html = apply_filters( 'dm_si_search_template_html', $template_html, $block );

				ob_start();
				?>
				<dmsi-search>
					<template>
						<?php echo $template_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- HTML rendered by WP_Block::render() which escapes its own output. ?>
					</template>
					<div class="supabase-search-results wp-block-query alignwide">
						<div class="wp-block-group has-text-align-center" style="padding:2rem 0"><p>Searching...</p></div>
					</div>
				</dmsi-search>
				<?php
				return ob_get_clean();
			}
		}

		return $block_content;
	}

	/**
	 * Record a Date block's format, so the browser can write each result's date.
	 * A modified date is left unmarked: the index does not hold it.
	 *
	 * @param string $block_content Rendered block.
	 * @param array  $block         Parsed block.
	 *
	 * @return string
	 */
	public function mark_date_block( $block_content, $block ) {
		$attrs = $block['attrs'];
		$field = $attrs['metadata']['bindings']['datetime']['args']['field'] ?? $attrs['displayType'] ?? 'date';

		if ( 'modified' === $field ) {
			return $block_content;
		}

		$format = empty( $attrs['format'] ) ? get_option( 'date_format' ) : $attrs['format'];

		return self::set_first_tag_attribute( $block_content, 'data-dmsi-format', $format );
	}

	/**
	 * Record a Terms block's separator.
	 *
	 * @param string $block_content Rendered block.
	 * @param array  $block         Parsed block.
	 *
	 * @return string
	 */
	public function mark_terms_block( $block_content, $block ) {
		$separator = empty( $block['attrs']['separator'] ) ? ' ' : $block['attrs']['separator'];

		return self::set_first_tag_attribute( $block_content, 'data-dmsi-separator', $separator );
	}

	/**
	 * Set an attribute on the first tag of a block's markup.
	 *
	 * @param string $html  Block markup.
	 * @param string $name  Attribute name.
	 * @param string $value Attribute value.
	 *
	 * @return string
	 */
	private static function set_first_tag_attribute( $html, $name, $value ) {
		$tags = new \WP_HTML_Tag_Processor( $html );
		if ( $tags->next_tag() ) {
			$tags->set_attribute( $name, $value );
		}
		return $tags->get_updated_html();
	}

	/**
	 * The post whose rendered markup is copied for every result. A post with a
	 * featured image is best, so the copy has every element to fill.
	 *
	 * @return \WP_Post
	 */
	private static function get_sample_post() {
		foreach ( self::SYNCED_POST_TYPES as $post_type ) {
			$posts = get_posts(
				array(
					'post_type'      => $post_type,
					'post_status'    => 'publish',
					'has_password'   => false,
					'posts_per_page' => 1,
					'meta_key'       => '_thumbnail_id', //phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- only one post is needed.
				)
			);
			if ( $posts ) {
				return $posts[0];
			}
		}

		return self::get_dummy_post();
	}

	/**
	 * Get a dummy WP_Post to use as a template placeholder when no real posts exist.
	 *
	 * @return \WP_Post
	 */
	private static function get_dummy_post() {
		return new \WP_Post(
			(object) array(
				'ID'            => 0,
				'post_title'    => __( 'Search Result', 'dm-static-interactivity' ),
				'post_excerpt'  => '',
				'post_content'  => '',
				'post_type'     => 'post',
				'post_status'   => 'publish',
				'post_author'   => 0,
				'post_date'     => current_time( 'mysql' ),
				'post_date_gmt' => current_time( 'mysql', true ),
				'filter'        => 'raw',
			)
		);
	}
}
