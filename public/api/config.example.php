<?php
/**
 * Configuration SMTP Hostinger pour les retours Beta Peak.
 *
 * 1) Copiez ce fichier en `public/api/config.php` (ignoré par Git).
 * 2) Renseignez l'adresse d'envoi créée dans Hostinger -> Emails
 *    (ex. noreply@peak.clip-web.fr ou votre boîte existante noreply@clip-web.fr)
 *    et son mot de passe dédié.
 * 3) Renseignez votre adresse de réception dans `to_email`.
 */
return [
    'smtp_host' => 'smtp.hostinger.com',
    'smtp_port' => 465, // SSL (SMTPS)
    'smtp_user' => 'noreply@peak.clip-web.fr', // ou 'noreply@clip-web.fr'
    'smtp_pass' => 'MOT_DE_PASSE_BOITE_MAIL_HOSTINGER',
    'from_name' => 'Peak Beta — Retours',
    'to_email'  => 'clipweb.info@gmail.com',

    // Origines web autorisées (les requêtes mobiles Expo/iOS/Android sans header Origin sont toujours autorisées)
    'allowed_origins' => [
        'https://peak.clip-web.fr',
        'https://www.peak.clip-web.fr',
        'http://localhost:8081',
        'http://localhost:19006',
    ],
];
