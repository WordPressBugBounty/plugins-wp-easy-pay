<?php
/**
 * Filename: form-currency-show-type-metabox.php
 * Description: form currency show backend.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$currency_symbol_type = ! empty( get_post_meta( get_the_ID(), 'currencySymbolType', true ) ) ? get_post_meta( get_the_ID(), 'currencySymbolType', true ) : 'code';
?>

<div class="">
	<label for="code">
		<input type="radio" class="currencySymbolType" name="currencySymbolType" id="code"
				value="code" 
				<?php
				if ( 'code' === $currency_symbol_type ) :
					echo 'checked';
endif;
				?>
				> Currency code (e.x:
		USD)
	</label><br><br>

	<label for="symbol">
		<input type="radio" class="currencySymbolType" name="currencySymbolType" id="symbol"
				value="symbol" 
				<?php
				if ( 'symbol' === $currency_symbol_type ) :
					echo 'checked';
endif;
				?>
				> Currency symbol
		(e.x: $)
	</label>
	</label><br><br>
	<label for="no-code">
		<input type="radio" class="currencySymbolType" name="currencySymbolType" id="no-code"
				value="no-code" 
				<?php
				if ( 'no-code' === $currency_symbol_type ) :
					echo 'checked';
endif;
				?>
				> No code/Symbol
	</label>
</div>
