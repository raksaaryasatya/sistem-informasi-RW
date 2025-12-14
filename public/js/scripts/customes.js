// Fungsi global untuk show blockUI
function showBlockUI(message = null, timeout = null) {
    const defaultMessage = '<div class="spinner-grow spinner-grow-sm text-white" role="status"></div>';

    $.blockUI({
        message: message || defaultMessage,
        timeout: timeout || 1000,
        css: {
            backgroundColor: 'transparent',
            border: '0'
        },
        overlayCSS: {
            opacity: 0.5
        }
    });
}

// Fungsi global untuk hide blockUI
function hideBlockUI() {
    $.unblockUI();
}

// Atau bisa juga dibuat dalam bentuk object
const BlockUI = {
    show: function(message = null, timeout = null) {
        const defaultMessage = '<div class="spinner-grow spinner-grow-sm text-white" role="status"></div>';

        $.blockUI({
            message: message || defaultMessage,
            timeout: timeout || 1000,
            css: {
                backgroundColor: 'transparent',
                border: '0'
            },
            overlayCSS: {
                opacity: 0.5
            }
        });
    },

    hide: function() {
        $.unblockUI();
    },

    // Optional: Fungsi dengan custom message
    showWithMessage: function(customMessage, timeout = 1000) {
        $.blockUI({
            message: customMessage,
            timeout: timeout,
            css: {
                backgroundColor: 'transparent',
                border: '0',
                color: '#fff'
            },
            overlayCSS: {
                opacity: 0.5
            }
        });
    }
};