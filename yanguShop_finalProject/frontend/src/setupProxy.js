const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/api',
    createProxyMiddleware({
      // Local development only: forwards /api to the Laravel server started with `php artisan serve --port=4000`.
      target: process.env.DEV_API_TARGET || 'http://localhost:4000',
      changeOrigin: true,
      logLevel: 'warn',
      onError: (err, req, res) => {
        console.error(`Proxy error: Could not reach ${req.path}`);
        res.status(503).json({ 
          error: 'Backend service unavailable',
          message: 'Please ensure the backend server is running'
        });
      }
    })
  );
};
