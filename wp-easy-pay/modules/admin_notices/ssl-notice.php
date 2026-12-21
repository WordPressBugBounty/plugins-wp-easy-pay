<?php
/**
 * Filename: ssl-notice.php
 * Description: silence is golden.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Displays an admin notice for SSL certificate.
 */
function wpep_ssl_admin_notice() {
	// Avoid undefined index notices while keeping the same non-HTTPS check.
	if ( empty( $_SERVER['HTTPS'] ) || 'off' === $_SERVER['HTTPS'] ) {
		?>

	<div class="notice notice-success is-dismissible">
		<p><?php esc_html_e( 'Seems like you do not have a valid SSL certificate installed or you are not accessing the website using HTTPS protocol.', 'wp_easy_pay' ); ?></p>
	</div>

		<?php
	}
}

add_action( 'admin_noticess', 'wpep_ssl_admin_notice' );
