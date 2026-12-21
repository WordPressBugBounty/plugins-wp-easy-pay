jQuery( document ).ready(
	function () {
		window.wpepCreateFieldError = function ( message ) {
			var imageBase = typeof wpep_local_vars !== 'undefined' && wpep_local_vars.front_img_url
				? wpep_local_vars.front_img_url.replace( /\/$/, '' ) + '/'
				: '';

			return jQuery( '<span />', {
				class: 'wpepError wpep-field-inline-error'
			} ).append(
				jQuery( '<img />', {
					alt: '',
					class: 'wpep-field-error-icon',
					height: 16,
					src: imageBase + 'coupon-field-empty.png',
					width: 16
				} ),
				jQuery( '<span />', {
					class: 'wpep-field-error-text',
					text: message
				} )
			);
		};

		window.wpepUpdateFieldError = function ( error, message ) {
			jQuery( error ).find( '.wpep-field-error-text' ).text( message );
		};

		window.wpepValidateEmailFormat = function ( email ) {
			if ( email === null || email === undefined || String( email ).trim() === '' ) {
				return false;
			}
			var sanitizedEmail = String( email ).trim().replace( /\.+$/, '' );
			var re = /^[^\s@]+@[^\s@]+\.[a-z]{2,}(?:\.[a-z]{2,})*$/i;
			return re.test( sanitizedEmail );
		};

		/**
		 * Clear inline "Please fill in the field" while typing; keep invalid-email message until format is valid.
		 *
		 * @param {HTMLElement} input Field input element.
		 * @return {void}
		 */
		window.wpepClearRequiredFieldErrorsOnInput = function ( input ) {
			var fieldInput = jQuery( input );
			var value = jQuery.trim( fieldInput.val() || '' );

			if ( value === '' ) {
				if ( fieldInput.hasClass( 'wpep-password-input' ) && typeof window.wpepValidatePasswordField === 'function' ) {
					window.wpepValidatePasswordField( fieldInput, false );
				}
				return;
			}

			fieldInput.removeClass( 'wpep-field-input-error' );

			if ( fieldInput.hasClass( 'wpep-password-input' ) && typeof window.wpepValidatePasswordField === 'function' ) {
				window.wpepValidatePasswordField( fieldInput, false );
				return;
			}

			if ( fieldInput.is( '[type="email"]' ) && window.wpepValidateEmailFormat( value ) ) {
				fieldInput.siblings( '.wpep-field-inline-error, .wpepError' ).remove();
				return;
			}

			fieldInput.siblings( '.wpep-field-inline-error, .wpepError' ).each( function () {
				var errorNode = jQuery( this );
				if ( errorNode.find( '.wpep-field-error-text' ).text() === 'Please fill in the field' ) {
					errorNode.remove();
				}
			} );
		};

		jQuery( document ).on(
			'input',
			'form.wpep_payment_form .wpep-required input[type="text"]:not(.wpep-date-display), ' +
			'form.wpep_payment_form .wpep-required input[type="email"], ' +
			'form.wpep_payment_form .wpep-required .wpep-password-input, ' +
			'form.wpep_payment_form .wpep-required input[type="password"], ' +
			'form.wpep_payment_form .wpep-required .wpep-number-input, ' +
			'form.wpep_payment_form .wpep-required textarea',
			function () {
				window.wpepClearRequiredFieldErrorsOnInput( this );
			}
		);

		window.wpepUpdateSelectFieldState = function ( selectEl ) {
			var select = jQuery( selectEl );
			var isEmpty = jQuery.trim( select.val() || '' ) === '';

			select.toggleClass( 'wpep-select-empty', isEmpty );
			select.toggleClass( 'wpep-select-has-value', ! isEmpty );

			if ( isEmpty ) {
				return;
			}
			select.removeClass( 'wpep-select-input-error' );
			select.siblings( '.wpep-field-inline-error, .wpepError' ).each( function () {
				var errorNode = jQuery( this );
				if ( errorNode.find( '.wpep-field-error-text' ).text() === 'Please fill in the field' ) {
					errorNode.remove();
				}
			} );
		};

		jQuery( document ).on( 'change', 'form.wpep_payment_form select.form-control', function () {
			window.wpepUpdateSelectFieldState( this );
		} );

		jQuery( 'form.wpep_payment_form select.form-control' ).each( function () {
			window.wpepUpdateSelectFieldState( this );
		} );

		function wpepIsValidUrl( value ) {
			try {
				var parsedUrl = new URL( value );
				var hostnameParts = parsedUrl.hostname.split( '.' );
				var validProtocol = parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
				var validHostname = hostnameParts.length > 1 && hostnameParts[ hostnameParts.length - 1 ].length >= 2;

				return validProtocol && validHostname;
			} catch ( error ) {
				return false;
			}
		}

		window.wpepValidateUrlField = function ( input, showEmptyError ) {
			var urlInput = jQuery( input );
			var value = jQuery.trim( urlInput.val() || '' );
			var message = '';

			urlInput.siblings( '.wpep-field-inline-error, .wpepError' ).remove();
			urlInput.removeClass( 'wpep-url-input-valid wpep-url-input-error' );

			if ( value === '' ) {
				if ( showEmptyError ) {
					message = 'Please fill in the field';
				}
			} else if ( ! wpepIsValidUrl( value ) ) {
				message = 'Please enter a valid url';
			} else {
				urlInput.addClass( 'wpep-url-input-valid' );
				return true;
			}

			if ( message !== '' ) {
				urlInput
					.addClass( 'wpep-url-input-error' )
					.after( window.wpepCreateFieldError( message ) );
			}

			return false;
		};

		jQuery( document ).on( 'blur', 'form.wpep_payment_form input[type="url"]', function () {
			var isRequired = jQuery( this ).closest( '.form-group' ).hasClass( 'wpep-required' );
			window.wpepValidateUrlField( this, isRequired );
		} );

		jQuery( document ).on( 'input', 'form.wpep_payment_form input[type="url"]', function () {
			var urlInput = jQuery( this );
			var value = jQuery.trim( urlInput.val() || '' );

			if ( value === '' ) {
				urlInput.removeClass( 'wpep-url-input-valid wpep-url-input-error' );
				urlInput.siblings( '.wpep-field-inline-error, .wpepError' ).remove();
			} else if ( wpepIsValidUrl( value ) ) {
				window.wpepValidateUrlField( this, false );
			} else {
				urlInput.removeClass( 'wpep-url-input-valid' );
				if ( urlInput.hasClass( 'wpep-url-input-error' ) ) {
					window.wpepValidateUrlField( this, false );
				}
			}
		} );

		window.wpepValidateDateField = function ( input, showEmptyError ) {
			var field = jQuery( input ).first().closest( '.date-field' );
			var dateInput = field.find( 'input[type="date"]' ).first();
			var visibleInput = field.find( '.wpep-date-display' ).first();
			var stateInput = visibleInput.length ? visibleInput : dateInput;
			var value = dateInput.val();

			field.find( '.wpep-field-inline-error, .wpepError' ).remove();
			field.find( '.wpep-date-control .wpep-field-inline-error, .wpep-date-control .wpepError' ).remove();
			stateInput.removeClass( 'wpep-date-input-valid wpep-date-input-error' );

			if ( value ) {
				stateInput.addClass( 'wpep-date-input-valid' );
				return true;
			}

			if ( showEmptyError ) {
				stateInput.addClass( 'wpep-date-input-error' );
				var dateControl = field.find( '.wpep-date-control' ).first();
				if ( dateControl.length ) {
					dateControl.after( window.wpepCreateFieldError( 'Please fill in the field' ) );
				} else {
					stateInput.after( window.wpepCreateFieldError( 'Please fill in the field' ) );
				}
				return false;
			}

			return true;
		};

		jQuery( 'form.wpep_payment_form .date-field input[type="date"]' ).each( function () {
			var dateInput = jQuery( this );

			if ( dateInput.hasClass( 'wpep-date-value' ) || typeof jQuery.fn.datepicker !== 'function' ) {
				return;
			}

			var field = dateInput.closest( '.date-field' );
			var label = dateInput.data( 'label' ) || 'Date';
			var control = jQuery( '<div class="wpep-date-control"></div>' );
			var visibleInput = jQuery(
				'<input type="text" class="form-control wpep-date-display" placeholder="dd/mm/yyyy" readonly>'
			).attr( 'aria-label', label );
			var toggle = jQuery(
				'<button type="button" class="wpep-date-toggle" aria-label="Open calendar">' +
					'<i class="fa fa-calendar-o" aria-hidden="true"></i>' +
				'</button>'
			);

			dateInput
				.addClass( 'wpep-date-value' )
				.removeClass( 'form-control' )
				.removeAttr( 'required' )
				.attr( 'aria-hidden', 'true' )
				.attr( 'tabindex', '-1' );

			control.append( visibleInput, toggle );
			dateInput.after( control );

			visibleInput.datepicker( {
				changeMonth: true,
				changeYear: true,
				dateFormat: 'dd/mm/yy',
				firstDay: 0,
				showOtherMonths: false,
				yearRange: '1900:c+20',
				beforeShow: function ( inputElement, instance ) {
					instance.dpDiv.addClass( 'wpep-date-picker' );
				},
				onSelect: function () {
					var selectedDate = visibleInput.datepicker( 'getDate' );
					dateInput
						.val( jQuery.datepicker.formatDate( 'yy-mm-dd', selectedDate ) )
						.trigger( 'change' );
				}
			} );

			if ( dateInput.val() ) {
				visibleInput.datepicker( 'setDate', new Date( dateInput.val() + 'T00:00:00' ) );
				window.wpepValidateDateField( dateInput, false );
			}

			toggle.on( 'click', function () {
				visibleInput.datepicker( 'show' );
			} );
		} );

		jQuery( document ).on( 'change blur', 'form.wpep_payment_form input[type="date"], form.wpep_payment_form .wpep-date-display', function () {
			var isRequired = jQuery( this ).closest( '.form-group' ).hasClass( 'wpep-required' );
			window.wpepValidateDateField( this, isRequired );
		} );

		window.wpepColorFieldTouched = function ( field ) {
			var colorField = jQuery( field ).closest( '.color-field' );
			var hiddenValue = colorField.find( '.wpep-color-value-input' ).first();
			var nativeColor = colorField.find( '.wpep-color-native' ).first();

			if ( hiddenValue.length && String( hiddenValue.val() || '' ).trim() !== '' ) {
				return true;
			}
			if ( nativeColor.length && nativeColor.data( 'wpep-color-touched' ) === 1 ) {
				return true;
			}
			return false;
		};

		window.wpepValidateColorField = function ( input, showEmptyError ) {
			var colorInput = jQuery( input ).first();
			var field = colorInput.closest( '.color-field, .form-group' );
			var preview = field.find( '.wpep-color-preview' ).first();
			var control = field.find( '.wpep-color-control' ).first();
			var isTouched = window.wpepColorFieldTouched( field );

			field.children( '.wpep-field-inline-error, .wpepError' ).remove();
			field.find( '.wpep-color-control > .wpep-field-inline-error, .wpep-color-control > .wpepError' ).remove();
			colorInput.removeClass( 'wpep-field-input-error wpep-color-input-valid' );
			preview.removeClass( 'wpep-color-preview-error wpep-color-preview-valid' );

			if ( isTouched ) {
				preview.addClass( 'wpep-color-preview-valid' );
				colorInput.addClass( 'wpep-color-input-valid' );
				return true;
			}

			if ( showEmptyError ) {
				colorInput.addClass( 'wpep-field-input-error' );
				preview.addClass( 'wpep-color-preview-error' );
				var errorHost = control.length ? control : colorInput;
				errorHost.after( window.wpepCreateFieldError( 'Please fill in the field' ) );
				return false;
			}

			return true;
		};

		window.wpepColorClamp = function ( value, min, max ) {
			return Math.min( max, Math.max( min, value ) );
		};

		window.wpepColorHsvToRgb = function ( h, s, v ) {
			var hue = ( ( h % 360 ) + 360 ) % 360;
			var chroma = v * s;
			var x = chroma * ( 1 - Math.abs( ( hue / 60 ) % 2 - 1 ) );
			var m = v - chroma;
			var rgb = [ 0, 0, 0 ];

			if ( hue < 60 ) {
				rgb = [ chroma, x, 0 ];
			} else if ( hue < 120 ) {
				rgb = [ x, chroma, 0 ];
			} else if ( hue < 180 ) {
				rgb = [ 0, chroma, x ];
			} else if ( hue < 240 ) {
				rgb = [ 0, x, chroma ];
			} else if ( hue < 300 ) {
				rgb = [ x, 0, chroma ];
			} else {
				rgb = [ chroma, 0, x ];
			}

			return {
				r: Math.round( ( rgb[0] + m ) * 255 ),
				g: Math.round( ( rgb[1] + m ) * 255 ),
				b: Math.round( ( rgb[2] + m ) * 255 )
			};
		};

		window.wpepColorRgbToHex = function ( r, g, b ) {
			function toHex( channel ) {
				var hex = window.wpepColorClamp( channel, 0, 255 ).toString( 16 );
				return hex.length === 1 ? '0' + hex : hex;
			}

			return '#' + toHex( r ) + toHex( g ) + toHex( b );
		};

		window.wpepColorHexToRgb = function ( hex ) {
			var normalized = String( hex || '' ).replace( '#', '' );
			if ( normalized.length !== 6 ) {
				return null;
			}

			return {
				r: parseInt( normalized.substring( 0, 2 ), 16 ),
				g: parseInt( normalized.substring( 2, 4 ), 16 ),
				b: parseInt( normalized.substring( 4, 6 ), 16 )
			};
		};

		window.wpepNormalizeHexColor = function ( raw ) {
			var value = String( raw || '' ).trim();
			if ( value === '' ) {
				return null;
			}
			if ( value.charAt( 0 ) !== '#' ) {
				value = '#' + value;
			}
			if ( !/^#[0-9a-fA-F]{6}$/.test( value ) ) {
				return null;
			}
			return value.toLowerCase();
		};

		window.wpepColorRgbToHsv = function ( r, g, b ) {
			var red = r / 255;
			var green = g / 255;
			var blue = b / 255;
			var max = Math.max( red, green, blue );
			var min = Math.min( red, green, blue );
			var delta = max - min;
			var hue = 0;

			if ( delta !== 0 ) {
				if ( max === red ) {
					hue = ( ( green - blue ) / delta ) % 6;
				} else if ( max === green ) {
					hue = ( blue - red ) / delta + 2;
				} else {
					hue = ( red - green ) / delta + 4;
				}
			}

			hue = Math.round( hue * 60 );
			if ( hue < 0 ) {
				hue += 360;
			}

			var saturation = max === 0 ? 0 : delta / max;
			return {
				h: hue,
				s: saturation,
				v: max
			};
		};

		window.wpepColorReadableText = function ( hex ) {
			var rgb = window.wpepColorHexToRgb( hex );
			if ( ! rgb ) {
				return '#17171c';
			}

			var luminance = ( 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b ) / 255;
			return luminance > 0.62 ? '#17171c' : '#ffffff';
		};

		window.wpepBindColorDrag = function ( element, onMove ) {
			element.on( 'mousedown touchstart', function ( event ) {
				event.preventDefault();
				onMove( event );
				jQuery( document ).on( 'mousemove.wpepColor touchmove.wpepColor', onMove );
				jQuery( document ).on( 'mouseup.wpepColor touchend.wpepColor touchcancel.wpepColor', function () {
					jQuery( document ).off( '.wpepColor' );
				} );
			} );
		};

		window.wpepInitColorField = function ( fieldEl ) {
			var field = jQuery( fieldEl );
			if ( field.data( 'wpep-color-ready' ) === 1 ) {
				return;
			}

			var nativeColor = field.find( 'input[type="color"]' ).first();
			if ( ! nativeColor.length ) {
				return;
			}

			var control = field.find( '.wpep-color-control' ).first();
			var preview = control.find( '.wpep-color-preview' ).first();
			var panel = control.find( '.wpep-color-picker-panel' ).first();
			var svArea = panel.find( '.wpep-color-sv' ).first();
			var hueArea = panel.find( '.wpep-color-hue' ).first();
			var svThumb = svArea.find( '.wpep-color-sv-thumb' );
			var hueThumb = hueArea.find( '.wpep-color-hue-thumb' );
			var hiddenValue = field.find( '.wpep-color-value-input' ).first();
			var previewText = preview.find( '.wpep-color-preview-text' );

			if ( ! hiddenValue.length && nativeColor.attr( 'name' ) ) {
				hiddenValue = jQuery( '<input type="hidden" class="wpep-color-value-input" />' )
					.attr( 'name', nativeColor.attr( 'name' ) )
					.val( '' );
				nativeColor.removeAttr( 'name' ).after( hiddenValue );
			}

			if ( ! control.length ) {
				var placeholder = nativeColor.attr( 'placeholder' ) || previewText.text() || '';
				control = jQuery(
					'<div class="wpep-color-control">' +
						'<div class="wpep-color-preview wpep-color-preview-empty" role="button" tabindex="0">' +
							'<input type="text" class="wpep-color-preview-text wpep-color-hex-input" inputmode="text" autocomplete="off" spellcheck="false" maxlength="7" />' +
						'</div>' +
						'<div class="wpep-color-picker-panel">' +
							'<div class="wpep-color-sv"><span class="wpep-color-sv-thumb" aria-hidden="true"></span></div>' +
							'<div class="wpep-color-hue"><span class="wpep-color-hue-thumb" aria-hidden="true"></span></div>' +
						'</div>' +
					'</div>'
				);
				preview = control.find( '.wpep-color-preview' );
				panel = control.find( '.wpep-color-picker-panel' );
				svArea = panel.find( '.wpep-color-sv' );
				hueArea = panel.find( '.wpep-color-hue' );
				svThumb = svArea.find( '.wpep-color-sv-thumb' );
				hueThumb = hueArea.find( '.wpep-color-hue-thumb' );
				previewText = preview.find( '.wpep-color-preview-text' );
				if ( placeholder ) {
					previewText.attr( 'placeholder', placeholder );
				}
				preview.attr( 'aria-label', nativeColor.data( 'label' ) || 'Color' );
				nativeColor.before( control );
			}

			nativeColor.addClass( 'wpep-color-native' ).attr( { tabindex: '-1', 'aria-hidden': 'true' } );

			var state = { h: 46, s: 0.85, v: 0.92 };

			function applyPickerVisuals() {
				var hueRgb = window.wpepColorHsvToRgb( state.h, 1, 1 );
				var hueHex = window.wpepColorRgbToHex( hueRgb.r, hueRgb.g, hueRgb.b );
				svArea.css(
					'background',
					'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ' + hueHex + ')'
				);
				hueThumb.css( 'top', ( ( 1 - state.h / 360 ) * 100 ) + '%' );
				svThumb.css( {
					left: ( state.s * 100 ) + '%',
					top: ( ( 1 - state.v ) * 100 ) + '%'
				} );
			}

			function setPreviewHexDisplay( hex ) {
				var displayHex = String( hex || '' ).toUpperCase();
				if ( ! previewText.length ) {
					return;
				}
				if ( previewText.is( 'input, textarea' ) ) {
					previewText.val( displayHex );
				} else {
					previewText.text( displayHex );
				}
				previewText.css( 'color', window.wpepColorReadableText( hex ) );
			}

			function commitColor() {
				var rgb = window.wpepColorHsvToRgb( state.h, state.s, state.v );
				var hex = window.wpepColorRgbToHex( rgb.r, rgb.g, rgb.b );

				nativeColor.val( hex ).data( 'wpep-color-touched', 1 );
				if ( hiddenValue.length ) {
					hiddenValue.val( hex );
				}
				preview
					.removeClass( 'wpep-color-preview-empty wpep-color-preview-error' )
					.addClass( 'wpep-color-preview-filled' )
					.css( 'background-color', hex );
				setPreviewHexDisplay( hex );
				window.wpepValidateColorField( nativeColor, false );
			}

			function setFromEvent( event, area, onPick ) {
				var originalEvent = event.originalEvent && event.originalEvent.touches
					? event.originalEvent.touches[0]
					: event;
				var offset = area.offset();
				var width = area.outerWidth();
				var height = area.outerHeight();
				var x = window.wpepColorClamp( ( originalEvent.pageX - offset.left ) / width, 0, 1 );
				var y = window.wpepColorClamp( ( originalEvent.pageY - offset.top ) / height, 0, 1 );

				onPick( x, y );
				applyPickerVisuals();
				commitColor();
			}

			applyPickerVisuals();

			window.wpepBindColorDrag( svArea, function ( event ) {
				setFromEvent( event, svArea, function ( x, y ) {
					state.s = x;
					state.v = 1 - y;
				} );
			} );

			window.wpepBindColorDrag( hueArea, function ( event ) {
				setFromEvent( event, hueArea, function ( x, y ) {
					state.h = ( 1 - y ) * 360;
				} );
			} );

			var existing = hiddenValue.length ? String( hiddenValue.val() || '' ).trim() : '';
			if ( ! existing ) {
				existing = String( nativeColor.val() || '' ).trim();
			}
			var parsedExisting = existing ? window.wpepColorHexToRgb( existing ) : null;
			if ( parsedExisting ) {
				state = window.wpepColorRgbToHsv( parsedExisting.r, parsedExisting.g, parsedExisting.b );
			}
			applyPickerVisuals();
			commitColor();

			if ( previewText.length && previewText.data( 'wpep-color-hex-bound' ) !== 1 ) {
				previewText.data( 'wpep-color-hex-bound', 1 );
				previewText.on( 'click focus', function ( event ) {
					event.stopPropagation();
				} );
				previewText.on( 'change blur', function () {
					var hex = window.wpepNormalizeHexColor( jQuery( this ).val() );
					if ( ! hex ) {
						var fallback = hiddenValue.length ? hiddenValue.val() : nativeColor.val();
						setPreviewHexDisplay( fallback );
						return;
					}
					var parsed = window.wpepColorHexToRgb( hex );
					if ( ! parsed ) {
						return;
					}
					state = window.wpepColorRgbToHsv( parsed.r, parsed.g, parsed.b );
					applyPickerVisuals();
					commitColor();
				} );
			}

			field.data( 'wpep-color-ready', 1 );
		};

		jQuery( 'form.wpep_payment_form .color-field' ).each( function () {
			window.wpepInitColorField( this );
		} );

		jQuery( document ).on( 'input change', 'form.wpep_payment_form input[type="color"].wpep-color-native', function () {
			jQuery( this ).data( 'wpep-color-touched', 1 );
			window.wpepValidateColorField( this, false );
		} );

		jQuery( document ).on(
			'change',
			'form.wpep_payment_form .wpep-checkboxWrapper input[type="checkbox"], form.wpep_payment_form .wpep-radioWrapper input[type="radio"]',
			function () {
				var wrapper = jQuery( this ).closest( '.wpep-checkboxWrapper, .wpep-radioWrapper' );
				wrapper.children( '.wpepError, .wpep-field-inline-error' ).remove();
			}
		);

		window.wpepCreatePasswordFeedback = function ( message, type ) {
			var feedback = jQuery( '<span />', {
				class: 'wpep-password-feedback wpep-password-feedback-' + type
			} );

			if ( type === 'success' ) {
				feedback.append(
					jQuery( '<span />', {
						class: 'wpep-password-feedback-icon',
						'aria-hidden': 'true',
						text: '\u2713'
					} )
				);
			} else {
				feedback.append(
					jQuery( '<span />', {
						class: 'wpep-password-feedback-icon wpep-password-feedback-icon-weak',
						'aria-hidden': 'true',
						text: '!'
					} )
				);
			}

			feedback.append(
				jQuery( '<span />', {
					class: 'wpep-password-feedback-text',
					text: message
				} )
			);

			return feedback;
		};

		window.wpepScorePassword = function ( value ) {
			var password = String( value || '' );
			if ( password.length === 0 ) {
				return 'empty';
			}

			var hasLower = /[a-z]/.test( password );
			var hasUpper = /[A-Z]/.test( password );
			var hasNumber = /[0-9]/.test( password );
			var hasSymbol = /[^A-Za-z0-9]/.test( password );
			var score = 0;

			if ( password.length >= 8 ) {
				score++;
			}
			if ( password.length >= 12 ) {
				score++;
			}
			if ( hasLower ) {
				score++;
			}
			if ( hasUpper ) {
				score++;
			}
			if ( hasNumber ) {
				score++;
			}
			if ( hasSymbol ) {
				score++;
			}

			if ( score >= 5 ) {
				return 'strong';
			}

			return 'weak';
		};

		window.wpepClearPasswordMessages = function ( field ) {
			var passwordField = jQuery( field ).closest( '.password-field, .form-group' );
			var control = passwordField.find( '.wpep-password-control' ).first();

			passwordField.children( '.wpep-field-inline-error, .wpepError' ).remove();
			passwordField.find( '.wpep-password-feedback' ).remove();
			if ( control.length ) {
				control.find( '.wpep-field-inline-error, .wpepError, .wpep-password-feedback' ).remove();
				control.next( '.wpep-field-inline-error, .wpepError, .wpep-password-feedback' ).remove();
			}
		};

		window.wpepValidatePasswordField = function ( input, showEmptyError ) {
			var passwordInput = jQuery( input ).first();
			var field = passwordInput.closest( '.password-field, .form-group' );
			var control = passwordInput.closest( '.wpep-password-control' );
			var value = jQuery.trim( passwordInput.val() || '' );
			var mountAfter = field.find( '.wpep-password-hint' ).first();
			if ( ! mountAfter.length ) {
				mountAfter = control.length ? control : passwordInput;
			}

			window.wpepClearPasswordMessages( field );

			control.removeClass(
				'wpep-password-empty wpep-password-has-value wpep-password-input-error wpep-password-input-strong wpep-password-input-weak'
			);
			passwordInput.removeClass( 'wpep-field-input-error' );

			if ( value === '' ) {
				control.addClass( 'wpep-password-empty' );
				if ( showEmptyError ) {
					control.addClass( 'wpep-password-input-error' );
					passwordInput.addClass( 'wpep-field-input-error' );
					mountAfter.after( window.wpepCreateFieldError( 'Please fill in the field' ) );
					return false;
				}
				return true;
			}

			control.addClass( 'wpep-password-has-value' );
			var strength = window.wpepScorePassword( value );

			if ( strength === 'strong' ) {
				control.addClass( 'wpep-password-input-strong' );
				mountAfter.after( window.wpepCreatePasswordFeedback( 'Strong Password', 'success' ) );
			} else {
				control.addClass( 'wpep-password-input-weak' );
				mountAfter.after( window.wpepCreatePasswordFeedback( 'Weak password', 'weak' ) );
			}

			return true;
		};

		window.wpepInitPasswordField = function ( fieldEl ) {
			var field = jQuery( fieldEl );
			var passwordInput = field.find( 'input[type="password"], input.wpep-password-input' ).first();

			if ( ! passwordInput.length || passwordInput.data( 'wpep-password-ready' ) === 1 ) {
				return;
			}

			if ( ! passwordInput.closest( '.wpep-password-control' ).length ) {
				passwordInput.addClass( 'wpep-password-input' );
				if ( ! passwordInput.hasClass( 'form-control' ) ) {
					passwordInput.addClass( 'form-control' );
				}
				passwordInput.wrap( '<div class="wpep-password-control"></div>' );
				passwordInput.after(
					'<button type="button" class="wpep-password-toggle wizard-password-eye" aria-label="Show password" aria-pressed="false">' +
						'<i class="fa fa-eye" aria-hidden="true"></i>' +
					'</button>'
				);
			}

			var control = passwordInput.closest( '.wpep-password-control' );
			control.addClass( 'wpep-password-empty' );

			if ( ! field.find( '.wpep-password-hint' ).length ) {
				control.after(
					'<span class="wpep-help-text wpep-password-hint">Use numbers and special characters for a strong password.</span>'
				);
			}

			passwordInput.data( 'wpep-password-ready', 1 );
		};

		jQuery( 'form.wpep_payment_form input[type="password"]' ).each( function () {
			window.wpepInitPasswordField( jQuery( this ).closest( '.password-field, .form-group' ) );
		} );

		jQuery( document ).on( 'click', 'form.wpep_payment_form .wpep-password-toggle', function ( event ) {
			event.preventDefault();
			var toggle = jQuery( this );
			var control = toggle.closest( '.wpep-password-control' );
			var passwordInput = control.find( '.wpep-password-input, input[type="password"], input[type="text"].wpep-password-input' ).first();
			var isHidden = passwordInput.attr( 'type' ) === 'password';

			if ( isHidden ) {
				passwordInput.attr( 'type', 'text' );
				control.addClass( 'wpep-password-visible' );
				toggle.attr( { 'aria-label': 'Hide password', 'aria-pressed': 'true' } );
				toggle.find( '.fa' ).removeClass( 'fa-eye' ).addClass( 'fa-eye-slash' );
			} else {
				passwordInput.attr( 'type', 'password' );
				control.removeClass( 'wpep-password-visible' );
				toggle.attr( { 'aria-label': 'Show password', 'aria-pressed': 'false' } );
				toggle.find( '.fa' ).removeClass( 'fa-eye-slash' ).addClass( 'fa-eye' );
			}
		} );

		jQuery( document ).on( 'focus', 'form.wpep_payment_form .wpep-password-input', function () {
			jQuery( this ).closest( '.wpep-password-control' ).addClass( 'wpep-password-focused' );
		} );

		jQuery( document ).on( 'blur', 'form.wpep_payment_form .wpep-password-input', function () {
			var control = jQuery( this ).closest( '.wpep-password-control' );
			control.removeClass( 'wpep-password-focused' );
			var isRequired = jQuery( this ).closest( '.form-group' ).hasClass( 'wpep-required' );
			if ( isRequired ) {
				window.wpepValidatePasswordField( this, true );
			} else {
				window.wpepValidatePasswordField( this, false );
			}
		} );

		jQuery( document ).on( 'input', 'form.wpep_payment_form .wpep-password-input', function () {
			var control = jQuery( this ).closest( '.wpep-password-control' );
			control.toggleClass( 'wpep-password-empty', jQuery.trim( jQuery( this ).val() || '' ) === '' );
			window.wpepValidatePasswordField( this, false );
		} );

		window.wpepIsExtraNumberField = function ( input ) {
			var numberInput = jQuery( input );
			if ( numberInput.closest( '.qtyWrapper' ).length ) {
				return false;
			}
			if ( numberInput.attr( 'name' ) === 'wpep_quantity' ) {
				return false;
			}
			var fieldId = String( numberInput.attr( 'id' ) || '' );
			if ( fieldId.indexOf( 'wpep_quantity_' ) === 0 ) {
				return false;
			}
			if ( numberInput.attr( 'id' ) === 'wpep_user_defined_amount' ) {
				return false;
			}
			if ( String( numberInput.data( 'label' ) || '' ).toLowerCase() === 'telephone' ) {
				return false;
			}
			return numberInput.closest( '.number-field' ).length > 0 || numberInput.hasClass( 'wpep-number-input' );
		};

		window.wpepGetNumberFieldMount = function ( input ) {
			var numberInput = jQuery( input );
			var control = numberInput.closest( '.wpep-number-control' );
			return control.length ? control : numberInput;
		};

		window.wpepUpdateNumberFieldState = function ( input ) {
			var numberInput = jQuery( input );
			var control = numberInput.closest( '.wpep-number-control' );
			if ( ! control.length || numberInput.hasClass( 'wpep-field-input-error' ) ) {
				return;
			}

			var isEmpty = jQuery.trim( numberInput.val() || '' ) === '';
			control.toggleClass( 'wpep-number-empty', isEmpty );
			control.toggleClass( 'wpep-number-has-value', ! isEmpty );
		};

		window.wpepApplyNumberFieldErrorState = function ( input, hasError ) {
			var numberInput = jQuery( input );
			var control = numberInput.closest( '.wpep-number-control' );

			numberInput.toggleClass( 'wpep-field-input-error', hasError );
			if ( control.length ) {
				control.toggleClass( 'wpep-number-input-error', hasError );
				if ( hasError ) {
					control.removeClass( 'wpep-number-has-value' );
				} else {
					window.wpepUpdateNumberFieldState( input );
				}
			}
		};

		window.wpepStepNumberField = function ( input, direction ) {
			var numberInput = jQuery( input );
			var step = parseFloat( numberInput.attr( 'step' ) );
			if ( isNaN( step ) || step <= 0 ) {
				step = 1;
			}

			var minAttr = numberInput.attr( 'min' );
			var maxAttr = numberInput.attr( 'max' );
			var min = minAttr !== undefined && minAttr !== '' && ! isNaN( parseFloat( minAttr ) ) ? parseFloat( minAttr ) : null;
			var max = maxAttr !== undefined && maxAttr !== '' && ! isNaN( parseFloat( maxAttr ) ) ? parseFloat( maxAttr ) : null;
			var current = parseFloat( numberInput.val() );
			if ( isNaN( current ) ) {
				current = direction > 0 ? ( min !== null ? min : 0 ) : ( min !== null ? min : 0 );
			} else {
				current += direction * step;
			}

			if ( min !== null && current < min ) {
				current = min;
			}
			if ( max !== null && current > max ) {
				current = max;
			}

			numberInput.val( current ).trigger( 'input' );
		};

		window.wpepBuildNumberStepper = function () {
			return jQuery(
				'<div class="wpep-number-stepper" aria-hidden="true">' +
					'<button type="button" class="wpep-number-step-up" aria-label="Increase value">' +
						'<i class="fa fa-chevron-up" aria-hidden="true"></i>' +
					'</button>' +
					'<button type="button" class="wpep-number-step-down" aria-label="Decrease value">' +
						'<i class="fa fa-chevron-down" aria-hidden="true"></i>' +
					'</button>' +
				'</div>'
			);
		};

		window.wpepInitNumberFields = function () {
			jQuery( 'form.wpep_payment_form .number-field input[type="number"]' ).each( function () {
				var numberInput = jQuery( this );

				if ( numberInput.closest( '.wpep-phone-control' ).length ) {
					return;
				}

				if ( ! window.wpepIsExtraNumberField( this ) ) {
					return;
				}

				if ( numberInput.closest( '.wpep-number-control' ).length ) {
					window.wpepUpdateNumberFieldState( this );
					return;
				}

				numberInput.addClass( 'wpep-number-input form-control' );
				numberInput.wrap( '<div class="wpep-number-control wpep-number-empty"></div>' );
				numberInput.parent().append( window.wpepBuildNumberStepper() );
				window.wpepUpdateNumberFieldState( this );
			} );
		};

		window.wpepInitNumberFields();

		jQuery( document ).on( 'focus', 'form.wpep_payment_form .wpep-number-input', function () {
			jQuery( this ).closest( '.wpep-number-control' ).addClass( 'wpep-number-focused' );
		} );

		jQuery( document ).on( 'blur', 'form.wpep_payment_form .wpep-number-input', function () {
			jQuery( this ).closest( '.wpep-number-control' ).removeClass( 'wpep-number-focused' );
		} );

		jQuery( document ).on( 'input', 'form.wpep_payment_form .wpep-number-input', function () {
			window.wpepApplyNumberFieldErrorState( this, false );
			window.wpepUpdateNumberFieldState( this );
			var mount = window.wpepGetNumberFieldMount( this );
			mount.next( '.wpep-field-inline-error, .wpepError' ).each( function () {
				var errorNode = jQuery( this );
				if ( errorNode.find( '.wpep-field-error-text' ).text() === 'Please fill in the field' ) {
					errorNode.remove();
				}
			} );
		} );

		jQuery( document ).on( 'click', 'form.wpep_payment_form .wpep-number-step-up', function ( event ) {
			event.preventDefault();
			var numberInput = jQuery( this ).closest( '.wpep-number-control' ).find( '.wpep-number-input' ).first();
			if ( numberInput.length ) {
				window.wpepStepNumberField( numberInput, 1 );
			}
		} );

		jQuery( document ).on( 'click', 'form.wpep_payment_form .wpep-number-step-down', function ( event ) {
			event.preventDefault();
			var numberInput = jQuery( this ).closest( '.wpep-number-control' ).find( '.wpep-number-input' ).first();
			if ( numberInput.length ) {
				window.wpepStepNumberField( numberInput, -1 );
			}
		} );

		window.wpepPhoneCountries = [
			{ iso: 'gb', name: 'United Kingdom', dial: '+44' },
			{ iso: 'us', name: 'United States', dial: '+1' },
			{ iso: 'pk', name: 'Pakistan', dial: '+92' },
			{ iso: 'ca', name: 'Canada', dial: '+1' },
			{ iso: 'au', name: 'Australia', dial: '+61' },
			{ iso: 'in', name: 'India', dial: '+91' },
			{ iso: 'ae', name: 'United Arab Emirates', dial: '+971' },
			{ iso: 'sa', name: 'Saudi Arabia', dial: '+966' },
			{ iso: 'de', name: 'Germany', dial: '+49' },
			{ iso: 'fr', name: 'France', dial: '+33' },
			{ iso: 'es', name: 'Spain', dial: '+34' },
			{ iso: 'it', name: 'Italy', dial: '+39' },
			{ iso: 'nl', name: 'Netherlands', dial: '+31' },
			{ iso: 'be', name: 'Belgium', dial: '+32' },
			{ iso: 'ch', name: 'Switzerland', dial: '+41' },
			{ iso: 'at', name: 'Austria', dial: '+43' },
			{ iso: 'se', name: 'Sweden', dial: '+46' },
			{ iso: 'no', name: 'Norway', dial: '+47' },
			{ iso: 'dk', name: 'Denmark', dial: '+45' },
			{ iso: 'fi', name: 'Finland', dial: '+358' },
			{ iso: 'ie', name: 'Ireland', dial: '+353' },
			{ iso: 'nz', name: 'New Zealand', dial: '+64' },
			{ iso: 'sg', name: 'Singapore', dial: '+65' },
			{ iso: 'my', name: 'Malaysia', dial: '+60' },
			{ iso: 'id', name: 'Indonesia', dial: '+62' },
			{ iso: 'th', name: 'Thailand', dial: '+66' },
			{ iso: 'ph', name: 'Philippines', dial: '+63' },
			{ iso: 'jp', name: 'Japan', dial: '+81' },
			{ iso: 'kr', name: 'South Korea', dial: '+82' },
			{ iso: 'cn', name: 'China', dial: '+86' },
			{ iso: 'hk', name: 'Hong Kong', dial: '+852' },
			{ iso: 'bd', name: 'Bangladesh', dial: '+880' },
			{ iso: 'lk', name: 'Sri Lanka', dial: '+94' },
			{ iso: 'qa', name: 'Qatar', dial: '+974' },
			{ iso: 'kw', name: 'Kuwait', dial: '+965' },
			{ iso: 'bh', name: 'Bahrain', dial: '+973' },
			{ iso: 'om', name: 'Oman', dial: '+968' },
			{ iso: 'tr', name: 'Turkey', dial: '+90' },
			{ iso: 'br', name: 'Brazil', dial: '+55' },
			{ iso: 'mx', name: 'Mexico', dial: '+52' }
		];

		function wpepGetDefaultPhoneCountry() {
			var fallbackIso = 'us';
			var squareIso = '';

			if ( typeof wpep_local_vars !== 'undefined' && wpep_local_vars.square_country_iso ) {
				squareIso = String( wpep_local_vars.square_country_iso ).toLowerCase();
			}

			if ( squareIso ) {
				var matched = window.wpepPhoneCountries.filter( function ( country ) {
					return country.iso === squareIso;
				} );

				if ( matched.length ) {
					return matched[0];
				}
			}

			return window.wpepPhoneCountries.filter( function ( country ) {
				return country.iso === fallbackIso;
			} )[0];
		}

		function wpepCountryFlag( iso ) {
			return iso.toUpperCase().replace( /./g, function ( char ) {
				return String.fromCodePoint( 127397 + char.charCodeAt( 0 ) );
			} );
		}

		window.wpepGetPhoneValue = function ( field ) {
			var phoneInput = field.find( '.wpep-phone-number' ).first();
			var localValue = jQuery.trim( phoneInput.val() || '' );

			if ( localValue === '' ) {
				return '';
			}

			var dial = field.find( '.wpep-phone-country-trigger' ).data( 'dial' ) || '';
			return ( dial + ' ' + localValue ).trim();
		};

		window.wpepValidateTelField = function ( input, showEmptyError ) {
			var field = jQuery( input ).first().closest( '.tel-field' );
			var control = field.find( '.wpep-phone-control' ).first();
			var phoneInput = field.find( '.wpep-phone-number' ).first();

			if ( ! phoneInput.length ) {
				phoneInput = field.find( 'input[type="tel"]' ).first();
			}

			var value = jQuery.trim( phoneInput.val() || '' );
			var dialOnly = jQuery.trim( phoneInput.attr( 'placeholder' ) || '' );
			if ( value !== '' && dialOnly !== '' && value === dialOnly ) {
				value = '';
			}

			field.find( '.wpep-field-inline-error, .wpepError' ).remove();
			control.find( '.wpep-field-inline-error, .wpepError' ).remove();
			control.removeClass( 'wpep-phone-input-valid wpep-phone-input-error' );
			phoneInput.removeClass( 'wpep-phone-input-valid wpep-phone-input-error' );

			var mountAfter = control.length ? control : phoneInput;

			if ( value === '' ) {
				if ( showEmptyError ) {
					control.addClass( 'wpep-phone-input-error' );
					phoneInput.addClass( 'wpep-phone-input-error' );
					mountAfter.after( window.wpepCreateFieldError( 'Please fill in the field' ) );
					return false;
				}
				return true;
			}

			if ( !/^[0-9+\-\s()]{5,}$/.test( value ) ) {
				control.addClass( 'wpep-phone-input-error' );
				phoneInput.addClass( 'wpep-phone-input-error' );
				mountAfter.after( window.wpepCreateFieldError( 'Please enter a valid telephone number' ) );
				return false;
			}

			control.addClass( 'wpep-phone-input-valid' );
			phoneInput.addClass( 'wpep-phone-input-valid' );
			return true;
		};

		function wpepBuildPhoneCountryList( selectedIso ) {
			var list = jQuery( '<ul class="wpep-phone-country-list"></ul>' );
			var selected = selectedIso || 'us';

			jQuery.each( window.wpepPhoneCountries, function ( index, country ) {
				var item = jQuery(
					'<li class="wpep-phone-country-option' + ( country.iso === selected ? ' is-selected' : '' ) + '" data-iso="' + country.iso + '" data-dial="' + country.dial + '">' +
						'<span class="wpep-phone-flag">' + wpepCountryFlag( country.iso ) + '</span>' +
						'<span class="wpep-phone-country-name">' + country.name + '</span>' +
						'<span class="wpep-phone-country-dial">' + country.dial + '</span>' +
					'</li>'
				);
				list.append( item );
			} );

			return list;
		}

		jQuery( 'form.wpep_payment_form .tel-field input[type="tel"], form.wpep_payment_form .number-field input[data-label="Telephone"]' ).each( function () {
			var phoneInput = jQuery( this );

			if ( phoneInput.closest( '.wpep-phone-control' ).length ) {
				if ( ! phoneInput.parent().hasClass( 'wpep-phone-number-box' ) ) {
					phoneInput.wrap( '<div class="wpep-phone-number-box"></div>' );
				}
				return;
			}

			if ( phoneInput.attr( 'type' ) === 'number' ) {
				phoneInput.attr( 'type', 'tel' ).removeAttr( 'min max step' );
				phoneInput.closest( '.number-field' ).removeClass( 'number-field' ).addClass( 'tel-field' );
			}

			var field = phoneInput.closest( '.tel-field' );
			var selectedCountry = wpepGetDefaultPhoneCountry();
			var countryWrap = jQuery( '<div class="wpep-phone-country"></div>' );
			var trigger = jQuery(
				'<button type="button" class="wpep-phone-country-trigger" aria-expanded="false" aria-label="Select country">' +
					'<span class="wpep-phone-flag">' + wpepCountryFlag( selectedCountry.iso ) + '</span>' +
					'<i class="fa fa-chevron-down" aria-hidden="true"></i>' +
				'</button>'
			).data( 'iso', selectedCountry.iso ).data( 'dial', selectedCountry.dial );
			var panel = jQuery( '<div class="wpep-phone-country-panel"></div>' );

			phoneInput
				.addClass( 'wpep-phone-number' )
				.attr( 'type', 'tel' )
				.removeAttr( 'min max step' )
				.attr( 'placeholder', selectedCountry.dial );

			panel.append( wpepBuildPhoneCountryList( selectedCountry.iso ) );
			countryWrap.append( trigger, panel );
			phoneInput.wrap( '<div class="wpep-phone-number-box"></div>' );
			phoneInput.parent().wrap( '<div class="wpep-phone-control"></div>' );
			phoneInput.closest( '.wpep-phone-control' ).prepend( countryWrap );

			trigger.on( 'click', function ( event ) {
				event.preventDefault();
				var isOpen = countryWrap.hasClass( 'is-open' );
				jQuery( '.wpep-phone-country.is-open' ).removeClass( 'is-open' ).find( '.wpep-phone-country-trigger' ).attr( 'aria-expanded', 'false' );
				if ( ! isOpen ) {
					countryWrap.addClass( 'is-open' );
					trigger.attr( 'aria-expanded', 'true' );
				}
			} );

			panel.on( 'click', '.wpep-phone-country-option', function () {
				var option = jQuery( this );
				trigger
					.data( 'iso', option.data( 'iso' ) )
					.data( 'dial', option.data( 'dial' ) );
				trigger.find( '.wpep-phone-flag' ).text( wpepCountryFlag( option.data( 'iso' ) ) );
				panel.find( '.wpep-phone-country-option' ).removeClass( 'is-selected' );
				option.addClass( 'is-selected' );
				phoneInput.attr( 'placeholder', option.data( 'dial' ) );
				countryWrap.removeClass( 'is-open' );
				trigger.attr( 'aria-expanded', 'false' );
				window.wpepValidateTelField( phoneInput, false );
			} );
		} );

		jQuery( document ).on( 'click', function ( event ) {
			if ( ! jQuery( event.target ).closest( '.wpep-phone-country' ).length ) {
				jQuery( '.wpep-phone-country.is-open' ).removeClass( 'is-open' ).find( '.wpep-phone-country-trigger' ).attr( 'aria-expanded', 'false' );
			}
		} );

		jQuery( document ).on( 'blur input', 'form.wpep_payment_form .wpep-phone-number', function () {
			var isRequired = jQuery( this ).closest( '.form-group' ).hasClass( 'wpep-required' );
			window.wpepValidateTelField( this, isRequired && 'blur' === event.type );
		} );

		jQuery( ".selectedPlan input[type='radio']" ).change(
			function () {

				var radioValue = jQuery( this ).val();
				if (radioValue) {
					var form_id = jQuery( this ).parents( 'form' ).data( 'id' );
					
					if ( jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0 ) { 
						jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
						jQuery(`#wpep-coupons-${form_id}`).children().show();
					}
				
					if ( jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0 ) {
						jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
					}
					jQuery( '#wpep_quantity_' + form_id ).val( 1 );
					if ( undefined != jQuery( '#wpep_quantity_'+form_id ).val() ) {
						var amount_value_with_quantity = radioValue * jQuery( '#wpep_quantity_'+form_id ).val();
					} else {
						var amount_value_with_quantity = radioValue;
					}
					jQuery( 'form[data-id="' + form_id + '"] .display' ).text( amount_value_with_quantity );
					var selected_payment_tab = jQuery( `ul.wpep_tabs-${form_id} li.tab-link.current` ).data( 'tab' );
					if(selected_payment_tab == 'giftcard-'+form_id){
						jQuery(`#amount_display_${form_id}`).hide();
						if(jQuery('#giftcard_text_'+form_id).length == 0){
							jQuery('.wpep-single-form-'+form_id+' span' ).append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Giftcard</small>`);
						}
					} else {
						jQuery('#giftcard_text_'+form_id).remove();
						jQuery(`#amount_display_${form_id}`).show();
						// jQuery(`#amount_display_${current_form_id}`).text(jQuery(`#amount_display_${current_form_id}`).siblings('input[name="wpep-selected-amount"]').val());
					}
					jQuery( 'form[data-id="' + form_id + '"] .display' ).next().next( 'input[name="one_unit_cost"]' ).val( radioValue ).trigger('change');
					jQuery( 'form[data-id="' + form_id + '"] .display' ).next( 'input[name="wpep-selected-amount"]' ).val( amount_value_with_quantity ).trigger('change');
					//jQuery( '#one_unit_cost' ).val( radioValue.trim() );
					jQuery(`#wpep_coupon_applied_${form_id}`).hide();
					jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-submit-btn' ).removeClass( 'wpep-disabled' );
					jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-submit-btn' ).removeClass( 'wpep-disabled' );
				}
			}
		);

		function prepare_display_amount(currencyType, currency, val) {

			if (currencyType == 'symbol') {

				if (currency == 'USD') {
					currency = '$' + val;
				}

				if (currency == 'CAD') {
					currency = 'C$' + val;
				}

				if (currency == 'AUD') {
					currency = 'A$' + val;
				}

				if (currency == 'JPY') {
					currency = '¥' + val;
				}

				if (currency == 'GBP') {
					currency = '£' + val;
				}

			} else {

				currency = val + ' ' + currency;

			}

			return currency;

		}

		// Select the target node (in this case, .paynowDrop)
		var targetNode = document.querySelector('.paynowDrop');
		// Options for the observer (which mutations to observe)
		var config = { childList: true, subtree: true };

		// Callback function to execute when mutations are observed
		var callback = function(mutationsList, observer) {
			for (var mutation of mutationsList) {
				if (mutation.type === 'childList') {
					// The code you want to execute when DOM changes occur
					
					$selected_value = jQuery( '.selection' ).data( 'value' );
					var form_id     = jQuery( this ).parents( 'form' ).data( 'id' );

					if ( jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0 ) { 
						jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
						jQuery(`#wpep-coupons-${form_id}`).children().show();
					}

					if ( jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0 ) {
						jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
					}

					jQuery( 'form[data-id="' + form_id + '"] .display' ).text( $selected_value );
					var selected_payment_tab = jQuery( `ul.wpep_tabs-${form_id} li.tab-link.current` ).data( 'tab' );
					if(selected_payment_tab == 'giftcard-'+form_id){
						jQuery(`#amount_display_${form_id}`).hide();
						if(jQuery('#giftcard_text_'+form_id).length == 0){
							jQuery('.wpep-single-form-'+form_id+' span' ).append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Giftcard</small>`);
						}
					} else {
						jQuery('#giftcard_text_'+form_id).remove();
						jQuery(`#amount_display_${form_id}`).show();
						// jQuery(`#amount_display_${current_form_id}`).text(jQuery(`#amount_display_${current_form_id}`).siblings('input[name="wpep-selected-amount"]').val());
					}
					jQuery( 'form[data-id="' + form_id + '"] .display' ).next().next( 'input[name="one_unit_cost"]' ).val( $selected_value ).trigger('change');
					jQuery( 'form[data-id="' + form_id + '"] .display' ).next( 'input[name="wpep-selected-amount"]' ).val( $selected_value ).trigger('change');
					jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-' + current_form_id).removeClass( 'wpep-disabled' );
					jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-' + current_form_id).removeClass( 'wpep-disabled' );
					jQuery(`#wpep_coupon_applied_${form_id}`).hide();
					if (jQuery( '.paynowDrop option:selected' ).text() == "Other") {
						jQuery( 'form[data-id="' + form_id + '"] .showPayment' ).addClass( 'shcusIn' );
						jQuery( 'form[data-id="' + form_id + '"] .showPayment input' ).val( '' );
					} else {
						jQuery( 'form[data-id="' + form_id + '"] .showPayment' ).removeClass( 'shcusIn' );
						jQuery( 'form[data-id="' + form_id + '"] .showPayment input' ).val( '' );
					}
				}
			}
		};

		// Create an observer instance linked to the callback function
		var observer = new MutationObserver(callback);

		// Start observing the target node for configured mutations
		if (targetNode) {
			observer.observe(targetNode, config);
		}

		// To stop observing at some point, call observer.disconnect()
		// observer.disconnect();

		// Custom "Other" amount validation lives in wpep_paymentform.js (input + change).

		jQuery( '.minus-btn' ).on(
			'click',
			function (e) {
				e.preventDefault();
				var $this  = $( this );
				var $input = $this.closest( 'div' ).find( 'input' );
				var value  = parseFloat( $input.val() );

				if (value > 1) {
					value = value - 1;
				} else {
					value = 0;
				}

				$input.val( value );
			}
		);

		jQuery( '.plus-btn' ).on(
			'click',
			function (e) {
				e.preventDefault();
				var $this  = $( this );
				var $input = $this.closest( 'div' ).find( 'input' );
				var value  = parseFloat( $input.val() );

				if (value < 100) {
					value = value + 1;
				} else {
					value = 100;
				}

				$input.val( value );
			}
		);

		jQuery( '.like-btn' ).on(
			'click',
			function () {
				$( this ).toggleClass( 'is-active' );
			}
		);

		jQuery( "#btn-download" ).click(
			function () {
				$( this ).toggleClass( "downloaded" );
			}
		);


		function validateEmail(email) {
			var re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
			return re.test( String( email ).toLowerCase() );
		}

		jQuery( ".cardsBlock01 input[name$='savecards']" ).click(
			function () {
				var test = jQuery( this ).val();

				jQuery( "div.desc" ).hide();
				jQuery( "#cardContan" + test ).show();
			}
		);

		jQuery( ".custom-select" ).each(
			function() {

				var classes     = jQuery( this ).attr( "class" ),
				id              = jQuery( this ).attr( "id" ),
				name            = jQuery( this ).attr( "name" );
				var placeholder = 'Please Select';

				if (jQuery( this ).attr( "placeholder" ) !== undefined) {
					placeholder = jQuery( this ).attr( "placeholder" );
				}

				var template = '<div class="' + classes + '">';
				template    +=
				'<span class="custom-select-trigger">' +
				placeholder +
				"</span>";
				template    += '<div class="custom-options">';
				jQuery( this )
				.find( "option" )
				.each(
					function() {
						if(jQuery( this ).attr( "selected" ) !== undefined && jQuery( this ).val() !== '' ){
							template +=
							'<span class="custom-option selection' +
							'" data-value="' +
							jQuery( this ).attr( "value" ) +
							'">' +
							jQuery( this ).html() +
							"</span>";
						} else {
							template +=
							'<span class="custom-option ' +
							jQuery( this ).attr( "class" ) +
							'" data-value="' +
							jQuery( this ).attr( "value" ) +
							'">' +
							jQuery( this ).html() +
							"</span>";
						} 
					}
				);
				template += "</div></div>";

				jQuery( this ).wrap( '<div class="custom-select-wrapper"></div>' );
				jQuery( this ).hide();
				jQuery( this ).after( template );
				jQuery( this )
					.find( "option" )
					.each(
					function() {
						if(jQuery( this ).attr( "selected" ) !== undefined && jQuery( this ).val() !== '' ){
							jQuery( this ).addClass( "selection" );
							jQuery( this ).closest( '.custom-select-wrapper' ).find( '.custom-select-trigger' ).text(jQuery( this ).text());
							jQuery( this ).closest( '.custom-select-wrapper' ).find( '.custom-select.paynowDrop' ).addClass( 'has-selection' );
						}
					}
				);
			}
		);

		jQuery( ".custom-option:first-of-type" ).hover(
			function() {
				jQuery( this )
					.parents( ".custom-options" )
					.addClass( "option-hover" );
			},
			function() {
				jQuery( this )
					.parents( ".custom-options" )
					.removeClass( "option-hover" );
			}
		);
		jQuery( ".custom-select-trigger" ).on(
			"click",
			function() {
				jQuery( "html" ).one(
					"click",
					function() {
						jQuery( ".custom-select" ).removeClass( "opened" );
					}
				);
				jQuery( this )
				.parents( ".custom-select" )
				.toggleClass( "opened" );
				event.stopPropagation();
			}
		);
		jQuery( ".custom-option" ).on(
			"click",
			function() {
				var form_id = jQuery( this ).parents( 'form' ).data( 'id' );
				jQuery( this )
				.parents( ".custom-select-wrapper" )
				.find( "select" )
				.val( jQuery( this ).data( "value" ) );

				jQuery( this )
				.parents( ".custom-options" )
				.find( ".custom-option" )
				.removeClass( "selection" );

				jQuery( this ).addClass( "selection" );
				jQuery( this )
				.parents( ".custom-select" )
				.removeClass( "opened" );

				jQuery( this )
				.parents( ".custom-select" )
				.toggleClass( "has-selection", jQuery( this ).data( "value" ) !== "" && jQuery( this ).data( "value" ) != null );

				jQuery( this )
				.parents( ".custom-select" )
				.find( ".custom-select-trigger" )
				.text( jQuery( this ).text() );
				if ( jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0 ) { 
					jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
					jQuery(`#wpep-coupons-${form_id}`).children().show();
				}
				jQuery( '#wpep_quantity_'+form_id ).val( 1 )
				if ( jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0 ) {
					jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
				}
				if ( undefined != jQuery( '#wpep_quantity_'+form_id ).val() ) {
					var amount_value_with_quantity = jQuery( this ).data( "value" ) * jQuery( '#wpep_quantity_'+form_id ).val();
				} else {
					var amount_value_with_quantity = jQuery( this ).data( "value" );
				}
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next().next( 'input[name="one_unit_cost"]' ).val( jQuery( this ).data( "value" ) ).trigger('change');
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next( 'input[name="wpep-selected-amount"]' ).val( amount_value_with_quantity ).trigger('change');
				jQuery(`#wpep_coupon_applied_${form_id}`).hide();
				
			}
		);

		function wpepGetFileUploadDisplayText(files) {
			if (!files || files.length === 0) {
				return 'Select your file!';
			}
			if (files.length === 1) {
				return files[0].name;
			}
			return files[0].name + ' +' + (files.length - 1) + ' more';
		}

		function wpepMergeFiles(existingFiles, newFiles) {
			var merged = [];
			var seen = {};
			var allFiles = [];

			if (existingFiles && existingFiles.length) {
				allFiles = allFiles.concat(Array.from(existingFiles));
			}
			if (newFiles && newFiles.length) {
				allFiles = allFiles.concat(Array.from(newFiles));
			}

			allFiles.forEach(function (file) {
				var key = [file.name, file.size, file.lastModified].join('|');
				if (!seen[key]) {
					seen[key] = true;
					merged.push(file);
				}
			});

			return merged;
		}

		function wpepEscapeFileText(value) {
			return String(value).replace(/[&<>'"]/g, function (character) {
				return {
					'&': '&amp;',
					'<': '&lt;',
					'>': '&gt;',
					"'": '&#039;',
					'"': '&quot;'
				}[character];
			});
		}

		function wpepFormatFileSize(bytes) {
			if (bytes < 1024 * 1024) {
			return (bytes / 1024).toFixed(2) + ' KB';
			}
			return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
		}

		window.wpepSetFileUploadError = function (wrapper, message) {
			var fileWrapper = jQuery(wrapper);
			var fileInput = fileWrapper.find('.file-upload-field');
			fileInput.siblings('.wpepFileUploadValidationError').remove();
			if (message) {
				fileInput.after(window.wpepCreateFieldError(message).addClass('wpepFileUploadValidationError'));
			}
		};

		function wpepRenderFileUploadList(wrapper, files) {
			var list = wrapper.find('.file-upload-list');
			var html = '';
			Array.from(files || []).forEach(function (file, index) {
				var isImage = file.type && file.type.indexOf('image/') === 0;
				var icon = isImage ? '▧' : '▤';
				html += '<div class="file-upload-item" data-file-index="' + index + '">';
				html += '<span class="file-upload-item-icon" aria-hidden="true">' + icon + '</span>';
				html += '<div class="file-upload-item-details">';
				html += '<div class="file-upload-item-name">' + wpepEscapeFileText(file.name) + '</div>';
				html += '<div class="file-upload-item-size">' + wpepFormatFileSize(file.size) + '</div>';
				html += '</div>';
				html += '<button type="button" class="file-upload-remove" aria-label="Remove ' + wpepEscapeFileText(file.name) + '">&times;</button>';
				html += '</div>';
			});
			list.html(html);
			wrapper.toggleClass('is-selected', (files || []).length > 0);
		}

		function wpepValidateFileUploadSelection(wrapper, files) {
			var allowedExtensions = ['gif', 'jpg', 'jpeg', 'png', 'doc', 'pdf'];
			var maxFileSize = 60 * 1024 * 1024;
			var errorMessage = '';

			Array.from(files || []).some(function (file) {
				var parts = file.name.split('.');
				var extension = parts.length > 1 ? parts.pop().toLowerCase() : '';
				if (allowedExtensions.indexOf(extension) === -1) {
					errorMessage = 'File type not allowed.';
					return true;
				}
				if (file.size > maxFileSize) {
					errorMessage = 'File size should not exceed 60 MB.';
					return true;
				}
				return false;
			});

			wrapper.toggleClass('has-error', errorMessage !== '');
			window.wpepSetFileUploadError(wrapper, errorMessage);
			return errorMessage === '';
		}

		jQuery( ".file-upload-wrapper" ).on(
			"change",
			".file-upload-field",
			function () {
				var inputEl = this;
				var wrapper = jQuery( inputEl ).parent( ".file-upload-wrapper" );
				var currentSelection = inputEl.files || [];
				var finalFiles = currentSelection;

				if (inputEl.multiple) {
					var previousSelection = jQuery( inputEl ).data( 'wpepSelectedFiles' ) || [];
					finalFiles = wpepMergeFiles(previousSelection, currentSelection);

					if (typeof DataTransfer !== 'undefined') {
						var dataTransfer = new DataTransfer();
						finalFiles.forEach(function (file) {
							dataTransfer.items.add(file);
						});
						inputEl.files = dataTransfer.files;
						finalFiles = dataTransfer.files;
					}
				}

				jQuery( inputEl ).data( 'wpepSelectedFiles', Array.from(finalFiles || []) );
				wrapper.find('.wpepError').remove();
				wpepRenderFileUploadList(wrapper, finalFiles);
				wpepValidateFileUploadSelection(wrapper, finalFiles);
			}
		);

		jQuery( ".file-upload-wrapper" ).on(
			"click",
			".file-upload-dropzone",
			function () {
				var input = jQuery(this).siblings('.file-upload-field')[0];
				if (input) {
					input.click();
				}
			}
		);

		jQuery( ".file-upload-wrapper" ).on(
			"click",
			".file-upload-remove",
			function (event) {
				event.preventDefault();
				event.stopPropagation();
				var wrapper = jQuery(this).closest('.file-upload-wrapper');
				var inputEl = wrapper.find('.file-upload-field')[0];
				var files = Array.from(wrapper.find('.file-upload-field').data('wpepSelectedFiles') || []);
				var index = parseInt(jQuery(this).closest('.file-upload-item').attr('data-file-index'), 10);
				files.splice(index, 1);

				if (typeof DataTransfer !== 'undefined') {
					var dataTransfer = new DataTransfer();
					files.forEach(function (file) {
						dataTransfer.items.add(file);
					});
					inputEl.files = dataTransfer.files;
				}

				wrapper.find('.file-upload-field').data('wpepSelectedFiles', files);
				wpepRenderFileUploadList(wrapper, files);
				wpepValidateFileUploadSelection(wrapper, files);
			}
		);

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

		jQuery( ".otherpayment" ).click(
			function () {
				var form_id = jQuery( this ).parents( 'form' ).data( 'id' );
				jQuery( '.cp-apply' ).filter(function () {
					return jQuery( this ).val() === 'Remove';
				}).trigger( 'click' );
				jQuery( 'form[data-id="' + form_id + '"] .showPayment' ).addClass( 'shcusIn' );
				jQuery( 'form[data-id="' + form_id + '"] .display' ).empty();
				jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-submit-btn' ).addClass( 'wpep-disabled' );
				jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-submit-btn' ).addClass( 'wpep-disabled' );
				jQuery( 'form[data-id="' + form_id + '"] .showPayment input' ).val( '' );
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next().next( 'input[name="one_unit_cost"]' ).val( 0 ).trigger('change');
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next( 'input[name="wpep-selected-amount"]' ).val( 0 ).trigger('change');
			}
		);


		jQuery( '.paynow' ).click(
			function () {

				var form_id = jQuery( this ).parents( 'form' ).data( 'id' );
				
				if ( jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0 ) { 
					jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
					jQuery(`#wpep-coupons-${form_id}`).children().show();
				}

				if ( jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0 ) {
					jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
				}

				var selected_payment_tab = jQuery( `ul.wpep_tabs-${form_id} li.tab-link.current` ).data( 'tab' );
				if(selected_payment_tab == 'giftcard-'+form_id){
					jQuery(`#amount_display_${form_id}`).hide();
					if(jQuery('#giftcard_text_'+form_id).length == 0){
						jQuery('.wpep-single-form-'+form_id+' span' ).append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Giftcard</small>`);
					}
				} else {
					jQuery('#giftcard_text_'+form_id).remove();
					jQuery(`#amount_display_${form_id}`).show();
					// jQuery(`#amount_display_${current_form_id}`).text(jQuery(`#amount_display_${current_form_id}`).siblings('input[name="wpep-selected-amount"]').val());
				}
				var selectedAmountText = jQuery( this ).text().trim();
				var selectedAmountValue = parseFloat( selectedAmountText.replace( /[^0-9.]/g, '' ) );
				if ( isNaN( selectedAmountValue ) ) {
					selectedAmountValue = 0;
				}
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next().next( 'input[name="one_unit_cost"]' ).val( selectedAmountText ).trigger('change');
				jQuery( 'form[data-id="' + form_id + '"] .display' ).next( 'input[name="wpep-selected-amount"]' ).val( selectedAmountValue.toFixed( 2 ) ).trigger('change');
				//jQuery( '#one_unit_cost' ).val( jQuery( this ).text().trim() );
				jQuery( '#wpep_quantity_' + form_id ).val( 1 );
				jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-submit-btn' ).removeClass( 'wpep-disabled' );
				jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-submit-btn' ).removeClass( 'wpep-disabled' );

				jQuery( 'form[data-id="' + form_id + '"] .showPayment' ).removeClass( 'shcusIn' );
				var $otherAmount = jQuery( 'form[data-id="' + form_id + '"] .customPayment.otherPayment' );
				$otherAmount.val( '' ).removeClass( 'wpep-amount-input-error' );
				jQuery( 'form[data-id="' + form_id + '"] .valueCheckWpep' ).text( '' );

				// jQuery('#wpep_amount_'+form_id).val(jQuery(this).text().replace('$',''));
			}
		);
		
		jQuery('#wpep_personal_information input[type="checkbox"]').change(function() {
			if (jQuery(this).is(':checked')) {
				jQuery(this).val('1');
			} else {
				jQuery(this).val('0');
			}
		});

	}
);
