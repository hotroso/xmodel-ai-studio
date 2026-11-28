<?php
/**
 * Queue Processor - Standalone Service
 * Process image watermarking jobs
 */

require_once __DIR__ . '/config.php';

function writeLog($message, $level = 'INFO') {
    $timestamp = date('Y-m-d H:i:s');
    $logMessage = "[$timestamp] [$level] $message\n";
    file_put_contents(LOG_FILE, $logMessage, FILE_APPEND);
}

function processQueue() {
    if (!is_dir(QUEUE_DIR)) {
        return;
    }
    
    $jobs = glob(QUEUE_DIR . '/*.json');
    
    foreach ($jobs as $jobFile) {
        // Lock job
        $lockFile = PROCESSING_DIR . '/' . basename($jobFile);
        if (file_exists($lockFile)) {
            continue; // Already processing
        }
        
        rename($jobFile, $lockFile);
        
        $job = json_decode(file_get_contents($lockFile), true);
        
        if (!$job || !isset($job['file_path'], $job['hash'])) {
            writeLog("Invalid job file: $lockFile", 'ERROR');
            unlink($lockFile);
            continue;
        }
        
        writeLog("Processing job: {$job['id']} - {$job['hash']}");
        
        // Process image
        $inputPath = $job['file_path'];
        $outputPath = $inputPath . '.processed';
        
        $pythonScript = __DIR__ . '/process_image.py';
        
        // Python executable from config
        $pythonCmd = PYTHON_CMD;
        
        $cmd = sprintf(
            '"%s" "%s" "%s" "%s" "%s" 2>&1',
            $pythonCmd,
            $pythonScript,
            $inputPath,
            $outputPath,
            $job['owner'] ?? DEFAULT_OWNER
        );
		
		writeLog("cmd job: {$cmd}");
        
        exec($cmd, $output, $returnCode);
        
        if ($returnCode === 0 && file_exists($outputPath)) {
            // Success: preserve permissions and replace original
            $stat = stat($inputPath);
            if ($stat !== false) {
                @chown($outputPath, $stat['uid']);
                @chgrp($outputPath, $stat['gid']);
                @chmod($outputPath, $stat['mode'] & 0777);
            }
            rename($outputPath, $inputPath);
            unlink($lockFile);
            writeLog("Job completed: {$job['id']} - {$job['hash']}", 'SUCCESS');
        } else {
            // Failed: log and remove job
            $errorMsg = implode(" | ", $output);
            writeLog("Job failed: {$job['id']} - {$job['hash']} - $errorMsg", 'ERROR');
            unlink($lockFile);
        }
    }
}

// Run queue processor
if (php_sapi_name() === 'cli') {
    writeLog("Queue processor started");
    echo "Starting queue processor...\n";
    echo "Queue dir: " . QUEUE_DIR . "\n";
    echo "CDN dir: " . CDN_DIR . "\n";
    echo "Log file: " . LOG_FILE . "\n\n";
    
    while (true) {
        processQueue();
        sleep(1); // Check every second
    }
}
