module.exports = {
    apps: [
        {
            name: 'art-worker',
            script: 'services/backgroundWorker.ts',
            interpreter: './node_modules/.bin/tsx',
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
            env: {
                NODE_ENV: 'production'
            }
        }
    ]
};
