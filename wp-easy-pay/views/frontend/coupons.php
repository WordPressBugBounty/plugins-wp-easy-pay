<?php
/**
 * Filename: coupons.php
 * Description: coupons frontend.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

?>

<div id="wpep-coupons-<?php echo esc_attr( $wpep_current_form_id ); ?>" class="wpep-coupons">
	<h5 class="noSingle">Discount Code</h5>
	<div class="coupon-field form-group">
		<label class="wizard-form-text-label" data-label-show="yes"> Discount Code </label>
		<input type="text" class="form-control" name="wpep-coupon" placeholder="Enter discount code">
		<input type="button" class="cp-apply wpep-single-form-submit-btn wpep-single-form-submit-btn  wpep-single-form-"<?php echo esc_attr( $wpep_current_form_id ); ?> name="wpep-cp-submit" value="Apply" />
	</div>
</div>
