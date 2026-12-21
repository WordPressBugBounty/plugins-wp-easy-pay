<?php
/**
 * Filename: reports-view-page.php
 * Description: reports view page backend.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

	$current_post_id = get_the_ID();

	$firstname                 = get_post_meta( $current_post_id, 'wpep_first_name', true );
	$lastname                  = get_post_meta( $current_post_id, 'wpep_last_name', true );
	$email                     = get_post_meta( $current_post_id, 'wpep_email', true );
	$charge_amount             = get_post_meta( $current_post_id, 'wpep_square_charge_amount', true );
	$charge_signup_amount      = get_post_meta( $current_post_id, 'wpep_square_signup_amount', true );
	$charge_amount_no_currency = get_post_meta( $current_post_id, 'wpep_square_charge_amount', true );
	$charge_currency           = get_post_meta( $current_post_id, 'wpep_charge_currency', true );
	$discount_amount           = get_post_meta( $current_post_id, 'wpep_square_discount', true );
	$taxes                     = get_post_meta( $current_post_id, 'wpep_square_taxes', true );
	$transaction_status        = get_post_meta( $current_post_id, 'wpep_transaction_status', true );
	$transaction_source        = get_post_meta( $current_post_id, 'wpep_transaction_source', true );
	$transaction_id            = get_the_title( $current_post_id );
	$transaction_type          = get_post_meta( $current_post_id, 'wpep_transaction_type', true );
	$form_id                   = get_post_meta( $current_post_id, 'wpep_form_id', true );
	$form_values               = get_post_meta( $current_post_id, 'wpep_form_values', true );
	$wpep_transaction_error    = get_post_meta( $current_post_id, 'wpep_transaction_error', true );
	$wpep_refund_id            = get_post_meta( $current_post_id, 'wpep_square_refund_id', true );

	$wpep_refund_amount = get_post_meta( $current_post_id, 'wpep_refunded_amount', true );


	$currency_symbols = array( 'USD', 'CAD', 'GBP', 'AUD', 'JPY', 'EUR', '$', 'C$', 'A$', '¥', '£', '€' );

foreach ( $currency_symbols as $value ) {

	$charge_amount_no_currency = str_replace( $value, '', $charge_amount_no_currency );
}

	$charge_amount_no_currency = str_replace( ',', '', $charge_amount_no_currency );
	$charge_amount_no_currency = (float) $charge_amount_no_currency * 100;

	$full_refunded = false;
if ( '' !== $wpep_refund_amount && false !== $wpep_refund_amount ) {
	$refund_amount = $wpep_refund_amount;
} else {
	$refund_amount = 0;
}

if ( $charge_amount_no_currency === $wpep_refund_amount ) {
	$full_refunded = true;
}


	$charge_amount_no_currency = $charge_amount_no_currency / 100;
	$refund_amount             = (float) $refund_amount / 100;

?>

<script>

jQuery(document).ready(function() {

	jQuery('form input').keydown(function (e) {
	if (e.keyCode == 13) {
		e.preventDefault();
		return false;
	}
});

});

</script>
<div class="reportDetailsContainer">
	<div class="reportDetails">

		<h3 class="detailsTableTitle">Payment Details</h3>
		<table class="detailsTable">
			<tbody>
				<tr>
					<th>Payment type</th>
					<th>Payment method	</th>
					<th>Transaction id	</th>
					<th>Payments amount	</th>
					<th>Signup fees	</th>
					<th>WPEP form</th>
				</tr>
				<tr>
					<td><?php echo esc_html( function_exists( 'wpep_get_transaction_type_label' ) ? wpep_get_transaction_type_label( $transaction_type ) : $transaction_type ); ?></td>
					<td><?php echo esc_html( $transaction_source ); ?></td>
					<td><?php echo esc_html( get_the_title() ); ?></td>
					<td><?php echo esc_html( $charge_amount ); ?></td>
					<td>
						<?php 
						if ( isset( $charge_signup_amount ) && 0 !== $charge_signup_amount ) { 
							echo esc_html( $charge_signup_amount ) . ' ' . esc_html( $charge_currency );
						} else {
							echo '-';
						}
						?>
					</td>
					<td><a target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( get_edit_post_link( $form_id ) ); ?>"> click here </a></td>
				</tr>

				<tr>
					<th>Discount</th>
					<th>Payments status</th>
					<th>User name</th>
					<th>User email</th>
				</tr>
				<tr>
					<td><?php echo esc_html( $discount_amount ); ?></td>
					<td><?php echo esc_html( $transaction_status ); ?></td>
					<td><?php echo esc_html( $firstname . ' ' . $lastname ); ?></td>
					<td><?php echo esc_html( $email ); ?></td>
				</tr>
			</tbody>
		</table>

		<?php 
		if ( ! empty( $taxes ) ) {
			foreach ( $taxes['name'] as $key => $fees ) {
				$fees_check  = isset( $taxes['check'][ $key ] ) ? $taxes['check'][ $key ] : 'no';
				$fees_name   = isset( $taxes['name'][ $key ] ) ? $taxes['name'][ $key ] : '';
				$fees_value  = isset( $taxes['value'][ $key ] ) ? $taxes['value'][ $key ] : '';
				$charge_type = isset( $taxes['type'][ $key ] ) ? $taxes['type'][ $key ] : '';

				if ( 'yes' === $fees_check ) {

					if ( 'percentage' === $charge_type ) {
						$charge_type = '%';
					} else {
						$charge_type = 'fixed';
					}

					?>
					<h3 class="detailsTableTitle">Extra fees</h3>
					<table class="detailsTable">
						<tbody>
							<tr>
								<th><?php echo esc_html( $fees_name ); ?></th>
							</tr>
							<tr>
								<td><?php echo esc_html( $fees_value ) . ' <small>(' . esc_html( $charge_type ) . ')</small>'; ?></td>
							</tr>
						</tbody>
					</table>
						<?php
				}
			}
		}
		?>



		

	</div>


	










	</div>
