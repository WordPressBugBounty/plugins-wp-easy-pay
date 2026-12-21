jQuery( document ).ready(
	function () {
		// click on next button
		jQuery( '.form-wizard-next-btn' ).click(
			function () {

				var form_id           = jQuery( this ).parents( 'form' ).data( 'id' );
				var parentFieldset    = jQuery( this ).parents( '.wizard-fieldset' );
				var currentActiveStep = jQuery( this ).parents( '.form-wizard' ).find( '.form-wizard-steps .active' );
				var next              = jQuery( this );
				var nextWizardStep    = true;
				parentFieldset.find( '.wizard-required' ).each(
					function () {
						var thisValue = jQuery( this ).val();

						if (thisValue == "") {
							jQuery( this ).siblings( ".wizard-form-error" ).slideDown();
							nextWizardStep = false;
						} else {
							jQuery( this ).siblings( ".wizard-form-error" ).slideUp();
						}
					}
				);
		
				/*var result1 = jQuery( "#theForm-" + form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required input" ).filter(
					function () {
						return jQuery.trim( jQuery( this ).val() ).length == 0
					}
				).length == 0;*/

				// console.log('result 1 is '+ result1);

				// client side validation
				var result2    = false;
				var emailCheck = false;
				var wpepError  = '';

				jQuery( "#theForm-" + form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required" ).each(
					function(){
						// console.log('test');
						var current = jQuery( this );

						wpepError = window.wpepCreateFieldError( 'Please fill in the field' );

						var textInput = current.find( 'input[type="text"]:not(.wpep-date-display)' ).first();
						if (textInput.length > 0) {
								
							if (textInput.val() == '' || textInput.val() == undefined) {
								// console.log('input is empty ');
								if (textInput.siblings( '.wpepError' ).length == 0) {
									jQuery( wpepError ).insertAfter( textInput );
								}
								result2 = false;
								// return false;
							} else {
								wpepError = '';
								current.find( '.wpepError' ).remove();
								result2 = true;
								// console.log('input value: '+ current.find('input').not(':input[type="email"]').val());
							}
						}

						if (current.find( 'select' ).length > 0) {
							if (current.find( 'select' ).val() == '' || current.find( 'select' ).val() == undefined) {
								if (current.find( 'select ~ .wpepError' ).length == 0) {
									jQuery( wpepError ).insertAfter( current.find( 'select' ) );
								}
								result2 = false;
							} else {
								wpepError = '';
								current.find( '.wpepError' ).remove();
								result2 = true;
							}
						}

						if (current.find('input[type="number"]:not(.wpep-phone-number)').length > 0) {
						  var numberInput = current.find('input[type="number"]:not(.wpep-phone-number)').first();
						  if ( typeof window.wpepIsExtraNumberField === 'function' && window.wpepIsExtraNumberField( numberInput ) ) {
							var mountAfter = typeof window.wpepGetNumberFieldMount === 'function'
							  ? window.wpepGetNumberFieldMount( numberInput )
							  : numberInput;
							var inputValue = numberInput.val();
							if ( inputValue === undefined || inputValue === '' ) {
							  if ( typeof window.wpepApplyNumberFieldErrorState === 'function' ) {
								window.wpepApplyNumberFieldErrorState( numberInput, true );
							  }
							  if ( mountAfter.next( '.wpepError, .wpep-field-inline-error' ).length === 0 ) {
								jQuery( wpepError ).insertAfter( mountAfter );
							  }
							  result2 = false;
							} else {
							  if ( typeof window.wpepApplyNumberFieldErrorState === 'function' ) {
								window.wpepApplyNumberFieldErrorState( numberInput, false );
							  }
							  wpepError = '';
							  current.find( '.wpepError' ).remove();
							  result2 = true;
							}
						  } else {
							var inputValue = parseInt(numberInput.val(), 10);
							var maxVal = parseInt(numberInput.attr('max'), 10);
							if (isNaN(inputValue) || inputValue === undefined || inputValue === '') {
							  if (current.find('input[type="number"] ~ .wpepError').length === 0) {
								jQuery(wpepError).insertAfter(numberInput);
							  }
							  result2 = false;
							} else if (inputValue > maxVal) {
							  if (current.find('input[type="number"] ~ .wpepError').length === 0) {
								jQuery(wpepError).insertAfter(numberInput);
							  }
							  window.wpepUpdateFieldError( current.find( '.wpepError' ), 'Maximum value exceeded. Max: ' + maxVal );
							  result2 = false;
							} else {
							  wpepError = '';
							  current.find('.wpepError').remove();
							  result2 = true;
							}
						  }
						}
						if (current.find('input[type="file"]').length > 0) {
						  var fileInput = current.find('input[type="file"]');
						  var files = fileInput[0].files;

						  if (files === undefined || files.length === 0) {
							current.find('.file-upload-wrapper').addClass('has-error');
							window.wpepSetFileUploadError(current, 'Please fill in the field');
							result2 = false;
						  } else {
							var allowedExtensions = ['.gif', '.jpg', '.png', '.doc', '.pdf'];
							var hasInvalidFile = false;
							var hasOversizedFile = false;
							for (var fileIndex = 0; fileIndex < files.length; fileIndex++) {
							  var fileExtension = files[fileIndex].name.split('.').pop();
							  if (allowedExtensions.indexOf('.' + fileExtension.toLowerCase()) === -1) {
								hasInvalidFile = true;
								break;
							  }
							  if (files[fileIndex].size > 60 * 1024 * 1024) {
								hasOversizedFile = true;
								break;
							  }
							}

							if (hasInvalidFile || hasOversizedFile) {
							  current.find('.file-upload-wrapper').addClass('has-error');
							  window.wpepSetFileUploadError(current, hasOversizedFile ? 'File size should not exceed 60 MB.' : 'File type not allowed.');
							  result2 = false;
							} else {
							  current.find('.file-upload-wrapper').removeClass('has-error');
							  window.wpepSetFileUploadError(current, '');
							  wpepError = '';
							  current.find('.wpepError').remove();
							  result2 = true;
							}
						  }
						}

						if (current.find( '.wpep-password-input, input[type="password"]' ).length > 0) {
							var passwordInput = current.find( '.wpep-password-input, input[type="password"]' ).first();
							if (typeof window.wpepValidatePasswordField === 'function' && window.wpepValidatePasswordField( passwordInput, current.hasClass( 'wpep-required' ) )) {
								wpepError = '';
								result2 = true;
							} else if (typeof window.wpepValidatePasswordField === 'function') {
								result2 = false;
							}
						}

						if (current.find( '.wpep-color-native, input[type="color"]' ).length > 0) {
							var colorInput = current.find( '.wpep-color-native, input[type="color"]' ).first();
							if (typeof window.wpepValidateColorField === 'function' && window.wpepValidateColorField( colorInput, current.hasClass( 'wpep-required' ) )) {
								wpepError = '';
								result2 = true;
							} else if (typeof window.wpepValidateColorField === 'function') {
								result2 = false;
							}
						}

						if (current.find( 'select' ).length > 0) {

							if (current.find( 'select' ).val() == '' || current.find( 'select' ).val() == undefined) {
								// console.log('input is empty ');
								if (current.find( 'select ~ .wpepError' ).length == 0) {
									jQuery( wpepError ).insertAfter( current.find( 'select' ) );
								}
								result2 = false;
								// return false;
							} else {
								wpepError = '';
								current.find( '.wpepError' ).remove();
								result2 = true;
								// console.log('input value: '+ current.find('input').not(':input[type="email"]').val());
							}
						}

						if (current.find( 'input[type="checkbox"]' ).length > 0 && ! current.hasClass( 'termsCondition' )) {

							var checkboxName = current.find( 'input[type="checkbox"]' ).first().attr( 'name' );
							var checkboxWrapper = current.find( '.wpep-checkboxWrapper' ).first();

							if (checkboxName != undefined) {
								if ( ! (jQuery( '#theForm-' + form_id ).find( 'input[name="' + checkboxName + '"]' ).is( ':checked' )) ) {
									if (checkboxWrapper.length) {
										if (checkboxWrapper.children( '.wpepError, .wpep-field-inline-error' ).length === 0) {
											checkboxWrapper.append( jQuery( wpepError ) );
										}
									} else if (current.find( '.wpepError, .wpep-field-inline-error' ).length === 0) {
										current.find( 'input[type="checkbox"]' ).first().after( jQuery( wpepError ) );
									}
									result2 = false;
								} else {
									wpepError = '';
									if (checkboxWrapper.length) {
										checkboxWrapper.children( '.wpepError, .wpep-field-inline-error' ).remove();
									} else {
										current.find( '.wpepError, .wpep-field-inline-error' ).remove();
									}
									result2 = true;
								}
							}
						}

						if (current.find( 'input[type="radio"]' ).length > 0) {

							var radioName = current.find( 'input[type="radio"]' ).first().attr( 'name' );
							var radioWrapper = current.find( '.wpep-radioWrapper' ).first();

							if (radioName != undefined) {
								if ( ! (jQuery( '#theForm-' + form_id ).find( 'input[name="' + radioName + '"]' ).is( ':checked' )) ) {
									if (radioWrapper.length) {
										if (radioWrapper.children( '.wpepError, .wpep-field-inline-error' ).length === 0) {
											radioWrapper.append( jQuery( wpepError ) );
										}
									} else if (current.find( '.wpepError, .wpep-field-inline-error' ).length === 0) {
										current.find( 'input[type="radio"]' ).first().after( jQuery( wpepError ) );
									}
									result2 = false;
								} else {
									wpepError = '';
									if (radioWrapper.length) {
										radioWrapper.children( '.wpepError, .wpep-field-inline-error' ).remove();
									} else {
										current.find( '.wpepError, .wpep-field-inline-error' ).remove();
									}
									result2 = true;
								}
							}
						}

						if (current.find( 'input[type="email"]' ).length > 0) {

							if (current.find( 'input[type="email"]' ).val() == '' || current.find( 'input[type="email"]' ).val() == undefined || validateEmail( current.find( 'input[type="email"]' ).val() ) == false ) {
								if (current.find( 'input[type="email"] ~ .wpepError' ).length == 0) {
									jQuery( wpepError ).insertAfter( current.find( 'input[type="email"]' ) );
								}
								emailCheck = false;
								// return false;
							} else {
								wpepError = '';
								current.find( '.wpepError' ).remove();
								emailCheck = true;
								// console.log('input value: '+ current.find('input[type="email"]').val());
							}
						}

						if (current.find( 'input[type="date"]' ).length > 0) {
							var dateInput = current.find( 'input[type="date"]' ).first();
							if (typeof window.wpepValidateDateField === 'function' && window.wpepValidateDateField( dateInput, true )) {
								wpepError = '';
								result2 = true;
							} else {
								result2 = false;
							}
						}

						if (current.find( 'input[type="url"]' ).length > 0) {
							var urlInput = current.find( 'input[type="url"]' );
							if (typeof window.wpepValidateUrlField === 'function' && window.wpepValidateUrlField( urlInput, true )) {
								wpepError = '';
								result2 = true;
							} else {
								result2 = false;
							}
						}

						if (current.find( 'input[type="tel"]' ).length > 0) {
							var telInput = current.find( 'input[type="tel"]' ).first();
							if (typeof window.wpepValidateTelField === 'function' && window.wpepValidateTelField( telInput, current.hasClass( 'wpep-required' ) )) {
								wpepError = '';
								result2 = true;
							} else if (typeof window.wpepValidateTelField === 'function') {
								result2 = false;
							}
						}

					}
				);

				// console.log('result 2 is '+ result2);

				var finalCheck = jQuery( "#theForm-" + form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required" ).find( "span.wpepError" ).length;

				if ( /*result1 &&*/ result2 && wpepError == '' && finalCheck == 0 && emailCheck == true) {
					if (nextWizardStep) {
						next.parents( '.wizard-fieldset' ).removeClass( "show", "400" );
						currentActiveStep.removeClass( 'active' ).addClass( 'activated' ).next().addClass( 'active', "400" );
						next.parents( '.wizard-fieldset' ).next( '.wizard-fieldset' ).addClass( "show", "400" );
						jQuery( document ).find( '.wizard-fieldset' ).each(
							function () {
								if (jQuery( this ).hasClass( 'show' )) {
									var formAtrr = jQuery( this ).attr( 'data-tab-content' );
									jQuery( document ).find( '.form-wizard-steps .form-wizard-step-item' ).each(
										function () {
											if (jQuery( this ).attr( 'data-attr' ) == formAtrr) {
												jQuery( this ).addClass( 'active' );
												var innerWidth = jQuery( this ).innerWidth();
												var position   = jQuery( this ).position();
												jQuery( document ).find( '.form-wizard-step-move' ).css( { "left": position.left, "width": innerWidth } );
											} else {
												jQuery( this ).removeClass( 'active' );
											}
										}
									);
								}
							}
						);
						if (typeof window.wpepScheduleTurnstileInit === 'function') {
							window.wpepScheduleTurnstileInit(form_id);
						}
					}
				}
			}
		);
		// click on previous button
		jQuery( '.form-wizard-previous-btn' ).click(
			function () {
				var counter = parseInt( jQuery( ".wizard-counter" ).text() );;
				var prev              = jQuery( this );
				var currentActiveStep = jQuery( this ).parents( '.form-wizard' ).find( '.form-wizard-steps .active' );
				prev.parents( '.wizard-fieldset' ).removeClass( "show", "400" );
				prev.parents( '.wizard-fieldset' ).prev( '.wizard-fieldset' ).addClass( "show", "400" );
				currentActiveStep.removeClass( 'active' ).prev().removeClass( 'activated' ).addClass( 'active', "400" );
				jQuery( document ).find( '.wizard-fieldset' ).each(
					function () {
						if (jQuery( this ).hasClass( 'show' )) {
							var formAtrr = jQuery( this ).attr( 'data-tab-content' );
							jQuery( document ).find( '.form-wizard-steps .form-wizard-step-item' ).each(
								function () {
									if (jQuery( this ).attr( 'data-attr' ) == formAtrr) {
										jQuery( this ).addClass( 'active' );
										var innerWidth = jQuery( this ).innerWidth();
										var position   = jQuery( this ).position();
										jQuery( document ).find( '.form-wizard-step-move' ).css( { "left": position.left, "width": innerWidth } );
									} else {
										jQuery( this ).removeClass( 'active' );
									}
								}
							);
						}
					}
				);
			}
		);

	}
);

/*email filter function*/
function validateEmail(email) {
	var re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
	return re.test( String( email ).toLowerCase() );
}


jQuery( ".form-control" ).on(
	'focus',
	function () {
		var tmpThis = jQuery( this ).val();
		if (tmpThis == '') {
			jQuery( this ).parent().addClass( "focus-input" );
		} else if (tmpThis != '') {
			jQuery( this ).parent().addClass( "focus-input" );
		}
	}
).on(
	'blur',
	function () {
		var tmpThis = jQuery( this ).val();
		if (tmpThis == '') {
			jQuery( this ).parent().removeClass( "focus-input" );
			jQuery( this ).siblings( '.wizard-form-error' ).slideDown( "3000" );
		} else if (tmpThis != '') {
			jQuery( this ).parent().addClass( "focus-input" );
			jQuery( this ).siblings( '.wizard-form-error' ).slideUp( "3000" );
		}
	}
);
