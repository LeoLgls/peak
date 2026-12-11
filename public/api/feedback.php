<?php
declare(strict_types=1);

date_default_timezone_set('Europe/Paris');
header('Content-Type: application/json; charset=utf-8');

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Configuration serveur manquante (config.php).']);
    exit;
}

$config = require $configPath;

// CORS : autorise le domaine web configuré + les apps mobiles natives (sans header Origin)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = $config['allowed_origins'] ?? [];
if ($origin !== '') {
    if (empty($allowedOrigins) || in_array($origin, $allowedOrigins, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    } else {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Origine non autorisée.']);
        exit;
    }
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Méthode non autorisée.']);
    exit;
}

// Anti-spam simple : max 5 envois par IP sur 10 minutes
$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateFile = rtrim(sys_get_temp_dir(), '/\\') . '/peak_fb_' . md5($clientIp) . '.json';
$now = time();
$window = 600;
$maxRequests = 5;
$hits = [];
if (is_file($rateFile)) {
    $stored = json_decode((string)@file_get_contents($rateFile), true);
    if (is_array($stored)) {
        $hits = array_values(array_filter($stored, static fn($ts) => is_int($ts) && ($now - $ts) < $window));
    }
}
if (count($hits) >= $maxRequests) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'Trop d’envois rapprochés. Réessayez dans quelques minutes.']);
    exit;
}
$hits[] = $now;
@file_put_contents($rateFile, json_encode($hits));

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Corps JSON invalide.']);
    exit;
}

// Anti-spam honeypot éventuel
if (!empty($data['website'])) {
    echo json_encode(['ok' => true]);
    exit;
}

$category = (string)($data['category'] ?? 'field');
$rating = (int)($data['rating'] ?? 0);
$rating = max(0, min(5, $rating));
$tags = is_array($data['tags'] ?? null) ? array_slice(array_map('strval', $data['tags']), 0, 12) : [];
$message = trim((string)($data['message'] ?? ''));
$testerName = trim((string)($data['testerName'] ?? ''));
$testerEmail = trim((string)($data['testerEmail'] ?? ''));
$ctx = is_array($data['context'] ?? null) ? $data['context'] : [];

if ($message === '' && empty($tags) && $rating === 0) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Avis vide.']);
    exit;
}

$catMap = [
    'bug'   => '🐛 Bug signalé',
    'map'   => '🗺️ Carte & Itinéraire',
    'field' => '🥾 Retour terrain',
    'idea'  => '💡 Suggestion',
];
$catLabel = $catMap[$category] ?? '💬 Retour Beta';
$sentAt = date('d/m/Y à H:i');
$version = htmlspecialchars((string)($ctx['version'] ?? 'beta'), ENT_QUOTES, 'UTF-8');
$screen = htmlspecialchars((string)($ctx['screen'] ?? '—'), ENT_QUOTES, 'UTF-8');
$platform = htmlspecialchars((string)($ctx['platform'] ?? '—'), ENT_QUOTES, 'UTF-8');
$hikeName = htmlspecialchars((string)($ctx['hikeName'] ?? '—'), ENT_QUOTES, 'UTF-8');
$massif = htmlspecialchars((string)($ctx['massif'] ?? '—'), ENT_QUOTES, 'UTF-8');
$season = htmlspecialchars((string)($ctx['season'] ?? '—'), ENT_QUOTES, 'UTF-8');
$hasGps = !empty($ctx['hasGps']) ? 'Oui' : 'Non';
$recordedKm = isset($ctx['recordedKm']) ? ((float)$ctx['recordedKm']) . ' km' : '—';

$starsHtml = $rating > 0
    ? str_repeat('★', $rating) . str_repeat('☆', 5 - $rating) . " ({$rating}/5)"
    : 'Non renseignée';

$tagsHtml = '';
foreach ($tags as $t) {
    $safeTag = htmlspecialchars($t, ENT_QUOTES, 'UTF-8');
    $tagsHtml .= "<span style=\"display:inline-block;background:#ECFDF5;color:#14532D;border:1px solid #A7F3D0;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;margin:2px 4px 2px 0;\">{$safeTag}</span>";
}
if ($tagsHtml === '') {
    $tagsHtml = '<span style="color:#64748B;">Aucun</span>';
}

$safeName = htmlspecialchars($testerName !== '' ? $testerName : 'Anonyme', ENT_QUOTES, 'UTF-8');
$safeMsg = $message !== ''
    ? nl2br(htmlspecialchars($message, ENT_QUOTES, 'UTF-8'))
    : '<span style="color:#64748B;">Aucun commentaire écrit</span>';

$htmlBody = <<<HTML
<!doctype html>
<html lang="fr">
<body style="margin:0;padding:24px;background:#F5F7F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8E5;">
    <div style="background:#14532D;color:#FFFFFF;padding:20px 24px;">
      <div style="font-size:12px;letter-spacing:1.2px;font-weight:700;opacity:0.85;">PEAK BETA · v{$version}</div>
      <h1 style="margin:6px 0 0;font-size:20px;">{$catLabel}</h1>
      <div style="font-size:12px;opacity:0.8;margin-top:4px;">Envoyé le {$sentAt} par {$safeName}</div>
    </div>

    <div style="padding:22px 24px;">
      <p style="margin:0 0 12px;font-size:14px;"><strong>Note :</strong> <span style="color:#D97706;font-size:16px;">{$starsHtml}</span></p>
      <p style="margin:0 0 8px;font-size:14px;"><strong>Points relevés :</strong></p>
      <div style="margin-bottom:16px;">{$tagsHtml}</div>

      <p style="margin:0 0 8px;font-size:14px;"><strong>Commentaire :</strong></p>
      <div style="background:#F8FAF9;border:1px solid #E2E8E5;border-radius:12px;padding:14px;font-size:14px;line-height:1.55;margin-bottom:20px;">
        {$safeMsg}
      </div>

      <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#64748B;text-transform:uppercase;">Contexte technique automatique</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
        <tr><td style="padding:5px 0;color:#64748B;width:140px;">Écran</td><td style="padding:5px 0;"><strong>{$screen}</strong> ({$platform})</td></tr>
        <tr><td style="padding:5px 0;color:#64748B;">Sortie</td><td style="padding:5px 0;">{$hikeName}</td></tr>
        <tr><td style="padding:5px 0;color:#64748B;">Zone / Saison</td><td style="padding:5px 0;">{$massif} · {$season}</td></tr>
        <tr><td style="padding:5px 0;color:#64748B;">GPS actif</td><td style="padding:5px 0;">{$hasGps} (trace : {$recordedKm})</td></tr>
      </table>
    </div>
  </div>
</body>
</html>
HTML;

$plainBody = (string)($data['formatted'] ?? '');
if ($plainBody === '') {
    $plainBody = "[PEAK BETA v{$version}] {$catLabel}\nDate : {$sentAt}\nTesteur : {$safeName}\nNote : {$starsHtml}\n\n{$message}";
}

require_once __DIR__ . '/phpmailer/Exception.php';
require_once __DIR__ . '/phpmailer/PHPMailer.php';
require_once __DIR__ . '/phpmailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

try {
    $mail = new PHPMailer(true);
    $mail->CharSet = 'UTF-8';
    $mail->isSMTP();
    $mail->Host       = (string)$config['smtp_host'];
    $mail->SMTPAuth   = true;
    $mail->Username   = (string)$config['smtp_user'];
    $mail->Password   = (string)$config['smtp_pass'];
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    $mail->Port       = (int)($config['smtp_port'] ?? 465);

    $mail->setFrom((string)$config['smtp_user'], (string)($config['from_name'] ?? 'Peak Beta'));
    $mail->addAddress((string)$config['to_email']);

    if ($testerEmail !== '' && filter_var($testerEmail, FILTER_VALIDATE_EMAIL)) {
        $mail->addReplyTo($testerEmail, $testerName !== '' ? $testerName : $testerEmail);
    }

    $subjectPrefix = $rating > 0 ? "[{$rating}/5★] " : '';
    $mail->isHTML(true);
    $mail->Subject = "[Peak Beta] {$subjectPrefix}{$catLabel}" . ($testerName !== '' ? " — {$testerName}" : '');
    $mail->Body    = $htmlBody;
    $mail->AltBody = $plainBody;

    $mail->send();
    echo json_encode(['ok' => true]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Impossible d’envoyer le mail pour le moment. Réessayez plus tard.']);
}
