<?php
/**
 * Additional charges settings panel.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$fees_data     = get_post_meta( get_the_ID(), 'fees_data', false );
$signup_check  = get_post_meta( get_the_ID(), 'wpep_enable_signup_fees', true );
$signup_amount = get_post_meta( get_the_ID(), 'wpep_signup_fees_amount', true );
$signup_label  = get_post_meta( get_the_ID(), 'wpep_signup_fees_label', true );


?>
	<main>
		<div class="MainDiv">
			<div class="FieldProTag pro_tag">
				<h3 class="FieldHeading">Additional charges</h3>
				<span class="pro_tag" id="pro_tag">Pro</span>
			</div>
			<div class="FieldImg pro_tag">
				<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/additional-charges-tab.png' ); ?>">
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
					<a href="https://wpeasypay.com/pricing" target="_blank" rel="noopener noreferrer" class="wpep-no-save-popup">
						<button type="button" class="upgradeBtn">
							Upgrade now <img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/upgrade-btn-arrow.png' ); ?>" class="" /> 
						</button>
					</a>
				</div>
			</div>
		</div>
	</div>
	<?php

	?>
