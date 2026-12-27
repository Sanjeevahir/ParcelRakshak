const express = require('express');
const path = require('path');
const fs = require('fs');

function mountProductionFrontend(app) {
  if (process.env.SERVE_FRONTEND !== 'true') {
    return;
  }

  const frontendPath = path.resolve(
    __dirname,
    '../../../frontend/dist'
  );

  const indexFile = path.join(
    frontendPath,
    'index.html'
  );

  if (!fs.existsSync(indexFile)) {
    throw new Error(
      'Frontend production build not found.'
    );
  }

  const serveFrontend = express.static(
    frontendPath,
    {
      index: 'index.html',
      dotfiles: 'deny'
    }
  );

  app.use((req, res, next) => {

    // Preserve backend API handling
    if (/^\/api(?:\/|$)/i.test(req.path)) {
      return next();
    }

    return serveFrontend(req, res, next);
  });

  console.log(
    'ParcelRakshak production frontend enabled.'
  );
}

module.exports = {
  mountProductionFrontend
};