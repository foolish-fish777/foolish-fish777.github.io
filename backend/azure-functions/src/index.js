const { app } = require("@azure/functions");

app.setup({
  enableHttpStream: false,
});

require("./functions/forum");
require("./functions/thoughts");
