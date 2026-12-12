/* sumiger.me — shared API configuration.
 *
 * STATS_BASE: existing visit analytics endpoint (func-sumiger-analytics).
 * API_BASE:   forum + personal thoughts backend (Azure VM or Azure Functions).
 *             Update API_BASE once your forum/thoughts backend is live
 *             (e.g. "https://api.sumiger.me/api").
 */
(function () {
  "use strict";
  window.SUMIGER_CONFIG = {
    STATS_URL: "https://func-sumiger-analytics.azurewebsites.net/api/stats",
    API_BASE: "https://func-sumiger-analytics.azurewebsites.net/api"
  };
})();
