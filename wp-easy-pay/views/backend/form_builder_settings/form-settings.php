<?php
/**
 * Filename: form-settings.php
 * Description: form Settings backend.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$wpep_radio_amounts         = get_post_meta( get_the_ID(), 'wpep_radio_amounts', true );
$wpep_dropdown_amounts      = get_post_meta( get_the_ID(), 'wpep_dropdown_amounts', true );
$price_selected             = ! empty( get_post_meta( get_the_ID(), 'PriceSelected', true ) ) ? get_post_meta( get_the_ID(), 'PriceSelected', true ) : '1';
$save_card_future           = get_post_meta( get_the_ID(), 'wpep_save_card', true );
$wpep_prods_without_images  = get_post_meta( get_the_ID(), 'wpep_prods_without_images', true );
$wpep_mailchimp_integration = get_post_meta( get_the_ID(), 'wpep_mailchimp_integration', true );
$wpep_products_with_labels  = get_post_meta( get_the_ID(), 'wpep_products_with_labels', true );
$wpep_subscription_trial    = get_post_meta( get_the_ID(), 'wpep_subscription_trial', true );




wp_localize_script(
	'wpep_backend_script',
	'wpep_form_setting_amounts',
	array(
		'wpep_radio_amounts'    => $wpep_radio_amounts,
		'wpep_dropdown_amounts' => $wpep_dropdown_amounts,
		'PriceSelected'         => $price_selected,
		'wpep_tabular_products' => $wpep_products_with_labels,
	)
);

global $post;

$wpep_title                 = $post->post_title;
$wpep_form_theme_color      = ! empty( get_post_meta( get_the_ID(), 'wpep_form_theme_color', true ) ) ? get_post_meta( get_the_ID(), 'wpep_form_theme_color', true ) : '#5d97ff';
$wpep_content               = $post->post_content;
$wpep_payment_success_url   = get_post_meta( get_the_ID(), 'wpep_square_payment_success_url', true );
$wpep_payment_success_label = get_post_meta( get_the_ID(), 'wpep_square_payment_success_label', true );
$wpep_payment_success_msg   = get_post_meta( get_the_ID(), 'wpep_payment_success_msg', true );

$wpep_square_payment_box_1 = get_post_meta( get_the_ID(), 'wpep_square_payment_box_1', true );
$wpep_square_payment_box_2 = get_post_meta( get_the_ID(), 'wpep_square_payment_box_2', true );
$wpep_square_payment_box_3 = get_post_meta( get_the_ID(), 'wpep_square_payment_box_3', true );
$wpep_square_payment_box_4 = get_post_meta( get_the_ID(), 'wpep_square_payment_box_4', true );
$default_price_selected    = ! empty( get_post_meta( get_the_ID(), 'defaultPriceSelected', true ) ) ? get_post_meta( get_the_ID(), 'defaultPriceSelected', true ) : '';

$wpep_square_payment_type = ! empty( get_post_meta( get_the_ID(), 'wpep_square_payment_type', true ) ) ? get_post_meta( get_the_ID(), 'wpep_square_payment_type', true ) : 'simple';

$wpep_square_user_defined_amount = get_post_meta( get_the_ID(), 'wpep_square_user_defined_amount', true );
$wpep_square_amount_type         = ! empty( get_post_meta( get_the_ID(), 'wpep_square_amount_type', true ) ) ? get_post_meta( get_the_ID(), 'wpep_square_amount_type', true ) : 'payment_custom';
$wpep_button_title               = get_post_meta( get_the_ID(), 'wpep_button_title', true );
$wpep_open_in_popup              = get_post_meta( get_the_ID(), 'wpep_open_in_popup', true );

$wpep_subscription_cycle_interval = get_post_meta( get_the_ID(), 'wpep_subscription_cycle_interval', true );
$wpep_subscription_cycle          = get_post_meta( get_the_ID(), 'wpep_subscription_cycle', true );
$wpep_subscription_length         = get_post_meta( get_the_ID(), 'wpep_subscription_length', true );
$wpep_organization_name           = get_post_meta( get_the_ID(), 'wpep_organization_name', true );

$wpep_square_payment_min = get_post_meta( get_the_ID(), 'wpep_square_payment_min', true );
$wpep_square_payment_max = get_post_meta( get_the_ID(), 'wpep_square_payment_max', true );

$wpep_show_wizard = get_post_meta( get_the_ID(), 'wpep_show_wizard', true );
$wpep_show_shadow = get_post_meta( get_the_ID(), 'wpep_show_shadow', true );
$wpep_btn_theme   = get_post_meta( get_the_ID(), 'wpep_btn_theme', true );

$currency_symbol_type = ! empty( get_post_meta( get_the_ID(), 'currencySymbolType', true ) ) ? get_post_meta( get_the_ID(), 'currencySymbolType', true ) : 'code';
$want_redirection     = ! empty( get_post_meta( get_the_ID(), 'wantRedirection', true ) ) ? get_post_meta( get_the_ID(), 'wantRedirection', true ) : 'No';
$redirection_delay    = ! empty( get_post_meta( get_the_ID(), 'redirectionDelay', true ) ) ? get_post_meta( get_the_ID(), 'redirectionDelay', true ) : 5;

$enable_terms_condition     = get_post_meta( get_the_ID(), 'enableTermsCondition', true );
$enable_quantity            = get_post_meta( get_the_ID(), 'enableQuantity', true );
$enable_coupon              = get_post_meta( get_the_ID(), 'enableCoupon', true );
$enable_square_product_sync = get_post_meta( get_the_ID(), 'enableSquareProductSync', true );
$wpep_show_form_header      = get_post_meta( get_the_ID(), 'wpep_show_form_header', true );

$terms_label = ! empty( get_post_meta( get_the_ID(), 'termsLabel', true ) ) ? get_post_meta( get_the_ID(), 'termsLabel', true ) : '';
$terms_link  = ! empty( get_post_meta( get_the_ID(), 'termsLink', true ) ) ? get_post_meta( get_the_ID(), 'termsLink', true ) : '';

$wpep_subscription_trial_days = get_post_meta( get_the_ID(), 'wpep_subscription_trial_days', true );

$wpep_donation_goal_switch         = get_post_meta( get_the_ID(), 'wpep_donation_goal_switch', true );
$wpep_donation_goal_amount         = get_post_meta( get_the_ID(), 'wpep_donation_goal_amount', true );
$wpep_donation_goal_message_switch = get_post_meta( get_the_ID(), 'wpep_donation_goal_message_switch', true );
$wpep_donation_goal_message        = get_post_meta( get_the_ID(), 'wpep_donation_goal_message', true );
$wpep_donation_goal_form_close     = get_post_meta( get_the_ID(), 'wpep_donation_goal_form_close', true );
$wpep_donation_goal_closed_message = get_post_meta( get_the_ID(), 'wpep_donation_goal_closed_message', true );
if ( '' === trim( (string) $wpep_donation_goal_closed_message )
	&& 'checked' === $wpep_donation_goal_message_switch
	&& 'checked' === $wpep_donation_goal_form_close ) {
	$wpep_donation_goal_closed_message = $wpep_donation_goal_message;
}
$wpep_enable_mailchimp             = get_option( 'wpep_enable_mailchimp', true );
$api_key                           = get_option( 'wpep_mailchimp_api_key', false );
$server                            = get_option( 'wpep_mailchimp_server', false );
$mailchimp_audience                = get_post_meta( get_the_ID(), 'wpep_mailchimp_audience', true );
$audience                          = null;

if ( 'on' === $wpep_enable_mailchimp && $api_key && $server && class_exists( '\MailchimpMarketing\ApiClient' ) ) {

	try {
		$client = new MailchimpMarketing\ApiClient();
		$client->setConfig(
			array(
				'apiKey' => $api_key,
				'server' => $server,
			)
		);

		$audience = $client->lists->getAllLists();
	} catch ( GuzzleHttp\Exception\ConnectException $e ) {

		echo esc_html( $e->getMessage() );
	} catch ( Exception $e ) {

		echo esc_html( $e->getMessage() );
	}
}
?>

<main>
	<div class="formTypeWrapContainer">

		<span class="openPopupTxt">Open form in popup</span>
		<input type="checkbox" name="wpep_open_in_popup" id="formType1" 
			<?php
				// Fix: Use === instead of ==
			if ( 'on' === $wpep_open_in_popup ) {

				echo 'checked';
			}
			?>
			/>
		<label for="formType1"></label>

		<span class="openPopupTxt">Show multistep form</span>
		<span class="pro_tag show_multi_pro" id="pro_tag">Pro</span>

	</div>
	

	<div id="formPopup" style="display: none">
		<div class="globalSettingsa">
			<div class="globalSettingswrap">
				<h2>Global settings is active</h2>

				<?php $global_setting_url = admin_url( 'admin.php?page=wpep-settings', 'https' ); ?>
				<a href="<?php echo esc_url( $global_setting_url ); ?>" class="btn btn-primary btnglobal">Go to Square Connect
					Settings</a>
			</div>
		</div>
	</div>
	<div id="formPage">
		<div class="testPayment">
			<h3 class="">Payment Form Details</h3>

			<div class="wpeasyPay__body">

				<div class="form-group">
					<label>Form title:</label>
					<input type="text" class="form-control" placeholder="Please enter title" name="post_title"
							value="<?php echo esc_attr( $wpep_title ); ?>"/>
				</div>

				<div class="form-group">
					<label>Form description:</label>
					<textarea type="text" class="form-control form-control-textarea form-description-field"
								placeholder="Please enter description"
								name="post_content"><?php echo esc_html( $wpep_content ); ?></textarea>
					<div class="wizard-form-checkbox">
						<input name="wpep_show_form_header" id="wpep_show_form_header" value="on" type="checkbox"
						<?php
						if ( 'on' === $wpep_show_form_header ) {
							echo 'checked';
						}
						?>
						>
						<label for="wpep_show_form_header">Show form title and description on front page</label>
					</div>
				</div>

				<div class="form-group" id="popupWrapper">
					<label>Popup button title:</label>
					<input type="text" class="form-control" name="wpep_button_title"
							placeholder="Please enter button title" name="button_title"
							value="<?php echo esc_attr( $wpep_button_title ); ?>"/>
				</div>


				<div class="form-group">
					<label>Select payment type:</label>
					<div class="wpep-payment-type-options">
					<label class="paymentTypes" for="paymentTypeSimple">
					<input type="radio" id="paymentTypeSimple" name="wpep_square_payment_type" value="simple"
					<?php
					if ( 'simple' === $wpep_square_payment_type ) :
						echo 'checked';
					endif;
					?>
					>
					<span class="radio-checkmark"></span>
					Simple payment
					</label>
					<label class="paymentTypes" for="paymentTypeDonation">
					<input type="radio" id="paymentTypeDonation" name="wpep_square_payment_type" value="donation"
					<?php
					if ( 'donation' === $wpep_square_payment_type ) :
						echo 'checked';
					endif;
					?>
					>
					<span class="radio-checkmark"></span>
					Donation payment
					</label>
					<label class="paymentTypes pro_tag" for="paymentTypeDonationRecurring">
					<input type="radio" id="paymentTypeDonationRecurring" name="wpep_square_payment_type" value="donation" disabled>
					<span class="radio-checkmark"></span>
					Donation Recurring<span class="pro_tag" id="pro_tag">Pro</span>
					</label>
					<label class="paymentTypes pro_tag" for="paymentTypeSubscription">
					<input type="radio" id="paymentTypeSubscription" name="wpep_square_payment_type" value="donation-recurring" disabled>
					<span class="radio-checkmark"></span>
					Subscription Payment<span class="pro_tag" id="pro_tag">Pro</span>
					</label>
					<label class="paymentTypes pro_tag" for="paymentTypeOneTimeRecurring">
					<input type="radio" id="paymentTypeOneTimeRecurring" name="wpep_square_payment_type" value="one_time_recurring" disabled>
					<span class="radio-checkmark"></span>
					One-Time + Recurring Payment <span class="pro_tag">Pro</span>
					</label>
					</div>
				</div>

				<div id="donation" class="drop-payment-select-show-hide">
					<div class="form-group">
						<label>Organization name:</label>
						<input type="text" class="form-control" placeholder="Please enter organization name"
								name="wpep_organization_name" value="<?php echo esc_attr( $wpep_organization_name ); ?>"/>
					</div>
				</div>
				<div id="donation-goal" style="display:none">
					<div class="form-group">
						<div class="wizard-form-checkbox">
							<input type="checkbox" id="wpep_donation_goal_switch" name="wpep_donation_goal_switch" value="checked" <?php echo esc_attr( $wpep_donation_goal_switch ); ?> >
							<label for="wpep_donation_goal_switch"> Enable goal</label>
							<?php
							$wpep_donation_goal_achieved = ! empty( get_post_meta( get_the_ID(), 'wpep_donation_goal_achieved', true ) ) ? get_post_meta( get_the_ID(), 'wpep_donation_goal_achieved', true ) : 0;

							if ( ! empty( $wpep_donation_goal_achieved ) || $wpep_donation_goal_achieved > 0 ) {
								?>
								<a href="#" data-id="<?php echo esc_attr( get_the_ID() ); ?>" id="wpep_reset_donation_goal">Reset your goal</a>
								<?php
							}
							?>
							<input type="hidden" id="donation_goal_nonce" name="donation_goal_nonce" value="<?php echo esc_attr( wp_create_nonce( 'donation-goal-nonce' ) ); ?>" />
						</div>
					</div>

					<div class="form-group">						
						<input type="number" class="form-control" placeholder="Enter goal amount"
							name="wpep_donation_goal_amount" min="0" value="<?php echo esc_attr( $wpep_donation_goal_amount ); ?>"/>
					</div>

					<div class="form-group">
						<div class="wizard-form-checkbox">
							<input type="checkbox" id="wpep_donation_goal_message_switch" name="wpep_donation_goal_message_switch" value="checked" <?php echo esc_attr( $wpep_donation_goal_message_switch ); ?> >
							<label for="wpep_donation_goal_message_switch"> Enable goal message </label>
						</div>
					</div>

					<div class="form-group">						
						<textarea class="form-control form-control-textarea" placeholder="<?php esc_attr_e( 'Enter a message to display under the organization name on the goal progress box.', 'wp_easy_pay' ); ?>" name="wpep_donation_goal_message"><?php echo esc_textarea( $wpep_donation_goal_message ); ?></textarea>
					</div>

					<div class="form-group">
						<div class="wizard-form-checkbox">
							<input type="checkbox" id="wpep_donation_goal_form_close" name="wpep_donation_goal_form_close" value="checked" <?php echo esc_attr( $wpep_donation_goal_form_close ); ?> >
							<label for="wpep_donation_goal_form_close"> Close form when goal is achieved </label>
						</div>
					</div>

					<div class="form-group" id="donation-goal-closed-message">
						<label for="wpep_donation_goal_closed_message"><?php esc_html_e( 'Closed form message', 'wp_easy_pay' ); ?></label>
						<textarea class="form-control form-control-textarea" id="wpep_donation_goal_closed_message" placeholder="<?php esc_attr_e( 'Enter a message to display when the form is closed after the goal is achieved.', 'wp_easy_pay' ); ?>" name="wpep_donation_goal_closed_message"><?php echo esc_textarea( $wpep_donation_goal_closed_message ); ?></textarea>
					</div>
				</div>
				<div class="form-group">
					<label>Amount type:</label>
					<select class="form-control" name="wpep_square_amount_type" id="paymentDrop">
						<option value="payment_custom" 
						<?php
						if ( 'payment_custom' === $wpep_square_amount_type ) {
							echo 'selected';
						}
						?>
						> Payment custom layout
						</option>

					</select>

				</div>

				<?php

				$wpep_payment_mode = get_option( 'wpep_square_payment_mode_global' );

				if ( 'on' === $wpep_payment_mode ) {
					/* if live is on */
					$square_currency = get_option( 'wpep_square_currency_new', true );
				}

				if ( 'on' !== $wpep_payment_mode ) {
					/* if test is on */
					$square_currency = get_option( 'wpep_square_currency_test', true );
				}
				?>
				<div id="payment_radio"
					class="form-group drop-down-show-hide wpep_currency_<?php echo esc_attr( $square_currency . ' ' . $currency_symbol_type ); ?>">
					<textarea class="form-control" id="amountInList" name="amountInList"></textarea>
				</div>

				<div id="payment_drop"
					class="form-group drop-down-show-hide wpep_currency_<?php echo esc_attr( $square_currency . ' ' . $currency_symbol_type ); ?>">
					<textarea class="form-control" id="amountInDrop" name="amountInDrop"></textarea>
				</div>
				<div id="payment_custom"
					class="form-group drop-down-show-hide wpep_currency_<?php echo esc_attr( $square_currency . ' ' . $currency_symbol_type ); ?>">
					<div class="paymentSelect paymentSelectB">
						<input type="radio" class="defaultPriceSelected" name="defaultPriceSelected" value="dollar1"
							<?php
							if ( 'dollar1' === $default_price_selected || '' === $default_price_selected ) :
								echo 'checked';
endif;
							?>
							>
						<div class="selection not-empty">
							<input class="form-group" id="doller1" type="text" placeholder="Enter amount"
									name="wpep_square_payment_box_1" value="<?php echo esc_attr( $wpep_square_payment_box_1 ); ?>"/>
						</div>

						<input type="radio" class="defaultPriceSelected" name="defaultPriceSelected" value="dollar2"
							<?php
							if ( 'dollar2' === $default_price_selected ) :
								echo 'checked';
endif;
							?>
							>
						<div class="selection not-empty">
							<input class="form-group" id="doller2" type="text" placeholder="Enter amount"
									value="<?php echo esc_attr( $wpep_square_payment_box_2 ); ?>" name="wpep_square_payment_box_2"/>
						</div>

						<input type="radio" class="defaultPriceSelected" name="defaultPriceSelected" value="dollar3"
							<?php
							if ( 'dollar3' === $default_price_selected ) :
								echo 'checked';
endif;
							?>
							>
						<div class="selection empty">
							<input class="form-group" id="doller3" type="text" placeholder="Enter amount"
									value="<?php echo esc_attr( $wpep_square_payment_box_3 ); ?>" name="wpep_square_payment_box_3"/>
						</div>

						<input type="radio" class="defaultPriceSelected" name="defaultPriceSelected" value="dollar4"
							<?php
							if ( 'dollar4' === $default_price_selected ) :
								echo 'checked';
endif;
							?>
							>
						<div class="selection secLast empty">
							<input class="form-group" id="doller4" type="text" placeholder="Enter amount"
									value="<?php echo esc_attr( $wpep_square_payment_box_4 ); ?>" name="wpep_square_payment_box_4"/>
						</div>

						<div class="selectionBlock saveCardFeature">
							<div class="wizard-form-checkbox">
								<input type="checkbox" id="checkbox1"
									name="wpep_square_user_defined_amount" 
									<?php
									// Fix: Use === instead of ==
									if ( 'on' === $wpep_square_user_defined_amount ) {
										echo 'checked';
									}
									?>
								> 
								<label for="checkbox1" class="enableOtherAmount">Enable other amount field on payment form</label>
							</div>
						</div>

						<div id="paymentLimit" style="display: none;">
							<div class="selection empty">
								<input class="form-group" id="paymin" type="text" placeholder="Min amount"
										name="wpep_square_payment_min" value="<?php echo esc_attr( $wpep_square_payment_min ); ?>"/>

							</div>
							<div class="selection empty">
								<input class="form-group" id="paymax" type="text" placeholder="Max amount"
										name="wpep_square_payment_max" value="<?php echo esc_attr( $wpep_square_payment_max ); ?>"/>
							</div>
						</div>
					</div>

				</div>
			
				<?php

				if ( isset( $wpep_products_with_labels ) && ! empty( $wpep_products_with_labels ) ) {

					echo '<div id="payment_tabular" class="form-group drop-down-show-hide">';
					$count = 0;
					foreach ( $wpep_products_with_labels as $key => $product ) {

						echo '<div class="multiInput">';
						echo '<div class="inputWrapperCus">';
						echo '<div class="cusblock1">';

						if ( isset( $product['products_url'] ) && ! empty( $product['products_url'] ) ) {
							$product_url = $product['products_url'];
						} else {
							$product_url = WPEP_ROOT_URL . 'assets/backend/img/placeholder-image.png';
						}
						echo '<div class="timgfield"><input type="file" name="wpep_tabular_products_image[]" data-proid="' . esc_attr( $count ) . '" onchange="readURL(this);"><img src="' . esc_url( $product_url ) . '" id="image_div_' . esc_html( $count ) . '" width="66px"></div>';
						echo '<input type="text" name="wpep_tabular_products_price[]" value="' . esc_attr( $product['amount'] ) . '"  placeholder="Product Price" class="form-control tamountfield">';
						echo '<input type="text" name="wpep_tabular_products_label[]" value="' . esc_attr( $product['label'] ) . '" placeholder="Label" class="form-control tlabbelfield">';
						echo '<input type="text" name="wpep_tabular_products_qty[]" value="' . esc_attr( $product['quantity'] ) . '" placeholder="Quantity" class="form-control tqtufield">';
						echo '<input type="hidden" name="wpep_tabular_product_hidden_image[]" value="' . esc_url( $product['products_url'] ) . '">';
						echo '</div>';
						echo '<input type="button" class="btnplus" onclick="wpep_add_repeator_field_product(' . esc_html( $count ) . ');" value="">';

						if ( 0 === $count ) {
							echo '<input type="button" class="btnminus" value="">';
						} else {
							echo '<input type="button" class="btnminus" onclick="wpep_delete_repeator_field_product(this);" value="">';
						}

						echo '</div>';
						echo '</div>';
						++$count;
					}
					echo '</div>';
				}
				?>
				<div class="formwrapper">
					<div class="formFlex formFlexAllow form-group">
						<label>Redirection on success:</label>
						<select name="wantRedirection" id="allowRedirection" class="form-control">
							<option>Please select</option>
							<option value="Yes"
								<?php
								if ( 'Yes' === $want_redirection ) :
									echo 'selected="selected"';
endif;
								?>
								>Yes
							</option>
							<option
								value="No" 
								<?php
								if ( 'No' === $want_redirection ) :
									echo 'selected="selected"';
endif;
								?>
								>
								No
							</option>
						</select>

					</div>

					<div class="formFlex formFlexTime form-group">
						<label>Redirection in seconds:</label>
						<input id="redirectionCheck" class="redirectionCheckInput form-control" type="number"
								name="redirectionDelay" placeholder="Example: 5" value="<?php echo esc_attr( $redirection_delay ); ?>">
					</div>


					<div class="formFlex form-group">
						<label>Payment success button label:</label>
						<input type="text" class="form-control" placeholder="Enter label"
								name="wpep_square_payment_success_label"
								value="<?php echo esc_attr( $wpep_payment_success_label ); ?>"/>
					</div>
					<div class="formFlex form-group">
						<label>Payment success button URL:</label>
						<input type="text" class="form-control" placeholder="Redirect url"
								name="wpep_square_payment_success_url" value="<?php echo esc_url( $wpep_payment_success_url ); ?>"/>
					</div>
				</div>

				<div class="">
					<label>Payment success message:</label>
					<textarea type="text" class="form-control form-control-textarea"
								placeholder="Please Enter success message"
								name="wpep_payment_success_msg"><?php echo esc_html( $wpep_payment_success_msg ); ?></textarea>
				</div>
				<div class="clearfix" id="enableTCWrap" style="display: none;">
					<div class="form-group wpep-form-group-half-left">
						<label>Link label:</label>
						<input type="text" class="form-control" placeholder="Please enter label" name="termsLabel"
								value="<?php echo esc_attr( $terms_label ); ?>">
					</div>
					<div class="form-group wpep-form-group-half-right">
						<label>Link to page:</label>
						<input type="text" class="form-control" placeholder="Please enter url for user redirect"
								name="termsLink" value="<?php echo esc_url( $terms_link ); ?>">
					</div>
				</div>
			</div>
		</div>

	</div>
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
</main>
