<?php
/**
 * Filename: form-helper-functions.php
 * Description: form helper functions.
 *
 * @package WP_Easy_Pay
 */


if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'wpep_get_basic_info_heading' ) ) {
	function wpep_get_basic_info_heading( $form_id = 0 ) {
		return apply_filters( 'wpep_basic_info_heading', __( 'Basic Info', 'wp_easy_pay' ), (int) $form_id );
	}
}

if ( ! function_exists( 'wpep_is_donation_goal_closed_for_display' ) ) {
	/**
	 * Whether the donation form should show the closed-goal state on the frontend.
	 *
	 * @param string $payment_type   Form payment type slug.
	 * @param string $goal_switch    Donation goal enable switch meta value.
	 * @param string $goal_amount    Goal amount meta value.
	 * @param string $goal_achieved  Achieved amount meta value.
	 * @param string $form_close     Close form when goal achieved switch meta value.
	 * @return bool
	 */
	function wpep_is_donation_goal_closed_for_display( $payment_type, $goal_switch, $goal_amount, $goal_achieved, $form_close ) {
		if ( 'donation' !== $payment_type || 'checked' !== $goal_switch || '' === trim( (string) $goal_amount ) ) {
			return false;
		}

		if ( (float) $goal_achieved < (float) $goal_amount ) {
			return false;
		}

		return 'checked' === $form_close;
	}
}

if ( ! function_exists( 'wpep_get_donation_goal_closed_message' ) ) {
	/**
	 * Message shown when the donation form is closed after the goal is achieved.
	 *
	 * Uses dedicated meta when set. Legacy fallback (WPEP-1688): same text as the old goal
	 * message field only when both "Enable goal message" and "Close form" were enabled.
	 *
	 * @param int $form_id Form post ID.
	 * @return string
	 */
	function wpep_get_donation_goal_closed_message( $form_id ) {
		$form_id = (int) $form_id;
		if ( $form_id <= 0 ) {
			return '';
		}

		$closed_message = (string) get_post_meta( $form_id, 'wpep_donation_goal_closed_message', true );
		if ( '' !== trim( $closed_message ) ) {
			return $closed_message;
		}

		$close_switch = get_post_meta( $form_id, 'wpep_donation_goal_form_close', true );
		$msg_switch   = get_post_meta( $form_id, 'wpep_donation_goal_message_switch', true );
		if ( 'checked' !== $close_switch || 'checked' !== $msg_switch ) {
			return '';
		}

		$legacy_message = (string) get_post_meta( $form_id, 'wpep_donation_goal_message', true );
		return '' !== trim( $legacy_message ) ? $legacy_message : '';
	}
}

if ( ! function_exists( 'wpep_render_donation_goal_closed_message' ) ) {
	/**
	 * Output closed-goal message markup for the frontend.
	 *
	 * @param int  $form_id                  Form post ID.
	 * @param bool $render_empty_paragraph Output empty paragraph when no message (inline forms).
	 * @return void
	 */
	function wpep_render_donation_goal_closed_message( $form_id, $render_empty_paragraph = false ) {
		$message = wpep_get_donation_goal_closed_message( $form_id );
		if ( '' !== trim( $message ) ) {
			echo '<p class="doantionGoalAchieved">' . esc_html( $message ) . '</p>';
			return;
		}

		if ( $render_empty_paragraph ) {
			echo '<p class="doantionGoalAchieved"></p>';
		}
	}
}

/**
 * Print the checkbox group field.
 *
 * This function prints the checkbox group field on the frontend form.
 * It displays the label, options, and optional required indicator based on the provided data.
 *
 * @param object $checkbox_group An object containing checkbox group field data.
 */
function wpep_print_checkbox_group( $checkbox_group ) {

	$if_required = " <span class='fieldReq'>*</span>";
	$hide_label  = 'hideLabel';
	$is_required = isset( $checkbox_group->required );
	$block_class = 'wpep-field-block checkbox-group-field' . ( $is_required ? ' wpep-required' : '' );

	echo "<div class='" . esc_attr( $block_class ) . "'>";
	echo "<label class='wizard-form-text-label' data-label-show='" . esc_attr( $checkbox_group->$hide_label ) . "'>";
	echo esc_html( $checkbox_group->label );
	echo '' . ( $is_required ? wp_kses_post( $if_required ) : '' ) . '</label>';
	echo "<div class='wpep-checkboxWrapper'>";
	foreach ( $checkbox_group->values as $value ) {
		echo "<div class='wizard-form-checkbox wpep-choice-row'><div class='form-group wpep-m-0'><input type='checkbox' name='" . esc_attr( $checkbox_group->name ) . "' data-label='" . esc_attr( $value->label ) . "' data-main-label='" . esc_attr( $checkbox_group->label ) . "'  id='radio_id_" . esc_attr( $value->value ) . "' value='" . esc_attr( $value->value ) . "' required='" . esc_attr( $is_required ? 'true' : 'false' ) . "'><label for='radio_id_" . esc_attr( $value->value ) . "'>" . esc_html( $value->label ) . '</label></div></div>';
	}
	if ( isset( $checkbox_group->description ) && '' !== $checkbox_group->description ) {
		echo "<span class='wpep-help-text'>" . esc_html( $checkbox_group->description ) . '</span>';
	}
	echo '</div></div>';
}

/**
 * Print the radio group field.
 *
 * This function prints the radio group field on the frontend form.
 * It displays the label, options, and optional required indicator based on the provided data.
 *
 * @param object $radio_group An object containing radio group field data.
 */
function wpep_print_radio_group( $radio_group ) {

	$if_required = " <span class='fieldReq'>*</span>";
	$hide_label  = 'hideLabel';
	$is_required = isset( $radio_group->required );
	$block_class = 'wpep-field-block radio-group-field' . ( $is_required ? ' wpep-required' : '' );

	echo "<div class='" . esc_attr( $block_class ) . "'>";
	echo "<label class='wizard-form-text-label' data-label-show='" . esc_attr( $radio_group->$hide_label ) . "'>";
	echo wp_kses_post( $radio_group->label );
	echo wp_kses_post( $is_required ? $if_required : '' ) . '</label>';
	echo "<div class='wpep-radioWrapper'>";
	foreach ( $radio_group->values as $value ) {
		echo "<div class='wizard-form-radio wpep-choice-row'><div class='form-group wpep-m-0'><input type='radio' class='wpep-form-radio-btn' name='" . esc_attr( $radio_group->name ) . "' id='radio_id_" . esc_html( $value->value ) . "' data-label='" . esc_attr( $value->label ) . "' data-main-label='" . esc_attr( $radio_group->label ) . "' value='" . esc_attr( $value->value ) . "' required='" . ( $is_required ? 'true' : 'false' ) . "'><label for='radio_id_" . esc_html( $value->value ) . "'>" . esc_html( $value->label ) . '</label></div></div>';
	}
	if ( isset( $radio_group->description ) && '' !== $radio_group->description ) {
		echo "<span class='wpep-help-text'>" . wp_kses_post( $radio_group->description ) . '</span>';
	}
	echo '</div></div>';
}

if ( ! function_exists( 'wpep_get_frontend_select_placeholder' ) ) {
	/**
	 * Placeholder label for frontend selects when nothing is chosen yet.
	 *
	 * @param object $field Field definition from the form builder JSON.
	 * @return string
	 */
	function wpep_get_frontend_select_placeholder( $field ) {
		if ( isset( $field->placeholder ) && '' !== (string) $field->placeholder ) {
			return (string) $field->placeholder;
		}
		return __( 'Select the option', 'wp_easy_pay' );
	}
}

/**
 * Print the select dropdown field.
 *
 * This function prints the select dropdown field on the frontend form.
 * It displays the label, options, and optional required indicator based on the provided data.
 *
 * @param object $select_dropdown An object containing select dropdown field data.
 */
function wpep_print_select_dropdown( $select_dropdown ) {
	$if_required   = " <span class='fieldReq'>*</span>";
	$hide_label    = 'hideLabel';
	$is_required   = isset( $select_dropdown->required );
	$option_values = isset( $select_dropdown->values ) ? $select_dropdown->values : array();
	$select_class  = isset( $select_dropdown->className ) ? (string) $select_dropdown->className : '';
	if ( false === strpos( $select_class, 'form-control' ) ) {
		$select_class = trim( $select_class . ' form-control wpep-select-empty' );
	} else {
		$select_class = trim( $select_class . ' wpep-select-empty' );
	}
	$multiple_attr = isset( $select_dropdown->multiple ) ? ' multiple style="height:auto;"' : '';
	$required_attr = $is_required ? ' required' : '';

	echo "<div class='select-field form-group " . esc_attr( $is_required ? 'wpep-required' : '' ) . "'>";
	echo "<label class='wizard-form-text-label' data-label-show='" . esc_attr( $select_dropdown->$hide_label ) . "'>";
	echo esc_html( $select_dropdown->label );
	echo '' . wp_kses_post( $is_required ? $if_required : '' ) . '</label>';
	echo "<select data-label='" . esc_attr( $select_dropdown->label ) . "' class='" . esc_attr( $select_class ) . "' name='" . esc_attr( $select_dropdown->name ) . "'" . $multiple_attr . $required_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- attributes built with esc_attr above.

	$prepend_placeholder = ! isset( $select_dropdown->multiple );
	if ( $prepend_placeholder ) {
		foreach ( (array) $option_values as $option ) {
			if ( isset( $option->value ) && '' === (string) $option->value ) {
				$prepend_placeholder = false;
				break;
			}
		}
	}
	if ( $prepend_placeholder ) {
		echo '<option value="">' . esc_html( wpep_get_frontend_select_placeholder( $select_dropdown ) ) . '</option>';
	}

	foreach ( $option_values as $value ) {
		echo "<option value='" . esc_attr( $value->value ) . "'>" . esc_html( $value->label ) . '</option>';
	}

	echo '</select>';
	if ( isset( $select_dropdown->description ) && '' !== $select_dropdown->description ) {
		echo "<span class='wpep-help-text'>" . esc_html( $select_dropdown->description ) . '</span>';
	}
	echo '</div>';
}

/**
 * Get the ISO country code for a Square location from stored location data.
 *
 * @param string $location_id   Square location ID in use.
 * @param array  $location_data Stored location rows from Square OAuth.
 * @return string Lowercase ISO country code or empty string.
 */
function wpep_get_square_location_country_iso( $location_id, $location_data ) {
	if ( empty( $location_id ) || empty( $location_data ) || ! is_array( $location_data ) ) {
		return '';
	}

	foreach ( $location_data as $location ) {
		if ( ! is_array( $location ) || empty( $location['location_id'] ) ) {
			continue;
		}

		if ( (string) $location['location_id'] !== (string) $location_id ) {
			continue;
		}

		if ( ! empty( $location['country'] ) ) {
			return strtolower( sanitize_text_field( $location['country'] ) );
		}

		break;
	}

	return '';
}

/**
 * Resolve the frontend input type for generic extra fields.
 *
 * @param object $field Field definition from the form builder JSON.
 * @return string
 */
function wpep_resolve_frontend_field_type( $field ) {
	$type_custom = isset( $field->type ) ? $field->type : 'text';

	if ( isset( $field->label ) ) {
		$label = strtolower( trim( $field->label ) );

		if ( 'url' === $label ) {
			return 'url';
		}

		if ( 'telephone' === $label || 'phone' === $label ) {
			return 'tel';
		}
	}

	if ( isset( $field->subtype ) ) {
		return $field->subtype;
	}

	return $type_custom;
}

/**
 * Placeholder for frontend inputs when the form builder did not save one.
 *
 * @param object $field Field definition from the form builder JSON.
 * @return string
 */
function wpep_get_frontend_field_placeholder( $field ) {
	if ( isset( $field->placeholder ) && '' !== (string) $field->placeholder ) {
		return (string) $field->placeholder;
	}
	if ( ! empty( $field->label ) ) {
		return sprintf(
			/* translators: %s: field label, e.g. first name */
			__( 'Enter %s', 'wp_easy_pay' ),
			strtolower( (string) $field->label )
		);
	}
	return '';
}

/**
 * Print a generic text-like input field.
 *
 * @param object $field Field definition from the form builder JSON.
 */
function wpep_print_input_field( $field ) {
	$type_custom = wpep_resolve_frontend_field_type( $field );
	$if_required = ( isset( $field->required ) ) ? " <span class='fieldReq'>*</span>" : '';
	$class_name  = isset( $field->className ) ? $field->className : '';
	$min         = isset( $field->min ) ? $field->min : '';
	$max         = isset( $field->max ) ? $field->max : '';

	if ( 'tel' === $type_custom ) {
		$min = '';
		$max = '';
	}

	echo "<div class='" . esc_attr( $type_custom ) . '-field form-group ' . ( ( isset( $field->required ) ) ? 'wpep-required' : '' ) . "'>";
	echo "<label class='wizard-form-text-label' data-label-show='" . esc_attr( $field->hideLabel ) . "'> " . esc_html( ( isset( $field->label ) ) ? $field->label : '' ) . wp_kses( $if_required, array( 'span' => array( 'class' => array() ) ) ) . ' </label>'; // phpcs:ignore
	echo "<input type='" . esc_attr( $type_custom ) . "' onwheel='this.blur()' maxlength='" . esc_attr( isset( $field->maxlength ) ? $field->maxlength : '' ) . "' min='" . esc_attr( $min ) . "' max='" . esc_attr( $max ) . "' step='" . esc_attr( isset( $field->step ) ? $field->step : '' ) . "' placeholder='" . esc_attr( wpep_get_frontend_field_placeholder( $field ) ) . "' class='" . esc_attr( $class_name ) . "' data-label='" . esc_attr( ( isset( $field->label ) ) ? $field->label : '' ) . "' name='" . esc_attr( $field->name ) . "' required='" . esc_attr( ( isset( $field->required ) ) ? 'true' : 'false' ) . "' />"; // phpcs:ignore
	if ( isset( $field->description ) && '' !== $field->description ) {
		echo "<span class='wpep-help-text'>" . esc_html( $field->description ) . '</span>';
	}
	echo '</div>';
}

/**
 * Print the textarea field.
 *
 * This function prints the textarea field on the frontend form.
 * It displays the label, input field, and optional required indicator based on the provided data.
 *
 * @param object $textarea An object containing textarea field data.
 */
function wpep_print_textarea( $textarea ) {
	$class_name  = 'className';
	$label       = isset( $textarea->label ) ? $textarea->label : '';
	$placeholder = wpep_get_frontend_field_placeholder( $textarea );
	$classname   = isset( $textarea->$class_name ) ? $textarea->$class_name : '';
	$value       = isset( $textarea->value ) ? $textarea->value : '';
	$name        = isset( $textarea->name ) ? $textarea->name : '';
	$maxlength   = isset( $textarea->maxlength ) ? $textarea->maxlength : '';
	$is_required = isset( $textarea->required );
	$if_required = " <span class='fieldReq'>*</span>";
	$wrapper     = 'form-group text-field wpep-field-block' . ( $is_required ? ' wpep-required' : '' );
	$required_attr = $is_required ? 'true' : 'false';

	echo '<div class="' . esc_attr( $wrapper ) . '">';
	echo '<label class="wizard-form-text-label"> ' . esc_html( $label ) . ( $is_required ? wp_kses_post( $if_required ) : '' ) . '</label>';
	echo '<textarea rows="6" maxlength="' . esc_attr( $maxlength ) . '" placeholder="' . esc_attr( $placeholder ) . '" data-label="' . esc_attr( $label ) . '" name="' . esc_attr( $name ) . '" class="' . esc_attr( $classname ) . ' form-control" cols="100" required="' . esc_attr( $required_attr ) . '">' . esc_html( $value ) . '</textarea>';
	if ( isset( $textarea->description ) && '' !== $textarea->description ) {
		echo "<span class='wpep-help-text'>" . esc_html( $textarea->description ) . '</span>';
	}
	echo '</div>';
}

/**
 * Free org build: CAPTCHA is Pro-only (Guideline 5). Stubs preserve function names for shared includes.
 *
 * @return bool
 */
function wpep_is_turnstile_script_registered() {
	return false;
}

/**
 * @return bool
 */
function wpep_enqueue_turnstile_script() {
	return false;
}

/**
 * @param string $tag    Script tag HTML.
 * @param string $handle Script handle.
 * @param string $src    Script source URL.
 * @return string
 */
function wpep_turnstile_script_loader_tag( $tag, $handle = '', $src = '' ) {
	return $tag;
}

/**
 * Print the credit card fields for a payment form.
 *
 * This function prints the credit card fields for a specific payment form on the frontend.
 * It may display various credit card-related input fields required for the payment process.
 *
 * @param int $current_form_id The ID of the payment form for which to print the credit card fields.
 */
function wpep_print_credit_card_fields( $current_form_id ) {

	ob_start();
	?>

	<div id="form-container">
			<div id="card-container-<?php echo esc_attr( $current_form_id ); ?>"></div>
			<div id="payment-status-container"></div>
	</div>

	<?php
	ob_end_flush();
}

/**
 * Prints the captcha field based on selected provider (reCAPTCHA, hCaptcha, Turnstile, or None).
 *
 * This function checks the selected captcha provider and generates the appropriate HTML
 * for rendering the captcha widget on the form.
 *
 * - If reCAPTCHA is selected, it outputs reCAPTCHA widget (v2 visible, v3 hidden).
 * - If hCaptcha is selected, it outputs hCaptcha widget.
 * - If Turnstile is selected, it outputs Cloudflare Turnstile widget.
 * - If None is selected, no captcha is displayed.
 *
 * @param int $current_form_id The ID of the current form.
 *
 * @return void
 */
function wpep_print_recaptcha_fields( $current_form_id ) { // phpcs:ignore WordPress.NamingConventions.PrefixAll.FunctionName
	// Free org build: CAPTCHA rendering is Pro-only; integration UI remains upsell-only.
	unset( $current_form_id );
}

/**
 * Print the file upload field.
 *
 * This function prints the file upload field on the frontend form.
 * It displays the label, input field, and optional required indicator based on the provided data.
 *
 * @param object $file_upload An object containing file upload field data.
 */
function wpep_print_file_upload( $file_upload ) {
	$if_required        = '';
	$required           = false;
	$is_multiple        = isset( $file_upload->multiple );
	$input_name         = $file_upload->name . ( $is_multiple ? '[]' : '' );
	$multiple_attribute = $is_multiple ? ' multiple' : '';
	$accepted_types     = '.gif, .jpg, .png, .doc and .pdf';
	if ( isset( $file_upload->required ) ) {
		$if_required = " <span class='fieldReq'>*</span>";
		$required    = true;
	}
	$class_name         = 'className';
	$required_attribute = $required ? " required='required'" : '';
	$file_input         = "<input accept='.gif, .jpg, .png, .doc, .pdf' type='" . esc_attr( $file_upload->type ) . "' name='" . esc_attr( $input_name ) . "' id='wpep_file_upload_field' class='file-upload-field " . esc_html( $file_upload->$class_name ) . "'" . esc_attr( $multiple_attribute ) . $required_attribute . '>';
	echo "<label class='labelupload'>" . esc_html( $file_upload->label ) . wp_kses_post( $if_required ) . '</label>';
	echo "<div class='form-group file-upload-wrapper" . ( $required ? ' wpep-required' : '' ) . "' data-text='Select your file!' data-default-text='Select your file!'>";
	echo "<div class='file-upload-dropzone'>";
	echo "<span class='file-upload-button'>" . esc_html__( 'Add files', 'wp_easy_pay' ) . '</span>';
	echo "<span class='file-upload-help'>" . esc_html__( 'Accepts ', 'wp_easy_pay' ) . esc_html( $accepted_types ) . '</span>';
	echo '</div>';
	echo wp_kses(
	  $file_input, array( 'input' => array( 'accept'   => array(), 'class'    => array(), 'id'       => array(), 'multiple' => array(), 'name'     => array(), 'required' => array(), 'type'     => array() ) )
	);
	echo "<div class='file-upload-list' aria-live='polite'></div>";
	echo '</div>';
	if ( isset( $file_upload->description ) && '' !== $file_upload->description ) {
		echo "<span class='wpep-help-text file-upload-description'>" . esc_html( $file_upload->description ) . '</span>';
	}
}

/**
 * Print the credit card fields for free payment form.
 *
 * This function prints the credit card fields for the free payment form on the frontend.
 * It may display various credit card-related input fields required for the payment process.
 */
function wpep_print_credit_card_fields_free() {
	ob_start();

	if ( ! isset( $wpep_current_form_id ) ) {
		$wpep_current_form_id = 1; // free form.
	}
	?>

	<div id="form-container">

		<div class="form-group form-control-wrap cred-card-wrap">
			<div class="CardIcon">
				<div class="CardIcon-inner">
					<div class="CardIcon-front">
						<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/card-front.jpg' ); ?>" alt="Avatar"
							width="20">
					</div>
					<div class="CardIcon-back">
						<img src="<?php echo esc_url( WPEP_ROOT_URL . 'assets/frontend/img/card-back.jpg' ); ?>" alt="Avatar"
							width="20">
					</div>
				</div>
			</div>

			<div class="form-control-1 input-card" id="sq-card-number"></div>

			<div class="cred">
				<div class="form-control-1 input-date" id="sq-expiration-date"></div>
				<div class="form-control-1 input-ccv abc" id="sq-cvv"></div>
			</div>

		</div>
		<div class="form-group form-control-wrap pcode">
			<div class="form-control-1 input-postal" id="sq-postal-code"></div>
		</div>


		<div class="selection" id="showPayment">
			<div class="otherpInput">

				<input class="form-control text-center customPayment" id="wpep_user_defined_amount" name="wpep_user_defined_amount" value="" type="number" step="1" min="1" max="999" />


			</div>
		</div>


		<div class="btnGroup ifSingle">
			<button id="sq-creditcard"  class="wpep-free-form-submit-btn float-right wpep-disabled zeeeeee"><?php echo esc_html( get_option( 'wpep_free_btn_text' ) ); ?>
				<span>
					<b id="dosign" style="display: none;">$</b><small id="amount_display_<?php echo esc_attr( $wpep_current_form_id ); ?>" class="display"></small>
					<input type="hidden" id="wpep-selected-amount-<?php echo esc_attr( $wpep_current_form_id ); ?>" name="wpep-selected-amount" value="">
				</span>
			</button>            
		</div>
	</div>

	<?php
	ob_end_flush();
}
