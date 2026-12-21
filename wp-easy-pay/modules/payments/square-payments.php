<?php
/**
 * Filename: square-payments.php
 * Description: silence is golden.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once WPEP_ROOT_PATH . 'modules/payments/square-configuration.php';
require_once WPEP_ROOT_PATH . 'modules/payments/payment-helper-functions.php';
require_once WPEP_ROOT_PATH . 'modules/payments/payment-amount-validation.php';
require_once WPEP_ROOT_PATH . 'modules/error-logging.php';

add_action( 'wp_ajax_wpep_payment_request', 'wpep_payment_request' );
add_action( 'wp_ajax_nopriv_wpep_payment_request', 'wpep_payment_request' );

add_action( 'wp_ajax_wpep_file_upload', 'wpep_file_upload' );
add_action( 'wp_ajax_nopriv_wpep_file_upload', 'wpep_file_upload' );
add_action( 'wp_ajax_wpep_save_file_upload_url', 'wpep_save_file_upload_url' );
add_action( 'wp_ajax_nopriv_wpep_save_file_upload_url', 'wpep_save_file_upload_url' );

add_action( 'wp_ajax_wpep_payment_refund', 'wpep_payment_refund' );

/**
 * Validate required file upload fields against submitted form values.
 *
 * @param int   $current_form_id Current form ID.
 * @param array $form_values     Submitted form values.
 *
 * @return bool|string True when valid, otherwise error message string.
 */
function wpep_validate_required_file_upload_submission( $current_form_id, $form_values ) {
	$form_builder_fields = get_post_meta( $current_form_id, 'wpep_square_form_builder_fields', true );
	$form_fields_json    = json_decode( $form_builder_fields );

	if ( empty( $form_fields_json ) || ! is_array( $form_fields_json ) ) {
		return true;
	}

	$has_required_file_field = false;
	foreach ( $form_fields_json as $field ) {
		if ( isset( $field->type ) && 'file' === $field->type && isset( $field->required ) ) {
			$has_required_file_field = true;
			break;
		}
	}

	if ( ! $has_required_file_field ) {
		return true;
	}

	$uploaded_url_value = '';
	if ( is_array( $form_values ) ) {
		foreach ( $form_values as $item ) {
			if ( ! isset( $item['label'] ) || ! isset( $item['value'] ) ) {
				continue;
			}

			if ( in_array( $item['label'], array( 'Uploaded URL', 'Uploaded File URL' ), true ) ) {
				$uploaded_url_value = trim( (string) $item['value'] );
				break;
			}
		}
	}

	if ( '' === $uploaded_url_value || '' === wpep_sanitize_trusted_upload_url_value( $uploaded_url_value ) ) {
		return __( 'File upload is required.', 'wp_easy_pay' );
	}

	return true;
}

/**
 * Handle file upload.
 */
function wpep_file_upload() {
	if ( ! wpep_verify_payment_post_nonce() ) {
		wp_die(
			wp_json_encode(
				array(
					'error' => __( 'Security check failed.', 'wp_easy_pay' ),
				)
			)
		);
	}

	if ( empty( $_FILES['file'] ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.NonceVerification.Missing -- Presence check only; fields sanitized below.
		wp_die(
			wp_json_encode(
				array(
					'error' => __( 'No file received for upload.', 'wp_easy_pay' ),
				)
			)
		);
	}

	// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.NonceVerification.Missing -- $_FILES structure; name sanitized via sanitize_file_name before wp_handle_upload().
	$files             = $_FILES['file'];
	$uploaded_fileurls = array();
	$upload_overrides  = array(
		'test_form' => false,
	);

	// Handle both single-file and multi-file requests.
	if ( is_array( $files['name'] ) ) {
		$file_count = count( $files['name'] );
		for ( $index = 0; $index < $file_count; $index++ ) {
			if ( empty( $files['name'][ $index ] ) ) {
				continue;
			}

			$uploadedfile = array(
				'name'     => sanitize_file_name( $files['name'][ $index ] ),
				'type'     => sanitize_text_field( $files['type'][ $index ] ),
				'tmp_name' => $files['tmp_name'][ $index ],
				'error'    => absint( $files['error'][ $index ] ),
				'size'     => absint( $files['size'][ $index ] ),
			);

			$movefile = wp_handle_upload( $uploadedfile, $upload_overrides );
			if ( $movefile && ! isset( $movefile['error'] ) ) {
				$uploaded_fileurls[] = $movefile['url'];
			} else {
				echo wp_json_encode( $movefile );
				wp_die();
			}
		}
	} else {
		$uploadedfile = array(
			'name'     => sanitize_file_name( $files['name'] ),
			'type'     => sanitize_text_field( $files['type'] ),
			'tmp_name' => $files['tmp_name'],
			'error'    => absint( $files['error'] ),
			'size'     => absint( $files['size'] ),
		);
		$movefile = wp_handle_upload( $uploadedfile, $upload_overrides );
		if ( $movefile && ! isset( $movefile['error'] ) ) {
			$uploaded_fileurls[] = $movefile['url'];
		} else {
			echo wp_json_encode( $movefile );
			wp_die();
		}
	}

	if ( empty( $uploaded_fileurls ) ) {
		wp_die(
			wp_json_encode(
				array(
					'error' => __( 'No files were uploaded.', 'wp_easy_pay' ),
				)
			)
		);
	}

	wp_die(
		wp_json_encode(
			array(
				'uploaded_file_url'  => $uploaded_fileurls[0], // Backward compatibility for existing frontend expectations.
				'uploaded_file_urls' => $uploaded_fileurls,
			)
		)
	);
}

/**
 * Persist uploaded file URL(s) in session before payment request.
 *
 * @return void
 */
function wpep_save_file_upload_url() {
	wpep_require_payment_post_nonce();
	session_start();

	$post = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified via wpep_require_payment_post_nonce() above.

	$form_id = isset( $post['form_id'] ) ? absint( $post['form_id'] ) : 0;

	$file_url_raw = '';
	if ( isset( $post['file_url'] ) ) {
		if ( is_array( $post['file_url'] ) ) {
			$file_url_raw = map_deep( $post['file_url'], 'sanitize_text_field' );
		} else {
			$file_url_raw = sanitize_text_field( $post['file_url'] );
		}
	}
	$file_url = wpep_sanitize_trusted_upload_url_value( $file_url_raw );

	$data = '';
	if ( isset( $post['data'] ) ) {
		if ( is_array( $post['data'] ) ) {
			$data_raw = map_deep( $post['data'], 'sanitize_text_field' );
			$data     = wp_json_encode( $data_raw );
		} else {
			$data = sanitize_text_field( (string) $post['data'] );
		}
	}

	if ( ! $form_id || '' === $file_url ) {
		wp_die( 'invalid' );
	}

	$_SESSION['payment_file_urls'][ $form_id ] = array(
		'file_url' => $file_url,
		'data'     => $data,
	);

	wp_die( 'file uploaded' );
}

/**
 * Card and customer for this request only.
 *
 * @param string|null $card     Card id to store, or null to read.
 * @param string|null $customer Square customer id to store with the card.
 * @return array{card:string,customer:string}
 */
function wpep_request_charge_card( $card = null, $customer = null ) {
	static $charge = array(
		'card'     => '',
		'customer' => '',
	);

	if ( null !== $card ) {
		$charge = array(
			'card'     => is_string( $card ) ? $card : '',
			'customer' => is_string( $customer ) ? $customer : '',
		);
	}

	return $charge;
}

/**
 * Handle payment request.
 */
function wpep_payment_request() {

	if ( ! wpep_verify_payment_post_nonce() ) {
		wp_die(
			wp_json_encode(
				array(
					'status' => 'failed',
					'code'   => '',
					'detail' => 'Sorry! Your request cannot be completed.',
				)
			)
		);
	}

	$post            = $_POST; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	$payment_type    = $post['payment_type'];
	$save_card       = $post['save_card'];
	$cof             = $post['card_on_file'];
	$first_name      = $post['first_name'];
	$last_name       = $post['last_name'];
	$email           = $post['email'];
	$nonce           = $post['nonce'];
	$current_form_id = isset( $post['current_form_id'] ) ? absint( $post['current_form_id'] ) : 0;
	$amount          = $post['amount'];
	$currency        = $post['currency'];
	$form_values     = wpep_sanitize_payment_form_values(
		absint( $current_form_id ),
		isset( $post['form_values'] ) && is_array( $post['form_values'] ) ? $post['form_values'] : array()
	);
	$post['form_values'] = $form_values;

	if ( ! wpep_is_square_connected_for_form( $current_form_id ) ) {
		wp_die(
			wp_json_encode(
				array(
					'status' => 'failed',
					'detail' => __( 'Your Square account is not connected. Please connect your Square account to enable payment processing.', 'wp_easy_pay' ),
				)
			)
		);
	}

	$file_upload_validation = wpep_validate_required_file_upload_submission( absint( $current_form_id ), $form_values );
	if ( true !== $file_upload_validation ) {
		$error = array(
			'status' => 'failed',
			'code'   => '',
			'detail' => $file_upload_validation,
		);
		wp_die( wp_json_encode( $error ) );
	}

	$resolved_amount = wpep_validate_payment_amount( absint( $current_form_id ), $post );
	if ( is_wp_error( $resolved_amount ) ) {
		wp_die(
			wp_json_encode(
				array(
					'status' => 'failed',
					'code'   => '',
					'detail' => $resolved_amount->get_error_message(),
				)
			)
		);
	}
	$amount                = $resolved_amount['amount'];
	$post['amount']        = $amount;
	$post['signup_amount'] = $resolved_amount['signup_amount'];
	$post['discount']      = $resolved_amount['discount'];
	$_POST['amount']        = $amount; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	$_POST['signup_amount'] = $resolved_amount['signup_amount']; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	$_POST['discount']      = $resolved_amount['discount']; // phpcs:ignore WordPress.Security.NonceVerification.Missing

	delete_option( 'cof_to_use' );
	delete_option( 'customer_id_to_use' );
	delete_transient( 'customer_id_to_use' );
	wpep_request_charge_card( '', '' );

	if ( isset( $cof ) && ! empty( $cof ) && 'false' !== $cof ) {

		if ( isset( $post['email'] ) ) {
			$email = sanitize_text_field( wp_unslash( $post['email'] ) );
		}

		$cof        = str_replace( 'doc:', 'ccof:', $cof );
		$wp_user_id = email_exists( $email );
		$stored_square_customer_id = '';
		if ( $wp_user_id ) {
			$stored_square_customer_id = (string) get_user_meta( $wp_user_id, 'wpep_square_customer_id', true );
		}

		wpep_request_charge_card( $cof, $stored_square_customer_id );
	}

	if ( 'single' === $payment_type ) {
		$single_pay = wpep_single_square_payment();

		if ( ! empty( $single_pay['errorCode'] ) ) {
			$data = array(
				'errorCode' => $single_pay['errorCode'],
				'detail'    => $single_pay['errorDetail'],
			);
			echo wp_json_encode( $data );
			wp_die();
		}
	}

	if ( 'donation_recurring' === $payment_type ) {

		wpep_subscription_square_payment();

	}
}

/**
 * Process a single payment using the Square payment gateway.
 *
 * @param string|false $square_customer_id         The Square customer ID. False if not available.
 * @param bool         $square_customer_card_on_file Whether to use the customer's card on file in Square.
 * @param int|false    $current_form_id            The ID of the current form. False if not available.
 * @param float|false  $amount                     The amount to be paid. False if not available.
 *
 * @return bool Whether the payment was successful (true) or not (false).
 */
function wpep_single_square_payment( $square_customer_id = false, $square_customer_card_on_file = false, $current_form_id = false, $amount = false ) {

	// Payment nonce is verified in wpep_payment_request() before this handler runs.
	$post                   = $_POST; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	$subscription           = false;
	$scheduled_subscription = false;
	$form_values            = $post['form_values'];

	if ( 'false' !== $post['buyer_verification'] ) {
		$verification_token = $post['buyer_verification'];
	}

	$payment_type = $post['payment_type'];

	if ( false !== $square_customer_id && false !== $square_customer_card_on_file && false === $current_form_id && false === $amount ) {
		$subscription = true;
	}

	/* If $square_customer_id, $square_customer_card_on_file, $current_form_id and $amount are true it means it's scheduled subscription charge */
	if ( false !== $square_customer_id && false !== $square_customer_card_on_file && false !== $current_form_id && false !== $amount ) {
		$scheduled_subscription = true;
	}

	if ( false === $current_form_id ) {
		$current_form_id = $post['current_form_id'];
	}

	$refresh_token_details = wpep_refresh_token_details( $current_form_id );

	if ( ! empty( $refresh_token_details['expires_at'] ) && ! empty( $refresh_token_details['refresh_token'] ) ) {
		$expires_at    = $refresh_token_details['expires_at'];
		$refresh_token = $refresh_token_details['refresh_token'];
		$type          = $refresh_token_details['type'];

		$response = wpep_square_refresh_token( $expires_at, $refresh_token, $type, $current_form_id );
	}

	$api_client  = wpep_setup_square_configuration_by_form_id( $current_form_id );
	$location_id = wpep_get_location_by_form_id( $current_form_id );

	$body = new \Square\Payments\Requests\CreatePaymentRequest(
		array(
			'sourceId'       => 'pending',
			'idempotencyKey' => uniqid(),
		)
	);

	if ( ! empty( $post ) && false === $amount && isset( $post['nonce'] ) ) {
		$nonce         = $post['nonce'];
		$amount        = wpep_parse_payment_amount( $post['amount'] );
		$signup_amount = isset( $post['signup_amount'] ) ? wpep_parse_payment_amount( $post['signup_amount'] ) : 0;

		$body->setSourceId( $nonce );
	}

	if ( ! empty( $post ) && isset( $post['card_on_file'] ) && 'false' !== $post['card_on_file'] ) {
		$amount        = $amount;
		$signup_amount = isset( $post['signup_amount'] ) ? (float) $post['signup_amount'] : 0;

		if ( 'false' !== $post['save_customer_id'] ) {
				$save_customer_id = $post['save_customer_id'];
		}

		$square_customer_id           = $save_customer_id;
		$square_customer_card_on_file = $post['card_on_file'];
		$square_customer_card_on_file = str_replace( 'doc:', 'ccof:', $square_customer_card_on_file );

		$body->setCustomerId( $square_customer_id );
		$body->setSourceId( $square_customer_card_on_file );
	}

	$wpep_charge = wpep_request_charge_card();
	if ( '' !== $wpep_charge['card'] && 'false' !== $wpep_charge['card'] ) {
		if ( '' !== $wpep_charge['customer'] ) {
			$body->setCustomerId( $wpep_charge['customer'] );
		}
		$body->setSourceId( $wpep_charge['card'] );
	}
	wpep_request_charge_card( '', '' );

	$square_currency = wpep_get_currency( $current_form_id );
	$amount_money    = new \Square\Types\Money();
	$amount          = wpep_parse_payment_amount( $amount );
	$wpep_trusted_report_amount = $amount;

	if ( 'JPY' !== $square_currency ) {
		$amount = $amount * 100;
	}

	$amount = (int) ( round( $amount ) );

	$signup_amount        = (float) $signup_amount;
	$report_amount        = $wpep_trusted_report_amount;
	$report_signup_amount = $signup_amount;
	$amount_money->setAmount( $amount );
	$amount_money->setCurrency( $square_currency );
	$body->setAmountMoney( $amount_money );
	$body->setLocationId( $location_id );

	if ( isset( $_POST['save_card'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$save_card = sanitize_text_field( wp_unslash( $_POST['save_card'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	}

	if ( 'single' === $payment_type && 'true' !== $save_card ) {
		( isset( $verification_token ) ) ? $body->setVerificationToken( $verification_token ) : '';
	}

	$note               = get_post_meta( $current_form_id, 'wpep_transaction_notes_box', true );
	$fees_data          = get_post_meta( $current_form_id, 'fees_data', true );
	$form_values_object = (object) $form_values;

	foreach ( $form_values_object as $form_value ) {

		if ( isset( $form_value['label'] ) && isset( $form_value['value'] ) ) {

			$label = $form_value['label'];
			$value = $form_value['value'];

			if ( null !== $label ) {

				if ( 'Email' === $label ) {
					$label = 'user_email';
					$to    = $value;
				}
				if ( in_array( $label, array( 'Uploaded URL', 'Uploaded File URL' ), true ) ) {
					$safe_url = wpep_sanitize_trusted_upload_url_value( $value );
					if ( '' !== $safe_url ) {
						$note = str_replace( array( '[uploaded_url]', '[file_upload]' ), $safe_url, $note );
					}
					continue;
				}
				$tag  = '[' . str_replace( ' ', '_', strtolower( $label ) ) . ']';
				$note = str_replace( $tag, $value, $note );

				if ( isset( $fees_data[0] ) && count( $fees_data[0] ) > 0 ) {
					foreach ( $fees_data[0]['name'] as $key => $fees ) {
						$fees_name  = isset( $fees_data[0]['name'][ $key ] ) ? $fees_data[0]['name'][ $key ] : '';
						$fees_value = isset( $fees_data[0]['value'][ $key ] ) ? $fees_data[0]['value'][ $key ] : '';
						$fees_type  = isset( $fees_data[0]['type'][ $key ] ) ? $fees_data[0]['type'][ $key ] : '';
						if ( 'percentage' === $fees_type ) {
							$fees_type = '%';
						} else {
							$fees_type = 'fixed';
						}
						$note = str_replace( '[' . $fees_name . ']', $fees_value . ' ' . $fees_type, $note );
					}
				}
			}
		}
	}

	if ( $scheduled_subscription ) {
		$body->setNote( 'Scheduled Payment' );
	} else {
		$body->setNote( $note );
	}
	$body->setIdempotencyKey( uniqid() );

	$num_of_attempts = 5;
	$attempts        = 0;

	do {

		try {

			$creds        = wpep_get_creds( $current_form_id );
			$access_token = $creds['access_token'];

			$headers = array(
				'Square-Version' => '2022-04-20',
				'Authorization'  => 'Bearer ' . $access_token,
				'Content-Type'   => 'application/json',
			);

			$data = array(
				'idempotency_key' => uniqid(),
				'order'           => array(
					'location_id' => $location_id,
					'line_items'  => array(
						array(
							'name'             => ucfirst( $payment_type ),
							'quantity'         => '1',
							'base_price_money' => array(
								'amount'   => $amount,
								'currency' => $square_currency,
							),
						),
					),
				),
			);

			$response = wp_remote_post(
				$creds['url'] . '/v2/orders',
				array(
					'headers' => $headers,
					'body'    => wp_json_encode( $data ),
				)
			);

			// Response information.
			$response_code = wp_remote_retrieve_response_code( $response );
			$response_body = wp_remote_retrieve_body( $response );

			if ( is_wp_error( $response ) ) {
				wp_die(
					wp_json_encode(
						array(
							'status' => 'failed',
							'code'   => 'ORDER_CREATE_FAILED',
							'detail' => $response->get_error_message(),
						)
					)
				);
			}

			$order_response = json_decode( $response_body );
			$order_id       = null;

			if ( is_object( $order_response ) && isset( $order_response->order ) && is_object( $order_response->order ) && ! empty( $order_response->order->id ) ) {
				$order_id = $order_response->order->id;
			}

			if ( empty( $order_id ) ) {
				$order_error_detail = __( 'Unable to create Square order.', 'wp_easy_pay' );

				if ( is_object( $order_response ) && ! empty( $order_response->errors[0]->detail ) ) {
					$order_error_detail = $order_response->errors[0]->detail;
				}

				wp_die(
					wp_json_encode(
						array(
							'status' => 'failed',
							'code'   => 'ORDER_CREATE_FAILED',
							'detail' => $order_error_detail,
						)
					)
				);
			}

			$body->setOrderId( $order_id );

			$result = $api_client->payments->create( $body );

			delete_option( 'cof_to_use' );
			delete_option( 'customer_id_to_use' );
			$transaction_id         = $result->getPayment()->getId();
			$transaction_status     = $result->getPayment()->getStatus();
			$transaction_source     = $result->getPayment()->getSourceType();
			$transaction_ach_status = $result->getPayment()->getSourceType();
			if ( isset( $transaction_id ) && 'BANK_ACCOUNT' === $transaction_ach_status ) {
				$transaction_status = 'COMPLETED';
			}
			$transaction_data = array(
				'transaction_id'     => $transaction_id,
				'transaction_status' => $transaction_status,
				'transaction_source' => $transaction_source,
			);

			if ( $scheduled_subscription ) {
				return $transaction_data;
			}

			/* Adding Single Transaction Report */
			if ( 'single' === $payment_type || 'donation' === $payment_type ) {

				$type_of_payment = get_post_meta( $current_form_id, 'wpep_square_payment_type', true );
				if ( 'donation' === $type_of_payment ) {
					$wpep_donation_goal_switch = get_post_meta( $current_form_id, 'wpep_donation_goal_switch', true );
					$wpep_donation_goal_amount = get_post_meta( $current_form_id, 'wpep_donation_goal_amount', true );
					if ( 'checked' === $wpep_donation_goal_switch && ! empty( trim( $wpep_donation_goal_amount ) ) ) {
						$achieved_amount  = floatval( ! empty( get_post_meta( $current_form_id, 'wpep_donation_goal_achieved', true ) ) ? get_post_meta( $current_form_id, 'wpep_donation_goal_achieved', true ) : 0 );
						$paid_amount      = str_replace( ',', '', $report_amount );
						$achieving_amount = floatval( $paid_amount ) + $achieved_amount;
						update_post_meta( $current_form_id, 'wpep_donation_goal_achieved', $achieving_amount );
					}
				}

				$personal_information = array(
					'first_name'      => $post['first_name'],
					'last_name'       => $post['last_name'],
					'email'           => $post['email'],
					'amount'          => $report_amount,
					'signup_amount'   => $report_signup_amount,
					'discount'        => isset( $post['discount'] ) ? $post['discount'] : 0,
					'current_form_id' => $current_form_id,
					'form_values'     => $form_values,
					'currency'        => $square_currency,
				);

				// adding additional tax values to subscription reports.
				if ( isset( $fees_data[0] ) && count( $fees_data[0] ) > 0 ) {
					$personal_information['taxes'] = $fees_data[0];
				}

				require_once WPEP_ROOT_PATH . 'modules/reports/transaction-report.php';
				$wpep_transaction_id = wpep_single_transaction_report( $transaction_data, $current_form_id, $personal_information );

				require_once WPEP_ROOT_PATH . 'modules/email_notifications/admin-email.php';
				wpep_send_admin_email( $current_form_id, $form_values, $transaction_id, $square_currency );

				require_once WPEP_ROOT_PATH . 'modules/email_notifications/user-email.php';
				wpep_send_user_email( $current_form_id, $form_values, $transaction_id, $square_currency );

			}

			$response = array(
				'status'                => 'success',
				'transaction_report_id' => $wpep_transaction_id,
			);

			wp_die( wp_json_encode( $response ) );

		} catch ( \Square\Exceptions\SquareApiException $e ) {

			$square_error = wpep_square_exception_error( $e );
			wpep_write_log( wp_json_encode( $square_error ) );

			if ( wpep_square_is_rate_limited( $square_error ) ) {
				++$attempts;
				sleep( 5 );
				continue;
			}

			$error = array(
				'status' => 'failed',
				'code'   => $square_error->code,
				'detail' => $square_error->detail,
			);

			wp_die( wp_json_encode( $error ) );

		}

		break;

	} while ( $attempts < $num_of_attempts );
}

/**
 * Get credentials associated with the form ID.
 *
 * @param int $wpep_current_form_id The ID of the current form.
 * @return array|null An array containing the credentials or null if not found.
 */
function wpep_get_creds( $wpep_current_form_id ) {

	if ( empty( $wpep_current_form_id ) ) {
		$form_payment_global = 'on';
	} else {
		$form_payment_global = get_post_meta( $wpep_current_form_id, 'wpep_individual_form_global', true );
	}
	if ( 'on' === $form_payment_global ) {

		$global_payment_mode = get_option( 'wpep_square_payment_mode_global', true );

		if ( 'on' === $global_payment_mode ) {

			/* If Global Form Live Mode */
			$access_token = get_option( 'wpep_live_token_upgraded', true );

			$creds['access_token']       = $access_token;
			$creds['url']                = 'https://connect.squareup.com';
			$creds['_payment_mode']      = $global_payment_mode;
			$creds['_location_id']       = get_option( 'wpep_square_location_id', true );
			$creds['wpep_refresh_token'] = get_option( 'wpep_refresh_token', true );

		}

		if ( 'on' !== $global_payment_mode ) {

			/* If Global Form Test Mode */
			$access_token = get_option( 'wpep_square_test_token_global', true );

			$creds['access_token']  = $access_token;
			$creds['url']           = 'https://connect.squareupsandbox.com';
			$creds['_payment_mode'] = $global_payment_mode;
			$creds['_location_id']  = get_option( 'wpep_square_test_location_id_global', false );

		}
	}

	if ( 'on' !== $form_payment_global ) {

		$individual_payment_mode = get_post_meta( $wpep_current_form_id, 'wpep_payment_mode', true );

		if ( 'on' === $individual_payment_mode ) {

			/* If Individual Form Live Mode */
			$access_token = get_post_meta( $wpep_current_form_id, 'wpep_live_token_upgraded', true );

			$creds['access_token']       = $access_token;
			$creds['url']                = 'https://connect.squareup.com';
			$creds['_payment_mode']      = $individual_payment_mode;
			$creds['_location_id']       = get_post_meta( $wpep_current_form_id, 'wpep_square_location_id', true );
			$creds['wpep_refresh_token'] = get_post_meta( $wpep_current_form_id, 'wpep_refresh_token', true );

		}

		if ( 'on' !== $individual_payment_mode ) {

			/* If Individual Form Test Mode */
			$access_token = get_post_meta( $wpep_current_form_id, 'wpep_square_test_token', true );

			$creds['access_token']  = $access_token;
			$creds['url']           = 'https://connect.squareupsandbox.com';
			$creds['_payment_mode'] = $individual_payment_mode;
			$creds['_location_id']  = get_post_meta( $wpep_current_form_id, 'wpep_square_test_location_id', true );

		}
	}
	$creds['_payment_global'] = $form_payment_global;
	return $creds;
}
