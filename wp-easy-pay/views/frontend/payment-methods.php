<?php
/**
 * WP Easy Pay Frontend Payment Options
 *
 * This file is responsible for rendering the payment options for the WP Easy Pay plugin.
 * It dynamically includes payment methods based on the configurations set in the form
 * and global settings, such as Google Pay, Apple Pay, After Pay, Terminal Pay, and Cash App.
 * Additionally, it includes functionality for handling terms and conditions and reCAPTCHA verification.
 *
 * @package    WP_Easy_Pay
 * @version    1.0.0
 * @since      1.0.0
 * @license    GPL-2.0-or-later
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$enable_coupon = get_post_meta( $wpep_current_form_id, 'enableCoupon', true );
$payment_type  = get_post_meta( $wpep_current_form_id, 'wpep_square_payment_type', true );

if ( 'on' === $enable_coupon ) {
	// continue on Monday 8 feb 2021.
	require WPEP_ROOT_PATH . 'views/frontend/coupons.php';
}

$wpep_individual_form_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );
$wpep_save_card              = get_post_meta( $wpep_current_form_id, 'wpep_save_card', true );

if ( 'on' === $wpep_individual_form_global ) {

	$live_mode = get_option( 'wpep_square_payment_mode_global', true );

	if ( 'on' === $live_mode ) {

		$gpay            = get_option( 'wpep_square_google_pay', true );
		$applepay        = get_option( 'wpep_square_apple_pay', true );
		$afterpay        = get_option( 'wpep_square_after_pay', true );
		$cashapp         = get_option( 'wpep_square_cash_app', true );
		$giftcard        = get_option( 'wpep_square_giftcard', true );
		$ach_debit       = get_option( 'wpep_square_ach_debit', true );
		$terminal_pay    = get_option( 'wpep_square_terminal', true );
		$square_currency = get_option( 'wpep_square_currency_new' );

	} else {

		$gpay            = get_option( 'wpep_square_test_google_pay_global', true );
		$applepay        = get_option( 'wpep_square_test_apple_pay', true );
		$afterpay        = get_option( 'wpep_square_test_after_pay', true );
		$cashapp         = get_option( 'wpep_square_test_cash_app', true );
		$giftcard        = get_option( 'wpep_square_test_giftcard', true );
		$ach_debit       = get_option( 'wpep_square_test_ach_debit', true );
		$square_currency = get_option( 'wpep_square_currency_test' );


	}
} else {

	$live_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

	if ( 'on' === $live_mode ) {

		$gpay            = get_post_meta( $wpep_current_form_id, 'wpep_square_google_pay_live', true );
		$afterpay        = get_post_meta( $wpep_current_form_id, 'wpep_square_after_pay_live', true );
		$applepay        = get_post_meta( $wpep_current_form_id, 'wpep_square_apple_pay_live', true );
		$cashapp         = get_post_meta( $wpep_current_form_id, 'wpep_square_cash_app_live', true );
		$giftcard        = get_post_meta( $wpep_current_form_id, 'wpep_square_giftcard_live', true );
		$ach_debit       = get_post_meta( $wpep_current_form_id, 'wpep_square_ach_debit_live', true );
		$terminal_pay    = get_post_meta( $wpep_current_form_id, 'wpep_square_terminal', true );
		$square_currency = get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_new', true );
	} else {

		$gpay            = get_post_meta( $wpep_current_form_id, 'wpep_square_google_pay', true );
		$afterpay        = get_post_meta( $wpep_current_form_id, 'wpep_square_after_pay', true );
		$applepay        = get_post_meta( $wpep_current_form_id, 'wpep_square_apple_pay', true );
		$cashapp         = get_post_meta( $wpep_current_form_id, 'wpep_square_cash_app', true );
		$giftcard        = get_post_meta( $wpep_current_form_id, 'wpep_square_giftcard', true );
		$ach_debit       = get_post_meta( $wpep_current_form_id, 'wpep_square_ach_debit', true );
		$square_currency = get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_test', true );
	}
}

/*
 * Free org package (Guideline 5): Pro-only Google Pay, Apple Pay, and Gift Card.
 * Stored options/meta are left unchanged in the database; the free build does not render or run them.
 */
$gpay     = 'off';
$applepay = 'off';
$giftcard = 'off';

if ( 'on' === $cashapp ) {
	$cashapp_available = is_available( 'cashapp', $square_currency );
}
if ( 'on' === $afterpay ) {
	$afterpay_available = is_available( 'afterpay', $square_currency );
}
if ( 'on' === $ach_debit ) {
	$ach_debit_available = is_available( 'achDebit', $square_currency );
}

/**
 * Filter whether the credit/debit card payment tab and fields are shown.
 *
 * @param bool $show                 Whether to show credit card UI.
 * @param int  $wpep_current_form_id Payment form post ID.
 */
$wpep_show_credit_card = apply_filters( 'wpep_show_credit_card', true, $wpep_current_form_id );
$wpep_ach_tab_default  = ! $wpep_show_credit_card && 'on' === $ach_debit && isset( $ach_debit_available ) && true === $ach_debit_available;

if ( ! wpep_is_square_connected_for_form( $wpep_current_form_id ) ) {
	?>
	<div class="noteInSquareConnectGlobal wpep-square-connect-notice" role="alert">
		<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/danger.png' ); ?>" class="dangerIconNotes" alt="">
		<div class="noteText">
			<?php esc_html_e( 'Your Square account is not connected. Please connect your Square account to enable payment processing.', 'wp_easy_pay' ); ?>
		</div>
	</div>
	<?php
	return;
}

?>
	<div class="paymentsBlocks-<?php echo esc_attr( $wpep_current_form_id ); ?> wpep-payment-methods">
		<div class="wpep-payment-method-heading">
			<h2 class="wpep-payment-method-title"><?php esc_html_e( 'Payment Method', 'wp_easy_pay' ); ?><span class="fieldReq">*</span></h2>
		</div>
		<ul class="wpep_tabs wpep_tabs-<?php echo esc_attr( $wpep_current_form_id ); ?>">
			<?php if ( $wpep_show_credit_card ) : ?>
			<li class="tab-link current" data-tab="creditCard-<?php echo esc_attr( $wpep_current_form_id ); ?>">
				<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/credit-card-payment-icon.png' ); ?>" alt="Avatar" width="45"
					class="doneorder" alt="Credit Card">
				<!-- <h4 class="">Credit Card</h4> -->
				<span class="wpep-payment-tab-title">Credit/Debit Card</span>
			</li>
			<?php endif; ?>
			<?php
			if ( ! empty( $afterpay ) && 'on' === $afterpay && true === $afterpay_available && 'subscription' !== $payment_type && 'donation_recurring' !== $payment_type ) {
				?>
				<li class="tab-link" data-tab="afterpay-<?php echo esc_attr( $wpep_current_form_id ); ?>">
					<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/after-pay-payment-icon.png' ); ?>" alt="Avatar" width="45"
						class="doneorder" alt="Google Pay">
					<span class="wpep-payment-tab-title">After Pay</span>
				</li>
				<?php
			}


			if ( ! empty( $terminal_pay ) && 'on' === $terminal_pay && 'subscription' !== $payment_type && 'donation_recurring' !== $payment_type ) {
				?>
				<li class="tab-link" data-tab="terminialpay-<?php echo esc_attr( $wpep_current_form_id ); ?>">
					<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/tpay.png' ); ?>" alt="Avatar" width="45"
						class="doneorder" alt="tpay">
					<span class="wpep-payment-tab-title">Terminal Pay</span>
				</li>
				<?php
			}

			if ( 'on' === $cashapp && true === $cashapp_available && 'subscription' !== $payment_type && 'donation_recurring' !== $payment_type ) {
				?>
				<li class="tab-link" data-tab="cashapp-<?php echo esc_attr( $wpep_current_form_id ); ?>">
					<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/cash-app-payment-icon.png' ); ?>" alt="Avatar" width="45"
						class="doneorder" alt="Cash App">
					<span class="wpep-payment-tab-title">Cash App</span>
				</li>
				<?php
			}

			

			if ( 'on' === $ach_debit && true === $ach_debit_available && 'subscription' !== $payment_type && 'donation_recurring' !== $payment_type ) {
				?>
				<li class="tab-link<?php echo $wpep_ach_tab_default ? ' current' : ''; ?>" data-tab="achdebit-<?php echo esc_attr( $wpep_current_form_id ); ?>">
					<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/ach-payment-icon.png' ); ?>" alt="Avatar" width="45"
						class="doneorder" alt="Cash App">
					<span class="wpep-payment-tab-title"> ACH Debit </span>
				</li>
				<?php
			}
			?>
		</ul>

		<?php if ( $wpep_show_credit_card ) : ?>
		<div id="creditCard-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="tab-content tab-content-<?php echo esc_attr( $wpep_current_form_id ); ?> current">
			<div class="clearfix">
				<h3 style="display:none">Credit Card</h3>
				<div class="cardsBlock01">
					<?php
						$wpep_square_customer_cof = get_user_meta( get_current_user_id(), 'wpep_square_customer_cof', true );
					if ( isset( $wpep_square_customer_cof ) && ! empty( $wpep_square_customer_cof ) ) {
						?>
					<div class="cardsBlock02">
						<div class="wizard-form-radio">
							<label for="newCard"><input type="radio" name="savecards" id="newCard" checked="checked"
														value="2"/>Add New Card</label>
						</div>
							<div class="wizard-form-radio">
								<label for="existingCard"><input type="radio" name="savecards" id="existingCard"
																value="3"/>Use Existing Card</label>
							</div>
					</div>
						<?php
					}
					?>

					<div id="cardContan2" class="desc">
						<?php
						wpep_print_credit_card_fields( $wpep_current_form_id );
						if ( 'on' === $wpep_save_card ) {
							if ( is_user_logged_in() ) {
								?>
							<div class="wizard-form-checkbox saveCarLater">
								<input name="savecardforlater" id="saveCardLater" type="checkbox" required="true">
								<label for="saveCardLater">Save card for later use</label>
							</div>
								<?php
							}
						}
						?>
					</div>

					<div id="cardContan3" class="desc" style="display: none;">
						<div class="wpep_saved_cards">
							<?php require WPEP_ROOT_PATH . 'views/frontend/saved-cards.php'; ?>
						</div>
					</div>
				</div>
			</div>
		</div>
		<?php endif; ?>
		<?php
		if ( isset( $afterpay_available ) && true === $afterpay_available ) {
			?>
		
		<div id="afterpay-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="tab-content tab-content-<?php echo esc_attr( $wpep_current_form_id ); ?>">
			<div id="afterpay-amount" style="display:none"><p style="display: flex;justify-content: center;">Please define in range Amount</p></div>
			<div id="afterpay-button-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="wp-square-wallet" style="text-align: center;"></div>
			<div class="loader"></div>
		</div>
			<?php
		}
		if ( isset( $ach_debit_available ) && true === $ach_debit_available ) {
			?>
		<div id="achdebit-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="tab-content tab-content-<?php echo esc_attr( $wpep_current_form_id ); ?><?php echo $wpep_ach_tab_default ? ' current' : ''; ?>">
		<div class="wp-square-wallet-ach">
			<button id="ach-button-<?php echo esc_attr( $wpep_current_form_id ); ?>"> <img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/plaid.png' ); ?>" alt="Avatar" class="doneorder" alt="Plaid"> Pay With ACH</button>
		</div>	
		</div>	
		<?php } ?>
		<div id="terminialpay-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="tab-content tab-content-<?php echo esc_attr( $wpep_current_form_id ); ?>">	
			<button id="terminialpay-button"> <img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/tpay.png' ); ?>" alt="Avatar" class="doneorder" alt="Plaid"> Pay with Terminal</button>
			<div class="loader"></div>
		</div>
		<?php if ( isset( $cashapp_available ) && true === $cashapp_available ) { ?>
		<div id="cashapp-<?php echo esc_attr( $wpep_current_form_id ); ?>" style="text-align: center;" class="tab-content tab-content-<?php echo esc_attr( $wpep_current_form_id ); ?>">
			<div id="cashapp-status-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="noteInSquareConnectGlobal wpep-square-connect-notice wpep-cashapp-status" style="display:none;" role="status">
				<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/backend/img/danger.png' ); ?>" class="dangerIconNotes" alt="">
				<div class="noteText wpep-cashapp-status-text"></div>
			</div>
			<div id="cash-app-pay-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="wp-square-wallet"></div>
			<div id="cashapp-amount" style="display:none"><p style="display: flex;justify-content: center;">Please define in range Amount</p></div>
			<div class="loader"></div>
		</div>
		<?php } ?>
		<div id = "testing_apple">
		</div>
		
	</div>

<?php if ( 'on' === $enable_terms_condition && '' !== $terms_label && 'no' !== $terms_label && '' !== $terms_link && 'no' !== $terms_link ) { ?>
	<div class="termsCondition wpep-required form-group">
		<div class="wizard-form-checkbox">
			<input name="terms-condition-checkbox" id="termsCondition-<?php echo esc_attr( $wpep_current_form_id ); ?>" type="checkbox"
					required="true">
			<label for="termsCondition-<?php echo esc_attr( $wpep_current_form_id ); ?>">I accept the</label> <a
				href="<?php echo esc_url( $terms_link ); ?>"><?php echo esc_html( $terms_label ); ?></a>
		</div>
	</div>
<?php } else { ?>
	<div class="termsCondition wpep-required form-group" style="display:none">
		<div class="wizard-form-checkbox">
			<input name="terms-condition-checkbox" id="termsCondition-<?php echo esc_attr( $wpep_current_form_id ); ?>" type="checkbox"
					required="true" checked>
			<label for="termsCondition-<?php echo esc_attr( $wpep_current_form_id ); ?>">I accept the</label> <a
				href="<?php echo esc_url( $terms_link ); ?>"><?php echo esc_html( $terms_label ); ?></a>
		</div>
	</div>
<?php }

?>
