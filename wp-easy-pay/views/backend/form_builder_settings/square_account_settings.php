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

$wpep_test_app_id = get_post_meta( get_the_ID(), 'wpep_square_test_app_id', true );
$wpep_test_token  = get_post_meta( get_the_ID(), 'wpep_square_test_token', true );

$wpep_test_location_id   = get_post_meta( get_the_ID(), 'wpep_square_test_location_id', true );
$wpep_test_location_data = get_post_meta( get_the_ID(), 'wpep_test_location_data', true );

$wpep_live_token_upgraded = get_post_meta( get_the_ID(), 'wpep_live_token_upgraded', true );
$wpep_refresh_token       = get_post_meta( get_the_ID(), 'wpep_refresh_token', true );
$wpep_token_expires_at    = get_post_meta( get_the_ID(), 'wpep_token_expires_at', true );
$wpep_square_btn_auth     = get_post_meta( get_the_ID(), 'wpep_square_btn_auth', true );
$wpep_live_location_data  = get_post_meta( get_the_ID(), 'wpep_live_location_data', true );

$wpep_payment_mode = get_post_meta( get_the_ID(), 'wpep_payment_mode', true );

$wpep_square_google_pay = get_post_meta( get_the_ID(), 'wpep_square_google_pay', true );
$wpep_square_after_pay  = get_post_meta( get_the_ID(), 'wpep_square_after_pay', true );
$wpep_square_apple_pay  = get_post_meta( get_the_ID(), 'wpep_square_apple_pay', true );
$wpep_square_cash_app   = get_post_meta( get_the_ID(), 'wpep_square_cash_app', true );
$wpep_square_giftcard   = get_post_meta( get_the_ID(), 'wpep_square_giftcard', true );
$wpep_square_ach_debit  = get_post_meta( get_the_ID(), 'wpep_square_ach_debit', true );


$wpep_square_google_pay_live = get_post_meta( get_the_ID(), 'wpep_square_google_pay_live', true );
$wpep_square_after_pay_live  = get_post_meta( get_the_ID(), 'wpep_square_after_pay_live', true );
$wpep_square_apple_pay_live  = get_post_meta( get_the_ID(), 'wpep_square_apple_pay_live', true );
$wpep_square_cash_app_live   = get_post_meta( get_the_ID(), 'wpep_square_cash_app_live', true );
$wpep_square_giftcard_live   = get_post_meta( get_the_ID(), 'wpep_square_giftcard_live', true );
$wpep_square_ach_debit_live  = get_post_meta( get_the_ID(), 'wpep_square_ach_debit_live', true );
$wpep_square_terminal        = get_post_meta( get_the_ID(), 'wpep_square_terminal', true );
$wpep_device_id              = get_post_meta( get_the_ID(), 'wpep_device_id', true );
$wpep_device_code            = get_post_meta( get_the_ID(), 'wpep_device_code', true );



$wpep_individual_form_global_meta = get_post_meta( get_the_ID(), 'wpep_individual_form_global', false );
$wpep_global_default_after        = (int) get_option( 'wpep_global_default_after', 0 );
$post_created_at                  = (int) get_the_date( 'U', get_the_ID() );

if ( array() === $wpep_individual_form_global_meta && $wpep_global_default_after > 0 && $post_created_at >= $wpep_global_default_after ) {
	$wpep_individual_form_global = 'on';
} else {
	$wpep_individual_form_global = get_post_meta( get_the_ID(), 'wpep_individual_form_global', true );
}
$wpep_square_location_id = get_post_meta( get_the_ID(), 'wpep_square_location_id', true );
$wpep_disconnect_url     = get_post_meta( get_the_ID(), 'wpep_square_disconnect_url', true );
$wpep_square_connect_url = wpep_create_connect_url( 'individual_form' );

// get test currency
$wpep_post_square_currency_test = get_post_meta( get_the_ID(), 'wpep_post_square_currency_test', true );

// get test currency
$wpep_post_square_currency_new = get_post_meta( get_the_ID(), 'wpep_post_square_currency_new', true );

$input_url = $wpep_disconnect_url;

// Parse the input URL to get an array of query string parameters.
$query_params = array();
$query_string = wp_parse_url( $input_url, PHP_URL_QUERY );
if ( ! empty( $query_string ) ) {
	parse_str( $query_string, $query_params );
} else {
	$query_params = array();
}

// Update the "wpep_sandbox" query parameter based on the current payment mode.
// When payment mode is "on" (live), sandbox is disabled; otherwise sandbox is enabled.
if ( 'on' === $wpep_payment_mode ) {
	$query_params['wpep_sandbox'] = 'no';
} else {
	$query_params['wpep_sandbox'] = 'yes';
}


// Create a new URL with the updated parameters
$wpep_disconnect_url = wpep_get_disconnect_url(
	get_site_url() . '/wp-admin/post.php?' . http_build_query( $query_params )
);







$wpep_create_connect_sandbox_url = wpep_create_connect_sandbox_url( 'individual_form' );
?>

<form class="wpeasyPay-form">
	
	<main>
	<main>
		<div class="MainDiv squareAccountScreen">
			<div class="FieldProTag pro_tag">
				<h3 class="FieldHeading">Individual Square Connection </h3>
				<span class="pro_tag" id="pro_tag">Pro</span>
			</div>
			<div class="FieldImg pro_tag">
				<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/square-account-settings.png' ); ?>">
			</div>
		</div>	
	</main>
	<div id="pre-popupModal" class="pre-modal">
		<div class="pre-modal-content">
			<span class="pre-close">&times;</span>
			<div class="premium_popup_content">
				<div class="wp_easypay_logo">
					<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/Logo_white.png' ); ?>" class="wpep_logo">
				</div>
				<h3 class="proPopHeading">Enhance your square payment forms with premium features.</h3>
				<div class="featuresListPopup">
					<div class="row">
						<div class="col-6">
							<ul>
								<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
									<p>5+ digital wallets</p>
								</li>
								<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
									<p>Square product sync</p>
								</li>
							</ul>
						</div>
						<div class="col-6">
							<ul>	
								<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
									<p>Square gift card</p>
								</li>
								<li><img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/popup-tick.png' ); ?>" class="" /> 
									<p>Manage subscriptions</p>
								</li>
							</ul>
						</div>
					</div>
				</div>
				<div class="integration_button_div">
					<a href="https://wpeasypay.com/pricing" class="wpep-no-save-popup"  target="_blank" rel="noopener noreferrer">
						<button type="button" class="upgradeBtn">
							Upgrade now <img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/upgrade-btn-arrow.png' ); ?>" class="" /> 
						</button>
					</a>
				</div>
			</div>
		</div>
	</div>
</main>
