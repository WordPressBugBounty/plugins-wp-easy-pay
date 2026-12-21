let googlePay = {};
let afterpay = {};
let cashAppPay = {};
let applePay = {};
let recaptcha = '';
/* Free build: CAPTCHA/Turnstile implementation is Pro-only (Guideline 5). */
window.wpepTurnstileWidgets = {};
window.wpepInitTurnstile = function () {};
window.wpepScheduleTurnstileInit = function () {};

let payments = null;
let wpepPaymentsPromise = null;
let wpepCardInitQueue = Promise.resolve();

function wpepWait(ms) {
	return new Promise(function (resolve) {
		setTimeout(resolve, ms);
	});
}

function wpepSquareReady() {
	return !!(window.Square && typeof window.Square.payments === 'function');
}

function wpepFindSquareScript() {
	return document.getElementById('square_payment_form_external-js')
		|| document.querySelector('script[src*="squarecdn.com/v1/square.js"]');
}

function wpepSquareScriptUrl() {
	var script = wpepFindSquareScript();
	if (script && script.src) {
		return script.src;
	}
	if (typeof wpep_local_vars !== 'undefined' && wpep_local_vars.square_js_url) {
		return wpep_local_vars.square_js_url;
	}
	return '';
}

function wpepLatestSquareEntry(since) {
	if (!window.performance || !performance.getEntriesByType) {
		return null;
	}
	var entries = performance.getEntriesByType('resource').filter(function (entry) {
		return entry.name.indexOf('squarecdn.com/v1/square.js') !== -1 && entry.startTime >= since;
	});
	return entries.length ? entries[entries.length - 1] : null;
}

function wpepDropSquareScripts() {
	var nodes = document.querySelectorAll('#square_payment_form_external-js, script[src*="squarecdn.com/v1/square.js"]');
	for (var i = 0; i < nodes.length; i++) {
		if (nodes[i].parentNode) {
			nodes[i].parentNode.removeChild(nodes[i]);
		}
	}
}

function wpepInjectSquareScript(src) {
	return new Promise(function (resolve) {
		var script = document.createElement('script');
		script.src = src;
		script.async = false;
		script.onload = function () {
			// console.info('[wpep] square.js load event, Square=' + wpepSquareReady());
			resolve(wpepSquareReady());
		};
		script.onerror = function () {
			// console.warn('[wpep] square.js request failed');
			resolve(false);
		};
		document.head.appendChild(script);
	});
}

function wpepWaitForSquare(maxWaitMs) {
	var src = wpepSquareScriptUrl();
	// console.info('[wpep] waiting for Square', src || '(no url)');

	return new Promise(function (resolve) {
		var started = Date.now();
		var since = 0;
		var busy = false;
		var sawScriptAt = 0;

		function tick() {
			if (wpepSquareReady()) {
				// console.info('[wpep] Square ready in ' + (Date.now() - started) + 'ms');
				resolve(true);
				return;
			}
			if (Date.now() - started >= maxWaitMs) {
				// console.error('[wpep] Square.js not ready after ' + (Date.now() - started) + 'ms');
				resolve(false);
				return;
			}
			if (busy) {
				setTimeout(tick, 250);
				return;
			}

			var existing = wpepFindSquareScript();
			var entry = wpepLatestSquareEntry(since);
			var requestFailed = !!(entry && entry.responseEnd > 0);

			if (existing && !sawScriptAt) {
				sawScriptAt = Date.now();
			}

			if (existing && existing.getAttribute('data-wpep-watch') !== '1') {
				existing.setAttribute('data-wpep-watch', '1');
				existing.addEventListener('error', function () {
					// console.warn('[wpep] square.js error event after ' + (Date.now() - started) + 'ms');
					wpepDropSquareScripts();
				});
			}

			if (existing && !entry && document.readyState === 'complete' && sawScriptAt && Date.now() - sawScriptAt > 3000) {
				// console.warn('[wpep] square.js tag has no network activity, retrying');
				requestFailed = true;
			}

			if (!existing || requestFailed) {
				if (requestFailed) {
					// console.warn('[wpep] square.js did not initialize, retrying', entry ? entry.name : src);
					wpepDropSquareScripts();
					sawScriptAt = 0;
				}
				if (!src) {
					src = wpepSquareScriptUrl();
				}
				if (!src) {
					setTimeout(tick, 250);
					return;
				}
				busy = true;
				since = (window.performance && performance.now) ? performance.now() : 0;
				// console.info('[wpep] loading square.js', src);
				wpepInjectSquareScript(src).then(function (ok) {
					busy = false;
					if (!ok) {
						wpepDropSquareScripts();
						sawScriptAt = 0;
					}
					setTimeout(tick, ok ? 0 : 1000);
				});
				return;
			}

			setTimeout(tick, 250);
		}

		tick();
	});
}

async function wpepGetPayments() {
	if (!wpepIsSquareAccountConnected()) {
		throw new Error('Square account not connected');
	}

	if (payments) {
		return payments;
	}

	if (!wpepPaymentsPromise) {
		wpepPaymentsPromise = (async function () {
			if (!wpepSquareReady()) {
				await wpepWaitForSquare(120000);
			}
			if (!wpepSquareReady()) {
				throw new Error('Square.js failed to load in time');
			}
			payments = initializePayments(
				wpep_local_vars.square_application_id,
				wpep_local_vars.square_location_id_in_use
			);
			return payments;
		})().catch(function (err) {
			wpepPaymentsPromise = null;
			throw err;
		});
	}

	return wpepPaymentsPromise;
}

function wpepResetPayments() {
	payments = null;
	wpepPaymentsPromise = null;
}

async function wpepWaitForCardContainer(cardContainer) {
	var waited = 0;

	while (waited < 5000) {
		if (cardContainer.isConnected && cardContainer.getClientRects().length > 0) {
			return;
		}
		await wpepWait(50);
		waited += 50;
	}
}

async function wpepInitializeCardOnce(current_form_id) {
	var selector = '#card-container-' + current_form_id;
	var cardContainer = document.querySelector(selector);

	if (!cardContainer) {
		throw new Error('Card container missing');
	}

	await wpepWaitForCardContainer(cardContainer);

	var started = Date.now();
	var lastError;

	jQuery('.loader').hide();

	while (Date.now() - started < 120000) {
		try {
			var paymentsClient = await wpepGetPayments();
			var cardInstance = await paymentsClient.card();
			await cardInstance.attach(selector);
			return cardInstance;
		} catch (e) {
			lastError = e;
			// console.warn('[wpep] card init retry', e && e.message ? e.message : e);
			wpepResetPayments();
			cardContainer.innerHTML = '';
			await wpepWait(1000);
		}
	}

	throw lastError || new Error('Card iframe did not attach');
}

function wpepInitializeCard(current_form_id) {
	var run = wpepCardInitQueue.then(function () {
		return wpepInitializeCardOnce(current_form_id);
	});

	wpepCardInitQueue = run.then(function () {
		return undefined;
	}, function () {
		return undefined;
	});

	return run;
}

function wpepGetPaymentNonce(current_form_id) {
	var nonceField = jQuery('#theForm-' + current_form_id + ' input.wpep-payment-nonce-field');
	if (!nonceField.length) {
		nonceField = jQuery('form.wpep_payment_form[data-id="' + current_form_id + '"] input.wpep-payment-nonce-field');
	}
	if (nonceField.length) {
		return nonceField.val();
	}
	if (typeof wpep_local_vars !== 'undefined') {
		if (wpep_local_vars.wpep_payment_nonce) {
			return wpep_local_vars.wpep_payment_nonce;
		}
		if (wpep_local_vars.wp_payment_nonce) {
			return wpep_local_vars.wp_payment_nonce;
		}
	}
	return '';
}

function wpepCouponsEnabled() {
	if (typeof wpep_local_vars !== 'undefined' && typeof wpep_local_vars.wpep_coupons_enabled !== 'undefined') {
		return wpep_local_vars.wpep_coupons_enabled === 'on';
	}
	var formId = typeof wpep_local_vars !== 'undefined' ? wpep_local_vars.current_form_id : '';
	return jQuery('#wpep-coupons-' + formId).length > 0;
}

function wpepIsSquareAccountConnected() {
	if (typeof wpep_local_vars === 'undefined' || typeof wpep_local_vars.square_account_connected === 'undefined') {
		return true;
	}
	return wpep_local_vars.square_account_connected === true
		|| wpep_local_vars.square_account_connected === 1
		|| wpep_local_vars.square_account_connected === '1';
}

function wpepDisablePayWhenSquareDisconnected(formId) {
	if (wpepIsSquareAccountConnected()) {
		return false;
	}
	jQuery('#theForm-' + formId).find('.wpep-single-form-submit-btn, .wpep-wizard-form-submit-btn, #sq-creditcard').addClass('wpep-disabled');
	return true;
}

document.addEventListener('DOMContentLoaded', async function () {
	jQuery('.loader').hide();
	jQuery(document).on('click', '.form-wizard-next-btn', function () {
		var formId = jQuery(this).parents('form').data('id');
		window.wpepScheduleTurnstileInit(formId);
	});
	jQuery(document).on('click', '.wpep-popup-btn', function () {
		window.wpepScheduleTurnstileInit(jQuery(this).data('btn-id'));
	});
	jQuery('#cash_app_pay_v1_element').bind('click', function (e) {
		e.preventDefault();
		e.stopImmediatePropagation();
	});
	jQuery('.wizard-section').css('visibility', 'visible');
	jQuery('.parent-loader').remove();

	var wpep_paymentForm = {};


	if (jQuery('form.wpep_payment_form').length > 0) {
		jQuery('form.wpep_payment_form').each(
			async function () {
				var current_form_id = jQuery(this).data('id');
				var currency = jQuery(this).data('currency');
				let card;

				if (wpepDisablePayWhenSquareDisconnected(current_form_id)) {
					return;
				}

				if (wpep_local_vars.captcha_provider === 'turnstile') {
					window.wpepScheduleTurnstileInit(current_form_id);
				}

				calculate(current_form_id, currency);

				jQuery('.qty').keyup(function () {
					calculate(current_form_id, currency);
				});

				// Bind an event handler to the custom amount input field
				jQuery('.other-' + current_form_id).click(function () {
					let timeoutId;
					jQuery('.other-' + current_form_id).on('input', function () {
						var customAmount = jQuery(this).val();
						clearTimeout(timeoutId);
						timeoutId = setTimeout(function () {
							jQuery('.loader').show();
							jQuery(`#theForm-${current_form_id}`).find('input[name="one_unit_cost"]').val(customAmount);
							jQuery('#wpep-selected-amount-' + current_form_id).val(customAmount).trigger('change');
							jQuery('#wpep-single-form-' + current_form_id).click();
						}, 500);
					});
				});

				try {
					await wpepGetPayments();
				} catch (e) {
					console.error('Initializing Square payments failed', e);
					return;
				}

				const creditCardDisabled = wpep_local_vars.disable_credit_card === true
					|| wpep_local_vars.disable_credit_card === 1
					|| wpep_local_vars.disable_credit_card === '1';

				if (!creditCardDisabled) {
					try {
						jQuery('.loader').show();
						card = await wpepInitializeCard(current_form_id);
						jQuery('.wpep-single-form-' + current_form_id).click(async function (event) {
							event.preventDefault();
							var current_form_id = jQuery(this).parents('form').data('id');
							paymentButtonClicked(event, card, current_form_id, currency);
						});

						jQuery('.wpep-wizard-form-' + current_form_id).click(async function (event) {
							event.preventDefault();
							var current_form_id = jQuery(this).parents('form').data('id');
							paymentButtonClicked(event, card, current_form_id, currency);
						});
						jQuery('.loader').hide();
					} catch (e) {
						jQuery('.loader').hide();
						console.error('Initializing Card failed', e);
					}
				}

				if (wpep_local_vars.afterpay == 'on') {

					afterpay = displayAfterPay(payments, current_form_id, currency);

					if (afterpay !== undefined) {
						const afterpayButton = document.getElementById('afterpay-button-' + current_form_id);
						// if(jQuery('#afterpay-'+current_form_id).is(':visible')){
						afterpayButton.addEventListener('click', async function (event) {

							card = '';
							var res = false;
							res = paymentButtonClicked(event, card, current_form_id, currency);
							if (res || wpep_local_vars.wpep_show_wizard == 'on') {
								await handlePaymentMethodSubmission(event, afterpay, current_form_id, currency, false);
							} else {
								event.preventDefault();
								event.stopImmediatePropagation();
							}
						});
						// }
					}

				}

				if (wpep_local_vars.cashapp == 'on') {

					cashAppPay = displayCashApp(payments, current_form_id, currency);

					jQuery('#cash-app-pay-' + current_form_id).on('click', function (ee) {
						card = '';
						var res = paymentButtonClicked(event, card, current_form_id, currency);

						if (res || wpep_local_vars.wpep_show_wizard == 'on') {
							cashAppPay.addEventListener('ontokenization', function (event) {
								const { tokenResult, error } = event.detail;
								if (error) {
									// developer handles error
								} else if (tokenResult.status === 'OK') {
									if (res || wpep_local_vars.wpep_show_wizard == 'on') {
										jQuery("#theForm-" + current_form_id).append(jQuery('<div />').attr('class', 'wpepLoader').html('<div class="initial-load-animation"><div class="payment-image icomoonLib"><span class="icon-pay"></span></div><div class="loading-bar"><div class="blue-bar"></div></div></div>'));
										handlePaymentMethodSubmission(event, cashAppPay, current_form_id, currency, tokenResult.token, 'cashapp');
									}
								}

							});
						} else {
							ee.preventDefault();
							ee.stopImmediatePropagation();
						}


					});
				}
				async function initializeACH(payments) {
					let redirectURI = 'https://development-cloud.local/421-2/';
					let transactionId = 'wpeasypay-01';
					const ach = await payments.ach({ redirectURI, transactionId });
					return ach;
				}

				if (wpep_local_vars.achDebit == 'on') {
					try {
						let ach = await initializeACH(payments);
						const achButton = document.getElementById('ach-button-' + current_form_id);
						if (achButton) {
						achButton.addEventListener('click', async function (event) {
							event.preventDefault();

							card = '';

							const paymentForm = document.getElementById('theForm-' + current_form_id);
							const achOptions = getACHOptions(paymentForm, current_form_id);
							ach.addEventListener(
								`ontokenization`, function (event) {
									const { tokenResult, error } = event.detail;
									if (error) {
										// add code here to handle errors
									}
									else if (tokenResult.status === `OK`) {
										handlePaymentMethodSubmission(event, ach, current_form_id, currency, tokenResult.token, 'ach', achOptions);
									}
								}
							);
							var res = paymentButtonClicked(event, card, current_form_id, currency);
							if (res || wpep_local_vars.wpep_show_wizard == 'on') {
								await handlePaymentMethodSubmission(event, ach, current_form_id, currency, false, 'ach', achOptions);
								// ACH with the `accountHolderName` as an option.
							}
						});
						}
					} catch (e) {
						console.error('Initializing ACH failed', e);
					}
				}

			}
		);
	}

	function validateRecaptcha(current_form_id) {
		return true;
	}

	jQuery('#terminialpay-button').on('click', function (e) {
		e.preventDefault();
		card = '';
		var current_form_id = jQuery(this).parents('form').data('id');
		var first_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val();
		var last_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val();
		var email = jQuery("#theForm-" + current_form_id + " input[name='wpep-email-field']").val();

		currency = jQuery('.wpep_payment_form').data('currency');
		var res = paymentButtonClicked(event, card, current_form_id, currency);

		if (!validateRecaptcha(current_form_id)) {
			return;
		}

		if (res) {
			var amount = jQuery('#amount_display_' + current_form_id).text();
			amount = amount.trim();
			amount = amount.replace(wpep_local_vars.wpep_currency_symbol, "");
			var adata = {
				action: 'wpep_pay_pos_terminal',
				id: current_form_id,
				first_name: first_name,
				last_name: last_name,
				last_name: email,
				amount: amount,
			}
			jQuery.ajax({
				url: wpep_local_vars.ajax_url,
				type: "POST",
				dataType: "json",
				data: adata,
				success: function (response) {
					jQuery('#terminialpay-button').prop('disabled', true);
					jQuery('#terminialpay-button').prop('disabled', true).css('cursor', 'not-allowed');
					jQuery('.loader').show();
					var aj_status = 0;
					var refreshId = setInterval(function () {
						aj_status = aj_status + 1;
						var formData = {
							action: 'wpep_check_pay_terminal',
							checkout_id: response.checkout.id,
							t_status: response.checkout.status,
							id: current_form_id,
						}
						jQuery.ajax({
							url: wpep_local_vars.ajax_url,
							'type': 'GET',
							'data': formData,
							'success': function (response) {
								var response_json = JSON.parse(response);

								if (response_json.result_info.checkout.status == 'COMPLETED') {
									clearInterval(refreshId);

									jQuery(`#theForm-${current_form_id}`).append(`<input type="hidden" id="wpep-checkout-id-${current_form_id}" name="wpep-checkout-id-${current_form_id}" value="${response_json.result_info.checkout.id}" />`);

									var token = 'cnon:customer-card-id-ok';
									createPayment(token, current_form_id, currency, false, false, recaptcha);

									// completepym(refreshId);
								} else {
									console.error('Card id error: ', response_json.result_info.checkout.status);
									this.disabled = false;
									aj_status = 0;
								}
							},
						})
					}, 5000)
				}
			});
		}
	});
	function getBillingContact(form, current_form_id) {
		return {
			givenName: jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val(),
			familyName: jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val(),
		};
	}

	function getACHOptions(form, current_form_id) {
		var amount = jQuery('#amount_display_' + current_form_id).text();
		if (wpep_local_vars.currencySymbolType == 'code') {
			amount = amount.trim();
			amount = amount.split(' ');
			amount = amount[0];
			amount = amount.replace(wpep_local_vars.wpep_square_currency_new + " ", "");
		} else {
			amount = amount.trim();
			amount = amount.split(' ');
			amount = amount[0];
			amount = amount.replace(wpep_local_vars.wpep_currency_symbol, "");
		}
		amount = parseFloat(amount.replace(",", ""));
		const billingContact = getBillingContact(form, current_form_id);
		const accountHolderName = `${billingContact.givenName} ${billingContact.familyName}`;
		return {
			accountHolderName,
			intent: 'CHARGE',
			total: {
				amount: amount * 100,
				currencyCode: wpep_local_vars.wpep_square_currency_new
			},
		};
	}


	function send_payment_request(data, current_form_id) {
		jQuery.post(
			wpep_local_vars.ajax_url,
			data,
			function (response) {

				var json_response = JSON.parse(response);

				if ('success' == json_response.status) {

					var form_id = current_form_id;
					var current = jQuery('form[data-id="' + form_id + '"]');
					var next = jQuery('form[data-id="' + form_id + '"]');
					var currentActiveStep = current.find('.form-wizard-steps .active');
					next.find('.wizard-fieldset').removeClass("show", "400");
					currentActiveStep.removeClass('active').addClass('activated').next().addClass('active', "400");
					next.find('.wizard-fieldset.orderCompleted').addClass("show wpep-ptb-150", "400");
					next.find('.wpep-popup').addClass('completed');
					next.find('.wizard-fieldset.orderCompleted').siblings().remove();

					jQuery('html, body').animate(
						{
							scrollTop: jQuery("#theForm-" + form_id).offset().top - 50
						},
						800,
						function () {
							window.location.hash = '#';
						}
					);
					if (current.data('redirection') == 'http://Yes' || current.data('redirection') == 'Yes') {
						var counter = parseInt(current.data('delay'));

						current.find('#counter').text(counter);

						if (current.data('redirectionurl') != '') {

							setInterval(
								function () {
									counter--;
									if (counter >= 0) {
										span = document.getElementById("counter-" + form_id);
										span.innerHTML = counter;
									}

									if (counter === 0) {
										window.location.href = current.data('redirectionurl');
										clearInterval(counter);
									}

								},
								1000
							);

						} else {

							setInterval(
								function () {
									counter--;
									if (counter >= 0) {
										span = document.getElementById("counter-" + form_id);
										span.innerHTML = counter;
									}

									if (counter === 0) {
										location.reload();
										clearInterval(counter);
									}

								},
								1000
							);
						}
					} else {
						current.find('small.counterText').remove();
					}

				} else {

					var json_response = JSON.parse(response);

					jQuery("#theForm-" + current_form_id + " .paymentsBlocks-" + current_form_id).prepend('<div class="wpep-alert wpep-alert-danger wpep-alert-dismissable"><a href="#" data-dismiss="alert" class="wpep-alert-close">×</a>' + json_response.detail + '</div>');
					jQuery('html, body').animate(
						{
							scrollTop: jQuery("#theForm-" + current_form_id + " .paymentsBlocks-" + current_form_id).offset().top
						},
						800,
						function () {
							window.location.hash = '#';
						}
					);

				}
			}
		).done(
			function () {
				jQuery('.wpepLoader').remove();
			}
		);

	}

	// Call this function to send a payment token, buyer name, and other details
	// to the project server code so that a payment can be created with 
	// Payments API
	async function createPayment(token, current_form_id, currency, cof, verifyToken = false, recaptcha) {
		var first_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val();
		var last_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val();
		var email = jQuery("#theForm-" + current_form_id + " input[name='wpep-email-field']").val();
		var rawAmount = jQuery('input[name="wpep-selected-amount"]').val() || jQuery('#amount_display_' + current_form_id).text();
		var amount = parseFloat(String(rawAmount).replace(/[^0-9.]/g, ''));
		if (isNaN(amount)) {
			amount = 0;
		}

		var payment_type = jQuery('#wpep_payment_form_type_' + current_form_id).val();
		var payment_source = jQuery('.tab-content-' + current_form_id + '.current').attr('id');
		var form_values = [];
		var selectedCheckbox = [];
		var checkLabel = '';


		if (jQuery('#theForm-' + current_form_id).find('input[type="checkbox"]').length > 0) {
			var checkboxName = jQuery('#theForm-' + current_form_id + ' input[type="checkbox"]').attr('name');
			if (checkboxName != undefined) {
				jQuery('form[data-id="' + current_form_id + '"] input[name="' + checkboxName + '"]').each(
					function () {
						checkLabel = jQuery(this).data('main-label');
						if (jQuery(this).is(':checked')) {
							selectedCheckbox.push(jQuery(this).val());
						}
					}
				);
			}

		}

		form_values.push(
			{
				label: checkLabel,
				value: selectedCheckbox.join(", ")
			});

		var product_label = [];
		var product_price = [];
		var product_qty = [];
		var product_cost = [];
		var product_id = [];
		if (jQuery('.product_label').length > 0) {
			jQuery('.product_label').each(
				function (key, value) {
					var item_display = jQuery(this).closest('.wpItem').css('display') == 'none' ? 'no' : 'yes';
					if ('yes' == item_display) {
						product_label.push(jQuery(value).text().trim());
					}
				}
			);
			jQuery('.price').each(
				function (key, value) {

					var item_display = jQuery(this).closest('.wpItem').css('display') == 'none' ? 'no' : 'yes';

					if ('yes' == item_display) {
						product_price.push(jQuery(value).val());
					}
				}
			);
			jQuery('.qty').each(
				function (key, value) {
					var item_display = jQuery(this).closest('.wpItem').css('display') == 'none' ? 'no' : 'yes';

					if ('yes' == item_display) {
						if ('' !== jQuery(value).val()) {
							product_qty.push(jQuery(value).val());
						}
					}
				}
			);
			jQuery('.cost').each(
				function (key, value) {
					var item_display = jQuery(this).closest('.wpItem').css('display') == 'none' ? 'no' : 'yes';
					if ('yes' == item_display) {
						product_cost.push(jQuery(value).val());
					}
				}
			);
			jQuery('.wpep_square_product_id').each(
				function (key, value) {
					var item_display = jQuery(this).closest('.wpItem').css('display') == 'none' ? 'no' : 'yes';
					if ('yes' == item_display) {
						product_id.push(jQuery(value).val());
					}
				}
			);
		} else if (jQuery('.subscriptionPlan').length > 0) {
			if (jQuery('.radio_amount').length > 0) {
				product_label.push(jQuery('input[name="radio-name"]:checked').attr("data-label"));
				product_price.push(jQuery('input[name="radio-name"]:checked').val());
				var p_price = jQuery('input[name="radio-name"]:checked').val() * jQuery('#wpep_quantity_' + current_form_id).val();
				product_cost.push(p_price);
				if (undefined != jQuery('#wpep_quantity_' + current_form_id).val()) {
					product_qty.push(jQuery('#wpep_quantity_' + current_form_id).val());
				} else {
					product_qty.push(1);
				}
			}
		} else if (jQuery('.paynowDrop').length > 0) {
			if (jQuery('.custom-option').length > 0) {
				jQuery('.custom-option').each(
					function (key, value) {
						if (jQuery(value).hasClass('selection')) {
							product_label.push(jQuery(value).text());
							var p_price = jQuery(value).attr("data-value") * jQuery('#wpep_quantity_' + current_form_id).val();
							product_price.push(jQuery(value).attr("data-value"));
							product_cost.push(p_price);
							if (undefined != jQuery('#wpep_quantity_' + current_form_id).val()) {
								product_qty.push(jQuery('#wpep_quantity_' + current_form_id).val());
							} else {
								product_qty.push(1);
							}
						}
					}
				);
			}
		} else if (jQuery('.paymentSelect').length > 0) {
			var cc;
			if (wpep_local_vars.currencySymbolType == 'code') {
				cc = wpep_local_vars.wpep_square_currency_new;
			} else {
				cc = wpep_local_vars.wpep_currency_symbol;
			}
			if (jQuery('.selection').length > 0) {
				product_label.push('Custom Amount');
				var p_price = jQuery("label[for='" + jQuery("input[name='doller']:checked").attr("id") + "']").text().trim()
				var pp_price = p_price.replace('$', '');
				var p_cost = parseFloat(pp_price) * parseFloat(jQuery('#wpep_quantity_' + current_form_id).val());

				var otherAmountCost = jQuery('input#gross_total-' + current_form_id).val().replace(/,/g, "");

				if (pp_price == 'Other' || pp_price == '') {
					product_price.push(otherAmountCost);
					product_cost.push(p_cost);
				} else {
					product_price.push(pp_price);
					product_cost.push(p_cost);
				}

				if (undefined != jQuery('#wpep_quantity_' + current_form_id).val()) {
					product_qty.push(jQuery('#wpep_quantity_' + current_form_id).val());
				} else {
					product_qty.push(1);
				}
			}
		}
		var products_data = {};
		jQuery.each(
			product_label,
			function (key, value) {

				var tmp_product_data = {};
				tmp_product_data.label = product_label[key];
				tmp_product_data.quantity = product_qty[key];
				tmp_product_data.price = product_price[key];
				tmp_product_data.cost = product_cost[key];
				tmp_product_data.id = product_id[key];

				products_data[key] = tmp_product_data;

			}
		);

		products_data = JSON.stringify(products_data);

		if (jQuery('#theForm-' + current_form_id).find('.wpep-form-radio-btn').length > 0) {
			var radioName = jQuery('#theForm-' + current_form_id + ' .wpep-form-radio-btn').attr('name');
			if (radioName != undefined) {
				jQuery('form[data-id="' + current_form_id + '"] .wpep-form-radio-btn').each(
					function () {

						if (jQuery(this).is(':checked')) {
							form_values.push(
								{
									label: jQuery(this).data('main-label'),
									value: jQuery(this).val()
								}
							);
						}

					}
				);
			}
		}

		form_values.push(
			{
				label: 'Line Items',
				value: products_data
			}
		);


		jQuery('.radio_amount').each(function () {

			if (jQuery(this).is(':checked')) {

				form_values.push(
					{
						label: jQuery(this).data('label'),
						value: jQuery(this).val()
					}
				);

			}

		});

		jQuery('form[data-id="' + current_form_id + '"] input[type="date"]').each(
			function () {

				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}

			}
		);

		jQuery('form[data-id="' + current_form_id + '"] input[type="number"]').each(
			function () {
				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}
			}
		);

		jQuery('form[data-id="' + current_form_id + '"] select').each(
			function () {

				var selMulti = jQuery.map(
					jQuery('form[data-id="' + current_form_id + '"] select option:selected'),
					function (el, i) {
						return jQuery(el).text();
					}
				);

				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: selMulti.join(", ")
						}
					);
				}

			}
		);

		jQuery('form[data-id="' + current_form_id + '"] input[type="text"]').each(
			function () {

				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}
			}
		);

		jQuery('form[data-id="' + current_form_id + '"] textarea').each(
			function () {

				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}

			}
		);

		jQuery('form[data-id="' + current_form_id + '"] input[type="email"]').each(
			function () {

				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}

			}
		);

		jQuery('form[data-id="' + current_form_id + '"] input[type="tel"]').each(
			function () {
				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					var telField = jQuery(this).closest('.tel-field');
					var telValue = typeof window.wpepGetPhoneValue === 'function' && telField.length
						? window.wpepGetPhoneValue(telField)
						: jQuery(this).val();

					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: telValue
						}
					);
				}
			}
		);

		jQuery('form[data-id="' + current_form_id + '"] .wpep-password-input, form[data-id="' + current_form_id + '"] input[type="password"]').each(
			function () {
				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}
			}
		);

		jQuery('form[data-id="' + current_form_id + '"] input[type="color"]').each(
			function () {
				if (jQuery(this).data('label') !== '' && typeof jQuery(this).data('label') !== 'undefined') {
					form_values.push(
						{
							label: jQuery(this).data('label'),
							value: jQuery(this).val()
						}
					);
				}
			}
		);
		var amount_display = jQuery('#amount_display_' + current_form_id).text();
		var amount_display_neat = amount_display.replace(/\s/g, '');
		form_values.push(
			{
				label: 'total_amount',
				value: amount_display_neat
			}
		);

		var quantity_id = '#wpep_quantity_' + current_form_id;
		if (undefined != jQuery(quantity_id).val()) {
			form_values.push(
				{
					label: 'quantity',
					value: jQuery(quantity_id).val()
				}
			);
		}
		// check if discount applied or not
		if (jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).length > 0) {
			var discount = jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).val();
		} else {
			var discount = 0;
		}
		// var recaptcha = '';
		// if(wpep_local_vars.enable_recaptcha == 'on' && wpep_local_vars.recaptcha_version == 'v2'){
		// 	var recaptcha = grecaptcha.getResponse()
		// }
		// else if(wpep_local_vars.enable_recaptcha == 'on' && wpep_local_vars.recaptcha_version == 'v3'){
		// 	var recaptcha = jQuery('#wpep_recaptcha').val();

		// }

		wpepValidateFormSubmitButton();

		var data = {
			'action': 'wpep_payment_request',
			'nonce': token,
			'first_name': first_name,
			'last_name': last_name,
			'email': email,
			'discount': discount,
			'amount': amount,
			'base_amount': jQuery('#theForm-' + current_form_id + ' input[name="one_unit_cost"]').val()
				|| jQuery('#theForm-' + current_form_id + ' input[name="gross_total"]').val() || amount,
			'coupon_code': jQuery('#theForm-' + current_form_id + ' input[name="wpep-coupon"]').val() || '',
			'save_card': jQuery('#saveCardLater').is(':checked'),
			'save_customer_id': jQuery('#wpep_square_customer_id').val(),
			'payment_type': payment_type,
			'customer_recurring_enabled': jQuery('#customer_recurring_enabled_' + current_form_id).val() || 'false',
			'payment_source': payment_source,
			'payment_tcheckoutid': jQuery('#wpep-checkout-id-' + current_form_id).val(),
			'current_form_id': current_form_id,
			'form_values': form_values,
			'currency': currency,
			'card_on_file': cof,
			'buyer_verification': verifyToken,
			'wpep_payment_nonce': wpepGetPaymentNonce(current_form_id),
			'wp_payment_nonce': wpepGetPaymentNonce(current_form_id),
			'wp_payment_recapcha': recaptcha
		};

		if (wpep_local_vars.wpep_square_amount_type == 'tabular_layout_for_square') {
			var square_product_validation = {
				'action': 'wpep_square_product_validation_request',
				'form_values': form_values,
				'form_id': current_form_id,
				'wpep_payment_nonce': wpepGetPaymentNonce(current_form_id),
				'wp_payment_nonce': wpepGetPaymentNonce(current_form_id),
			};
			jQuery.ajax({
				url: wpep_local_vars.ajax_url,
				type: 'post',
				data: square_product_validation,
				success: function (response) {
					var square_pro_validation = JSON.parse(response);
					if (square_pro_validation.status == 'success') {
						if (undefined !== jQuery('#wpep_file_upload_field')[0]) {
							var files = jQuery('#wpep_file_upload_field')[0].files;

							if (undefined !== files && files.length > 0) {
								var fd = new FormData();
								for (var index = 0; index < files.length; index++) {
									fd.append('file[]', files[index]);
								}
								fd.append('file_upload', 'true');
								fd.append('action', 'wpep_file_upload');
								fd.append('wpep_payment_nonce', wpepGetPaymentNonce(current_form_id));
								fd.append('wp_payment_nonce', wpepGetPaymentNonce(current_form_id));

								jQuery.ajax({
									url: wpep_local_vars.ajax_url,
									type: 'post',
									data: fd,
									contentType: false,
									processData: false,
									success: function (response) {
										var parsed_response = JSON.parse(response);
										if (parsed_response.hasOwnProperty('error')) {
											jQuery("#theForm-" + current_form_id + " .paymentsBlocks-" + current_form_id).prepend('<div class="wpep-alert wpep-alert-danger wpep-alert-dismissable"><a href="#" data-dismiss="alert" class="wpep-alert-close">×</a>' + parsed_response.error + '</div>');
											jQuery('.wpepLoader').remove();

										} else {
											var uploadedUrls = parsed_response.uploaded_file_urls || [];
											if (uploadedUrls.length === 0 && parsed_response.uploaded_file_url) {
												uploadedUrls = [parsed_response.uploaded_file_url];
											}
											wpep_file_upload_url(uploadedUrls);
											saveFileUploadUrlToSession(uploadedUrls, data, current_form_id);
										}
									}
								});
							} else {
								send_payment_request(data, current_form_id);
							}
						} else {
							send_payment_request(data, current_form_id);
						}
					} else {
						jQuery.each(square_pro_validation.result, function (productId, details) {
							if (details.status == 'failed') {
								jQuery('#stock_' + productId).html('');
								if (details.stock == 0) {
									jQuery('#stock_' + productId).html('Out of stock');
								} else {
									jQuery('#stock_' + productId).html('Available stock count (' + details.stock + ')');
								}
								jQuery('#stock_' + productId).show();
							} else {
								jQuery('#stock_' + productId).html('');
								jQuery('#stock_' + productId).hide();
							}
						})
						jQuery('html, body').animate(
							{
								scrollTop: jQuery("#theForm-" + current_form_id + " .shopping-cart").offset().top
							},
							800,
							function () {
								window.location.hash = '#';
							}
						);
						jQuery('.wpepLoader').remove();
					}
				}
			});
		} else {
			if (undefined !== jQuery('#wpep_file_upload_field')[0]) {
				var files = jQuery('#wpep_file_upload_field')[0].files;

				if (undefined !== files && files.length > 0) {
					var fd = new FormData();
					for (var index = 0; index < files.length; index++) {
						fd.append('file[]', files[index]);
					}
					fd.append('file_upload', 'true');
					fd.append('action', 'wpep_file_upload');
					fd.append('wpep_payment_nonce', wpepGetPaymentNonce(current_form_id));
					fd.append('wp_payment_nonce', wpepGetPaymentNonce(current_form_id));

					jQuery.ajax({
						url: wpep_local_vars.ajax_url,
						type: 'post',
						data: fd,
						contentType: false,
						processData: false,
						success: function (response) {
							var parsed_response = JSON.parse(response);
							if (parsed_response.hasOwnProperty('error')) {
								jQuery("#theForm-" + current_form_id + " .paymentsBlocks-" + current_form_id).prepend('<div class="wpep-alert wpep-alert-danger wpep-alert-dismissable"><a href="#" data-dismiss="alert" class="wpep-alert-close">×</a>' + parsed_response.error + '</div>');
								jQuery('.wpepLoader').remove();

							} else {
								var uploadedUrls = parsed_response.uploaded_file_urls || [];
								if (uploadedUrls.length === 0 && parsed_response.uploaded_file_url) {
									uploadedUrls = [parsed_response.uploaded_file_url];
								}
								wpep_file_upload_url(uploadedUrls);
								saveFileUploadUrlToSession(uploadedUrls, data, current_form_id);
							}
						}
					});
				} else {
					send_payment_request(data, current_form_id);
				}
			} else {
				send_payment_request(data, current_form_id);
			}
		}

		function saveFileUploadUrlToSession(fileUrl, data, formId) {
			jQuery.ajax({
				url: wpep_local_vars.ajax_url,
				type: 'post',
				data: {
					action: 'wpep_save_file_upload_url',
					file_url: fileUrl,
					data: data,
					form_id: formId,
					wpep_payment_nonce: wpepGetPaymentNonce(formId)
				},
				success: function (response) {
					send_payment_request(data, formId);
				}
			});
		}
		function wpep_file_upload_url(urls) {
			var uploadedUrlValue = urls;
			if (Array.isArray(urls)) {
				uploadedUrlValue = urls.join(', ');
			}
			form_values.push(
				{
					label: 'Uploaded URL',
					value: uploadedUrlValue
				}
			);
		}


	}




	// This function tokenizes a payment method. 
	// The ‘error’ thrown from this async function denotes a failed tokenization,
	// which is due to buyer error (such as an expired card). It is up to the
	// developer to handle the error and provide the buyer the chance to fix
	// their mistakes.
	async function tokenize(paymentMethod, current_form_id, method, options = false) {

		var amount = jQuery('input[name="wpep-selected-amount"]').val();

		if (isNaN(amount)) {
			amount = amount.replace(wpep_local_vars.wpep_currency_symbol, "");
		}

		var first_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val();
		var last_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val();
		var email = jQuery("#theForm-" + current_form_id + " input[name='wpep-email-field']").val();
		var payment_type = jQuery('#wpep_payment_form_type_' + current_form_id).val();
		var save_card_later = jQuery('#saveCardLater').is(':checked');

		if (payment_type == 'subscription' || save_card_later == true || wpepIsOtrRecurringEnabled(current_form_id)) {
			var intent = 'STORE';
		} else {
			var intent = 'CHARGE';
		}

		var amountText = jQuery('small.display').text();
		var amountValue = amountText.match(/[\d,.]+/)[0];

		const verificationDetails = {
			billingContact: {
				familyName: last_name,
				givenName: first_name,
				email: email,
			},
			intent: intent,
			customerInitiated: true,
			sellerKeyedIn: false,
		};
		if (intent === 'CHARGE') {
			verificationDetails.amount = amountValue.replace(/,/g, "")
			verificationDetails.currencyCode = wpep_local_vars.wpep_square_currency_new;
		}

		let tokenResult;
		if (method === 'ach') {
			tokenResult = await paymentMethod.tokenize(options);
		} else {
			tokenResult = await paymentMethod.tokenize(verificationDetails);
		}
		// const tokenResult = await paymentMethod.tokenize(verificationDetails);

		if (tokenResult.status === 'OK') {
			return tokenResult.token;
		} else {
			let errorMessage = `Tokenization failed-status: ${tokenResult.status}`;
			if (tokenResult.errors) {
				errorMessage += ` and errors: ${JSON.stringify(
					tokenResult.errors
				)}`;
			}
			jQuery('.wpepLoader').remove();
			throw new Error(errorMessage);
		}
	}

	async function handlePaymentMethodSubmission(event, paymentMethod, current_form_id, currency, token = false, method = null, achOptions = null) {

		jQuery("#theForm-" + current_form_id).append(jQuery('<div />').attr('class', 'wpepLoader').html('<div class="initial-load-animation"><div class="payment-image icomoonLib"><span class="icon-pay"></span></div><div class="loading-bar"><div class="blue-bar"></div></div></div>'));
		if (method === null && method !== 'cashapp') {
			event.preventDefault();
		}

		if (!validateRecaptcha(current_form_id)) {
			return;
		}

		try {

			var amount = jQuery('input[name="wpep-selected-amount"]').val();

			if (isNaN(amount)) {
				amount = amount.replace(wpep_local_vars.wpep_currency_symbols, "");
			}

			var first_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val();
			var last_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val();
			var email = jQuery("#theForm-" + current_form_id + " input[name='wpep-email-field']").val();
			var payment_type = jQuery('#wpep_payment_form_type_' + current_form_id).val();
			var save_card_later = jQuery('#saveCardLater').is(':checked');

			if (payment_type == 'subscription' || save_card_later == true || wpepIsOtrRecurringEnabled(current_form_id)) {
				var intent = 'STORE';
			} else {
				var intent = 'CHARGE';
			}

			if (!token) {
				if (method === 'ach') {
					tokenize(paymentMethod, current_form_id, method, achOptions).then(token => {
						createPayment(token, current_form_id, currency, false, false, recaptcha);
					});
				} else {
					tokenize(paymentMethod, current_form_id, method).then(token => {
						verifyBuyer(payments, token, amount, currency, intent, first_name, last_name, email).then(verifyToken => {
							createPayment(token, current_form_id, currency, false, verifyToken, recaptcha);
						});
					});
				}


			} else {
				verifyBuyer(payments, token, amount, currency, intent, first_name, last_name, email).then(verifyToken => {
					createPayment(token, current_form_id, currency, false, verifyToken, recaptcha);
				});

			}


		} catch (e) {
			console.log(e)
		}
		if (jQuery('#afterpay-' + current_form_id).is(':visible')) {
			if (afterpay) {
				const afterpayButton = document.getElementById('afterpay-button');
				afterpayButton.addEventListener('click', async function (event) {
					await handlePaymentMethodSubmission(event, afterpay, current_form_id, currency, false);
				});
			}
		}
	}

	

	async function verifyBuyer(payments, token, amount, currency, intent, first_name, last_name, email) {

		if (isNaN(amount)) {
			amount = amount.replace("$", "");
		}

		var currencySymbolVerifyBuyer = wpep_local_vars.wpep_square_currency_new;

		const verificationDetails = {
			amount: amount.toString(),
			billingContact: {
				familyName: last_name,
				givenName: first_name,
				email: email,
			},
			currencyCode: currencySymbolVerifyBuyer,
			intent: intent
		};

		const verificationResults = await payments.verifyBuyer(
			token,
			verificationDetails
		);

		return verificationResults.token;

	}

	function validateEmail(email) {
		if (typeof email !== 'string') {
			return false;
		}
		const sanitizedEmail = String(email).trim().replace(/\.+$/, '');
		const re = /^[^\s@]+@[^\s@]+\.[a-z]{2,}(?:\.[a-z]{2,})*$/i;
		return re.test( sanitizedEmail );
	}


	function paymentButtonClicked(event, card, current_form_id, currency) {
		if (event && typeof event.preventDefault === 'function') {
			event.preventDefault();
		}

		var displayAmount = parseFloat(filterNum(jQuery('#amount_display_' + current_form_id).text()));
		if (!isNaN(displayAmount)) {
			jQuery('#wpep-selected-amount-' + current_form_id).val(displayAmount.toFixed(2));
		}
		var ewallet = false;
		var first_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-first-name-field']").val();
		var last_name = jQuery("#theForm-" + current_form_id + " input[name='wpep-last-name-field']").val();
		var email = jQuery("#theForm-" + current_form_id + " input[name='wpep-email-field']").val();

		if (first_name != '' && last_name != '' && email != '') {
			jQuery('.wpep-alert').remove();
		}
		var result1 = jQuery("#theForm-" + current_form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required input:not([type=\"checkbox\"]):not([type=\"radio\"]):not([type=\"color\"]):not(.wpep-color-value-input):not(.wpep-color-native)").filter(
			function () {
				return jQuery.trim(jQuery(this).val()).length == 0
			}
		).length == 0;
		// client side validation
		var result2 = false;
		var emailCheck = false;
		var wpepError = '';
		var termCond = false;
		jQuery("#theForm-" + current_form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required").each(
			function () {

				var current = jQuery(this);

				wpepError = window.wpepCreateFieldError('Please fill in the field');

				var textInput = current.find('input[type="text"]:not(.wpep-date-display)').first();
				if (textInput.length > 0) {

					if (textInput.val() == '' || textInput.val() == undefined) {
						textInput.addClass('wpep-field-input-error');
						if (textInput.siblings('.wpepError').length == 0) {
							jQuery(wpepError).insertAfter(textInput);
						}
						result2 = false;
					} else {
						wpepError = '';
						textInput.removeClass('wpep-field-input-error');
						current.find('.wpepError').remove();
						result2 = true;
					}
				}

				if (current.find('textarea').length > 0) {
					var textareaField = current.find('textarea').first();

					if (textareaField.val() == '' || textareaField.val() == undefined) {
						textareaField.addClass('wpep-field-input-error');
						if (textareaField.siblings('.wpepError, .wpep-field-inline-error').length == 0) {
							jQuery(wpepError).insertAfter(textareaField);
						}
						result2 = false;
					} else {
						wpepError = '';
						textareaField.removeClass('wpep-field-input-error');
						current.find('.wpepError').remove();
						result2 = true;
					}

				}

				if (current.find('select').length > 0) {
					var selectField = current.find('select').first();
					if (selectField.val() == '' || selectField.val() == undefined) {
						selectField.addClass('wpep-select-input-error');
						if (selectField.siblings('.wpepError, .wpep-field-inline-error').length == 0) {
							jQuery(wpepError).insertAfter(selectField);
						}
						result2 = false;
					} else {
						wpepError = '';
						selectField.removeClass('wpep-select-input-error');
						current.find('.wpepError').remove();
						result2 = true;
					}
				}

				if (current.find('input[type="number"]:not(.wpep-phone-number)').length > 0) {
					current.find('input[type="number"]:not(.wpep-phone-number)').each(function () {
						var numberInput = jQuery(this);
						if (typeof window.wpepIsExtraNumberField === 'function' && !window.wpepIsExtraNumberField(numberInput)) {
							return;
						}
						var mountAfter = typeof window.wpepGetNumberFieldMount === 'function'
							? window.wpepGetNumberFieldMount(numberInput)
							: numberInput;
						var inputValue = numberInput.val();
						var minVal = parseInt(numberInput.attr('min'), 10);
						var maxVal = parseInt(numberInput.attr('max'), 10);
						mountAfter.next('.wpepError, .wpep-field-inline-error').remove();
						numberInput.next('.wpepError').remove();
						jQuery(wpepError).addClass('num_fields_errors' + numberInput.attr('name'));
						if (isNaN(inputValue) || inputValue === undefined || inputValue === '') {
							if (typeof window.wpepApplyNumberFieldErrorState === 'function') {
								window.wpepApplyNumberFieldErrorState(numberInput, true);
							} else {
								numberInput.addClass('wpep-field-input-error');
							}
							if (mountAfter.next('.wpepError, .wpep-field-inline-error').length === 0) {
								jQuery(wpepError).insertAfter(mountAfter);
							}
							result2 = false;
						} else if (inputValue.length < minVal) {
							if (typeof window.wpepApplyNumberFieldErrorState === 'function') {
								window.wpepApplyNumberFieldErrorState(numberInput, true);
							} else {
								numberInput.addClass('wpep-field-input-error');
							}
							if (mountAfter.next('.wpepError, .wpep-field-inline-error').length === 0) {
								jQuery(wpepError).insertAfter(mountAfter);
							}
							jQuery('.num_fields_errors' + numberInput.attr('name')).text('Minimum value required. Min: ' + minVal);
							result2 = false;
						} else if (inputValue.length > maxVal) {
							if (typeof window.wpepApplyNumberFieldErrorState === 'function') {
								window.wpepApplyNumberFieldErrorState(numberInput, true);
							} else {
								numberInput.addClass('wpep-field-input-error');
							}
							if (mountAfter.next('.wpepError, .wpep-field-inline-error').length === 0) {
								jQuery(wpepError).insertAfter(mountAfter);
							}
							jQuery('.num_fields_errors' + numberInput.attr('name')).text('Maximum value exceeded. Max: ' + maxVal);
							result2 = false;
						} else {
							wpepError = '';
							if (typeof window.wpepApplyNumberFieldErrorState === 'function') {
								window.wpepApplyNumberFieldErrorState(numberInput, false);
							} else {
								numberInput.removeClass('wpep-field-input-error');
							}
							current.find('.wpepError').remove();
							result2 = true;
						}
					})

				}


				if (current.find('.wpep-password-input, input[type="password"]').length > 0) {
					var passwordInput = current.find('.wpep-password-input, input[type="password"]').first();
					if (typeof window.wpepValidatePasswordField === 'function' && window.wpepValidatePasswordField(passwordInput, current.hasClass('wpep-required'))) {
						wpepError = '';
						result2 = true;
					} else if (typeof window.wpepValidatePasswordField === 'function') {
						result2 = false;
					}
				}

				if (current.find('.wpep-color-native, input[type="color"]').length > 0) {
					var colorInput = current.find('.wpep-color-native, input[type="color"]').first();
					if (typeof window.wpepValidateColorField === 'function' && window.wpepValidateColorField(colorInput, current.hasClass('wpep-required'))) {
						wpepError = '';
						result2 = true;
					} else if (typeof window.wpepValidateColorField === 'function') {
						result2 = false;
					}
				}

				if (current.find('input[type="checkbox"]').length > 0 && !current.hasClass('termsCondition')) {

					var checkboxName = current.find('input[type="checkbox"]').first().attr('name');
					var checkboxWrapper = current.find('.wpep-checkboxWrapper').first();

					if (checkboxName != undefined) {
						if (!(jQuery('#theForm-' + current_form_id).find('input[name="' + checkboxName + '"]').is(':checked'))) {
							if (checkboxWrapper.length) {
								if (checkboxWrapper.children('.wpepError, .wpep-field-inline-error').length === 0) {
									checkboxWrapper.append(jQuery(wpepError));
								}
							} else if (current.find('.wpepError, .wpep-field-inline-error').length === 0) {
								current.find('input[type="checkbox"]').first().after(jQuery(wpepError));
							}
							result2 = false;
						} else {
							wpepError = '';
							if (checkboxWrapper.length) {
								checkboxWrapper.children('.wpepError, .wpep-field-inline-error').remove();
							} else {
								current.find('.wpepError, .wpep-field-inline-error').remove();
							}
							result2 = true;
						}
					}
				}

				if (current.find('input[type="radio"]').length > 0) {

					var radioName = current.find('input[type="radio"]').first().attr('name');
					var radioWrapper = current.find('.wpep-radioWrapper').first();

					if (radioName != undefined) {
						if (!(jQuery('#theForm-' + current_form_id).find('input[name="' + radioName + '"]').is(':checked'))) {
							if (radioWrapper.length) {
								if (radioWrapper.children('.wpepError, .wpep-field-inline-error').length === 0) {
									radioWrapper.append(jQuery(wpepError));
								}
							} else if (current.find('.wpepError, .wpep-field-inline-error').length === 0) {
								current.find('input[type="radio"]').first().after(jQuery(wpepError));
							}
							result2 = false;
						} else {
							wpepError = '';
							if (radioWrapper.length) {
								radioWrapper.children('.wpepError, .wpep-field-inline-error').remove();
							} else {
								current.find('.wpepError, .wpep-field-inline-error').remove();
							}
							result2 = true;
						}
					}

				}

				if (current.find('input[type="email"]').length > 0) {
					let wpepEmailField = current.find('input[type="email"]');
					if (wpepEmailField.val() == '' || wpepEmailField.val() == undefined) {
						if (current.find('input[type="email"] ~ .wpepError').length == 0) {
							jQuery(wpepError).insertAfter(wpepEmailField);
						}
						emailCheck = false;
					}
					else if (validateEmail(wpepEmailField.val()) == false) {
						if (wpepEmailField.siblings('.wpepError').length === 0) {
							jQuery(wpepError).insertAfter(wpepEmailField);
						}
						window.wpepUpdateFieldError(wpepEmailField.siblings('.wpepError'), 'Please enter a valid email address.');
						emailCheck = false;
					} else {
						wpepError = '';
						current.find('.wpepError').remove();
						emailCheck = true;
					}
				}

				if (current.find('input[type="date"]').length > 0) {
					var dateInput = current.find('input[type="date"]').first();
					if (typeof window.wpepValidateDateField === 'function' && window.wpepValidateDateField(dateInput, true)) {
						wpepError = '';
						result2 = true;
					} else {
						result2 = false;
					}
				}

				if (jQuery('#theForm-' + current_form_id).find('input[type="file"]').length) {

					let fileInput = jQuery('#theForm-' + current_form_id).find('input[type="file"]');
					let fileVal = fileInput.val();
					let isFileRequired = fileInput.prop('required');
					let selectedFiles = fileInput[0] && fileInput[0].files ? fileInput[0].files.length : 0;

					if (isFileRequired && selectedFiles === 0) {
						fileInput.closest('.file-upload-wrapper').addClass('has-error');
						window.wpepSetFileUploadError(fileInput.closest('.file-upload-wrapper'), 'Please fill in the field');
						result2 = false;
					}

					if (selectedFiles > 0 && fileVal !== '') {
						let allowedExts = ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc'];
						let hasInvalidFile = false;
						let hasOversizedFile = false;
						Array.from(fileInput[0].files).some(function (file) {
							let ext = file.name.split('.').pop().toLowerCase();
							if (!allowedExts.includes(ext)) {
								hasInvalidFile = true;
								return true;
							}
							if (file.size > 60 * 1024 * 1024) {
								hasOversizedFile = true;
								return true;
							}
							return false;
						});

					if (hasInvalidFile || hasOversizedFile) {
						fileInput.closest('.file-upload-wrapper').addClass('has-error');
						window.wpepSetFileUploadError(fileInput.closest('.file-upload-wrapper'), hasOversizedFile ? 'File size should not exceed 60 MB.' : 'File type not allowed.');
						result2 = false;
					} else {
						fileInput.closest('.file-upload-wrapper').removeClass('has-error');
						window.wpepSetFileUploadError(fileInput.closest('.file-upload-wrapper'), '');
						}
					}
				}

				if (current.find('input[type="url"]').length > 0) {
					var urlInput = current.find('input[type="url"]');
					if (typeof window.wpepValidateUrlField === 'function' && window.wpepValidateUrlField(urlInput, true)) {
						wpepError = '';
						result2 = true;
					} else {
						result2 = false;
					}
				}

				if (current.find('input[type="tel"]').length > 0) {
					var telInput = current.find('input[type="tel"]').first();
					if (typeof window.wpepValidateTelField === 'function' && window.wpepValidateTelField(telInput, current.hasClass('wpep-required'))) {
						wpepError = '';
						result2 = true;
					} else if (typeof window.wpepValidateTelField === 'function') {
						result2 = false;
					}
				}

			}
		);

		// Keep the first submit validation deterministic for required text fields.
		jQuery("#theForm-" + current_form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required input:not([type=\"file\"]):not([type=\"checkbox\"]):not([type=\"radio\"]):not([type=\"url\"]):not([type=\"date\"]):not([type=\"color\"]):not([type=\"password\"]):not([type=\"number\"]):not([type=\"tel\"]):not(.wpep-date-display):not(.wpep-phone-number):not(.wpep-password-input):not(.wpep-number-input)").each(function () {
			var requiredInput = jQuery(this);
			if (jQuery.trim(requiredInput.val() || '') === '') {
				requiredInput.addClass('wpep-field-input-error');
				if (requiredInput.siblings('.wpepError').length === 0) {
					requiredInput.after(window.wpepCreateFieldError('Please fill in the field'));
				}
				result2 = false;
			}
		});

		var termContainer = jQuery("#theForm-" + current_form_id + " #termsCondition-" + current_form_id).is(':checked');

		if (termContainer == false) {
			if (jQuery("#theForm-" + current_form_id + " div.termsCondition.wpep-required").find('.wpepError').length == 0) {
				wpepError = window.wpepCreateFieldError('Please fill in the field');
				jQuery("#theForm-" + current_form_id + " div.termsCondition.wpep-required").append(jQuery(wpepError));
			}
			termCond = false;
		} else {
			wpepError = '';
			jQuery("#theForm-" + current_form_id + " div.termsCondition.wpep-required").find('.wpepError').remove();
			termCond = true;
		}

		var current = jQuery(event.target);
		var result3 = false;
		var next = jQuery(event.target);
		var currentActiveStep = jQuery(event.target).parents('.form-wizard').find('.form-wizard-steps .active');

		if (jQuery('input[name="wpep-selected-amount"]').length > 0) {

			if (jQuery('input[name="wpep-selected-amount"]').val() == '') {
				result3 = false;

				return false;
			} else {

				result3 = true;
			}
		}

		var selected_payment_tab = current.parents('form').find('ul.wpep_tabs li.tab-link.current').data('tab');
		var finalCheck = jQuery("#theForm-" + current_form_id + " .wizard-fieldset.show .fieldMainWrapper div.wpep-required").find("span.wpepError").length;

		// Hard stop guard: never allow submit when a required file input is empty.
		var requiredFileMissing = false;
		jQuery('#theForm-' + current_form_id).find('input[type="file"][required]').each(function () {
			var requiredFileInput = jQuery(this);
			var hasSelectedFile = this.files && this.files.length > 0;
			if (!hasSelectedFile) {
				requiredFileInput.closest('.file-upload-wrapper').addClass('has-error');
				window.wpepSetFileUploadError(requiredFileInput.closest('.file-upload-wrapper'), 'Please fill in the field');
				requiredFileMissing = true;
			} else {
				requiredFileInput.closest('.file-upload-wrapper').removeClass('has-error');
				window.wpepSetFileUploadError(requiredFileInput.closest('.file-upload-wrapper'), '');
			}
		});
		if (requiredFileMissing) {
			result2 = false;
			finalCheck = 1;
		}

		if (finalCheck != 0) {
			jQuery('.wpepLoader').remove();
		}

		if (jQuery('input[name="card_on_file"]').is(':checked')) {

			var card_on_file = jQuery('input[name="card_on_file"]').val();

			if (finalCheck <= 0 && termCond == true) {

				jQuery("#theForm-" + current_form_id).append(jQuery('<div />').attr('class', 'wpepLoader').html('<div class="initial-load-animation"><div class="payment-image icomoonLib"><span class="icon-pay"></span></div><div class="loading-bar"><div class="blue-bar"></div></div></div>'));

				if (!validateRecaptcha(current_form_id)) {
					return;
				}

				jQuery('.wpep-single-form-' + current_form_id).attr('disabled', 'disabled');
				jQuery('.wpep-single-form-' + current_form_id).css('cursor', 'not-allowed');
				jQuery('.wpep-wizard-form-' + current_form_id).css('cursor', 'not-allowed');
				jQuery('.wpep-wizard-form-' + current_form_id).attr('disabled', 'disabled');
				createPayment(false, current_form_id, currency, card_on_file, false, recaptcha);

			}

		} else {
			// if payment type is credit card
			creditcard = 'creditCard-' + current_form_id;



			if (
				selected_payment_tab == creditcard
				&& result1 == true
				&& result3 == true
				&& wpepError == ''
				&& termCond == true
				&& finalCheck == 0
			) {
				handlePaymentMethodSubmission(event, card, current_form_id, currency);
			} else if (result1 == true && result2 == true && result3 == true && emailCheck == true && wpepError == '' && termCond == true && finalCheck == 0) { // if payment type is google pay
				return true;
			}

		}



	}



	jQuery('.wizard-section').css('visibility', 'visible');
	jQuery('.parent-loader').remove();

	// This code is only for the payment tabular layout.
	// On the first page load, if a quantity is already set from the backend, 
	// the user cannot apply a coupon because the gross_total input is not updated. 
	// To fix this, we manually set the gross_total input on the initial load.
	if (wpep_local_vars.wpep_square_amount_type == 'payment_tabular') {

		jQuery("input.qty").each(function () {
			let val = parseInt(jQuery(this).val(), 10);
			if (val > 0) {
				let wpepSelectedAmountQuantity = jQuery("input[name='wpep-selected-amount']").val();
				jQuery('input[name="gross_total"]').val(wpepSelectedAmountQuantity).trigger('change');
			}
		});

	}

	jQuery("form div.qty").each(function () {
		if (jQuery(this).find('.outer-button').length === 0) {
			jQuery(this).append('<div class="outer-button"><div class="inc btnqty" role="button" aria-label="Increase">+</div><div class="dec btnqty" role="button" aria-label="Decrease">−</div></div>');
		}
	});

	jQuery(document).off('click.wpepQtyBtn').on('click.wpepQtyBtn', '.btnqty', function () {

		var form_id = jQuery(this).parents('form').data('id');
		var currency = jQuery(this).parents('form').data('currency');

		var $button = jQuery(this);
		var oldQty = $button.closest('.qty, .pQty').find('input').val();
		if ($button.hasClass('inc')) {
			var newQty = parseFloat(oldQty) + 1;
		} else {
			// Don't allow decrementing less than zero
			if (oldQty > 0) {
				var newQty = parseFloat(oldQty) - 1;
			} else {
				newQty = 0;
			}
		}

		$button.closest('.qty, .pQty').find('input').val(newQty);

		calculate(form_id, currency);

		if (typeof afterpay.destroy === "undefined") {
			if (wpep_local_vars.afterpay == 'on') {
				displayAfterPay(payments, form_id, currency);
			}
		}

		if (typeof cashAppPay.destroy === "undefined") {
			if (wpep_local_vars.cashapp == 'on') {
				displayCashApp(payments, form_id, currency);
			}
		}

	});


	jQuery(".form-control").on(
		'focus',
		function () {
			var tmpThis = jQuery(this).val();
			if (tmpThis == '') {
				jQuery(this).parent().addClass("focus-input");
			} else if (tmpThis != '') {
				jQuery(this).parent().addClass("focus-input");
			}
		}
	).on(
		'blur',
		function () {
			var tmpThis = jQuery(this).val();
			if (tmpThis == '') {
				jQuery(this).parent().removeClass("focus-input");
				jQuery(this).siblings('.wizard-form-error').slideDown("3000");
			} else if (tmpThis != '') {
				jQuery(this).parent().addClass("focus-input");
				jQuery(this).siblings('.wizard-form-error').slideUp("3000");
			}
		}
	);

	function wpepHandleCustomOtherAmountInput(inputEl) {
		var $input = jQuery(inputEl);
		var form_id = $input.parents('form').data('id');
		var $form = jQuery('form[data-id="' + form_id + '"]');

		if (!$form.find('.showPayment').hasClass('shcusIn')) {
			return;
		}

		window.wpep_other_amount_pending_verification = true;

		var currency = $form.data('currency');
		var currencyType = $form.data('currency-type');
		var max = parseFloat($input.attr('max'));
		var min = parseFloat($input.attr('min'));
		var val = $input.val();
		var numVal = parseFloat(val);
		var $error = $form.find('.valueCheckWpep');
		var validationMsg = 'Please insert a value between ' + min + ' and ' + max;

		jQuery('#one_unit_cost').val(val);
		jQuery('#wpep_quantity_' + form_id).val(1);

		if (jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0) {
			jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
			jQuery(`#wpep-coupons-${form_id}`).children().show();
		}

		if (jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0) {
			jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
		}

		var hasValue = val !== '' && val !== null;
		var isNumeric = hasValue && !isNaN(numVal);
		var isValid = isNumeric && numVal >= min && numVal <= max;

		function wpepToggleOtherAmountSubmit(disabled) {
			$form.find('.wpep-single-form-' + form_id).toggleClass('wpep-disabled', disabled);
			$form.find('.wpep-wizard-form-' + form_id).toggleClass('wpep-disabled', disabled);
			$form.find('.wpep-single-form-submit-btn').toggleClass('wpep-disabled', disabled);
			$form.find('.wpep-wizard-form-submit-btn').toggleClass('wpep-disabled', disabled);
		}

		function wpepSyncGiftCardAmountDisplay() {
			var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');
			if (selected_payment_tab == 'giftcard-' + form_id) {
				jQuery(`#amount_display_${form_id}`).hide();
				if (jQuery('#giftcard_text_' + form_id).length == 0) {
					jQuery('.wpep-single-form-' + form_id + ' span').append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
				}
			} else {
				jQuery('#giftcard_text_' + form_id).remove();
				jQuery(`#amount_display_${form_id}`).show();
			}
		}

		if (isValid) {
			currency = prepare_display_amount(currencyType, currency, val);
			$form.find('.display').text(currency);
			wpepSyncGiftCardAmountDisplay();
			$form.find('.display').next('input[name="wpep-selected-amount"]').val($input.val()).trigger('change');
			$error.text('');
			$input.removeClass('wpep-amount-input-error');
			window.wpep_other_amount_pending_verification = false;
			wpepToggleOtherAmountSubmit(false);
		} else if (hasValue && isNumeric && (numVal < min || numVal > max)) {
			$error.text(validationMsg);
			$input.addClass('wpep-amount-input-error');
			$form.find('.display').next('input[name="wpep-selected-amount"]').val('').trigger('change');
			window.wpep_other_amount_pending_verification = false;
			wpepToggleOtherAmountSubmit(true);
		} else {
			$error.text('');
			$input.removeClass('wpep-amount-input-error');
			$form.find('.display').next('input[name="wpep-selected-amount"]').val('').trigger('change');
			window.wpep_other_amount_pending_verification = false;
			wpepToggleOtherAmountSubmit(true);
		}

		jQuery(`#wpep_coupon_applied_${form_id}`).hide();
	}

	jQuery('.paynow').click(
		function () {

			var form_id = jQuery(this).parents('form').data('id');

			if (jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0) {
				jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
				jQuery(`#wpep-coupons-${form_id}`).children().show();
			}

			if (jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0) {
				jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
			}
			jQuery('form[data-id="' + form_id + '"] .display').text(jQuery(this).text());
			var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');
			if (selected_payment_tab == 'giftcard-' + form_id) {
				jQuery(`#amount_display_${form_id}`).hide();
				if (jQuery('#giftcard_text_' + form_id).length == 0) {
					jQuery('.wpep-single-form-' + form_id + ' span').append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
				}
			} else {
				jQuery('#giftcard_text_' + form_id).remove();
				jQuery(`#amount_display_${form_id}`).show();
			}
			var selectedAmountText = jQuery(this).text().trim();
			var selectedAmountValue = parseFloat(selectedAmountText.replace(/[^0-9.]/g, ''));
			if (isNaN(selectedAmountValue)) {
				selectedAmountValue = 0;
			}
			jQuery('form[data-id="' + form_id + '"] .display').next().next('input[name="one_unit_cost"]').val(selectedAmountText).trigger('change');
			jQuery('form[data-id="' + form_id + '"] .display').next('input[name="wpep-selected-amount"]').val(selectedAmountValue.toFixed(2)).trigger('change');
			jQuery('#wpep_quantity_' + form_id).val(1);
			jQuery(`#wpep_coupon_applied_${form_id}`).hide();
			// jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-' + current_form_id).removeClass( 'wpep-disabled' );
			// jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-' + current_form_id).removeClass( 'wpep-disabled' );

			jQuery('form[data-id="' + form_id + '"] .showPayment').removeClass('shcusIn');
			var $otherAmount = jQuery('form[data-id="' + form_id + '"] .customPayment.otherPayment');
			$otherAmount.val('').removeClass('wpep-amount-input-error');
			jQuery('form[data-id="' + form_id + '"] .valueCheckWpep').text('');
			var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');

		}
	);

	jQuery('.otherpayment').on('click', function (e) {
		var form_id = jQuery(this).parents('form').data('id');
		jQuery('form[data-id="' + form_id + '"] .showPayment').addClass('shcusIn');
		jQuery('form[data-id="' + form_id + '"] .customPayment.otherPayment').val('').removeClass('wpep-amount-input-error');
		jQuery('form[data-id="' + form_id + '"] .valueCheckWpep').text('');
		jQuery('form[data-id="' + form_id + '"] input[name="wpep-selected-amount"]').val('').trigger('change');
	});

	jQuery('.otherPayment').on('input change', function (e) {
		wpepHandleCustomOtherAmountInput(this);
	});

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


	jQuery(document).off('click.wpepDeleteTabular').on('click.wpepDeleteTabular', '.wpep_delete_tabular_product',
		function (e) {
			e.preventDefault();
			e.stopPropagation();

			var form_id = jQuery(this).parents('form').data('id');

			var currency = jQuery(this).parents('form').data('currency');

			jQuery(this).closest('.wpItem').addClass('wpep-product-removed').hide();
			calculate(form_id, currency);

		}
	);

	jQuery(document).off('click.wpepDeleteTabularSquare').on('click.wpepDeleteTabularSquare', '.wpep_delete_tabular_square_product',
		function (e) {
			e.preventDefault();
			e.stopPropagation();

			var form_id = jQuery(this).parents('form').data('id');

			var currency = jQuery(this).parents('form').data('currency');
			var square_product_id = jQuery(this).closest('.wpItem').find('.wpep_square_product_id').val();
			jQuery(this).closest('.wpItem').addClass('wpep-product-removed').hide();
			jQuery('#stock_' + square_product_id).hide();
			calculate(form_id, currency);

		}
	);

	function wpepValidateFormSubmitButton() {
		var $other = jQuery('.otherPayment');
		if (!$other.length || !$other.is(':visible') || $other.val() === '') {
			window.wpep_other_amount_pending_verification = false;
		}

		var $submitBtns = jQuery('button.wpep-single-form-submit-btn, button.wpep-wizard-form-submit-btn');

		if (window.wpep_other_amount_pending_verification) {
			$submitBtns.addClass('wpep-disabled');
			return;
		}

		var rawAmount = jQuery('input[name="wpep-selected-amount"]').val() || '';
		var amount = parseFloat(String(rawAmount).replace(/[^0-9.]/g, ''));
		var isTabular =
			wpep_local_vars.wpep_square_amount_type === 'tabular_layout_for_square' ||
			wpep_local_vars.wpep_square_amount_type === 'payment_tabular';

		if (isTabular && (!amount || amount === 0)) {
			$submitBtns.addClass('wpep-disabled');
		} else if (amount > 0) {
			$submitBtns.removeClass('wpep-disabled');
		}
	}

	wpepValidateFormSubmitButton();

	jQuery('input[name="wpep-selected-amount"]').on('change', function () {
		wpepValidateFormSubmitButton();
	});

});

jQuery(window).on('load', function () {
	if (wpepCouponsEnabled() && jQuery('form.wpep_payment_form').length > 0) {
		jQuery('form.wpep_payment_form').each(
			async function () {
				var current_form_id = jQuery(this).data('id');
				var coupon_data = {
					'action': 'wpep_check_coupon',
					'current_form_id': current_form_id,
					'coupon_code': jQuery(this).siblings('input[name="wpep-coupon"]').val(),
					'wpep_payment_nonce': wpepGetPaymentNonce(current_form_id),
					'wp_payment_nonce': wpepGetPaymentNonce(current_form_id)
				};
				jQuery.post(
					wpep_local_vars.ajax_url,
					coupon_data,
					function (response) {
						if (response) {
							jQuery('#wpep-coupons-' + current_form_id).find('input[name="wpep-coupon"]').focus();
							jQuery('#wpep-coupons-' + current_form_id).find('input[name="wpep-coupon"]').val(response);
							jQuery('#wpep-coupons-' + current_form_id).find('input[name="wpep-cp-submit"]').click();
						}
					});
			}
		)
	}

	function wpepRemoveAppliedCoupon(element) {
		var form_id = jQuery(element).parents('form.wpep_payment_form').data('id');
		var $applyBtn = jQuery(`#wpep-coupons-${form_id} .cp-apply`);
		var coupon_delete_data = {
			'action': 'wpep_delete_coupon',
			'current_form_id': form_id,
			'wpep_payment_nonce': wpepGetPaymentNonce(form_id),
			'wp_payment_nonce': wpepGetPaymentNonce(form_id)
		};
		jQuery.post(
			wpep_local_vars.ajax_url,
			coupon_delete_data,
			function (response) {
				if (response) {
					var gross_amount = jQuery('#theForm-' + form_id).find('#gross_total-' + form_id).val();
					if (jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0) {
						jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
						jQuery(`#theForm-${form_id} input[name="wpep-coupon-amount"]`).remove();
						jQuery(`#theForm-${form_id} input[name="wpep-coupon-type"]`).remove();
					}
					jQuery(`#wpep-coupons-${form_id} .wpep-alert-coupon`).remove();
					jQuery(`#wpep-coupons-${form_id} .wpep-coupon-inline-error`).remove();
					jQuery(`#theForm-${form_id}`).find('input[name="wpep-selected-amount"]').val(gross_amount).trigger('change');

					jQuery(`#wpep-coupons-${form_id} input[name="wpep-coupon"]`).val('').prop('readonly', false).removeClass('wpep-coupon-input-error wpep-coupon-input-invalid wpep-coupon-input-success');
					$applyBtn.val('Apply').removeClass('wpep_coupon_remove_btn');
				}
			});
	}

	function wpepReapplyCouponAfterAmountChange() {
		jQuery('.cp-apply').each(function () {
			var $btn = jQuery(this);
			var form_id = $btn.parents('form.wpep_payment_form').data('id');
			var $couponInput = jQuery(`#wpep-coupons-${form_id} input[name="wpep-coupon"]`);
			var hadCoupon = $btn.val() === 'Remove' || jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0;
			var code = ($couponInput.val() || '').trim();

			if (!hadCoupon || !code) {
				return;
			}

			jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
			jQuery(`#theForm-${form_id} input[name="wpep-coupon-amount"]`).remove();
			jQuery(`#theForm-${form_id} input[name="wpep-coupon-type"]`).remove();
			jQuery(`#wpep-coupons-${form_id} .wpep-alert-coupon`).remove();
			jQuery(`#wpep-coupons-${form_id} .wpep-coupon-inline-error`).remove();
			$couponInput.prop('readonly', false).removeClass('wpep-coupon-input-success wpep-coupon-input-error wpep-coupon-input-invalid');
			$btn.val('Apply').removeClass('wpep_coupon_remove_btn');
			$btn.trigger('click');
		});
	}

	function applyCoupon(element) {
		if (!wpepCouponsEnabled()) {
			return;
		}
		var form_id = jQuery(element).parents('form.wpep_payment_form').data('id');
		var discount = jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0 ? 'yes' : 'no';
		var $couponInput = jQuery(element).siblings('input[name="wpep-coupon"]');
		var couponImgBase = (wpep_local_vars.front_img_url || '') + '/';

		jQuery(`#wpep-coupons-${form_id} .wpep-coupon-inline-error`).remove();
		jQuery(`#wpep-coupons-${form_id} .failedcoupon`).remove();
		$couponInput.removeClass('wpep-coupon-input-error wpep-coupon-input-invalid wpep-coupon-input-success');

		if (!$couponInput.val() || !$couponInput.val().trim()) {
			$couponInput.addClass('wpep-coupon-input-error');
			jQuery(element).closest('.coupon-field').after(
				'<div class="wpep-coupon-inline-error">' +
					'<img class="wpep-coupon-msg-icon" src="' + couponImgBase + 'coupon-field-empty.png" alt="" width="16" height="16" />' +
					'<span class="wpep-coupon-msg-text">Please fill in the field</span>' +
				'</div>'
			);
			return;
		}

		var $couponForm = jQuery(`#theForm-${form_id}`);
		var grossRaw = $couponForm.find(`#gross_total-${form_id}`).val();
		var unitRaw = $couponForm.find('input[name="one_unit_cost"]').val();
		var parsedGross = parseFloat(filterNum(grossRaw));
		var parsedUnit = parseFloat(filterNum(unitRaw));
		var unitUsable = unitRaw != null && String(unitRaw).trim() !== '' && !isNaN(parsedUnit) && parsedUnit > 0;
		var grossUsable = !isNaN(parsedGross) && parsedGross > 0;
		// Tabular row sum is gross_total / the Pay label. one_unit_cost stays blank
		// or whitespace, and a truthy blank used to post 0 while still showing success.
		var isTabular = $couponForm.find('.wpItem').length > 0;
		var gross_amount;

		if (isTabular) {
			gross_amount = grossUsable
				? parsedGross
				: parseFloat(filterNum($couponForm.find(`small#amount_display_${form_id}`).text()));
		} else if (unitUsable) {
			var qty = parseInt($couponForm.find('#wpep_quantity_' + form_id).val(), 10);
			if (isNaN(qty) || qty < 1) {
				qty = parseInt($couponForm.find('input[name="wpep_quantity"]').val(), 10) || 1;
			}
			if (qty > 1) {
				var lineFromSelected = parseFloat(filterNum($couponForm.find('input[name="wpep-selected-amount"]').val()));
				if (!isNaN(lineFromSelected) && lineFromSelected > 0) {
					gross_amount = lineFromSelected;
				} else if (grossUsable && parsedGross > parsedUnit) {
					gross_amount = parsedGross;
				} else {
					gross_amount = parsedUnit * qty;
				}
			} else {
				gross_amount = parsedUnit;
			}
		} else {
			gross_amount = parsedGross;
		}
		if (isNaN(gross_amount)) {
			gross_amount = 0;
		}

		var currency = wpep_local_vars.currencySymbolType === 'code' ?
			wpep_local_vars.wpep_square_currency_new :
			wpep_local_vars.wpep_currency_symbol;

		var data = {
			'action': 'wpep_apply_coupon',
			'current_form_id': form_id,
			'coupon_code': $couponInput.val(),
			'total_amount': gross_amount,
			'extra_fee': jQuery(element).parents('form.wpep_payment_form').find('.is_extra_fee').val(),
			'discounted': discount,
			'currency': currency,
			'cp_submit': 'Apply',
			'wpep_payment_nonce': wpepGetPaymentNonce(form_id),
			'wp_payment_nonce': wpepGetPaymentNonce(form_id)
		};

		jQuery.post(
			wpep_local_vars.ajax_url,
			data,
			function (response) {
				var response = jQuery.parseJSON(response);

				if (response.status == 'success') {

					var amountTotalWpep = response.subtotal;
					var couponAmountWpep = response.coupons_amount;

					if (response.discount_type != 'percentage') {
						if (couponAmountWpep > amountTotalWpep) {  //coupon amount greater then total amount
							if (jQuery('.couponAmountError').length === 0) {
								jQuery('.coupon-field').after('<div style="margin: -24px 0px -10px 0px;"><span class="couponAmountError">Coupon is bigger then total amount</span></div>');
							}
							return;
						} else {
							jQuery('.couponAmountError').remove();
						}
					}


					var discountPrice = parseFloat(response.discount).toFixed(2);
					var subTotalPrice = parseFloat(response.subtotal).toFixed(2);
					var totalPrice = parseFloat(response.total).toFixed(2);

					if (jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length <= 0) {
						jQuery(`#theForm-${form_id}`).append(`
							<input type="hidden" name="wpep-coupon-amount" value="${response.coupons_amount}" />
							<input type="hidden" name="wpep-coupon-type" value="${response.discount_type}" />
							<input type="hidden" name="wpep-discount" value="${discountPrice}" />
						`);

						jQuery(`#wpep-coupons-${form_id} .wpep-alert-coupon`).remove();
						jQuery(element).closest('.coupon-field').after(
							'<div class="wpep-alert-coupon wpep-alert wpep-alert-success wpep-alert-dismissable wpep-coupon-feedback">' +
								'<img class="wpep-coupon-msg-icon" src="' + couponImgBase + 'coupon-applied.png" alt="" width="16" height="16" />' +
								'<span class="wpep-coupon-msg-text">' + response.message_success + '</span>' +
								'<a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>' +
							'</div>'
						);

						jQuery(element).val('Remove').addClass('wpep_coupon_remove_btn');
						$couponInput.prop('readonly', true).addClass('wpep-coupon-input-success');

						let amountText = (wpep_local_vars.currencySymbolType == 'code') ?
							`${totalPrice} ${response.currency}` :
							`${response.currency} ${totalPrice}`;

						jQuery(`#theForm-${form_id}`).find(`small#amount_display_${form_id}`).text(amountText);
						jQuery(`#theForm-${form_id}`).find(`#gross_total-${form_id}`).val(subTotalPrice);
						jQuery(`#theForm-${form_id}`).find('input[name="wpep-selected-amount"]').val(subTotalPrice).trigger('change');
					} else {
						jQuery(`#wpep-coupons-${form_id} .wpep-alert-coupon`).remove();
						jQuery(element).closest('.coupon-field').after(
							'<div class="wpep-alert-coupon wpep-alert wpep-alert-danger wpep-alert-dismissable wpep-coupon-feedback">' +
								'<img class="wpep-coupon-msg-icon" src="' + couponImgBase + 'coupon-not-exist.png" alt="" width="16" height="16" />' +
								'<span class="wpep-coupon-msg-text">Coupon already applied!</span>' +
								'<a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>' +
							'</div>'
						);
					}
				}

				if (response.status == 'failed') {
					$couponInput.addClass('wpep-coupon-input-invalid');
					if (jQuery(`#wpep-coupons-${form_id} .failedcoupon`).length === 0) {
						jQuery(element).closest('.coupon-field').after(
							'<div class="wpep-alert-coupon wpep-alert wpep-alert-danger wpep-alert-dismissable failedcoupon wpep-coupon-feedback wpep-coupon-inline-error">' +
								'<img class="wpep-coupon-msg-icon" src="' + couponImgBase + 'coupon-not-exist.png" alt="" width="16" height="16" />' +
								'<span class="wpep-coupon-msg-text">' + response.message_failed + '</span>' +
								'<a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>' +
							'</div>'
						);
					}
				}	
			}
		);
	}

	jQuery('.cp-apply').on('click', function (e) {
		e.preventDefault();
		if (jQuery(this).val() === 'Remove') {
			wpepRemoveAppliedCoupon(this);
			return;
		}
		applyCoupon(this);
	});
	// payment custom layout of pricing in form settings. 
	// This is for coupon apply when each tab click.
	
	jQuery('.selection input[type="radio"]').on('change', function (e) {
		if (jQuery(this).hasClass('otherpayment')) {
			return;
		}
		setTimeout(function () {
			wpepReapplyCouponAfterAmountChange();
		}, 500);
	});

	// payment radio listing of pricing in form settings. 
	// This is for coupon apply when each tab click..
	jQuery('.selectedPlan').on('change', function (e) {
		e.preventDefault();
		setTimeout(function () {
			wpepReapplyCouponAfterAmountChange();
		}, 500);
	});

	// payment radio listing of pricing in form settings. 
	// This is for coupon apply when each tab click..
	jQuery('.custom-option').on('click', function (e) {
		e.preventDefault();
		setTimeout(function () {
			wpepReapplyCouponAfterAmountChange();
		}, 500);
	});

	// This is for coupon remove on beforeunload function.
	jQuery(window).bind('beforeunload', function () {
		jQuery('.cp-apply').filter(function () {
			return jQuery(this).val() === 'Remove';
		}).each(function () {
			wpepRemoveAppliedCoupon(this);
		});
	});

	jQuery(document).on('keypress', '.otherPayment', function (event) {
		if (event.which === 13) {  // 13 is the keycode for Enter
			event.preventDefault(); // Prevent form submission
		}
	});

	if (jQuery('.ext_number').is(':visible')) {
		jQuery('.ext_number').on('input', function () {
			var inputElement = jQuery(this); // save the reference to the element
			setTimeout(function () {
				var enteredValue = parseInt(inputElement.val());
				var minValue = parseInt(inputElement.attr('min'));
				var maxValue = parseInt(inputElement.attr('max'));
				if (enteredValue < minValue || enteredValue > maxValue) {
					inputElement.val('');
				}
			}, 1000);
		});
	}

})
jQuery(document).on('click', '.wpep-dismiss-coupon', function (e) {
	e.preventDefault();
	jQuery('.wpep-alert-coupon').remove();
});
let current_form_id = jQuery('form.wpep_payment_form').data('id');

let debounceTimer;

jQuery(document).on('input', 'input[name="wpep_quantity"]', function () {
	clearTimeout(debounceTimer); // Clear the previous timer if it's still running

	// Get the current value of the input fieldd
	jQuery(this).val(jQuery(this).val().replace(/[^0-9]/g, ''));
	var value = parseInt(this.value);
	// Ensure the value is at least 1
	if (isNaN(value) || value < 1) {
		value = 1;
		jQuery(this).val(1); // Update the input field to reflect the minimum value
	}
	debounceTimer = setTimeout(function () {
		// Get the current form ID
		var current_form_id = jQuery('form.wpep_payment_form').data('id');

		// Call the update function with the value
		wpep_update_amount_with_quantity(current_form_id, value);
	}, 1000); // 1-second delay
});

function wpep_update_amount_with_quantity(current_form_id, value) {
	var qty = parseInt(value, 10);
	if (isNaN(qty) || qty < 1) {
		qty = 1;
	}

	var one_unit_cost = parseFloat(String(jQuery('#one_unit_cost').val()).replace(/[^0-9.]/g, ''));
	if (isNaN(one_unit_cost)) {
		one_unit_cost = 0;
	}

	var new_amount = parseFloat((one_unit_cost * qty).toFixed(2));
	var $form = jQuery('form[data-id="' + current_form_id + '"]');

	$form.find('input[name="wpep-selected-amount"]').val(new_amount.toFixed(2)).trigger('change');

	if (!wpepCouponsEnabled()) {
		return;
	}

	var currency = $form.data('currency');
	if (!currency && typeof wpep_local_vars !== 'undefined') {
		currency = wpep_local_vars.currencySymbolType === 'code'
			? wpep_local_vars.wpep_square_currency_new
			: wpep_local_vars.wpep_currency_symbol;
	}

	var discount = jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).length > 0 ? 'yes' : 'no';
	var data = {
		'action': 'wpep_apply_coupon',
		'current_form_id': current_form_id,
		'coupon_code': jQuery('.cp-apply').siblings('input[name="wpep-coupon"]').val(),
		'total_amount': new_amount,
		'extra_fee': $form.find('.is_extra_fee').val(),
		'discounted': discount,
		'currency': currency,
		'cp_submit': 'Apply',
		'wpep_payment_nonce': wpepGetPaymentNonce(current_form_id),
		'wp_payment_nonce': wpepGetPaymentNonce(current_form_id)
	};

	jQuery.post(
		wpep_local_vars.ajax_url,
		data,
		function (response) {
			var response = jQuery.parseJSON(response);

			if (response.status == 'success') {

				var discountPrice = parseFloat(response.discount).toFixed(2);
				var totalPrice = parseFloat(response.total).toFixed(2);

				if (jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).length <= 0) {

					if (jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).length > 0) {
						jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).remove();
					}

					jQuery(`#theForm-${current_form_id}`).append(`<input type="hidden" name="wpep-discount" value="${discountPrice}" />`);
					jQuery(`#wpep-coupons-${current_form_id}`).prepend(`<div class="wpep-alert-coupon wpep-alert wpep-alert-success wpep-alert-dismissable"><a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>${response.message_success}</div>`);
					jQuery(`#theForm-${current_form_id}`).find('input[name="wpep-selected-amount"]').val(totalPrice).trigger('change');

				} else {
					jQuery(`#wpep-coupons-${current_form_id}`).prepend(`<div class="wpep-alert-coupon wpep-alert wpep-alert-danger wpep-alert-dismissable quantityCouponAlert"><a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>Coupon already applied!</div>`);
				}

			}

			if (response.status == 'failed') {

				if (jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).length > 0) {
					jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).remove();
				}

				jQuery(`#wpep-coupons-${current_form_id}`).prepend(`<div class="wpep-alert-coupon wpep-alert wpep-alert-danger wpep-alert-dismissable quantityCouponAlert"><a href="#" class="wpep-dismiss-coupon wpep-alert-close">×</a>${response.message_failed}</div>`);

			}

		}
	);

}

var quantity_waiting = false;
jQuery('.wpep_increaseValue').on('click', function () {
	var current_form_id = jQuery('form.wpep_payment_form').data('id');
	if (jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).length > 0) {
		jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).remove();
		jQuery(`#wpep-coupons-${current_form_id}`).children().show();
	}

	if (jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).length > 0) {
		jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).remove();
	}

	var quantity_id = 'wpep_quantity_' + current_form_id;

	var value = parseInt(document.getElementById(quantity_id).value, 10);
	value = isNaN(value) ? 0 : value;
	value++;
	document.getElementById(quantity_id).value = value;
	if (!quantity_waiting) {
		quantity_waiting = true;
		setTimeout(function () {
			var value = document.getElementById(quantity_id).value;
			wpep_update_amount_with_quantity(current_form_id, value);
			quantity_waiting = false;  // Reset the flag to allow next operation
		}, 1000); // 1 second delayy
	}
	jQuery(`#wpep_coupon_applied_${current_form_id}`).hide();

	if (jQuery('input[name="wpep-coupon"]').length > 0 && jQuery('input[name="wpep-coupon"]').val().trim() !== '') {
		jQuery('.cp-apply').trigger("click");
	}

})

jQuery('.wpep_decreaseValue').on('click', function () {

	if (jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).length > 0) {
		jQuery(`#theForm-${current_form_id} input[name="wpep-discount"]`).remove();
		jQuery(`#wpep-coupons-${current_form_id}`).children().show();
	}

	if (jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).length > 0) {
		jQuery(`#theForm-${current_form_id} .wpep-alert-coupon`).remove();
	}

	var quantity_id = 'wpep_quantity_' + current_form_id;
	var value = parseInt(document.getElementById(quantity_id).value, 10);

	if (1 !== value) {
		value = isNaN(value) ? 0 : value;
		value < 1 ? value = 1 : '';
		value--;
		document.getElementById(quantity_id).value = value;
		setTimeout(function () {
			var value = parseInt(document.getElementById(quantity_id).value, 10);
			wpep_update_amount_with_quantity(current_form_id, value);
		}, 1000);
	}
	jQuery(`#wpep_coupon_applied_${current_form_id}`).hide();
});

function calculate(form_id, currency) {

	if (jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).length > 0) {
		jQuery(`#theForm-${form_id} input[name="wpep-discount"]`).remove();
		jQuery(`#wpep-coupons-${form_id}`).children().show();
	}
	if (jQuery(`#theForm-${form_id} .wpep-alert-coupon`).length > 0) {
		jQuery(`#theForm-${form_id} .wpep-alert-coupon`).remove();
	}

	var currency_codes = ['CAD', 'GBP', 'AUD', 'JPY', 'EUR', 'USD'];
	var currency_symbol = ['C$', '£', 'A$', '¥', '€', '$'];

	if (wpep_local_vars.currencySymbolType == 'symbol') {
		jQuery.each(currency_codes, function (i, val) {
			if (currency == val) {
				currency = currency_symbol[i];
			}
		});
	}

	if (wpep_local_vars.currencySymbolType == 'code') {

		jQuery.each(currency_symbol, function (i, val) {
			if (currency == val) {
				currency = currency_codes[i];
			}
		});

	}

	var item_display = 'yes';

	if (jQuery('form[data-id="' + form_id + '"] .wpItem').length) {

		jQuery(".wpItem").each(
			function () {

				var priceVal = jQuery(this).find('input.price').val();
				var qtyVal = jQuery(this).find("input.qty").val();
				var costVal = (priceVal * qtyVal);

				jQuery(this).find('input.cost').val((costVal).toFixed(2));

			}
		);

		var subtotalVal = 0;
		jQuery('.cost').each(
			function () {

				var $item = jQuery(this).closest('.wpItem');
				item_display = ( $item.hasClass('wpep-product-removed') || $item.css('display') == 'none' ) ? 'no' : 'yes';
				if ('yes' == item_display) {
					subtotalVal += parseFloat(jQuery(this).val());

				}

			}
		);

		jQuery('.subtotal').val((subtotalVal).toFixed(2));

		var total = parseFloat(subtotalVal);

		total = (total).toFixed(2);

		if (wpep_local_vars.currencySymbolType == 'symbol') {
			jQuery(`#amount_display_${form_id}`).text(currency + ' ' + total);
			jQuery('input[name="wpep-selected-amount"]').val(total).trigger('change');
		} else if (wpep_local_vars.currencySymbolType == 'code') {
			jQuery(`#amount_display_${form_id}`).text(total + ' ' + currency);
			jQuery('input[name="wpep-selected-amount"]').val(total).trigger('change');
		} else {
			jQuery(`#amount_display_${form_id}`).text(total);
			jQuery('input[name="wpep-selected-amount"]').val(total).trigger('change');
		}

		var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');
		if (selected_payment_tab == 'giftcard-' + form_id) {
			jQuery(`#amount_display_${form_id}`).hide();
			if (jQuery('#giftcard_text_' + form_id).length == 0) {
				jQuery('.wpep-single-form-' + form_id + ' span').append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
			}
		} else {
			jQuery('#giftcard_text_' + form_id).remove();
			jQuery(`#amount_display_${form_id}`).show();
			// jQuery(`#amount_display_${current_form_id}`).text(jQuery(`#amount_display_${current_form_id}`).siblings('input[name="wpep-selected-amount"]').val());
		}
		var layout = jQuery('#wpep_amount_layout').val();
		if (layout !== 'tabular_layout') {
			jQuery('form[data-id="' + form_id + '"] .display').next('input[name="wpep-selected-amount"]').val(currency).trigger('change');
		}
		if (layout == 'tabular_layout_for_square') {
			jQuery('form[data-id="' + form_id + '"] .display').next('input[name="wpep-selected-amount"]').val(total).trigger('change');
		}
		// jQuery( 'form[data-id="' + form_id + '"] .wpep-single-form-' + current_form_id).removeClass( 'wpep-disabled' );
		// jQuery( 'form[data-id="' + form_id + '"] .wpep-wizard-form-' + current_form_id).removeClass( 'wpep-disabled' );
		jQuery(`#wpep_coupon_applied_${form_id}`).hide();
	}
}

const filterNum = (str) => {
	const numericalChar = new Set([".", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
	str = String(str).split("").filter(char => numericalChar.has(char)).join("");
	return str;
}

function wpepGetWalletAmountRaw(current_form_id) {
	var selected = jQuery('input[name="wpep-selected-amount"]').val();
	if (selected !== undefined && String(selected).trim() !== '') {
		return String(selected).trim();
	}

	var radio = jQuery('input[name="radio-name"]:checked');
	if (radio.length) {
		return String(radio.val()).trim();
	}

	var displayAmount = jQuery('#amount_display_' + current_form_id).text();
	return displayAmount ? String(displayAmount).trim() : '';
}

function wpepParseWalletAmount(current_form_id) {
	var parsed = parseFloat(filterNum(wpepGetWalletAmountRaw(current_form_id)));
	return isNaN(parsed) ? 0 : parsed;
}

function wpepFormUsesActiveOtherAmountInput(form_id) {
	var $form = jQuery('form[data-id="' + form_id + '"]');
	if (!$form.length) {
		$form = jQuery('form.wpep_payment_form').first();
	}
	if (!$form.length) {
		return false;
	}
	return $form.find('input.otherpayment:checked').length > 0;
}

function wpepGetFormOtherPaymentInput(form_id) {
	var $form = jQuery('form[data-id="' + form_id + '"]');
	if (!$form.length) {
		return jQuery();
	}
	return $form.find('.customPayment.otherPayment');
}

function wpepResetOtherAmountUnlessSelected(form_id) {
	var $form = jQuery('form[data-id="' + form_id + '"]');
	if (!$form.length || $form.find('input.otherpayment:checked').length) {
		return;
	}
	$form.find('.showPayment').removeClass('shcusIn');
	$form.find('.customPayment.otherPayment').val('').removeClass('wpep-amount-input-error');
	$form.find('.valueCheckWpep').text('');
}
window.wpepResetOtherAmountUnlessSelected = wpepResetOtherAmountUnlessSelected;

function wpepIsWalletLayoutAmountType() {
	var amountType = wpep_local_vars.wpep_square_amount_type;
	return amountType === 'payment_radio'
		|| amountType === 'payment_drop'
		|| amountType === 'payment_custom'
		|| amountType === 'payment_tabular'
		|| amountType === 'tabular_layout_for_square';
}

jQuery(window).on('load', function () {

	if (wpep_local_vars.wpep_square_amount_type === 'payment_custom') {
		jQuery('form.wpep_payment_form').each(function () {
			var form_id = jQuery(this).data('id');
			var $form = jQuery('#theForm-' + form_id);
			var baseAmount = 0;
			var $checkedPreset = $form.find('input[name="doller"]:checked').not('.otherpayment');

			if ($checkedPreset.length) {
				var labelText = $form.find('label[for="' + $checkedPreset.attr('id') + '"]').text().trim();
				baseAmount = parseFloat(filterNum(labelText));
			} else if ($form.find('.otherpayment:checked').length) {
				baseAmount = parseFloat(filterNum($form.find('.otherPayment').val()));
			}

			if (isNaN(baseAmount) || baseAmount <= 0) {
				baseAmount = parseFloat(filterNum($form.find('input[name="one_unit_cost"]').val()));
			}

			if (!isNaN(baseAmount) && baseAmount > 0) {
				$form.find('input[name="one_unit_cost"]').val(baseAmount.toFixed(2));
				$form.find('#gross_total-' + form_id).val(baseAmount.toFixed(2));
				$form.find('input[name="wpep-selected-amount"]').val(baseAmount.toFixed(2)).trigger('change');
			}
			wpepResetOtherAmountUnlessSelected(form_id);
		});
	}

	jQuery('.wpep_payment_form').each(function () {
		var current_form_id = jQuery(this).attr('data-id');
		var currency = jQuery(this).data('currency');

		jQuery('ul.wpep_tabs-' + current_form_id + ' li').click(function () {
			var tab_id = jQuery(this).attr('data-tab');

			if ('cashapp-' + current_form_id === tab_id || 'achdebit-' + current_form_id === tab_id || 'googlePay-' + current_form_id === tab_id ||
				'afterpay-' + current_form_id === tab_id || 'applePayfather-' + current_form_id === tab_id) {
				jQuery('.wpep-single-form-' + current_form_id).attr('disabled', 'disabled');
				jQuery('.wpep-single-form-' + current_form_id).css('cursor', 'not-allowed');
				jQuery('.wpep-wizard-form-' + current_form_id).attr('disabled', 'disabled');
				jQuery('.wpep-wizard-form-' + current_form_id).css('cursor', 'not-allowed');
				jQuery('.cp-apply').prop('disabled', false);
				jQuery('.cp-apply').css('cursor', 'default');
			} else {
				jQuery('.wpep-single-form-' + current_form_id).prop('disabled', false);
				jQuery('.wpep-single-form-' + current_form_id).css('cursor', 'pointer');
				jQuery('.wpep-wizard-form-' + current_form_id).prop('disabled', false);
				jQuery('.wpep-wizard-form-' + current_form_id).css('cursor', 'pointer');
			}
			jQuery('ul.wpep_tabs-' + current_form_id + ' li').removeClass('current');
			jQuery('.tab-content-' + current_form_id).removeClass('current');
			jQuery(this).find('.tab-content-' + current_form_id).addClass('current');
			jQuery(this).addClass('current');
			jQuery("#" + tab_id).addClass('current');

			if (tab_id != 'applePayfather-' + current_form_id) {
				jQuery('#applePayfather-' + current_form_id).css('display', 'none');
			} else {
				jQuery('#applePayfather-' + current_form_id).css('display', 'block');
			}
			if (tab_id == 'giftcard-' + current_form_id) {
				displayGiftcard(payments, current_form_id, currency);
				jQuery(`#amount_display_${current_form_id}`).hide();
				if (jQuery('#giftcard_text_' + current_form_id).length == 0) {
					jQuery('.wpep-single-form-' + current_form_id + ' span').append(`<small id="giftcard_text_${current_form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
				}
			} else {
				jQuery('#giftcard_text_' + current_form_id).remove();
				jQuery(`#amount_display_${current_form_id}`).show();
			}
		}
		);
	});


	jQuery('input[name="wpep-selected-amount"]').on('change paste keyup', function () {

		var form_id = jQuery(this).parents('form.wpep_payment_form').data('id');
		var discount = 0.00;
		var signup_total = 0.00;
		var amount = parseFloat(filterNum(jQuery(this).val()));
		if (jQuery(`#theForm-${form_id}`).find('input[name="wpep-signup-amount"]').length > 0) {
			var signup_total = parseFloat(jQuery(`#theForm-${form_id}`).find('input[name="wpep-signup-amount"]').val());
		}
		//var gross_total = parseFloat(jQuery(`#theForm-${form_id}`).find('input[name="gross_total"]').val());
		var total_amount = amount + signup_total;
		if (isNaN(total_amount)) {
			if (!localStorage.getItem("alertDisplayed")) {

				localStorage.setItem("alertDisplayed", "true");
			}
			var total_amount = 0;
		}
		var unit_cost = 0;
		if (jQuery('#one_unit_cost').length > 0) {
			var one_unit_cost = jQuery('#one_unit_cost').val().trim();
			unit_cost = one_unit_cost.trim();
			unit_cost = unit_cost.split(' ');
			unit_cost = unit_cost[0];
			unit_cost = parseFloat(unit_cost.replace(wpep_local_vars.wpep_currency_symbol, "")).toFixed(2);
		}
		if (isNaN(unit_cost)) {
			var unit_cost = parseFloat(0).toFixed(2);
		}
		if (wpep_local_vars.wpep_square_amount_type == 'payment_tabular') {
			var unit_cost = parseFloat(amount).toFixed(2);
		}
		jQuery(`#amount_display_${form_id}`).siblings('input[name="wpep-selected-amount"]').val(parseFloat(total_amount).toFixed(2));
		if (wpep_local_vars.currencySymbolType == 'symbol') {
			var currency = wpep_local_vars.wpep_currency_symbol;
			jQuery(`#amount_display_${form_id}`).text(currency + ' ' + parseFloat(total_amount).toFixed(2));
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-subtotal .fee_value').text(currency + ' ' + unit_cost);
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-total .fee_value').text(currency + ' ' + parseFloat(total_amount).toFixed(2));
		} else if (wpep_local_vars.currencySymbolType == 'code') {
			var currency = wpep_local_vars.wpep_square_currency_new;
			jQuery(`#amount_display_${form_id}`).text(parseFloat(total_amount).toFixed(2) + ' ' + currency);
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-subtotal .fee_value').text(unit_cost + ' ' + currency);
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-total .fee_value').text(parseFloat(total_amount).toFixed(2) + ' ' + currency);
		} else {
			var currency = '';
			jQuery(`#amount_display_${form_id}`).text(parseFloat(total_amount).toFixed(2));
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-subtotal .fee_value').text(unit_cost);
			jQuery(`#theForm-${form_id}`).find('.wpep-fee-total .fee_value').text(parseFloat(total_amount).toFixed(2));
		}
		var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');
		if (selected_payment_tab == 'giftcard-' + form_id) {
			jQuery(`#amount_display_${form_id}`).hide();
			if (jQuery('#giftcard_text_' + form_id).length == 0) {
				jQuery('.wpep-single-form-' + form_id + ' span').append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
			}
		} else {
			jQuery('#giftcard_text_' + form_id).remove();
			jQuery(`#amount_display_${form_id}`).show();
		}
		if (jQuery(`#theForm-${form_id}`).find('input[name="gross_total"]').length > 0) {
			jQuery(`#theForm-${form_id}`).find('input[name="gross_total"]').val(amount);
		}
		if (jQuery(`#theForm-${form_id}`).find('input[name="wpep-discount"]').length > 0) {
			discount = parseFloat(jQuery(`#theForm-${form_id}`).find('input[name="wpep-discount"]').val());
		}

		var extra_fee = jQuery(this).parents('form.wpep_payment_form').find('.is_extra_fee').val();
		if (extra_fee == 1 || discount > 0) {
			wpep_calculate_fee_data_ajax(form_id, amount, discount);
		}

	});
})

let is_wpep_calculate_fee_data_ajax_InProgress = false;
function wpep_calculate_fee_data_ajax(form_id, amount, discount) {
	if (is_wpep_calculate_fee_data_ajax_InProgress) {
		return; // Prevent duplicate requests
	}
	var data = {
		'action': 'wpep_calculate_fee_data',
		'dataType': 'html',
		'current_form_id': form_id,
		'total_amount': amount,
		'coupon_amount': jQuery('input[name="wpep-coupon-amount"]').val(),
		'coupon_type': jQuery('input[name="wpep-coupon-type"]').val(),
		'discount': discount,
		'currency': wpep_local_vars.wpep_square_currency_new,
		'wpep_payment_nonce': wpepGetPaymentNonce(form_id),
		'wp_payment_nonce': wpepGetPaymentNonce(form_id),
	};
	is_wpep_calculate_fee_data_ajax_InProgress = true;
	jQuery.post(
		wpep_local_vars.ajax_url,
		data,
		function (response) {
			var extra_fee = jQuery('.is_extra_fee').val();
			if (extra_fee == 1 || jQuery('input[name="wpep-signup-amount"]').length > 0) {
				jQuery(`#wpep-payment-details-${form_id}`).html(response);
				var get_total = parseFloat( filterNum( jQuery( `#wpep-payment-details-${form_id}` ).find( '.wpep-fee-total span.fee_value' ).text() ) ).toFixed( 2 );
			} else {
				var rrr = JSON.parse(response);
				var get_total = rrr.subtotal;
			}
			if (wpep_local_vars.currencySymbolType == 'symbol') {
				jQuery(`#amount_display_${form_id}`).text(wpep_local_vars.wpep_currency_symbol + ' ' + get_total);
			} else if (wpep_local_vars.currencySymbolType == 'code') {
				jQuery(`#amount_display_${form_id}`).text(get_total + ' ' + wpep_local_vars.wpep_square_currency_new);
			} else {
				jQuery(`#amount_display_${form_id}`).text(get_total);
			}
			var selected_payment_tab = jQuery(`ul.wpep_tabs-${form_id} li.tab-link.current`).data('tab');
			if (selected_payment_tab == 'giftcard-' + form_id) {
				jQuery(`#amount_display_${form_id}`).hide();
				if (jQuery('#giftcard_text_' + form_id).length == 0) {
					jQuery('.wpep-single-form-' + form_id + ' span').append(`<small id="giftcard_text_${form_id}" class="giftcard_text" style="font-size: 100%;">with Gift Card</small>`);
				}
			} else {
				jQuery('#giftcard_text_' + form_id).remove();
				jQuery(`#amount_display_${form_id}`).show();
			}
			jQuery(`#amount_display_${form_id}`).siblings('input[name="wpep-selected-amount"]').val(get_total);
			if (typeof wpepUpdateOtrPaymentSummary === 'function') {
				wpepUpdateOtrPaymentSummary(form_id);
			}

			let current_form_id = form_id;
			let currency = jQuery('#wpep_form_currency').val();

			if (typeof googlePay.destroy === "function") { }

			if (typeof afterpay.destroy === "function") { }

			if (typeof cashAppPay.destroy === "function") { }

			is_wpep_calculate_fee_data_ajax_InProgress = false;
			// console.clear();
		}
	);
}

function wpep_delete_cof(customer_id, card_on_file, current_form_id, delete_id) {

	var data = {
		'action': 'wpep_delete_cof',
		'customer_id': customer_id,
		'card_on_file': card_on_file,
		'current_form_id': current_form_id,
		'wpep_payment_nonce': wpepGetPaymentNonce(current_form_id),
		'wp_payment_nonce': wpepGetPaymentNonce(current_form_id)
	};

	jQuery.post(
		wpep_local_vars.ajax_url,
		data,
		function (response) {
			if ('success' == response) {
				jQuery('#' + delete_id).closest("li").remove();
			}
		}
	).done(function () { });

}

function afterPaybuildPaymentRequest(payments, current_form_id, currency) {
	var amount = wpepGetWalletAmountRaw(current_form_id);
	if (amount === '' && wpep_local_vars.wpep_square_amount_type === 'payment_tabular') {
		amount = jQuery('#amount_display_' + current_form_id).text();
	}

	coupon_apply = jQuery('#wpep-coupons-' + current_form_id).length;
	if (coupon_apply > 0) {
		jQuery('.cp-apply').click(function () {
			setTimeout(function () {
				if (jQuery('input[name="wpep-selected-amount"]').val().trim() != '') {
					amount = jQuery('input[name="wpep-selected-amount"]').val();
				} else {
					amount = jQuery('#amount_display_' + current_form_id).text();
				}
			}, 1000);
		})
	}
	amount = filterNum(String(amount || '').trim());
	var $otherAmount = wpepGetFormOtherPaymentInput(current_form_id);
	var min = parseFloat($otherAmount.attr('min'));
	if ((amount === '' || parseFloat(amount) === 0) && wpepFormUsesActiveOtherAmountInput(current_form_id)) {
		amount = String(isNaN(min) ? 0 : min);
	}

	const req = payments.paymentRequest({
		countryCode: 'US',
		currencyCode: currency,
		total: {
			amount: amount.replace(/[^0-9\.]/gi, '').toString("#0000\\.0000"),
			label: 'Total',
		},
		requestShippingContact: true,
	});

	// Note how afterpay has its own listeners
	req.addEventListener('afterpay_shippingaddresschanged', function (_address) {
		return {
			shippingOptions: [
				{
					amount: '0.00',
					id: 'shipping-option-1',
					label: 'Free',
					taxLineItems: [
						{
							amount: '0.00',
							label: 'Tax'
						}
					],
					total: {
						amount: amount.replace(/[^0-9\.]/gi, '').toString("#0000\\.0000"),
						label: 'total',
					},
				},
			],
		};
	});

	return req;
}
function cashAppbuildPaymentRequest(payments, current_form_id, currency) {
	amount = jQuery('#amount_display_' + current_form_id).text();
	coupon_apply = jQuery('#wpep-coupons-' + current_form_id).length;
	if (coupon_apply > 0) {
		jQuery('.cp-apply').click(function () {
			setTimeout(function () {
				if (jQuery('input[name="wpep-selected-amount"]').val().trim() != '') {
					amount = jQuery('input[name="wpep-selected-amount"]').val();
				} else {
					amount = jQuery('#amount_display_' + current_form_id).text();
				}
			}, 1000);
		})
	}
	amount = amount.trim();
	amount = amount.split(' ');
	amount = amount[0];
	amount = amount.replace("$", "");
	// Square Cash App requires plain decimal (e.g. 3839.00), not locale commas.
	amount = String(amount).replace(/[^0-9.]/g, '');
	var parsedAmount = parseFloat(amount);
	amount = isNaN(parsedAmount) ? '0.00' : parsedAmount.toFixed(2);
	var $otherAmount = wpepGetFormOtherPaymentInput(current_form_id);
	var min = parseFloat($otherAmount.attr('min'));
	if (parseFloat(amount) == 0 && !isNaN(min) && wpepFormUsesActiveOtherAmountInput(current_form_id)) {
		amount = parseFloat(min).toFixed(2);
	}

	jQuery('#cashapp-amount').hide();
	paymentRequest = payments.paymentRequest({
		countryCode: 'US',
		currencyCode: currency,
		total: {
			amount: amount,
			label: 'Total',
		},
	});


	return paymentRequest;
}

async function initializeAfterpay(payments, current_form_id, currency) {
	var $otherAmount = wpepGetFormOtherPaymentInput(current_form_id);
	var max = parseFloat($otherAmount.attr('max'));
	var min = parseFloat($otherAmount.attr('min'));
	var val = parseFloat($otherAmount.val());
	var parsedAmount = wpepParseWalletAmount(current_form_id);

	if ('code' == wpep_local_vars.currencySymbolType) {
		currency = wpep_local_vars.wpep_square_currency_new;
	}

	if ($otherAmount.val() === '' && wpepFormUsesActiveOtherAmountInput(current_form_id)) {
		val = min;
	}

	if (!isNaN(val) && val >= min && val <= max) {
		const paymentRequest = afterPaybuildPaymentRequest(payments, current_form_id, currency);
		afterpay = await payments.afterpayClearpay(paymentRequest);
		await afterpay.attach('#afterpay-button-' + current_form_id);
		jQuery('#afterpay-amount').hide();
		return afterpay;
	}

	if (parsedAmount > 0 && wpep_local_vars.wpep_square_user_defined_amount != 'on') {
		const paymentRequest = afterPaybuildPaymentRequest(payments, current_form_id, currency);
		afterpay = await payments.afterpayClearpay(paymentRequest);

		setTimeout(function () {
			afterpay.attach('#afterpay-button-' + current_form_id);
		}, 2000);
		jQuery('#afterpay-amount').hide();
		return afterpay;
	}

	if (wpepIsWalletLayoutAmountType() && (parsedAmount > 0 || jQuery('input[name="radio-name"]:checked').length)) {
		const paymentRequest = afterPaybuildPaymentRequest(payments, current_form_id, currency);
		afterpay = await payments.afterpayClearpay(paymentRequest);
		await afterpay.attach('#afterpay-button-' + current_form_id);
		jQuery('#afterpay-amount').hide();
		return afterpay;
	}

	jQuery('#afterpay-amount').show();
}

function wpepGetCashAppUnavailableMessage(errorMessage) {
	var base = (typeof wpep_local_vars !== 'undefined' && wpep_local_vars.cashapp_unavailable_message)
		? wpep_local_vars.cashapp_unavailable_message
		: 'Cash App Pay is unavailable in your browser or network. Try another payment method or a different connection.';
	if (errorMessage) {
		return base + ' ' + errorMessage;
	}
	return base;
}

function wpepCashAppStatusShow(formId, message) {
	var $box = jQuery('#cashapp-status-' + formId);
	if (!$box.length) {
		return;
	}
	$box.find('.wpep-cashapp-status-text').text(message);
	$box.show();
	jQuery('#cash-app-pay-' + formId).hide();
}

function wpepCashAppStatusHide(formId) {
	jQuery('#cashapp-status-' + formId).hide();
	jQuery('#cash-app-pay-' + formId).show();
}

function wpepCashAppHasWidget(formId) {
	var $mount = jQuery('#cash-app-pay-' + formId);
	return $mount.find('#cash_app_pay_v1_element').length > 0;
}

function wpepScheduleCashAppWidgetCheck(formId) {
	setTimeout(function () {
		var selectedTab = jQuery('ul.wpep_tabs-' + formId + ' li.tab-link.current').data('tab');
		if (selectedTab !== 'cashapp-' + formId) {
			return;
		}
		if (!wpepCashAppHasWidget(formId)) {
			wpepCashAppStatusShow(formId, wpepGetCashAppUnavailableMessage(''));
		} else {
			wpepCashAppStatusHide(formId);
		}
	}, 1000);
}

async function wpepAttachCashAppPay(payments, current_form_id, currency) {
	const paymentRequest = cashAppbuildPaymentRequest(payments, current_form_id, currency);
	try {
		wpepCashAppStatusHide(current_form_id);
		const instance = await payments.cashAppPay(paymentRequest, {
			redirectURL: 'https://my.website/checkout',
			referenceId: 'my-website-00000001',
		});
		await instance.attach('#cash-app-pay-' + current_form_id);
		wpepScheduleCashAppWidgetCheck(current_form_id);
		return instance;
	} catch (e) {
		wpepCashAppStatusShow(current_form_id, wpepGetCashAppUnavailableMessage(e.message || ''));
		throw e;
	}
}

async function initializeCashApp(payments, current_form_id, currency) {
	var $otherAmount = wpepGetFormOtherPaymentInput(current_form_id);
	var max = parseFloat($otherAmount.attr('max'));
	var min = parseFloat($otherAmount.attr('min'));
	var val = $otherAmount.val();

	var amount = jQuery('#amount_display_' + current_form_id).text();
	amount = amount.trim();
	amount = amount.replace(currency + " ", "");
	if (val == '' && wpepFormUsesActiveOtherAmountInput(current_form_id)) {
		val = min;
	}
	if ((val != '' && val >= min && val <= max) || (!isNaN(amount) && amount >= min && amount <= max) && wpep_local_vars.wpep_square_user_defined_amount == 'on') {
		cashAppPay = await wpepAttachCashAppPay(payments, current_form_id, currency);
		return cashAppPay;
	} else if (!isNaN(amount) && wpep_local_vars.wpep_square_user_defined_amount != 'on') {
		cashAppPay = await wpepAttachCashAppPay(payments, current_form_id, currency);
		return cashAppPay;
	} else if (
		wpep_local_vars.wpep_square_amount_type == 'payment_radio'
		|| wpep_local_vars.wpep_square_amount_type == 'payment_custom'
		|| wpep_local_vars.wpep_square_amount_type == 'payment_drop'
		|| wpep_local_vars.wpep_square_amount_type == 'payment_tabular'
		|| wpep_local_vars.wpep_square_amount_type == 'tabular_layout_for_square'
	) {
		cashAppPay = await wpepAttachCashAppPay(payments, current_form_id, currency);
		return cashAppPay;
	} else {
		wpepCashAppStatusHide(current_form_id);
		jQuery('#cashapp-amount').show();
	}
}



 





function initializePayments( appId, locationId ) {
	return window.Square.payments(appId, locationId);
}

async function displayAfterPay(payments, current_form_id, currency) {

	if (wpepParseWalletAmount(current_form_id) > 0 || wpepIsWalletLayoutAmountType()) {
		let afterpay;
		try {
			jQuery('.loader').show();
			afterpay = await initializeAfterpay(payments, current_form_id, currency);
			jQuery('.loader').hide();
		} catch (e) {
			console.error('Initializing Afterpay/Clearpay failed', e);
			jQuery('#afterpay-amount').show();
		}
	} else {
		jQuery('#afterpay-amount').show();

	}

	jQuery('.other-' + current_form_id).click(function () {
		let timeoutId;
		jQuery('.other-' + current_form_id).on('input', function () {

			jQuery('#afterpay-amount').hide();

			clearTimeout(timeoutId);
			timeoutId = setTimeout(function () {
				if (afterpay) {
					afterpay.destroy();
				}

				let afterpay;
				try {
					jQuery('.loader').show();
					afterpay = initializeAfterpay(payments, current_form_id, currency);
					jQuery('.loader').hide();
				} catch (e) {
					console.error('Initializing Afterpay/Clearpay failed', e);
				}


			}, 1000);
		});
	});

	let timeoutQtyId;
	jQuery('#wpep_quantity_' + current_form_id).on('input', function () {

		jQuery('#afterpay-amount').hide();

		clearTimeout(timeoutQtyId);
		timeoutQtyId = setTimeout(function () {

			if (afterpay) {
				afterpay.destroy();
			}
			let afterpay;
			try {
				jQuery('.loader').show();
				afterpay = initializeAfterpay(payments, current_form_id, currency);
				jQuery('.loader').hide();
			} catch (e) {
				console.error('Initializing Afterpay/Clearpay failed', e);
			}


		}, 1000);
	});
	// Product Table

	//Drop Down & Radio clicked event
	let timeoutChangeId;
	function wpepReinitializeAfterpayOnAmountChange() {
		if (wpep_local_vars.afterpay != 'on') {
			return;
		}
		jQuery('#afterpay-amount').hide();
		if (afterpay && typeof afterpay.destroy === 'function') {
			afterpay.destroy();
		}
		clearTimeout(timeoutChangeId);
		timeoutChangeId = setTimeout(function () {
			let afterpayInstance;
			try {
				jQuery('.loader').show();
				afterpayInstance = initializeAfterpay(payments, current_form_id, currency);
				afterpay = afterpayInstance;
				jQuery('.loader').hide();
			} catch (e) {
				console.error('Initializing Afterpay/Clearpay failed', e);
			}
		}, 2500);
	}

	jQuery('input[name="wpep-selected-amount"]').on('change', wpepReinitializeAfterpayOnAmountChange);
	jQuery(document).on('change', 'form.wpep_payment_form input[name="radio-name"]', wpepReinitializeAfterpayOnAmountChange);
	let timeoutpayId;
	jQuery('.payamount-' + current_form_id).on('click', function (event) {

		jQuery('#afterpay-amount').hide();

		clearTimeout(timeoutpayId);
		timeoutpayId = setTimeout(function () {
			if (afterpay) {
				afterpay.destroy();
			}
			let afterpay;
			try {

				afterpay = initializeAfterpay(payments, current_form_id, currency);
				jQuery('.loader').hide();
			} catch (e) {
				console.error('Initializing Afterpay/Clearpay failed', e);
			}


		}, 2000);
	});
	return afterpay;
}
jQuery('.other-' + current_form_id).click(function () {
	let timeoutId;
	jQuery('.other-' + current_form_id).on('input', function () {
		if (wpep_local_vars.cashapp == 'on') {
			jQuery('#cashapp-amount').hide();
			clearTimeout(timeoutId);
			timeoutId = setTimeout(function () {
				if (cashAppPay) {
					cashAppPay.destroy();
				}
				let cashAppPay;
				try {

					// Check if Cash App Pay is already attached before reinitializing
					if (typeof cashAppPay === 'undefined') {
						var current_form_id = jQuery('form.wpep_payment_form').data('id');
						var currency = jQuery('form.wpep_payment_form').data('currency');
						jQuery('.loader').show();
						cashAppPay = initializeCashApp(payments, current_form_id, currency);
						jQuery('.loader').hide();
					}
				} catch (e) {
					console.error('Initializing Cash App Pay failed', e);
				}

			}, 1000);
		}
	});
	let timeoutQtyId;
	jQuery('#wpep_quantity_' + current_form_id).on('input', function () {
		if (wpep_local_vars.cashapp == 'on') {
			jQuery('#cashapp-amount').hide();
			if (jQuery('#cash_app_pay_v1_element').is(':visible')) {

			}
			clearTimeout(timeoutId);
			timeoutId = setTimeout(function () {
				if (cashAppPay) {
					cashAppPay.destroy();
				}
				let cashAppPay;
				try {

					// Check if Cash App Pay is already attached before reinitializing
					if (typeof cashAppPay === 'undefined') {
						var current_form_id = jQuery('form.wpep_payment_form').data('id');
						var currency = jQuery('form.wpep_payment_form').data('currency');
						jQuery('.loader').show();
						cashAppPay = initializeCashApp(payments, current_form_id, currency);
						jQuery('.loader').hide();
					}

				} catch (e) {
					console.error('Initializing Cash App Pay failed', e);
				}

			}, 1000);
		}
	});
});
jQuery(window).on('load', function () {
	if (wpep_local_vars.recaptcha_version == 'v3' && wpep_local_vars.enable_recaptcha == 'on') {
		grecaptcha.ready(function () {
			grecaptcha.execute(wpep_local_vars.recaptcha_site_key_v3, { action: 'validate_captcha' })
				.then(function (token) {

					document.getElementById('g-recaptcha-response').value = token;
					jQuery('.wpep_payment_form').append('<input type="hidden" id="wpep_recaptcha" name="wpep_recaptcha" value="' + token + '">');

				});
		});
	}
	jQuery('.payamount-' + current_form_id).click(function (event) {
		if (wpep_local_vars.cashapp == 'on') {
			let timeoutId;
			jQuery('#cashapp-amount').hide();
			if (cashAppPay) {
				cashAppPay.destroy();
			}
			clearTimeout(timeoutId);
			timeoutId = setTimeout(function () {
				let cashAppPay;
				try {
					// Check if Cash App Pay is already attached before reinitializing
					if (typeof cashAppPay === 'undefined') {
						var current_form_id = jQuery('form.wpep_payment_form').data('id');
						var currency = jQuery('form.wpep_payment_form').data('currency');
						cashAppPay = initializeCashApp(payments, current_form_id, currency);
						jQuery('.loader').hide();
					}
				} catch (e) {
					console.error('Initializing Cash App Pay failed', e);
				}
			}, 1000);
		}
	})
	jQuery('input[name="wpep-selected-amount"]').on('change', function () {
		if (wpep_local_vars.cashapp == 'on') {
			let timeChangeId;
			jQuery('#cashapp-amount').hide();
			if (jQuery('#cash_app_pay_v1_element').is(":visible") && jQuery('#cash_app_pay_v1_element').html().length > 1) {
				cashAppPay.destroy();
			}
			clearTimeout(timeChangeId);
			timeChangeId = setTimeout(function () {
				let cashAppPay;
				try {
					// Check if Cash App Pay is already attached before reinitializing
					if (typeof cashAppPay === 'undefined') {
						var current_form_id = jQuery('form.wpep_payment_form').data('id');
						var currency = jQuery('form.wpep_payment_form').data('currency');
						cashAppPay = initializeCashApp(payments, current_form_id, currency);
						jQuery('.loader').hide();
					}
				} catch (e) {
					console.error('Initializing Cash App Pay failed', e);
				}
			}, 1000);
		}
	})
});

async function displayCashApp(payments, current_form_id, currency) {

	var amount = jQuery('#amount_display_' + current_form_id).text();
	amount = amount.trim();
	amount = amount.replace(currency + " ", "");

	if (currency !== amount) {
		let cashAppPay;
		try {
			wpepCashAppStatusHide(current_form_id);
			jQuery('#cashapp-amount').hide();
			jQuery('.loader').show();
			cashAppPay = await initializeCashApp(payments, current_form_id, currency);
			jQuery('.loader').hide();
		} catch (e) {
			jQuery('.loader').hide();
			console.error('Initializing Cash App Pay failed', e);
			if (!jQuery('#cashapp-status-' + current_form_id).is(':visible')) {
				wpepCashAppStatusShow(current_form_id, wpepGetCashAppUnavailableMessage(e.message || ''));
			}
		}
	} else {
		wpepCashAppStatusHide(current_form_id);
		jQuery('#cashapp-amount').show();
	}

	return cashAppPay;


}



function wpepIsOtrRecurringEnabled(formId) {
	if (typeof wpep_local_vars === 'undefined' || wpep_local_vars.wpep_square_payment_type !== 'one_time_recurring') {
		return false;
	}
	return jQuery('#customer_recurring_enabled_' + formId).val() === 'true';
}

function wpepUpdateOtrPaymentSummary(formId) {
	if (typeof wpep_local_vars === 'undefined' || wpep_local_vars.wpep_square_payment_type !== 'one_time_recurring') {
		return;
	}

	var isRecurring = wpepIsOtrRecurringEnabled(formId);
	var amountDisplay = jQuery('#amount_display_' + formId);
	var baseAmountText = amountDisplay.text().replace(/\s+(daily|weekly|monthly|quarterly|annually|every two weeks|every two months|every four months|every six months|every two years).*$/i, '').trim();
	var cycleLabel = wpep_local_vars.otr_cycle_label || '';
	var payButton = jQuery('#theForm-' + formId + ' .wpep-wizard-form-submit-btn, #theForm-' + formId + ' .wpep-single-form-submit-btn').first();
	var payLabel = payButton.data('wpep-pay-label');

	if (!payLabel) {
		payLabel = payButton.text().replace(/\s+[\d.,\sA-Za-z$€£¥]+$/, '').trim() || 'Pay';
		payButton.data('wpep-pay-label', payLabel);
	}

	if (isRecurring && cycleLabel) {
		amountDisplay.text(baseAmountText + ' ' + cycleLabel);
	} else {
		amountDisplay.text(baseAmountText);
	}

	payButton.contents().filter(function () {
		return this.nodeType === 3;
	}).first().replaceWith(payLabel + ' ');

	var notice = jQuery('#theForm-' + formId + ' .wpep-otr-notice');
	if (notice.length) {
		if (isRecurring) {
			var template = notice.data('notice-template') || wpep_local_vars.otr_notice_text || '';
			var preview = template
				.replace(/\{Amount\}/g, baseAmountText)
				.replace(/\{Subscription Cycle\}/g, cycleLabel);
			notice.text(preview).show();
		} else {
			notice.hide();
		}
	}

	var walletTabs = jQuery('.wpep_tabs-' + formId + ' li.tab-link').not('[data-tab^="creditCard-"]');
	if (isRecurring) {
		walletTabs.hide();
		if (!jQuery('.wpep_tabs-' + formId + ' li.tab-link[data-tab="creditCard-' + formId + '"]').hasClass('current')) {
			jQuery('.wpep_tabs-' + formId + ' li.tab-link[data-tab="creditCard-' + formId + '"]').trigger('click');
		}
	} else {
		walletTabs.show();
	}
}

function wpepBindOtrChoiceEvents() {
	if (typeof wpep_local_vars === 'undefined' || wpep_local_vars.wpep_square_payment_type !== 'one_time_recurring') {
		return;
	}

	var formId = wpep_local_vars.current_form_id;
	var wrapper = jQuery('.wpep-otr-choice-wrapper[data-form-id="' + formId + '"]');
	if (!wrapper.length) {
		return;
	}

	var hiddenField = jQuery('#customer_recurring_enabled_' + formId);
	var displayMode = wrapper.data('display-mode');

	function setRecurringState(isRecurring) {
		hiddenField.val(isRecurring ? 'true' : 'false');
		wpepUpdateOtrPaymentSummary(formId);
	}

	if (displayMode === 'checkbox') {
		wrapper.on('change', '.wpep-otr-checkbox-input', function () {
			setRecurringState(jQuery(this).is(':checked'));
		});
	} else {
		wrapper.on('change', '.wpep-otr-choice-input', function () {
			setRecurringState(jQuery(this).val() === 'recurring');
		});
	}

	var $form = jQuery('#theForm-' + formId);
	if ($form.length) {
		$form.on('change input', 'input[name="wpep-selected-amount"]', function () {
			setTimeout(function () {
				wpepUpdateOtrPaymentSummary(formId);
			}, 0);
		});
	}

	wpepUpdateOtrPaymentSummary(formId);
}

jQuery(document).ready(function () {
	wpepBindOtrChoiceEvents();
});
