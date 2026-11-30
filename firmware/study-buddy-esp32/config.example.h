// Copia este archivo como config.h y rellena tus datos.
// config.h NO se sube a GitHub (está en .gitignore).
#pragma once

// --- WiFi (solo redes de 2.4 GHz) ---
#define WIFI_SSID      "tu-red-wifi"
#define WIFI_PASSWORD  "tu-contraseña-wifi"

// --- Study Buddy (Perfil → Mi robot → Vincular robot) ---
#define API_URL        "https://otzqhfcpywzvppsbwerj.supabase.co/functions/v1/device-api"
#define DEVICE_TOKEN   "pega-aqui-el-DEVICE_TOKEN"

// --- Buzzer ---
#define BUZZER_PIN     25
// 1 = buzzer pasivo (necesita tono, 3 pines o sin oscilador), 0 = buzzer activo (suena con HIGH)
#define BUZZER_PASSIVE 1
