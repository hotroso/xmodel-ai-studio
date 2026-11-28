<?php
/**
 * Queue Service Configuration
 * Standalone service for image processing
 */

// Load .env first so env values can configure paths
if (file_exists(__DIR__ . '/.env')) {
    $lines = file(__DIR__ . '/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) continue;
        if (strpos($line, '=') === false) continue;
        list($key, $value) = explode('=', $line, 2);
        $k = trim($key);
        $v = trim($value, "\"'");
        if (getenv($k) === false) {
            $_ENV[$k] = $v;
            putenv("$k=$v");
        }
    }
}

$envGet = function (string $key, string $default): string {
    $val = getenv($key);
    if ($val !== false && $val !== '') {
        return $val;
    }
    return $_ENV[$key] ?? $default;
};

// Paths
define('QUEUE_DIR', $envGet('QUEUE_DIR', __DIR__ . '/queue'));
define('PROCESSING_DIR', $envGet('PROCESSING_DIR', __DIR__ . '/processing'));
define('LOG_DIR', $envGet('LOG_DIR', __DIR__ . '/logs'));
define('LOG_FILE', LOG_DIR . '/queue_processor.log');

// CDN Directory (shared with CDN / backend)
define('CDN_DIR', $envGet('CDN_DIR', dirname(__DIR__) . '/cdn/images'));

define('DEFAULT_OWNER', $envGet('OWNER_NAME', 'XModel AI Studio'));

// Python executable path
if (!defined('PYTHON_CMD')) {
    $defaultPython = file_exists(__DIR__ . '/venv/bin/python')
        ? __DIR__ . '/venv/bin/python'
        : 'python3';
    define('PYTHON_CMD', $envGet('PYTHON_CMD', $defaultPython));
}

// Ensure directories exist
if (!is_dir(QUEUE_DIR)) mkdir(QUEUE_DIR, 0755, true);
if (!is_dir(PROCESSING_DIR)) mkdir(PROCESSING_DIR, 0755, true);
if (!is_dir(LOG_DIR)) mkdir(LOG_DIR, 0755, true);
