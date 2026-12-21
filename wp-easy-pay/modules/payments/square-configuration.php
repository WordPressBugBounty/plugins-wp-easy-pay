<?php
/**
 * Filename: square-configuration.php,
 * Description: Square SDK client configuration helpers.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( file_exists( WPEP_ROOT_PATH . 'vendor/autoload.php' ) ) {
	require_once WPEP_ROOT_PATH . 'vendor/autoload.php';
}

/**
 * Build a SquareClient for the given access token and environment.
 *
 * @param string $access_token Square access token.
 * @param bool   $sandbox      Whether to use the sandbox environment.
 * @return \Square\SquareClient
 */
function wpep_create_square_client( $access_token, $sandbox = false ) {
	$base_url = $sandbox
		? \Square\Environments::Sandbox->value
		: \Square\Environments::Production->value;

	return new \Square\SquareClient(
		(string) $access_token,
		null,
		array(
			'baseUrl' => $base_url,
		)
	);
}

/**
 * Normalize a Square exception into a stdClass with code/detail for legacy callers.
 *
 * @param \Throwable $e Exception thrown by the Square SDK or HTTP layer.
 * @return object
 */
function wpep_square_exception_error( $e ) {
	$error         = new stdClass();
	$error->code   = 'UNKNOWN';
	$error->detail = $e->getMessage();

	if ( $e instanceof \Square\Exceptions\SquareApiException ) {
		$errors = $e->getErrors();
		if ( ! empty( $errors[0] ) ) {
			$error->code     = $errors[0]->getCode();
			$error->detail   = $errors[0]->getDetail() ? $errors[0]->getDetail() : $e->getMessage();
			$error->category = $errors[0]->getCategory();
		}
	}

	return $error;
}

/**
 * Whether a Square API error indicates rate limiting.
 *
 * @param object|string $error Error object or code string.
 * @return bool
 */
function wpep_square_is_rate_limited( $error ) {
	$code = is_object( $error ) && isset( $error->code ) ? (string) $error->code : (string) $error;
	$code = strtoupper( $code );

	return in_array( $code, array( 'TOO_MANY_REQUESTS', 'RATE_LIMITED' ), true );
}

/**
 * Set up the Square API configuration based on the payment mode (live or test).
 *
 * @return \Square\SquareClient|null An instance of the Square client or null if there is an error.
 */
function wpep_setup_square_configuration() {
	$live_mode = get_option( 'wpep_square_payment_mode_global' );

	if ( 'on' === $live_mode ) {
		$access_token = get_option( 'wpep_live_token_upgraded' );
		return wpep_create_square_client( $access_token, false );
	}

	$access_token = get_option( 'wpep_square_test_token_global' );
	return wpep_create_square_client( $access_token, true );
}

/**
 * Set up the Square API configuration using the provided access token and sandbox mode.
 *
 * @param string $wpep_access_token The Square access token to use for API authentication.
 * @param bool   $wpep_sandbox      Optional. Set to true to use the Square sandbox environment. Default is false.
 * @return \Square\SquareClient|null An instance of the Square client or null if there is an error.
 */
function wpep_setup_square_with_access_token( $wpep_access_token, $wpep_sandbox = false ) {
	$sandbox = ( 'yes' === $wpep_sandbox || true === $wpep_sandbox );

	return wpep_create_square_client( $wpep_access_token, $sandbox );
}

/**
 * Set up the Square API configuration based on the form ID.
 *
 * @param int $current_form_id The ID of the current form.
 * @return \Square\SquareClient|null An instance of the Square client or null if there is an error.
 */
function wpep_setup_square_configuration_by_form_id( $current_form_id ) {

	$wpep_individual_form_global = get_post_meta( $current_form_id, 'wpep_individual_form_global', true );
	$access_token                = '';
	$sandbox                     = true;

	/* If form is using global settings */
	if ( 'on' === $wpep_individual_form_global ) {

		$wpep_payment_mode = get_option( 'wpep_square_payment_mode_global' );

		if ( 'on' === $wpep_payment_mode ) {
			/* if live is on */
			$access_token = get_option( 'wpep_live_token_upgraded', true );
			$sandbox      = false;
		}

		if ( 'on' !== $wpep_payment_mode ) {
			/* if test is on */
			$access_token = get_option( 'wpep_square_test_token_global', true );
			$sandbox      = true;
		}
	}

	/* If form is using its own settings */
	if ( '' === $wpep_individual_form_global ) {

		$wpep_payment_mode = get_post_meta( $current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $wpep_payment_mode ) {
			/* if live is on */
			$access_token = get_post_meta( $current_form_id, 'wpep_live_token_upgraded', true );
			$sandbox      = false;
		}

		if ( 'on' !== $wpep_payment_mode ) {
			/* if test is on */
			$access_token = get_post_meta( $current_form_id, 'wpep_square_test_token', true );
			$sandbox      = true;
		}
	}

	return wpep_create_square_client( $access_token, $sandbox );
}

/**
 * Get the Square location ID based on the form ID.
 *
 * @param int $current_form_id The ID of the current form.
 * @return string|null The Square location ID associated with the form, or null if not found.
 */
function wpep_get_location_by_form_id( $current_form_id ) {

	$wpep_individual_form_global = get_post_meta( $current_form_id, 'wpep_individual_form_global', true );

	/* If form is using global settings */
	if ( 'on' === $wpep_individual_form_global ) {

		$wpep_payment_mode = get_option( 'wpep_square_payment_mode_global' );

		if ( 'on' === $wpep_payment_mode ) {
			/* if live is on */
			$location_id = get_option( 'wpep_square_location_id', true );

		}

		if ( 'on' !== $wpep_payment_mode ) {

			/* if test is on */
			$location_id = get_option( 'wpep_square_test_location_id_global', true );

		}
	}

	/* If form is using its own settings */
	if ( '' === $wpep_individual_form_global ) {

		$wpep_payment_mode = get_post_meta( $current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $wpep_payment_mode ) {

			/* if live is on */
			$location_id = get_post_meta( $current_form_id, 'wpep_square_location_id', true );

		}

		if ( 'on' !== $wpep_payment_mode ) {

			/* if test is on */
			$location_id = get_post_meta( $current_form_id, 'wpep_square_test_location_id', true );

		}
	}

	return $location_id;
}

/**
 * Get the currency associated with the form ID.
 *
 * @param int $wpep_current_form_id The ID of the current form.
 * @return string|null The currency code associated with the form, or null if not found.
 */
function wpep_get_currency( $wpep_current_form_id ) {

	$form_payment_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );

	if ( 'on' === $form_payment_global ) {

		$global_payment_mode = get_option( 'wpep_square_payment_mode_global', true );

		if ( 'on' === $global_payment_mode ) {

			/* If Global Form Live Mode */

			$square_currency = get_option( 'wpep_square_currency_new' );

		}

		if ( 'on' !== $global_payment_mode ) {

			/* If Global Form Test Mode */

			$square_currency = get_option( 'wpep_square_currency_test' );

		}
	}

	if ( 'on' !== $form_payment_global ) {

		$individual_payment_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $individual_payment_mode ) {

			/* If Individual Form Live Mode */

			$square_currency = get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_new', true );

		}

		if ( 'on' !== $individual_payment_mode ) {

			/* If Individual Form Test Mode */

			$square_currency = get_post_meta( $wpep_current_form_id, 'wpep_post_square_currency_test', true );

		}
	}

	return $square_currency;
}

/**
 * Get the details of the refresh token associated with the form ID.
 *
 * @param int $wpep_current_form_id The ID of the current form.
 * @return array|null An array containing the details of the refresh token, or null if not found.
 */
function wpep_refresh_token_details( $wpep_current_form_id ) {

	$refresh_token_details = array();

	$form_payment_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );

	if ( 'on' === $form_payment_global ) {

		$global_payment_mode = get_option( 'wpep_square_payment_mode_global', true );

		if ( 'on' === $global_payment_mode ) {

			/* If Global Form Live Mode */
			$refresh_token_details['refresh_token'] = get_option( 'wpep_refresh_token', false );
			$refresh_token_details['expires_at']    = get_option( 'wpep_token_expires_at', false );
			$refresh_token_details['type']          = 'global';

		} else {

			$refresh_token_details['refresh_token'] = get_option( 'wpep_refresh_test_token', false );
			$refresh_token_details['expires_at']    = get_option( 'wpep_token_test_expires_at', false );
			$refresh_token_details['type']          = 'global';

		}
	}

	if ( 'on' !== $form_payment_global ) {

		$individual_payment_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $individual_payment_mode ) {

			/* If Individual Form Live Mode */
			$refresh_token_details['refresh_token'] = get_post_meta( $wpep_current_form_id, 'wpep_refresh_token', true );
			$refresh_token_details['expires_at']    = get_post_meta( $wpep_current_form_id, 'wpep_token_expires_at', true );
			$refresh_token_details['type']          = 'specific';

		} else {

			/* If Individual Form SANDBOX Mode */
			$refresh_token_details['refresh_token'] = get_post_meta( $wpep_current_form_id, 'wpep_test_refresh_token', true );
			$refresh_token_details['expires_at']    = get_post_meta( $wpep_current_form_id, 'wpep_token_test_expires_at', true );
			$refresh_token_details['type']          = 'specific';

		}
	}

	return $refresh_token_details;
}

/**
 * Returns the payment access token and mode (live or test) based on the global or individual form settings.
 *
 * This function checks if the global payment mode is enabled for the form, and if not, it falls back to individual form settings.
 * It then retrieves the relevant access token and payment mode (live/test) based on the settings.
 *
 * @param int $wpep_current_form_id The form ID for which the payment mode is being returned.
 *
 * @return array The access token and payment mode (either 'live' or 'test').
 */
function wpep_return_payment_mode( $wpep_current_form_id ) {

	$form_payment_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );

	if ( 'on' === $form_payment_global ) {

		$global_payment_mode = get_option( 'wpep_square_payment_mode_global', true );

		if ( 'on' === $global_payment_mode ) {
			/* If Global Form Live Mode */
			$access_token = get_option( 'wpep_live_token_upgraded', true );
			return array( $access_token, 'live' );
		} else {
			/* If Global Form Test Mode */
			$access_token = get_option( 'wpep_square_test_token_global', true );
			return array( $access_token, 'test' );
		}
	}

	if ( 'on' !== $form_payment_global ) {

		$individual_payment_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $individual_payment_mode ) {
			/* If Individual Form Live Mode */
			$access_token = get_post_meta( $wpep_current_form_id, 'wpep_live_token_upgraded', true );
			return array( $access_token, 'live' );
		} else {
			/* If Individual Form Test Mode */
			$access_token = get_post_meta( $wpep_current_form_id, 'wpep_square_test_token', true );
			return array( $access_token, 'test' );
		}
	}
}

/**
 * Whether a stored value is a plausible Square OAuth access token string.
 *
 * Ignores missing-option defaults (e.g. boolean true from get_option) so only
 * real connected sites pass; does not change how tokens are read for payments.
 *
 * @param mixed $token Token from options or post meta.
 * @return bool
 */
function wpep_is_valid_square_oauth_token( $token ) {
	if ( is_bool( $token ) || ! is_scalar( $token ) ) {
		return false;
	}

	$token = trim( (string) $token );

	return strlen( $token ) >= 10;
}

/**
 * Whether a stored value is a plausible Square location id.
 *
 * @param mixed $location_id Location id from options or post meta.
 * @return bool
 */
function wpep_is_valid_square_location_id( $location_id ) {
	if ( is_bool( $location_id ) || ! is_scalar( $location_id ) ) {
		return false;
	}

	$location_id = trim( (string) $location_id );

	if ( '' === $location_id || '0' === $location_id || '1' === $location_id ) {
		return false;
	}

	if ( in_array( strtolower( $location_id ), array( 'select location' ), true ) ) {
		return false;
	}

	return strlen( $location_id ) >= 4;
}

/**
 * Whether the form has a Square access token and location for its payment mode.
 *
 * @param int $form_id Payment form post ID.
 * @return bool
 */
function wpep_is_square_connected_for_form( $form_id ) {
	$form_id = absint( $form_id );
	if ( $form_id < 1 || ! function_exists( 'wpep_get_creds' ) ) {
		return false;
	}

	$creds       = wpep_get_creds( $form_id );
	$token       = isset( $creds['access_token'] ) ? $creds['access_token'] : '';
	$location_id = wpep_get_location_by_form_id( $form_id );

	$connected = wpep_is_valid_square_oauth_token( $token ) && wpep_is_valid_square_location_id( $location_id );

	/**
	 * Filter whether Square is connected for a payment form (frontend notice / guard only).
	 *
	 * @param bool $connected Whether token and location validate for this form.
	 * @param int  $form_id   Payment form post ID.
	 */
	return apply_filters( 'wpep_is_square_connected_for_form', $connected, $form_id );
}
