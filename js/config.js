/* sumiger.me — shared API configuration.
 *
 * Points to the Azure Functions backend (same platform as func-sumiger-analytics).
 * Once you deploy backend/azure-functions to Azure, set API_BASE to your
 * Function App's /api URL (without a trailing slash).
 * Example: "https://func-sumiger-analytics.azurewebsites.net/api"
 */
(function () {
  "use strict";
  window.SUMIGER_CONFIG = {
    API_BASE: "https://func-sumiger-analytics.azurewebsites.net/api"
  };
})();
