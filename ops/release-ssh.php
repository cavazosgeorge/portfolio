<?php
// Run inside the existing Coolify container over authorized SSH when its REST
// token is unavailable. Uses Coolify's normal queue, without changing credentials.
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$application = App\Models\Application::where('uuid', 'n48ssc88kgcow4s0ow4ksco8')->firstOrFail();
$command = $argv[1] ?? 'status';

if ($command === 'status') {
    echo json_encode($application->only(['uuid', 'status', 'git_repository', 'git_branch', 'git_commit_sha', 'fqdn'])), PHP_EOL;
    echo json_encode(App\Models\ApplicationDeploymentQueue::where('application_id', $application->id)->latest()->limit(3)->get(['deployment_uuid', 'status', 'commit', 'created_at'])), PHP_EOL;
} elseif ($command === 'deployment') {
    $deployment = App\Models\ApplicationDeploymentQueue::where('application_id', $application->id)->where('deployment_uuid', $argv[2] ?? '')->firstOrFail();
    echo json_encode($deployment->only(['deployment_uuid', 'status', 'commit', 'created_at', 'updated_at'])), PHP_EOL;
} elseif ($command === 'deploy') {
    $commit = $argv[2] ?? '';
    if (!preg_match('/^[a-f0-9]{40}$/D', $commit)) {
        throw new RuntimeException('Provide the exact verified main commit.');
    }
    if ($application->git_repository !== 'cavazosgeorge/portfolio' || $application->git_branch !== 'main' || $application->git_commit_sha !== 'HEAD') {
        throw new RuntimeException('Deployment configuration differs from the established main/HEAD workflow.');
    }
    $active = App\Models\ApplicationDeploymentQueue::where('application_id', $application->id)->whereIn('status', ['queued', 'in_progress'])->first();
    if ($active) {
        echo json_encode(['message' => 'Deployment already active; inspect it before starting another.', 'deployment_uuid' => $active->deployment_uuid, 'commit' => $active->commit]), PHP_EOL;
        exit(1);
    }
    $uuid = Illuminate\Support\Str::uuid()->toString();
    $result = queue_application_deployment(application: $application, deployment_uuid: $uuid, commit: $commit);
    echo json_encode(['deployment_uuid' => $result['deployment_uuid'] ?? $uuid, 'status' => $result['status'] ?? 'queued', 'message' => $result['message'] ?? null]), PHP_EOL;
} else {
    throw new RuntimeException('Usage: status | deployment UUID | deploy COMMIT');
}
