<?php
/**
 * WP EASY PAY
 *
 * PHP version 7
 *
 * @category Wordpress_Plugin
 * @package  WP_Easy_Pay
 * @author   Author <contact@apiexperts.io>
 * @license  https://www.gnu.org/licenses/gpl-2.0.html GPL-2.0-or-later
 * @link     http://wpeasypay.com/
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'init', 'wpep_create_payment_forms_post_type' );
add_filter( 'manage_wp_easy_pay_posts_columns', 'wpep_modify_column_names_payment_forms' );
add_action( 'manage_wp_easy_pay_posts_custom_column', 'wpep_add_columns_data_add_form', 10, 2 );
add_action( 'init', 'wpep_create_reports_post_type' );
add_filter( 'manage_wpep_reports_posts_columns', 'wpep_modify_column_names_reports' );
add_action( 'manage_wpep_reports_posts_custom_column', 'wpep_add_columns_data_reports', 9, 2 );
add_filter( 'wp_untrash_post_status', 'wpep_reports_restore_to_publish', 10, 3 );
add_action( 'admin_menu', 'wpep_add_submenu' );
add_action( 'admin_enqueue_scripts', 'wpep_onboarding_admin_assets', 5 );
add_action( 'admin_head', 'wpep_onboarding_admin_head_preconnect', 1 );
require_once WPEP_ROOT_PATH . 'modules/onboarding/onboarding-screen.php';
add_action( 'post_edit_form_tag', 'wpep_post_edit_form_tag' );
add_action( 'init', 'wpep_maybe_set_global_default_after_option', 20 );
add_action( 'wp_ajax_wpep_reset_donation_goal', 'wpep_reset_donation_goal' );
add_filter( 'cron_schedules', 'wpep_email_payment_summary_cron_schedules' );
add_action( 'wpep_email_payment_summary_cron_job_hook', 'wpep_email_payment_summary_cron_job' );
add_action( 'wp_ajax_wpep_restore_confirm', 'funct_wpep_restore_confirm' );
add_action( 'wp_ajax_wpep_delete_confirm', 'funct_wpep_delete_confirm' );
add_action( 'wp_ajax_wpep_draft_confirm', 'funct_wpep_draft_confirm' );

require_once WPEP_ROOT_PATH . 'modules/admin/all-forms-transactions-column.php';
require_once WPEP_ROOT_PATH . 'modules/admin/transactions-form-name-column.php';
require_once WPEP_ROOT_PATH . 'modules/admin/transactions-list-form-filter.php';

$post_custom = $_POST; // phpcs:ignore

/**
 * Sets the 'wpep_global_default_after' option once so new forms (created after this) get defaults ON.
 * Existing forms are never changed (backwards compatibility).
 */
function wpep_maybe_set_global_default_after_option() {
	if ( false !== get_option( 'wpep_global_default_after', false ) ) {
		return;
	}
	update_option( 'wpep_global_default_after', time(), true );
}

/**
 * Adds the multipart encoding type to the form tag.
 *
 * This function echoes the `enctype="multipart/form-data"` attribute,
 * which allows file uploads in the form submission.
 *
 * @return void
 */
function wpep_post_edit_form_tag() {
	echo ' enctype="multipart/form-data"';
}

/**
 * Resets the donation goal achieved status for a specified form.
 *
 * Validates nonce and form ID; then updates wpep_donation_goal_achieved to 0.
 *
 * @return void Sends 'done' on success or exits with error status on failure.
 */
function wpep_reset_donation_goal() {

	// Require nonce (prevents bypass by omitting donation_goal_nonce parameter).
	if (
		! isset( $_POST['donation_goal_nonce'] ) || // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in wp_verify_nonce() below.
		! wp_verify_nonce(
			sanitize_text_field( wp_unslash( $_POST['donation_goal_nonce'] ) ), // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Sanitized by sanitize_text_field().
			'donation-goal-nonce'
		)
	) {
		wp_die( 'Invalid nonce', 403 );
	}

	$form_id = isset( $_POST['form_id'] ) ? absint( $_POST['form_id'] ) : 0; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated -- Validated via absint().
	if ( 0 === $form_id ) {
		wp_die( 'Missing form ID', 400 );
	}

	update_post_meta( $form_id, 'wpep_donation_goal_achieved', 0 );

	wp_die( 'done' );
}

/**
 * Adds custom cron schedules for weekly and monthly intervals.
 *
 * This function extends the default WordPress cron schedules by adding
 * a 'weekly' interval (7 days) and a 'monthly' interval (30.44 days).
 *
 * @param array $schedules An array of existing cron schedules.
 * @return array Updated array of cron schedules including weekly and monthly intervals.
 */
function wpep_email_payment_summary_cron_schedules( $schedules ) {
	// Add a weekly interval.
	$schedules['weekly'] = array(
		'interval' => 604800, // 1 week in seconds.
		'display' => __( 'Once Weekly' ),
	);

	// Add a monthly interval.
	$schedules['monthly'] = array(
		'interval' => 2635200, // 1 month in seconds (30.44 days).
		'display' => __( 'Once Monthly' ),
	);

	return $schedules;
}

/**
 * Get the start date of the previous week.
 *
 * Calculates the start date of the week ending at the provided end date.
 *
 * @param string $end_date The end date in 'Y-m-d H:i:s' format.
 *
 * @return string The start date of the previous week in 'Y-m-d H:i:s' format.
 */
function get_previous_week_start_date( $end_date ) {
	// Create a DateTime object for the end date.
	$date = new DateTime( $end_date );
	// Subtract 6 days to get the start date of the week.
	$date->modify( '-1 week' );
	// Return the start date in 'Y-m-d' format.
	return $date->format( 'Y-m-d H:i:s' );
}

/**
 * Get the start date of the previous month.
 *
 * Calculates the start date of the month ending at the provided end date.
 *
 * @param string $end_date The end date in 'Y-m-d H:i:s' format.
 *
 * @return string The start date of the previous month in 'Y-m-d H:i:s' format.
 */
function get_previous_month_start_date( $end_date ) {
	// Create a DateTime object for the end date.
	$date = new DateTime( $end_date );
	// Subtract one month.
	$date->modify( '-1 month' );
	// Return the date in 'Y-m-d' format.
	return $date->format( 'Y-m-d H:i:s' );
}

/**
 * Send payment summary emails for all enabled forms.
 *
 * This function retrieves all forms of type `wp_easy_pay`, checks their payment summary
 * report settings, and sends summary emails based on the configured frequency (weekly or monthly).
 *
 * @return void
 */
function wpep_email_payment_summary_cron_job() {

	update_option( 'wpep_email_payment_summary_' . gmdate( 'Y-m-d H:i:s' ), '' );
	$args = array(
		'post_type'      => 'wp_easy_pay',  // Custom post type name.
		'posts_per_page' => -1,      // Get all posts.
		'post_status'    => 'publish', // Only get published posts.
	);

	$query = new WP_Query( $args );

	if ( $query->have_posts() ) {
		while ( $query->have_posts() ) {
			$query->the_post();
			$wpep_enable_payment_summary_report        = get_post_meta( get_the_ID(), 'wpep_enable_payment_summary_report', true );
			$wpep_square_summary_email_to_field        = get_post_meta( get_the_ID(), 'wpep_square_summary_email_to_field', true );
			$wpep_square_summary_email_from_field      = get_post_meta( get_the_ID(), 'wpep_square_summary_email_from_field', true );
			$wpep_square_summary_email_subject_field   = get_post_meta( get_the_ID(), 'wpep_square_summary_email_subject_field', true );
			$wpep_square_summary_email_frequency_field = get_post_meta( get_the_ID(), 'wpep_square_summary_email_frequency_field', true );
			$end_date                                  = gmdate( 'Y-m-d H:i:s' );
			if ( isset( $wpep_square_summary_email_frequency_field ) && 'weekly' === $wpep_square_summary_email_frequency_field ) {
				$start_date = get_previous_week_start_date( $end_date );
			} elseif ( isset( $wpep_square_summary_email_frequency_field ) && 'monthly' === $wpep_square_summary_email_frequency_field ) {
				$start_date = get_previous_month_start_date( $end_date );
			}
			if ( isset( $wpep_enable_payment_summary_report ) && 'on' === $wpep_enable_payment_summary_report ) {
				require_once WPEP_ROOT_PATH . 'modules/email_notifications/wpep-payment-summary-email.php';

				wpep_send_wpep_payment_summary_email( get_the_ID(), get_the_title(), $start_date, $end_date );
			}
		}
	}
	wp_reset_postdata();
}

/**
 * Adds the main 'WP EASY PAY' menu to the WordPress admin dashboard.
 *
 * This function creates a top-level menu called 'WP EASY PAY' in the admin area,
 * with a custom icon and a specified position. It also calls `wpep_add_submenu`
 * to add additional submenu items under this main menu.
 *
 * - Menu Title: WP EASY PAY
 * - Capability: manage_options
 * - Menu Slug: wpep-dashboard
 * - Icon: Custom icon loaded from plugin assets
 * - Position: 6
 *
 * The main page of this menu renders the dashboard using `wpep_render_dashboard_page`.
 */
function wpep_add_dashboard_menu() {
	
	wpep_add_submenu();
}

if ( ! function_exists( 'wpep_add_submenu' ) ) {

	/**
	 * Adds submenu pages under the main 'wpep-dashboard' menu in the admin area.
	 *
	 * This function creates several submenu items under the custom 'wpep-dashboard' menu,
	 * each linking to different sections, such as forms, subscriptions, coupons, reports,
	 * settings, and integrations (for premium users). The submenus include:
	 *
	 * - All Forms: Links to the list of all wp_easy_pay forms.
	 * - Create Payment Form: Links to the form creation page.
	 * - Subscriptions: Links to the subscriptions post type.
	 * - Coupons: Links to the coupons post type.
	 * - Reports: Links to the reports post type.
	 * - Square Connect: Links to the settings page for Square Connect.
	 * - Integrations (premium only): Links to the integrations page.
	 * - Submit Feature Idea (premium only): Links to the roadmap page for submitting ideas.
	 */
	function wpep_add_submenu() {
		add_menu_page(
			'WP EASY PAY',               // Page title.
			'WP EASY PAY',               // Top-level sidebar name (.wp-menu-name).
			'manage_options',            // Capability
			'wpep-onboarding',           // Slug points to Onboarding.
			'wpep_render_onboarding_page',
			WPEP_ROOT_URL . 'assets/backend/img/Vector.png',
			6
		);
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			'Dashboard',                    // Page title.
			'Dashboard',                    // Menu title.
			'manage_options',               // Capability.
			'wpep-onboarding',              // Same slug as parent.
			'wpep_render_onboarding_page'   // Callback.
		);
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			'All Forms',                    // Page title.
			'All Forms',                    // Menu title.
			'manage_options',           // Capability.
			'edit.php?post_type=wp_easy_pay'   // Menu slug (link to custom post type).
		);
		// Add custom post type as a submenu.
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			'Create Payment Form',                    // Page title.
			'Create Payment Form',                    // Menu title.
			'manage_options',           // Capability.
			'post-new.php?post_type=wp_easy_pay'   // Menu slug (link to custom post type).
		);
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			'Subscriptions',                    // Page title.
			'Subscriptions',                    // Menu title.
			'manage_options',           // Capability.
			'wpep-subscription',
			'wpep_render_subscription_page'
		);
		add_submenu_page(
			'wpep-onboarding',           // Parent slug.
			'Transactions',                    // Page title.
			'Transactions',                    // Menu title.
			'manage_options',           // Capability.
			'edit.php?post_type=wpep_reports'   // Menu slug (link to custom post type).
		);
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			'Coupons',                    // Page title.
			'Coupons',                    // Menu title.
			'manage_options',           // Capability.
			'wpep-coupon',
			'wpep_render_coupon_page'
		);
		add_submenu_page(
			'wpep-onboarding',               // Parent slug.
			__('Square Connection Logs', 'wp_easy_pay'),    // Page title
			__('Square Logs', 'wp_easy_pay'),    // Menu title
			'manage_options',                    // Capability
			'square-logs',                       // Custom menu slug
			'render_square_logs_page'            // Callback (your tabs function)
		);
		add_submenu_page( 'wpep-onboarding', 'Square Connect', 'Square Connect', 'manage_options', 'wpep-settings', 'wpep_render_global_settings_page' );
		add_submenu_page( 'wpep-onboarding', 'Integrations', 'Integrations', 'manage_options', 'wpep-integrations', 'wpep_render_integration_page' );
		add_submenu_page(
			'wpep-onboarding',
			'Get Pro',
			'Upgrade',
			'manage_options',
			'get_pro_menu',
			'__return_false',
			999
		);
	}

}

if ( ! function_exists( 'wpep_is_onboarding_admin_screen' ) ) {
	/**
	 * Whether the current admin request is the onboarding screen.
	 *
	 * @return bool
	 */
	function wpep_is_onboarding_admin_screen() {
		if ( ! is_admin() ) {
			return false;
		}

		if ( isset( $_GET['page'] ) && 'wpep-onboarding' === sanitize_text_field( wp_unslash( $_GET['page'] ) ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			return true;
		}

		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;

		return ( $screen && isset( $screen->id ) && 'toplevel_page_wpep-onboarding' === $screen->id );
	}
}

if ( ! function_exists( 'wpep_should_enqueue_onboarding_bootstrap' ) ) {
	/**
	 * Whether Bootstrap should load on the onboarding screen.
	 *
	 * Skip Bootstrap while Freemius activation/opt-in UI is open
	 * to avoid CSS conflicts with Freemius modal markup.
	 *
	 * @return bool
	 */
	function wpep_should_enqueue_onboarding_bootstrap() {
		if ( ! function_exists( 'wepp_fs' ) ) {
			return true;
		}

		return ! wepp_fs()->is_activation_mode();
	}
}

if ( ! function_exists( 'wpep_onboarding_admin_head_preconnect' ) ) {
	/**
	 * Preconnect to Bootstrap CDN on onboarding to reduce first-paint flash.
	 *
	 * @return void
	 */
	function wpep_onboarding_admin_head_preconnect() {
		if ( ! wpep_is_onboarding_admin_screen() ) {
			return;
		}

		return;
	}
}

if ( ! function_exists( 'wpep_onboarding_admin_assets' ) ) {
	/**
	 * Enqueue onboarding CSS/JS in admin head (before page content renders).
	 *
	 * @return void
	 */
	function wpep_onboarding_admin_assets() {
		if ( ! wpep_is_onboarding_admin_screen() ) {
			return;
		}

		$bootstrap_deps = array();

		if ( wpep_should_enqueue_onboarding_bootstrap() ) {
			wp_enqueue_style(
				'wpep-onboarding-bootstrap-cdn',
				WPEP_ROOT_URL . 'assets/backend/vendor/bootstrap/bootstrap.min.css',
				array(),
				'5.3.3'
			);
			$bootstrap_deps[] = 'wpep-onboarding-bootstrap-cdn';
		}

		wp_enqueue_style(
			'wpep-onboarding-style',
			WPEP_ROOT_URL . 'assets/backend/css/wpep-onboarding.css',
			$bootstrap_deps,
			WPEP_VERSION
		);

		wp_enqueue_script( 'jquery' );
		wp_enqueue_script(
			'wpep_backend_script',
			WPEP_ROOT_URL . 'assets/backend/js/wpep_backend_scripts.js',
			array( 'jquery' ),
			WPEP_VERSION,
			true
		);
		wp_localize_script(
			'wpep_backend_script',
			'wpep_hide_elements',
			array(
				'ajax_url'          => admin_url( 'admin-ajax.php' ),
				'hide_publish_meta' => 'true',
				'wpep_site_url'     => WPEP_ROOT_URL,
				'nonce'             => wp_create_nonce( 'wp_global_nonce' ),
				'clear_logs_nonce'  => wp_create_nonce( 'wpep_clear_logs_nonce' ),
			)
		);
	}
}

if ( ! function_exists( 'wpep_render_onboarding_page' ) ) {
	/**
	 * Render onboarding admin page.
	 *
	 * @return void
	 */
	function wpep_render_onboarding_page() {
		wpep_render_onboarding_screen_content();
	}
}

/**
 * Renders the Square logs in the admin area.
 *
 * This function includes the 'square-logs-admin.php' file, which displays the logs
 * content on a dedicated logs menu screen.
 */
function render_square_logs_page() {
	include plugin_dir_path(__FILE__) . 'modules/square-logs/square-logs-admin.php';
}

/**
 * Registers the 'WP EASY PAY' custom post type for payment forms in the WP Easy Pay plugin.
 *
 * This function defines and registers the 'WP EASY PAY' post type, which is used to manage
 * payment forms within the plugin. The post type is public, with UI visibility, and supports
 * thumbnails. It includes custom labels and arguments, and is set up to appear in the admin
 * bar but not in the main menu.
 *
 * @return void
 */
function wpep_create_payment_forms_post_type() {
	$labels = array(
		'name'                  => _x( 'WP EASY PAY', 'Post Type General Name', 'wp_easy_pay' ),
		'singular_name'         => _x( 'WP EASY PAY', 'Post Type Singular Name', 'wp_easy_pay' ),
		'menu_name'             => __( 'WP EASY PAY', 'wp_easy_pay' ),
		'name_admin_bar'        => __( 'Post Type', 'wp_easy_pay' ),
		'archives'              => __( 'Item Archives', 'wp_easy_pay' ),
		'attributes'            => __( 'Item Attributes', 'wp_easy_pay' ),
		'parent_item_colon'     => __( 'Parent Item:', 'wp_easy_pay' ),
		'all_items'             => __( 'All Forms', 'wp_easy_pay' ),
		'add_new_item'          => __( 'Create Payment Form', 'wp_easy_pay' ),
		'add_new'               => __( 'Create Payment Form', 'wp_easy_pay' ),
		'new_item'              => __( 'New Item', 'wp_easy_pay' ),
		'edit_item'             => __( 'Edit Item', 'wp_easy_pay' ),
		'update_item'           => __( 'Update Item', 'wp_easy_pay' ),
		'view_item'             => __( 'View Item', 'wp_easy_pay' ),
		'view_items'            => __( 'View Items', 'wp_easy_pay' ),
		'search_items'          => __( 'Search Item', 'wp_easy_pay' ),
		'not_found'             => __( 'Form doesn\'t exist', 'wp_easy_pay' ),
		'not_found_in_trash'    => __( 'Not found in Trash', 'wp_easy_pay' ),
		'featured_image'        => __( 'Featured Image (show on popup only)', 'wp_easy_pay' ),
		'set_featured_image'    => __( 'Set featured image', 'wp_easy_pay' ),
		'remove_featured_image' => __( 'Remove featured image', 'wp_easy_pay' ),
		'use_featured_image'    => __( 'Use as featured image', 'wp_easy_pay' ),
		'insert_into_item'      => __( 'Insert into item', 'wp_easy_pay' ),
		'uploaded_to_this_item' => __( 'Uploaded to this item', 'wp_easy_pay' ),
		'items_list'            => __( 'Items list', 'wp_easy_pay' ),
		'items_list_navigation' => __( 'Items list navigation', 'wp_easy_pay' ),
		'filter_items_list'     => __( 'Filter items list', 'wp_easy_pay' ),
	);

	$args      = array(
		'labels'              => $labels,
		'hierarchical'        => false,
		'public'              => true,
		'supports'            => array( 'thumbnail' ),
		'show_ui'             => true,
		'show_in_menu'        => false,
		'menu_position'       => null,
		'show_in_admin_bar'   => true,
		'show_in_nav_menus'   => true,
		'can_export'          => true,
		'has_archive'         => true,
		'exclude_from_search' => false,
		'publicly_queryable'  => true,
		'capability_type'     => 'post',
	);
	$post_type = 'wp_easy_pay';
	register_post_type( $post_type, $args );
}

/**
 * Registers the 'Reports' custom post type for the WP Easy Pay plugin.
 *
 * This function defines and registers the 'Reports' post type, allowing WP Easy Pay
 * users to manage reports within the WordPress admin interface. It sets up custom
 * labels and arguments, making the post type public with custom UI visibility.
 * Standard WordPress post supports are disabled.
 *
 * @return void
 */
function wpep_create_reports_post_type() {
	$labels = array(
		'name'                  => _x( 'Transactions', 'Post Type General Name', 'wp_easy_pay' ),
		'singular_name'         => _x( 'Transactions', 'Post Type Singular Name', 'wp_easy_pay' ),
		'menu_name'             => __( 'Transactions', 'wp_easy_pay' ),
		'name_admin_bar'        => __( 'Post Type', 'wp_easy_pay' ),
		'archives'              => __( 'Item Archives', 'wp_easy_pay' ),
		'attributes'            => __( 'Item Attributes', 'wp_easy_pay' ),
		'parent_item_colon'     => __( 'Parent Item:', 'wp_easy_pay' ),
		'all_items'             => __( 'Transactions', 'wp_easy_pay' ),
		'add_new_item'          => __( 'Build Transaction', 'wp_easy_pay' ),
		'add_new'               => __( 'Build Transaction', 'wp_easy_pay' ),
		'new_item'              => __( 'New Item', 'wp_easy_pay' ),
		'edit_item'             => __( 'Edit Item', 'wp_easy_pay' ),
		'update_item'           => __( 'Update Item', 'wp_easy_pay' ),
		'view_item'             => __( 'View Item', 'wp_easy_pay' ),
		'view_items'            => __( 'View Items', 'wp_easy_pay' ),
		'search_items'          => __( 'Search Item', 'wp_easy_pay' ),
		'not_found'             => __( 'Not found', 'wp_easy_pay' ),
		'not_found_in_trash'    => __( 'Not found in Trash', 'wp_easy_pay' ),
		'featured_image'        => __( 'Featured Image', 'wp_easy_pay' ),
		'set_featured_image'    => __( 'Set featured image', 'wp_easy_pay' ),
		'remove_featured_image' => __( 'Remove featured image', 'wp_easy_pay' ),
		'use_featured_image'    => __( 'Use as featured image', 'wp_easy_pay' ),
		'insert_into_item'      => __( 'Insert into item', 'wp_easy_pay' ),
		'uploaded_to_this_item' => __( 'Uploaded to this item', 'wp_easy_pay' ),
		'items_list'            => __( 'Items list', 'wp_easy_pay' ),
		'items_list_navigation' => __( 'Items list navigation', 'wp_easy_pay' ),
		'filter_items_list'     => __( 'Filter items list', 'wp_easy_pay' ),
	);

	$args = array(

		'label'               => __( 'Transactions', 'wp_easy_pay' ),
		'description'         => __( 'Post Type Description', 'wp_easy_pay' ),
		'labels'              => $labels,
		'hierarchical'        => false,
		'public'              => false,               // hide from front-end
		'publicly_queryable'  => false,               // block ?post_type access
		'has_archive'         => false,               // disable archives
		'exclude_from_search' => true,                // keep out of search
		'show_in_nav_menus'   => false,               // not selectable in menus
		'query_var'           => false,               // no query var exposure
		'rewrite'             => false,               // no rewrites/front routes
		'supports'            => false,
		'show_ui'             => true,                // allow admin UI
		'show_in_menu'        => false,
		'show_in_admin_bar'   => true,
		'can_export'          => true,
		'show_in_rest'        => false,               // prevent REST exposure
		'capability_type'     => 'post',

	);

	register_post_type( 'wpep_reports', $args );
}

/**
 * Restore trashed transactions as published (not draft).
 *
 * @param string $new_status      Status WordPress would assign on untrash.
 * @param int    $post_id         Post ID.
 * @param string $previous_status Status before trash.
 * @return string
 */
function wpep_reports_restore_to_publish( $new_status, $post_id, $previous_status ) {
	unset( $previous_status );

	if ( 'wpep_reports' === get_post_type( $post_id ) ) {
		return 'publish';
	}

	return $new_status;
}

function wpep_reports_search_title_and_meta( $query ) {
	if ( is_admin() && $query->is_main_query() && $query->is_search() ) {
		$post_type = $query->get('post_type');

		if ( 'wpep_reports' === $post_type ) {
			$search_term = $query->get('s');

			if ( empty( $search_term ) ) {
				return;
			}

			global $wpdb;

			$meta_query = $wpdb->prepare(
				"
                SELECT DISTINCT post_id FROM $wpdb->postmeta
                WHERE meta_key IN ( 'wpep_first_name', 'wpep_last_name', 'wpep_email', 'wpep_transaction_type' )
                AND meta_value LIKE %s
            ",
				'%' . $wpdb->esc_like( $search_term ) . '%'
			);

			// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
			$post_ids = $wpdb->get_col( $meta_query );

			$query->set( 's', '' );
			if ( ! empty( $post_ids ) ) {
				$query->set( 'post__in', array_map( 'absint', $post_ids ) );
			} else {
				$query->set( 'post__in', array( 0 ) );
			}
		}
	}
}
add_action( 'pre_get_posts', 'wpep_reports_search_title_and_meta' );

/**
 * Adds a meta box for building reports in the admin area.
 *
 * This function registers a meta box titled "Build Reports" on the
 * 'wpep_reports' post type edit screen. The meta box content is rendered by
 * the `wpep_render_reports_meta_html` function.
 *
 * @return void
 */
function wpep_add_reports_metabox() {
	add_meta_box(
		'wporg_box_id',
		'Transaction Summary',
		'wpep_render_reports_meta_html',
		'wpep_reports'
	);
}

add_action( 'admin_init', 'wpep_add_reports_metabox' );

/**
 * Renders the reports meta box content for a specific report post.
 *
 * This function includes the 'reports_view_page.php' file, which displays
 * the details of a specific report in the admin area.
 *
 * @param WP_Post $post The current post object for the report being viewed.
 * @return void
 */
function wpep_render_reports_meta_html( $post ) { // phpcs:ignore
	require_once WPEP_ROOT_PATH . 'views/backend/reports-view-page.php';
}

/**
 * Modifies the column names for the reports in the admin list view.
 *
 * This function customizes the columns displayed in the admin list table for the
 * 'wpep_reports' post type. It removes the default 'date' and 'title' columns,
 * then adds and reorders columns to display 'ID', 'Paid By', 'Type', 'Payment Method',
 * 'Date', and 'Actions'.
 *
 * @param array $columns The existing columns in the admin list view.
 * @return array Modified array of columns for the reports list view.
 */
function wpep_modify_column_names_reports( $columns ) {
	unset( $columns['date'] );
	unset( $columns['title'] );
	$columns['post_id']        = __( 'ID' );
	$columns['customer_email'] = __( 'Customer Email' );
	$columns['type']           = __( 'Type' );
	$columns['report_date']    = __( 'Date' );
	$columns['method']         = __( 'Payment method' );
	$columns['amount']         = __( 'Amount' );
	$columns['actions']        = __( 'Actions' );

	return $columns;
}

/**
 * Builds an admin edit link with a back-navigation context query arg.
 *
 * @param int    $post_id Post ID for the detail screen.
 * @param string $context Back context slug (e.g. transactions, subscriptions).
 * @return string|false
 */
function wpep_get_detail_link_with_context( $post_id, $context = '' ) {
	$url = get_edit_post_link( absint( $post_id ), 'raw' );
	if ( ! $url || empty( $context ) ) {
		return $url;
	}

	return add_query_arg( 'wpep_from', sanitize_key( $context ), $url );
}

/**
 * Adds custom data to specific columns in the admin list view for the reports post type.
 *
 * This function outputs data for the custom columns in the reports section. It displays
 * details such as the post ID link, transaction type, payer's name, payment method, and
 * action links. Each output is escaped to ensure security.
 *
 * @param string $column  The name of the column being displayed.
 * @param int    $post_id The ID of the current post.
 */
function wpep_add_columns_data_reports( $column, $post_id ) {

	$first_name         = get_post_meta( $post_id, 'wpep_first_name', true );
	$last_name          = get_post_meta( $post_id, 'wpep_last_name', true );
	$email              = get_post_meta( $post_id, 'wpep_email', true );
	$charge_amount      = get_post_meta( $post_id, 'wpep_square_charge_amount', true );
	$charge_currency    = get_post_meta( $post_id, 'wpep_charge_currency', true );
	$refund_id          = get_post_meta( $post_id, 'wpep_square_refund_id', false );
	$transaction_type   = get_post_meta( $post_id, 'wpep_transaction_type', true );
	$transaction_source = get_post_meta( $post_id, 'wpep_transaction_source', true );
	$transaction_id     = get_the_title( $post_id );
	$linked_subscription_id = absint( get_post_meta( $post_id, 'wpep_subscription_post_id', true ) );
	$is_subscription_txn    = in_array( $transaction_type, array( 'subscription', 'donation_recurring' ), true );
	$view_target_post_id    = (
		$is_subscription_txn
		&& $linked_subscription_id > 0
		&& post_type_exists( 'wpep_subscriptions' )
		&& 'wpep_subscriptions' === get_post_type( $linked_subscription_id )
	) ? $linked_subscription_id : $post_id;
	$view_url = wpep_get_detail_link_with_context( $view_target_post_id, 'transactions' );
	if ( ! $view_url ) {
		$view_url = wpep_get_detail_link_with_context( $post_id, 'transactions' );
	}
	$display_amount = $charge_amount;
	if ( ! empty( $charge_amount ) && ! empty( $charge_currency ) ) {
		$amount_string = trim( (string) $charge_amount );
		$amount_body   = $amount_string;
		if ( preg_match( '/^(.+?)\s*' . preg_quote( (string) $charge_currency, '/' ) . '$/i', $amount_string, $matches ) ) {
			$amount_body = trim( $matches[1] );
		}
		$normalized_charge_amount = str_replace( ',', '', $amount_body );
		if ( is_numeric( $normalized_charge_amount ) ) {
			$display_amount = number_format( (float) $normalized_charge_amount, 2, '.', '' ) . ' ' . $charge_currency;
		}
	}

	switch ( $column ) {

		case 'post_id':
			if ( 'trash' === get_post_status( $post_id ) ) {
				echo '#' . esc_html( $post_id );
			} else {
				echo "<a href='" . esc_url( $view_url ) . "' class='wpep-blue' title='Details'>#" . esc_html( $post_id ) . '</a>';
			}
			break;
		case 'customer_email':
			echo ! empty( $email ) ? esc_html( $email ) : '&ndash;';
			break;
		case 'type':
			$type_label = function_exists( 'wpep_get_transaction_type_label' ) ? wpep_get_transaction_type_label( $transaction_type ) : str_replace( '_', ' ', $transaction_type );
			echo "<span class='" . esc_attr( $transaction_type ) . "'>" . esc_html( $type_label ) . '</span>';
			break;
		case 'report_date':
			echo '<span>' . esc_html( get_the_modified_date( 'd/m/Y \a\t g:i a', $post_id ) ) . '</span>';
			break;
		case 'method':
			echo esc_html( $transaction_source );
			break;
		case 'amount':
			echo ! empty( $display_amount ) ? esc_html( $display_amount ) : '&ndash;';
			break;
		case 'actions':
			$post_status = get_post_status( $post_id );

			echo '<a href="' . esc_url( get_delete_post_link( $post_id ) ) . '" class="deleteIcon" title="Delete report"> Delete </a>';

			if ( 'trash' === $post_status ) {
				$restore_url = wp_nonce_url(
					admin_url( 'post.php?action=untrash&post=' . $post_id ),
					'untrash-post_' . $post_id
				);
				echo ' <a href="' . esc_url( $restore_url ) . '" class="restoreIcon" title="Restore transaction" style="margin: 0px 0px 0px -8px !important;"> Restore </a>';
			} elseif ( $view_url ) {
				echo ' <a href="' . esc_url( $view_url ) . '" title="Details" style="margin: 0px 0px 0px -8px !important;"><img src="' . esc_url( WPEP_ROOT_URL . 'assets/backend/img/eye.png' ) . '" alt="Details" style="width:18px; height:18px;"></a>';
			}
			break;
		
	}
}

/**
 * Modifies the column names for the payment forms in the admin list view.
 *
 * This function customizes the columns displayed in the admin list table for the
 * wp_easy_pay post type. It removes default 'title' and 'date' columns, then
 * reorders and renames columns to include 'Form Title', 'Shortcode', 'Type',
 * 'Date', and 'Actions'.
 *
 * @param array $columns The existing columns in the admin list view.
 * @return array Modified array of columns for the payment forms list view.
 */
function wpep_modify_column_names_payment_forms( $columns ) {
	unset( $columns['title'] );
	unset( $columns['date'] );
	$columns['formsTitle'] = __( 'Form title' );
	$columns['type']       = __( 'Type' );
	$columns['status']     = __( 'Status' );
	$columns['shortcode']  = __( 'Shortcode' );
	$columns['actions']    = __( 'Actions' );

	return $columns;
}

/**
 * Adds custom data to specific columns in the admin list view for the wp_easy_pay post type.
 *
 * This function outputs data for the 'shortcode', 'type', and 'actions' columns.
 * It provides a shortcode, payment type label, and action links for editing or deleting
 * the form. Each output is escaped for security.
 *
 * @param string $column  The name of the column being displayed.
 * @param int    $post_id The ID of the current post.
 */
function wpep_add_columns_data_add_form( $column, $post_id ) {
	switch ( $column ) {

		case 'formsTitle':
			$form_title = trim( (string) get_the_title( $post_id ) );
			if ( '' === $form_title ) {
				$form_title = __( 'Untitled form', 'wp_easy_pay' );
			}
			echo '<a href="' . esc_url( get_edit_post_link( $post_id ) ) . '" class="wpep_tags">' . esc_html( $form_title ) . '</a>';
			break;

		case 'shortcode':
			echo '
			<div class="shortcodeIcon">
				<span class="wpep_tags">
					[wpep-form id="' . esc_attr( $post_id ) . '"] 
					<img src="' . esc_url( WPEP_ROOT_URL . 'assets/backend/img/shortcode-copy.png' ) . '" />
				</span>
			</div>
			';
			break;  

		case 'formsDate':
			echo '<span>' . esc_html( get_the_modified_date( 'd/m/Y \a\t g:i a', $post_id ) ) . '</span>';
			break;

		case 'status':
			$form_status = get_post_status( $post_id );
			if ( 'publish' === $form_status ) {
				echo '<span class"formStatus">Published</span>';
			} else {
				echo '<span class="formStatus">' . esc_attr( $form_status ) . '</span>';
			}
			break;

		case 'type':
			$form_type = get_post_meta( $post_id, 'wpep_square_payment_type', true );
			echo "<span class='" . esc_attr( $form_type ) . "'>" . esc_html( str_replace( '_', ' ', $form_type ) ) . '</span>';
			break;

		case 'actions':
			$form_status  = get_post_status( $post_id );
			$actions_html = '<a href="' . esc_url( get_edit_post_link( $post_id ) ) . '" class="editIcon" title="Edit form"> Edit </a>';

			// Show restore icon for draft forms.
			if ( 'draft' === $form_status ) {
				$actions_html .= ' <a href="#" class="restoreIcon" title="Restore to published" onclick="showRestorePopup(' . esc_js( $post_id ) . '); return false;"> Restore </a>';
			}

			$actions_html .= ' <a href="#" class="deleteIcon" title="Delete form" onclick="showDeletePopup(' . esc_js( $post_id ) . ', \'' . esc_js( $form_status ) . '\'); return false;"> Delete </a>';

			// Allow onclick for admin inline actions.
			$allowed_actions_html = array(
				'a' => array(
					'href'    => true,
					'class'   => true,
					'title'   => true,
					'onclick' => true,
				),
			);
			echo wp_kses( $actions_html, $allowed_actions_html );
			break;
	}
}

/**
 * Renders the global settings page in the admin area.
 *
 * This function includes the 'global_settings_page.php' file, which displays
 * the global settings content on a dedicated admin page under the WP EASY PAY menu.
 */
function wpep_render_global_settings_page() {
	require_once 'views/backend/global-settings-page.php';
}

/**
 * Render the dashboard page.
 *
 * Includes the backend dashboard page.
 *
 * @return void
 */
function wpep_render_dashboard_page() {
	require_once 'views/backend/dashboard-page.php';
}

/**
 * Render the integration page.
 *
 * Includes the backend integration page.
 *
 * @return void
 */
function wpep_render_integration_page() {
	require_once 'views/backend/integration-page.php';
}

/**
 * Render the coupon page.
 *
 * Includes the backend coupon page.
 *
 * @return void
 */
function wpep_render_coupon_page() {
	require_once 'views/backend/coupon-page.php';
}

/**
 * Render the subscription page.
 *
 * Includes the backend subscription page.
 *
 * @return void
 */
function wpep_render_subscription_page() {
	require_once 'views/backend/subscription-page.php';
}

/**
 * Renders the roadmap page in the admin area.
 *
 * This function includes the 'roadmap_page.php' file, which displays the roadmap
 * content on a dedicated admin page.
 */
function wpep_render_road_map_page() {
	require_once 'views/backend/roadmap-page.php';
}

/**
 * Saves custom form fields and settings for a specific post in the wp_easy_pay plugin.
 *
 * This function handles saving custom meta data and uploaded files associated with the form.
 * It verifies a nonce for security, processes form fields and file uploads, and updates multiple
 * meta fields for the post. This includes setting subscription details, payment options, email
 * configurations, and additional charges for the form.
 *
 * @param int     $post_ID The ID of the post being saved.
 * @param WP_Post $post The post object containing the post data.
 * @param bool    $update Whether this is an existing post being updated.
 */
function wpep_save_add_form_fields( $post_ID, $post, $update ) {  // phpcs:ignore

	// Skip autosaves and revisions
	if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_ID ) ) {
		return;
	}

	// Only process if this is a form edit submission (not just a status change via wp_update_post)
	// Check if any form-specific fields are present - this indicates a real form edit submission
	$has_form_data = isset( $_POST['wpep_square_payment_type'] ) ||
		isset( $_POST['wpep_square_amount_type'] ) ||
		isset( $_POST['wpep_square_form_builder_fields'] ) ||
		isset( $_POST['wpep_payment_mode'] );

	// If no form data is present, this is likely just a status change - skip to preserve existing data
	if ( ! $has_form_data ) {
		return;
	}

	// Verify WordPress post save nonce (native admin form uses _wpnonce, not wp_global_nonce).
	if ( ! isset( $_POST['_wpnonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ), 'update-post_' . $post_ID ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
		return;
	}

	if ( ! current_user_can( 'edit_post', $post_ID ) ) {
		return;
	}

	$post_custom  = $_POST; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$files_custom = $_FILES; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized

	if ( isset( $post_custom['wpep_tabular_product_hidden_image'] ) ) {
		$wpep_tabular_product_hidden_image = is_array( $post_custom['wpep_tabular_product_hidden_image'] )
			? array_map( 'esc_url_raw', $post_custom['wpep_tabular_product_hidden_image'] )
			: array();

		if ( isset( $files_custom['wpep_tabular_products_image'] ) ) {

			$upload_overrides = array( 'test_form' => false );
			$products_url     = array();
			foreach ( $files_custom['wpep_tabular_products_image']['tmp_name'] as $key => $tmp_name ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized

				if ( ! empty( $files_custom['wpep_tabular_products_image']['name'][ $key ] ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized

					$file = array(
						'name'     => $files_custom['wpep_tabular_products_image']['name'][ $key ],
						'type'     => $files_custom['wpep_tabular_products_image']['type'][ $key ],
						'tmp_name' => $files_custom['wpep_tabular_products_image']['tmp_name'][ $key ],
						'error'    => $files_custom['wpep_tabular_products_image']['error'][ $key ],
						'size'     => $files_custom['wpep_tabular_products_image']['size'][ $key ],
					);

					$movefile = wp_handle_upload( $file, $upload_overrides );

					if ( $movefile && ! isset( $movefile['error'] ) ) {
						array_push( $products_url, $movefile['url'] );
					} else {
						echo esc_html( $movefile['error'] );
					}
				} elseif ( isset( $wpep_tabular_product_hidden_image[ $key ] ) ) {
						array_push( $products_url, $wpep_tabular_product_hidden_image[ $key ] );
				}
			}
		}
	}

	if ( ! empty( $post_custom ) ) {

		if ( isset( $post_custom['wpep_radio_amounts'] ) ) {
			$radio_amounts = $post_custom['wpep_radio_amounts'];
		}

		if ( isset( $post_custom['wpep_radio_amount_labels'] ) ) {
			$radio_labels = $post_custom['wpep_radio_amount_labels'];
		}

		if ( isset( $post_custom['wpep_dropdown_amounts'] ) && ! empty( $post_custom['wpep_dropdown_amounts'] ) ) {
			$dropdown_amounts = $post_custom['wpep_dropdown_amounts'];
		}

		if ( isset( $post_custom['wpep_dropdown_amount_labels'] ) && ! empty( $post_custom['wpep_dropdown_amount_labels'] ) ) {
			$dropdown_labels = $post_custom['wpep_dropdown_amount_labels'];
		}

		$radio_amounts_with_labels    = array();
		$dropdown_amounts_with_labels = array();
		$tabular_products_with_labels = array();

		if ( isset( $radio_amounts ) && is_array( $radio_amounts ) ) {
			foreach ( $radio_amounts as $key => $amount_rd ) {
				$data['amount'] = (string) floatval( wp_unslash( $amount_rd ) );
				$data['label']  = isset( $radio_labels[ $key ] ) ? sanitize_text_field( wp_unslash( $radio_labels[ $key ] ) ) : '';

				array_push( $radio_amounts_with_labels, $data );
			}
		}

		if ( isset( $dropdown_amounts ) && is_array( $dropdown_amounts ) ) {
			foreach ( $dropdown_amounts as $key => $amount_dd ) {

				$data['amount'] = (string) floatval( wp_unslash( $amount_dd ) );
				$data['label']  = isset( $dropdown_labels[ $key ] ) ? sanitize_text_field( wp_unslash( $dropdown_labels[ $key ] ) ) : '';

				array_push( $dropdown_amounts_with_labels, $data );
			}
		}

		if ( isset( $post_custom['wpep_tabular_products_price'] ) && ! empty( $post_custom['wpep_tabular_products_price'] ) ) {
			$tabular_product_price = $post_custom['wpep_tabular_products_price'];
		}

		if ( isset( $post_custom['wpep_tabular_products_label'] ) && ! empty( $post_custom['wpep_tabular_products_label'] ) ) {
			$tabular_product_label = $post_custom['wpep_tabular_products_label'];
		}

		if ( isset( $post_custom['wpep_tabular_products_qty'] ) && ! empty( $post_custom['wpep_tabular_products_qty'] ) ) {
			$tabular_product_qty = $post_custom['wpep_tabular_products_qty'];
		}

		if ( isset( $tabular_product_price ) ) {

			foreach ( $tabular_product_price as $key => $product_price ) {

				$data['amount']       = (string) floatval( wp_unslash( $product_price ) );
				$data['label']        = isset( $tabular_product_label[ $key ] ) ? sanitize_text_field( wp_unslash( $tabular_product_label[ $key ] ) ) : '';
				$data['quantity']     = isset( $tabular_product_qty[ $key ] ) ? absint( $tabular_product_qty[ $key ] ) : 0;
				$data['products_url'] = isset( $products_url[ $key ] ) ? esc_url_raw( $products_url[ $key ] ) : '';

				array_push( $tabular_products_with_labels, $data );
			}
		}

		update_post_meta( $post_ID, 'wpep_square_test_location_id', ( isset( $post_custom['wpep_square_test_location_id'] ) ? sanitize_text_field( $post_custom['wpep_square_test_location_id'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_purpose', ( isset( $post_custom['wpep_square_payment_purpose'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_purpose'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_success_url', ( isset( $post_custom['wpep_square_payment_success_url'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_success_url'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_payment_success_msg', ( isset( $post_custom['wpep_payment_success_msg'] ) ? sanitize_text_field( $post_custom['wpep_payment_success_msg'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_success_label', ( isset( $post_custom['wpep_square_payment_success_label'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_success_label'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_box_1', ( isset( $post_custom['wpep_square_payment_box_1'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_box_1'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_box_2', ( isset( $post_custom['wpep_square_payment_box_2'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_box_2'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_box_3', ( isset( $post_custom['wpep_square_payment_box_3'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_box_3'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_box_4', ( isset( $post_custom['wpep_square_payment_box_4'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_box_4'] ) : '' ) );
		update_post_meta( $post_ID, 'defaultPriceSelected', ( isset( $post_custom['defaultPriceSelected'] ) ? sanitize_text_field( $post_custom['defaultPriceSelected'] ) : '' ) );
		update_post_meta( $post_ID, 'currencySymbolType', ( isset( $post_custom['currencySymbolType'] ) ? sanitize_text_field( $post_custom['currencySymbolType'] ) : 'code' ) );
		update_post_meta( $post_ID, 'PriceSelected', ( isset( $post_custom['PriceSelected'] ) ? sanitize_text_field( $post_custom['PriceSelected'] ) : '1' ) );
		
		// Set default form builder fields if empty
		$form_builder_fields = isset( $post_custom['wpep_square_form_builder_fields'] ) ? sanitize_text_field( $post_custom['wpep_square_form_builder_fields'] ) : '';
		
		// If form_builder_fields is empty, set default fields
		if ( empty( $form_builder_fields ) ) {
			$form_builder_fields = '[ { "type": "text", "required": true, "label": "First Name", "className": "form-control", "name": "wpep-first-name-field", "subtype": "text", "hideLabel": "yes" }, { "type": "text", "required": true, "label": "Last Name", "className": "form-control", "name": "wpep-last-name-field", "subtype": "text", "hideLabel": "yes" }, { "type": "text", "subtype": "email", "required": true, "label": "Email", "className": "form-control", "name": "wpep-email-field", "hideLabel": "yes" } ]';
		}
		
		update_post_meta( $post_ID, 'wpep_square_form_builder_fields', $form_builder_fields );
		
		update_post_meta( $post_ID, 'wpep_square_user_defined_amount', ( isset( $post_custom['wpep_square_user_defined_amount'] ) ? sanitize_text_field( $post_custom['wpep_square_user_defined_amount'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_transaction_notes_box', ( isset( $post_custom['wpep_transaction_notes_box'] ) ? sanitize_text_field( $post_custom['wpep_transaction_notes_box'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_to_field', ( isset( $post_custom['wpep_square_admin_email_to_field'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_to_field'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_cc_field', ( isset( $post_custom['wpep_square_admin_email_cc_field'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_cc_field'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_bcc_field', ( isset( $post_custom['wpep_square_admin_email_bcc_field'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_bcc_field'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_from_field', ( isset( $post_custom['wpep_square_admin_email_from_field'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_from_field'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_subject_field', ( isset( $post_custom['wpep_square_admin_email_subject_field'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_subject_field'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_content_field', isset( $post_custom['wpep_square_admin_email_content_field'] ) ? wp_kses_post( wp_unslash( $post_custom['wpep_square_admin_email_content_field'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_admin_email_exclude_blank_tags_lines', ( isset( $post_custom['wpep_square_admin_email_exclude_blank_tags_lines'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_exclude_blank_tags_lines'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_admin_email_content_type_html', ( isset( $post_custom['wpep_square_admin_email_content_type_html'] ) ? sanitize_text_field( $post_custom['wpep_square_admin_email_content_type_html'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_save_card', ( isset( $post_custom['wpep_save_card'] ) ? sanitize_text_field( $post_custom['wpep_save_card'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_prods_without_images', ( isset( $post_custom['wpep_prods_without_images'] ) ? sanitize_text_field( $post_custom['wpep_prods_without_images'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_user_email_to_field', ( isset( $post_custom['wpep_square_user_email_to_field'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_to_field'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_cc_field', ( isset( $post_custom['wpep_square_user_email_cc_field'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_cc_field'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_bcc_field', ( isset( $post_custom['wpep_square_user_email_bcc_field'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_bcc_field'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_from_field', ( isset( $post_custom['wpep_square_user_email_from_field'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_from_field'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_subject_field', ( isset( $post_custom['wpep_square_user_email_subject_field'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_subject_field'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_content_field', isset( $post_custom['wpep_square_user_email_content_field'] ) ? wp_kses_post( wp_unslash( $post_custom['wpep_square_user_email_content_field'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_user_email_exclude_blank_tags_lines', ( isset( $post_custom['wpep_square_user_email_exclude_blank_tags_lines'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_exclude_blank_tags_lines'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_user_email_content_type_html', ( isset( $post_custom['wpep_square_user_email_content_type_html'] ) ? sanitize_text_field( $post_custom['wpep_square_user_email_content_type_html'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_enable_payment_summary_report', isset( $post_custom['wpep_enable_payment_summary_report'] ) ? sanitize_text_field( wp_unslash( $post_custom['wpep_enable_payment_summary_report'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_summary_email_to_field', isset( $post_custom['wpep_square_summary_email_to_field'] ) ? sanitize_text_field( wp_unslash( $post_custom['wpep_square_summary_email_to_field'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_summary_email_from_field', isset( $post_custom['wpep_square_summary_email_from_field'] ) ? sanitize_text_field( wp_unslash( $post_custom['wpep_square_summary_email_from_field'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_summary_email_subject_field', isset( $post_custom['wpep_square_summary_email_subject_field'] ) ? sanitize_text_field( wp_unslash( $post_custom['wpep_square_summary_email_subject_field'] ) ) : '' );
		update_post_meta( $post_ID, 'wpep_square_summary_email_frequency_field', isset( $post_custom['wpep_square_summary_email_frequency_field'] ) ? sanitize_text_field( wp_unslash( $post_custom['wpep_square_summary_email_frequency_field'] ) ) : '' );

		update_post_meta( $post_ID, 'wpep_button_title', ( isset( $post_custom['wpep_button_title'] ) ? sanitize_text_field( $post_custom['wpep_button_title'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_location_id', ( isset( $post_custom['wpep_square_location_id'] ) ? sanitize_text_field( $post_custom['wpep_square_location_id'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_amount_type', ( isset( $post_custom['wpep_square_amount_type'] ) ? sanitize_text_field( $post_custom['wpep_square_amount_type'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_open_in_popup', ( isset( $post_custom['wpep_open_in_popup'] ) ? sanitize_text_field( $post_custom['wpep_open_in_popup'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_payment_mode', ( isset( $post_custom['wpep_payment_mode'] ) ? sanitize_text_field( $post_custom['wpep_payment_mode'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_google_pay', ( isset( $post_custom['wpep_square_google_pay'] ) ? sanitize_text_field( $post_custom['wpep_square_google_pay'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_after_pay', ( isset( $post_custom['wpep_square_after_pay'] ) ? sanitize_text_field( $post_custom['wpep_square_after_pay'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_apple_pay', ( isset( $post_custom['wpep_square_apple_pay'] ) ? sanitize_text_field( $post_custom['wpep_square_apple_pay'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_cash_app', ( isset( $post_custom['wpep_square_cash_app'] ) ? sanitize_text_field( $post_custom['wpep_square_cash_app'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_giftcard', ( isset( $post_custom['wpep_square_giftcard'] ) ? sanitize_text_field( $post_custom['wpep_square_giftcard'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_ach_debit', ( isset( $post_custom['wpep_square_ach_debit'] ) ? sanitize_text_field( $post_custom['wpep_square_ach_debit'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_square_google_pay_live', ( isset( $post_custom['wpep_square_google_pay_live'] ) ? sanitize_text_field( $post_custom['wpep_square_google_pay_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_after_pay_live', ( isset( $post_custom['wpep_square_after_pay_live'] ) ? sanitize_text_field( $post_custom['wpep_square_after_pay_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_apple_pay_live', ( isset( $post_custom['wpep_square_apple_pay_live'] ) ? sanitize_text_field( $post_custom['wpep_square_apple_pay_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_cash_app_live', ( isset( $post_custom['wpep_square_cash_app_live'] ) ? sanitize_text_field( $post_custom['wpep_square_cash_app_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_giftcard_live', ( isset( $post_custom['wpep_square_giftcard_live'] ) ? sanitize_text_field( $post_custom['wpep_square_giftcard_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_ach_debit_live', ( isset( $post_custom['wpep_square_ach_debit_live'] ) ? sanitize_text_field( $post_custom['wpep_square_ach_debit_live'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_terminal', ( isset( $post_custom['wpep_square_terminal'] ) ? sanitize_text_field( $post_custom['wpep_square_terminal'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_device_code', ( isset( $post_custom['wpep_device_code'] ) ? sanitize_text_field( $post_custom['wpep_device_code'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_device_id', ( isset( $post_custom['wpep_device_id'] ) ? sanitize_text_field( $post_custom['wpep_device_id'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_individual_form_global', 'on' );

		update_post_meta( $post_ID, 'wpep_square_payment_type', ( isset( $post_custom['wpep_square_payment_type'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_type'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_subscription_cycle_interval', ( isset( $post_custom['wpep_subscription_cycle_interval'] ) ? sanitize_text_field( $post_custom['wpep_subscription_cycle_interval'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_subscription_cycle', ( isset( $post_custom['wpep_subscription_cycle'] ) ? sanitize_text_field( $post_custom['wpep_subscription_cycle'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_subscription_length', ( isset( $post_custom['wpep_subscription_length'] ) ? sanitize_text_field( $post_custom['wpep_subscription_length'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_organization_name', ( isset( $post_custom['wpep_organization_name'] ) ? sanitize_text_field( $post_custom['wpep_organization_name'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_switch', ( isset( $post_custom['wpep_donation_goal_switch'] ) ? sanitize_text_field( $post_custom['wpep_donation_goal_switch'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_amount', ( isset( $post_custom['wpep_donation_goal_amount'] ) ? sanitize_text_field( $post_custom['wpep_donation_goal_amount'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_message_switch', ( isset( $post_custom['wpep_donation_goal_message_switch'] ) ? sanitize_text_field( $post_custom['wpep_donation_goal_message_switch'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_message', ( isset( $post_custom['wpep_donation_goal_message'] ) ? sanitize_textarea_field( wp_unslash( $post_custom['wpep_donation_goal_message'] ) ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_form_close', ( isset( $post_custom['wpep_donation_goal_form_close'] ) ? sanitize_text_field( $post_custom['wpep_donation_goal_form_close'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_donation_goal_closed_message', ( isset( $post_custom['wpep_donation_goal_closed_message'] ) ? sanitize_textarea_field( wp_unslash( $post_custom['wpep_donation_goal_closed_message'] ) ) : '' ) );
		update_post_meta( $post_ID, 'wpep_mailchimp_audience', ( isset( $post_custom['wpep_mailchimp_audience'] ) ? sanitize_text_field( $post_custom['wpep_mailchimp_audience'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_dropdown_amounts', isset( $dropdown_amounts_with_labels ) ? $dropdown_amounts_with_labels : '' );
		if ( isset( $radio_amounts ) && is_array( $radio_amounts ) ) {
			update_post_meta( $post_ID, 'wpep_radio_amounts', isset( $radio_amounts_with_labels ) ? $radio_amounts_with_labels : '' );
		}
		update_post_meta( $post_ID, 'wpep_products_with_labels', isset( $tabular_products_with_labels ) ? $tabular_products_with_labels : '' );

		update_post_meta( $post_ID, 'wpep_square_payment_min', ( isset( $post_custom['wpep_square_payment_min'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_min'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_square_payment_max', ( isset( $post_custom['wpep_square_payment_max'] ) ? sanitize_text_field( $post_custom['wpep_square_payment_max'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_show_wizard', ( isset( $post_custom['wpep_show_wizard'] ) ? sanitize_text_field( $post_custom['wpep_show_wizard'] ) : '' ) );

		$existing_shadow_meta = get_post_meta( $post_ID, 'wpep_show_shadow', false );
		$global_default_after = (int) get_option( 'wpep_global_default_after', 0 );
		$post_obj             = get_post( $post_ID );
		$post_created_at      = $post_obj && ! empty( $post_obj->post_date ) ? strtotime( $post_obj->post_date ) : 0;
		if ( array() === $existing_shadow_meta && $global_default_after > 0 && $post_created_at >= $global_default_after ) {
			update_post_meta( $post_ID, 'wpep_show_shadow', 'on' );
		} else {
			update_post_meta( $post_ID, 'wpep_show_shadow', ( isset( $post_custom['wpep_show_shadow'] ) ? sanitize_text_field( $post_custom['wpep_show_shadow'] ) : '' ) );
		}

		update_post_meta( $post_ID, 'wpep_btn_theme', ( isset( $post_custom['wpep_btn_theme'] ) ? sanitize_text_field( $post_custom['wpep_btn_theme'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_show_form_header', ( isset( $post_custom['wpep_show_form_header'] ) ? sanitize_text_field( $post_custom['wpep_show_form_header'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_form_theme_color', ( isset( $post_custom['wpep_form_theme_color'] ) ? sanitize_text_field( $post_custom['wpep_form_theme_color'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_payment_btn_label', ( isset( $post_custom['wpep_payment_btn_label'] ) ? sanitize_text_field( $post_custom['wpep_payment_btn_label'] ) : '' ) );

		/* adding redirection values */
		update_post_meta( $post_ID, 'wantRedirection', ( isset( $post_custom['wantRedirection'] ) ? sanitize_text_field( $post_custom['wantRedirection'] ) : 'No' ) );
		update_post_meta( $post_ID, 'redirectionDelay', ( isset( $post_custom['redirectionDelay'] ) ? sanitize_text_field( $post_custom['redirectionDelay'] ) : 5 ) );

		/*term & condition Check */
		update_post_meta( $post_ID, 'enableTermsCondition', ( isset( $post_custom['enableTermsCondition'] ) ? sanitize_text_field( $post_custom['enableTermsCondition'] ) : '' ) );
		update_post_meta( $post_ID, 'termsLabel', ( isset( $post_custom['termsLabel'] ) ? sanitize_text_field( $post_custom['termsLabel'] ) : '' ) );
		update_post_meta( $post_ID, 'termsLink', ( isset( $post_custom['termsLink'] ) ? sanitize_text_field( $post_custom['termsLink'] ) : '' ) );

		update_post_meta( $post_ID, 'enableQuantity', ( isset( $post_custom['enableQuantity'] ) ? sanitize_text_field( $post_custom['enableQuantity'] ) : '' ) );
		update_post_meta( $post_ID, 'enableCoupon', ( isset( $post_custom['enableCoupon'] ) ? sanitize_text_field( $post_custom['enableCoupon'] ) : '' ) );
		update_post_meta( $post_ID, 'enableSquareProductSync', ( isset( $post_custom['enableSquareProductSync'] ) ? sanitize_text_field( $post_custom['enableSquareProductSync'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_subscription_trial_days', ( isset( $post_custom['wpep_subscription_trial_days'] ) ? sanitize_text_field( $post_custom['wpep_subscription_trial_days'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_subscription_trial', ( isset( $post_custom['wpep_subscription_trial'] ) ? sanitize_text_field( $post_custom['wpep_subscription_trial'] ) : '' ) );

		update_post_meta( $post_ID, 'wpep_signup_fees_label', ( isset( $post_custom['wpep_signup_fees_label'] ) ? sanitize_text_field( $post_custom['wpep_signup_fees_label'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_signup_fees_amount', ( isset( $post_custom['wpep_signup_fees_amount'] ) ? sanitize_text_field( $post_custom['wpep_signup_fees_amount'] ) : '' ) );
		if ( isset( $post_custom['wpep_square_payment_type'] ) && ( 'simple' === $post_custom['wpep_square_payment_type'] || 'donation' === $post_custom['wpep_square_payment_type'] ) ) {
			update_post_meta( $post_ID, 'wpep_enable_signup_fees', '' );
		} else {
			update_post_meta( $post_ID, 'wpep_enable_signup_fees', ( isset( $post_custom['wpep_enable_signup_fees'] ) ? sanitize_text_field( $post_custom['wpep_enable_signup_fees'] ) : '' ) );
		}

		update_post_meta( $post_ID, 'wpep_otr_display_mode', ( isset( $post_custom['wpep_otr_display_mode'] ) ? sanitize_text_field( $post_custom['wpep_otr_display_mode'] ) : 'radio' ) );
		update_post_meta( $post_ID, 'wpep_otr_default_choice', ( isset( $post_custom['wpep_otr_default_choice'] ) ? sanitize_text_field( $post_custom['wpep_otr_default_choice'] ) : 'one_time' ) );
		update_post_meta( $post_ID, 'wpep_otr_one_time_label', ( isset( $post_custom['wpep_otr_one_time_label'] ) ? sanitize_text_field( $post_custom['wpep_otr_one_time_label'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_otr_recurring_label', ( isset( $post_custom['wpep_otr_recurring_label'] ) ? sanitize_text_field( $post_custom['wpep_otr_recurring_label'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_otr_checkbox_label', ( isset( $post_custom['wpep_otr_checkbox_label'] ) ? sanitize_text_field( $post_custom['wpep_otr_checkbox_label'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_otr_checkbox_default', ( isset( $post_custom['wpep_otr_checkbox_default'] ) ? sanitize_text_field( $post_custom['wpep_otr_checkbox_default'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_otr_notice_text', ( isset( $post_custom['wpep_otr_notice_text'] ) ? sanitize_textarea_field( $post_custom['wpep_otr_notice_text'] ) : '' ) );
		update_post_meta( $post_ID, 'wpep_otr_hide_notice', ( isset( $post_custom['wpep_otr_hide_notice'] ) ? sanitize_text_field( $post_custom['wpep_otr_hide_notice'] ) : '' ) );

		// saving addtional charges.
		if ( isset( $post_custom['wpep_service_fees_name'] ) && ! empty( $post_custom['wpep_service_fees_name'] ) ) {

			$fees_data = array();

			foreach ( $post_custom['wpep_service_fees_name'] as $key => $name ) {

				$fees_data['check'][ $key ] = isset( $post_custom['wpep_service_fees_check'][ $key ] ) ? sanitize_text_field( $post_custom['wpep_service_fees_check'][ $key ] ) : 'no';
				$fees_data['name'][ $key ]  = isset( $post_custom['wpep_service_fees_name'][ $key ] ) ? sanitize_text_field( $post_custom['wpep_service_fees_name'][ $key ] ) : '';
				$fees_data['type'][ $key ]  = isset( $post_custom['wpep_service_charge_type'][ $key ] ) ? sanitize_text_field( $post_custom['wpep_service_charge_type'][ $key ] ) : '';
				$fees_data['value'][ $key ] = isset( $post_custom['wpep_fees_value'][ $key ] ) ? sanitize_text_field( $post_custom['wpep_fees_value'][ $key ] ) : '';
			}

			update_post_meta( $post_ID, 'fees_data', $fees_data );

		}

		global $wpdb;
		if ( 'wp_easy_pay' === get_post_type( $post_ID ) ) {

			$title = sanitize_text_field( $post_custom['post_title'] );

			$post_name = rawurlencode( $post_custom['post_title'] );

			if ( isset( $post_custom['post_content'] ) ) {
				$post_content = sanitize_text_field( $post_custom['post_content'] );
			}
			// Fix: Use direct update instead of variable function
			$where = array( 'ID' => $post_ID );
			$wpdb->update( $wpdb->posts, array( 'post_title' => $title ), $where );
			$wpdb->update( $wpdb->posts, array( 'post_content' => $post_content ), $where );

		}
	}
}

add_action( 'save_post_wp_easy_pay', 'wpep_save_add_form_fields', 10, 3 );

/**
 * Creates a connection URL for either an individual form or a global setting in the admin area.
 *
 * This function generates a URL to connect to a specific form or global configuration
 * within the admin panel, based on the origin parameter. It adds relevant query parameters
 * to the URL, such as the page post ID and a flag for connection preparation.
 *
 * @param string $origin Specifies the origin of the request, either 'individual_form' or 'global'.
 * @return string $connection_url The generated connection URL for either an individual form or global settings.
 */
function wpep_create_connect_url( $origin ) {

	$get = $_GET; // phpcs:ignore

	if ( isset( $_SERVER['REQUEST_URI'] ) ) {
		$uri_requested = sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) );
	}

	/* Fetch GET parameters from URI */
	$parts = wp_parse_url( $uri_requested );
	parse_str( $parts['query'], $url_identifiers );

	/* Fetch Admin URL */
	$slash_exploded = explode( '/', $uri_requested );

	$question_mark_exploded                          = explode( '?', $slash_exploded[2] );
	$url_identifiers['wpep_admin_url']               = $question_mark_exploded[0];
	$url_identifiers['wpep_prepare_connection_call'] = true;

	if ( 'individual_form' === $origin ) {

		if ( isset( $get['post'] ) && ! empty( $get['post'] ) ) {

			$url_identifiers['wpep_page_post'] = $get['post'];

		}
	}

	if ( 'global' === $origin ) {

		$url_identifiers['wpep_page_post'] = 'global';
		$connection_url                    = add_query_arg( $url_identifiers, admin_url( 'admin.php' ) );

	} else {

		$connection_url = add_query_arg( $url_identifiers, admin_url( 'post.php' ) );
	}

	return wp_nonce_url( $connection_url, 'wpep_connect_square', '_wpnonce' );
}

/**
 * Creates a connection URL for the sandbox environment in the admin area.
 *
 * This function builds a URL to connect to a sandbox environment, either for an individual form or globally.
 * It adds specific URL parameters to the admin URL, allowing different settings based on the origin type.
 *
 * @param string $origin Specifies the origin of the request. Accepts 'individual_form' or 'global'.
 * @return string $connection_url The generated sandbox connection URL.
 */
function wpep_create_connect_sandbox_url( $origin ) {

	$get = $_GET;  // phpcs:ignore

	if ( isset( $_SERVER['REQUEST_URI'] ) ) {
		$uri_requested = sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) );
	}

	/* Fetch GET parameters from URI */
	$parts = wp_parse_url( $uri_requested );
	parse_str( $parts['query'], $url_identifiers );

	/* Fetch Admin URL */
	$slash_exploded = explode( '/', $uri_requested );

	$question_mark_exploded                          = explode( '?', $slash_exploded[2] );
	$url_identifiers['wpep_admin_url']               = $question_mark_exploded[0];
	$url_identifiers['wpep_prepare_connection_call'] = true;

	if ( 'individual_form' === $origin ) {

		if ( isset( $get['post'] ) && ! empty( $get['post'] ) ) {

			$url_identifiers['wpep_page_post'] = $get['post'];
			$url_identifiers['wpep_sandbox']   = 'yes';

		}

		$connection_url = add_query_arg( $url_identifiers, admin_url( 'post.php' ) );
	}

	if ( 'global' === $origin ) {

		$url_identifiers['wpep_page_post'] = 'global';
		$url_identifiers['wpep_sandbox']   = 'yes';

		$connection_url = add_query_arg( $url_identifiers, admin_url( 'admin.php' ) );
	}

	return wp_nonce_url( $connection_url, 'wpep_connect_square', '_wpnonce' );
}

/**
 * Adds meta boxes for shortcode and form style settings in the form builder.
 *
 * This function registers two meta boxes on the 'wp_easy_pay' post type:
 * - "Shortcode": Displays shortcode options, rendered by `wpep_render_form_shortcode_meta_html`.
 * - "Form Style": Displays form style settings, rendered by `wpep_render_form_style_meta_html`.
 *
 * Both meta boxes are added to the 'side' section, with the "Shortcode" box given high priority.
 */
function wpep_add_form_shortcode_metabox() {

	add_meta_box(
		'wpep_form_shortcode_metabox',
		'Shortcode',
		'wpep_render_form_shortcode_meta_html',
		'wp_easy_pay',
		'side',
		'high'
	);

	add_meta_box(
		'wpep_form_style_box',
		'Form Style',
		'wpep_render_form_style_meta_html',
		'wp_easy_pay',
		'side'
	);
}

add_action( 'admin_init', 'wpep_add_form_shortcode_metabox' );

/**
 * Renders the HTML for the shortcode meta box in the form builder.
 *
 * This function includes the template file that displays the shortcode options
 * in the backend form builder settings page.
 *
 * @param WP_Post $post The current post object for the form being edited.
 */
function wpep_render_form_shortcode_meta_html( $post ) { // phpcs:ignore
	require_once WPEP_ROOT_PATH . 'views/backend/form_builder_settings/form-shortocde-metabox.php';
}

/**
 * Adds custom options to the publish meta box for a specific post type.
 *
 * This function checks if the current post is of the specified post type ('wp_easy_pay').
 * If so, it retrieves a meta value ('check_meta') associated with the post and performs
 * an action (in this case, outputs `1`). This can be modified to display or manipulate
 * other data as needed.
 *
 * @param WP_Post $post_obj The post object containing the details of the current post.
 */
function add_publish_meta_options( $post_obj ) {

	global $post;
	$post_type = 'wp_easy_pay'; // If you want a specific post type.
	$value     = get_post_meta( $post_obj->ID, 'check_meta', true ); // If saving value to post_meta.

	if ( isset( $post ) && 'wp_easy_pay' === $post->post_type ) {
		echo 1;
	}
}

add_action( 'post_submitbox_misc_actions', 'add_publish_meta_options' );

/**
 * Renders the HTML for form style settings in the form builder.
 *
 * This function includes the template file responsible for displaying
 * form style options in the backend form builder settings page.
 *
 * @param WP_Post $post The current post object for the form being edited.
 */
function wpep_render_form_style_meta_html( $post ) { // phpcs:ignore
	require_once WPEP_ROOT_PATH . 'views/backend/form_builder_settings/wpep-render-form-style-meta-html.php';
}

/**
 * Adds a meta box for changing the currency symbol in the form settings.
 *
 * This function registers a meta box titled "Change Currency Symbol"
 * in the 'side' section with high priority on the 'wp_easy_pay' post type.
 * The meta box content is rendered by the `wpep_render_form_change_currency_show_type_html` function.
 */
function wpep_add_form_currency_show_type_metabox() {
	add_meta_box(
		'wpep_form_currency_show_type_metabox',
		'Change Currency Symbol',
		'wpep_render_form_change_currency_show_type_html',
		'wp_easy_pay',
		'side',
		'high'
	);
}

add_action( 'admin_init', 'wpep_add_form_currency_show_type_metabox' );

/**
 * Renders the HTML for the currency show type settings in the form builder.
 *
 * This function loads and displays the currency show type options in the form builder settings page.
 *
 * @param WP_Post $post The current post object for the form being edited.
 */
function wpep_render_form_change_currency_show_type_html( $post ) { // phpcs:ignore
	require_once WPEP_ROOT_PATH . 'views/backend/form_builder_settings/form-currency-show-type-metabox.php';
}

/**
 * Retrieve the currency for a given form.
 *
 * This function determines the currency to be used based on the global or individual payment mode
 * settings of the form. If the currency symbol type is set to 'symbol', it converts the currency
 * code to its corresponding symbol.
 *
 * @param int $wpep_current_form_id The ID of the current form.
 *
 * @return string The determined currency or currency symbol.
 */
function wpep_get_form_currency( $wpep_current_form_id ) {
	$form_payment_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );

	if ( 'on' === $form_payment_global ) {
		$global_payment_mode = get_option( 'wpep_square_payment_mode_global', true );

		$square_currency = ( 'on' === $global_payment_mode )
			? get_option( 'wpep_square_currency_new' )
			: get_option( 'wpep_square_currency_test' );
	} else {
		$individual_payment_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

		$square_currency = ( 'on' === $individual_payment_mode )
			? get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_new', true )
			: get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_test', true );
	}
	$currency_symbol_type = ! empty( get_post_meta( $wpep_current_form_id, 'currencySymbolType', true ) ) ? get_post_meta( $wpep_current_form_id, 'currencySymbolType', true ) : 'code';
	if ( 'symbol' === $currency_symbol_type ) {
		if ( 'USD' === $square_currency ) {
			$square_currency = '$';
		} elseif ( 'CAD' === $square_currency ) {
			$square_currency = 'C$';
		} elseif ( 'AUD' === $square_currency ) {
			$square_currency = 'A$';
		} elseif ( 'JPY' === $square_currency ) {
			$square_currency = '¥';
		} elseif ( 'GBP' === $square_currency ) {
			$square_currency = '£';
		} elseif ( 'EUR' === $square_currency ) {
			$square_currency = '€';
		}
	}
	return $square_currency;
}
/**
 * Force submitdiv meta box to always stay at top for wp_easy_pay post type only
 */
function wpep_force_submitdiv_top_priority() {
	add_filter( 'get_user_option_meta-box-order_wp_easy_pay', 'wpep_reorder_meta_boxes', 10, 3 );
}
add_action( 'admin_init', 'wpep_force_submitdiv_top_priority' );

function wpep_reorder_meta_boxes( $result, $option, $user ) {
	unset( $option, $user );
	if ( ! is_array( $result ) ) {
		$result = array();
	}

	if ( isset( $result['side'] ) ) {
		$side_boxes = explode( ',', $result['side'] );
		$side_boxes = array_map( 'trim', $side_boxes );
		$side_boxes = array_filter( $side_boxes );

		// Remove submitdiv if exists.
		$side_boxes = array_diff( $side_boxes, array( 'submitdiv' ) );

		// Add submitdiv at the beginning.
		array_unshift( $side_boxes, 'submitdiv' );

		$result['side'] = implode( ',', $side_boxes );
	} else {
		$result['side'] = 'submitdiv';
	}

	return $result;
}

/**
 * Fallback: ensure submit box stays at top in side column for wp_easy_pay edit/add screens.
 */
function wpep_move_submitdiv_to_top_js() {
	$screen = get_current_screen();

	if ( empty( $screen ) || 'wp_easy_pay' !== $screen->post_type ) {
		return;
	}
	?>
	<script>
		jQuery( function( $ ) {
			var $submit = $( '#submitdiv' );
			var $side   = $( '#side-sortables' );
			if ( $submit.length && $side.length ) {
				$submit.prependTo( $side );
			}
		} );
	</script>
	<?php
}
add_action( 'admin_footer-post.php', 'wpep_move_submitdiv_to_top_js' );
add_action( 'admin_footer-post-new.php', 'wpep_move_submitdiv_to_top_js' );

/**
 * Add post status class to body tag for wp_easy_pay post type
 */
function wpep_add_post_status_body_class( $classes ) {
	global $post;

	if ( is_admin() && isset( $post ) && 'wp_easy_pay' === $post->post_type ) {
		$post_status = get_post_status( $post->ID );

		if ( $post_status ) {
			$classes .= ' post-status-' . $post_status;
		} else {
			// New post (not saved yet)
			$classes .= ' post-status-new';
		}
	}

	return $classes;
}
add_filter( 'admin_body_class', 'wpep_add_post_status_body_class' );

/* Plugin Activation Processing */

/**
 * Customize update messages for wp_easy_pay post type
 * 
 * @param array $messages Existing post update messages.
 * @return array Modified messages array.
 */
function wpep_custom_post_updated_messages( $messages ) {
	global $post, $post_ID;

	$revision_id = isset( $_GET['revision'] ) ? absint( wp_unslash( $_GET['revision'] ) ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended

	$messages['wp_easy_pay'] = array(
		0  => '', // Unused. Messages start at index 1.
		1  => __( 'Form updated.', 'wp_easy_pay' ),
		2  => __( 'Custom field updated.', 'wp_easy_pay' ),
		3  => __( 'Custom field deleted.', 'wp_easy_pay' ),
		4  => __( 'Form updated.', 'wp_easy_pay' ),
		/* translators: %s: date and time of the revision */
		5  => $revision_id ? sprintf( __( 'Form restored to revision from %s', 'wp_easy_pay' ), wp_post_revision_title( $revision_id, false ) ) : false,
		6  => __( 'Form published.', 'wp_easy_pay' ),
		7  => __( 'Form saved.', 'wp_easy_pay' ),
		8  => __( 'Form submitted.', 'wp_easy_pay' ),
		9  => sprintf(
			/* translators: %s: scheduled date */
			__( 'Form scheduled for: <strong>%1$s</strong>.', 'wp_easy_pay' ),
			/* translators: Publish box date format, see https://www.php.net/manual/en/datetime.format.php */
			date_i18n( __( 'M j, Y @ G:i', 'wp_easy_pay' ), strtotime( $post->post_date ) )
		),
		10 => __( 'Form draft updated.', 'wp_easy_pay' ),
	);
	
	return $messages;
}
add_filter( 'post_updated_messages', 'wpep_custom_post_updated_messages' );

/**
 * Verifies the AJAX nonce for form mutation handlers.
 *
 * Accepts wp_global_nonce or legacy nonce field from localized script data.
 *
 * @return void
 */
function wpep_ajax_verify_global_nonce() {
	$nonce = '';
	if ( ! empty( $_POST['wp_global_nonce'] ) ) {
		$nonce = sanitize_text_field( wp_unslash( $_POST['wp_global_nonce'] ) );
	} elseif ( ! empty( $_POST['nonce'] ) ) {
		$nonce = sanitize_text_field( wp_unslash( $_POST['nonce'] ) );
	}
	if ( ! $nonce || ! wp_verify_nonce( $nonce, 'wp_global_nonce' ) ) {
		wp_send_json(
			array(
				'success' => false,
				'message' => 'Security check failed.',
			)
		);
	}
}
/**
 * Validates nonce, payment form post type, and user capability for AJAX form actions.
 *
 * @param string $capability Required capability for the target post.
 * @return WP_Post
 */
function wpep_ajax_get_valid_payment_form( $capability ) {
	wpep_ajax_verify_global_nonce();
	// phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in wpep_ajax_verify_global_nonce().
	$form_id = isset( $_POST['form_id'] ) ? absint( wp_unslash( $_POST['form_id'] ) ) : 0;
	if ( ! $form_id ) {
		wp_send_json(
			array(
				'success' => false,
				'message' => 'Invalid post ID or post does not exist.',
			)
		);
	}
	$post = get_post( $form_id );
	if ( ! $post || 'wp_easy_pay' !== $post->post_type ) {
		wp_send_json(
			array(
				'success' => false,
				'message' => 'Invalid post ID or post does not exist.',
			)
		);
	}
	if ( ! current_user_can( $capability, $form_id ) ) {
		wp_send_json(
			array(
				'success' => false,
				'message' => 'You do not have permission to perform this action.',
			)
		);
	}
	return $post;
}

/**
 * Updates a specified form's post status to 'publish' via AJAX (restore from draft).
 *
 * This function verifies a nonce for security, then sets the status of a post (form)
 * to 'publish' based on the form ID received from the AJAX request. If successful, it
 * returns a success response; otherwise, it returns an error message.
 *
 * @return void Outputs JSON response with success status and message.
 */
function funct_wpep_restore_confirm() {
	$post      = wpep_ajax_get_valid_payment_form( 'publish_post' );
	$form_id   = $post->ID;
	$post_data = array(
		'ID'          => $form_id,
		'post_status' => 'publish',
	);
	$result    = wp_update_post( $post_data, true );
	if ( is_wp_error( $result ) ) {
		$error_message = $result->get_error_message();
		$response      = array(
			'success' => false,
			'message' => $error_message,
		);
	} else {
		$response = array(
			'success' => true,
			'message' => 'Post restored to published.',
		);
	}
	wp_send_json( $response );
	wp_die();
}

/**
 * Permanently deletes a specified form (post) based on the provided form ID via AJAX.
 *
 * This function checks the validity of a nonce for security, retrieves the form ID from
 * the request, and attempts to delete the post with that ID. It returns a JSON response
 * indicating success or failure, along with an appropriate message.
 *
 * @return void Outputs JSON response with success status and message.
 */
function funct_wpep_delete_confirm() {
	$post    = wpep_ajax_get_valid_payment_form( 'delete_post' );
	$form_id = $post->ID;
	if ( get_post_status( $form_id ) ) {
		wp_delete_post( $form_id, true );
		if ( ! get_post_status( $form_id ) ) {
			$response = array(
				'success' => true,
				'message' => 'Post permanently deleted.',
			);
		} else {
			$response = array(
				'success' => false,
				'message' => 'Failed to delete post.',
			);
		}
	} else {
		$response = array(
			'success' => false,
			'message' => 'Invalid post ID or post does not exist.',
		);
	}
	wp_send_json( $response );
	wp_die();
}

/**
 * Updates a specified form's post status to 'draft' via AJAX.
 *
 * This function verifies a nonce for security, then sets the status of a post (form)
 * to 'draft' based on the form ID received from the AJAX request. If successful, it
 * returns a success response; otherwise, it returns an error message.
 *
 * @return void Outputs JSON response with success status and message.
 */
function funct_wpep_draft_confirm() {
	$post      = wpep_ajax_get_valid_payment_form( 'edit_post' );
	$form_id   = $post->ID;
	$post_data = array(
		'ID'          => $form_id,
		'post_status' => 'draft',
	);
	$result    = wp_update_post( $post_data, true );
	if ( is_wp_error( $result ) ) {
		$error_message = $result->get_error_message();
		$response      = array(
			'success' => false,
			'message' => $error_message,
		);
	} else {
		$response = array(
			'success' => true,
			'message' => 'Post sent to draft',
		);
	}
	wp_send_json( $response );
	wp_die();
}

/**
 * Adds a custom "Download CSV Report" link to the views section of the 'wpep_reports' edit screen.
 *
 * This function adds an "Import" view link that allows premium users to download a CSV report
 * of transactions. It modifies the `$views` array to include a custom link with the ID
 * 'wpep-export-transactions'.
 *
 * @param array $views An array of existing views links on the edit screen.
 * @return array Modified array of views links, including the new "Download CSV Report" link.
 */
function my_filter( $views ) {
	$views['import'] = '<a id="wpep-export-transactions" class="primary freeVersion pro_tag"><img src="' . WPEP_ROOT_URL . 'assets/backend/img/document-download.png" class="reportDownloadIcon">Download CSV Report <span class="pro_tag">Pro</span></a>';
	return $views;
}
add_filter( 'views_edit-wpep_reports', 'my_filter' );

/**
 * Injects the premium upgrade modal into the footer of the reports list page.
 */
add_action( 'admin_footer', function () {
	$screen = get_current_screen();
	if ( $screen && 'edit-wpep_reports' === $screen->id ) {
		?>
		<div id="pre-popupModal" class="pre-modal">
			<div class="pre-modal-content">
				<span class="pre-close">&times;</span>
				<div class="premium_popup_content">
					<div class="wp_easypay_logo">
						<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/Logo_white.png' ); ?>" class="wpep_logo">
					</div>
					<h3 class="proPopHeading">Enhance Your Square Payment Forms With Premium Features.</h3>
					<div class="featuresListPopup">
						<div class="row">
							<div class="col-6">
								<ul>
									<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
										<p>5+ Digital Wallets</p>
									</li>
									<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
										<p>Square Product Sync</p>
									</li>
								</ul>
							</div>
							<div class="col-6">
								<ul>	
									<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
										<p>Square Gift Card</p>
									</li>
									<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
										<p>Manage Subscriptions</p>
									</li>
								</ul>
							</div>
						</div>
					</div>
					<div class="integration_button_div">
						<a href="https://wpeasypay.com/pricing" target="_blank" rel="noopener noreferrer" class="wpep-no-save-popup">
							<button type="button" class="upgradeBtn">
								Upgrade Now <img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/upgrade-btn-arrow.png' ); ?>" class="" /> 
							</button>
						</a>
					</div>
				</div>
			</div>
		</div>
		<?php
	}
});